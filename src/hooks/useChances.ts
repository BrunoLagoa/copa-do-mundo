/**
 * Chances por simulação, recalculadas quando muda um resultado real.
 *
 * A entrada sai só dos stores existentes (`useResolvedFixtures`): placares
 * finais dos grupos e, no mata-mata, as seleções e a vencedora reais. A conta
 * roda num Web Worker (20 mil Copas levam ~1 s num celular) e o resultado fica
 * num cache de módulo por entrada: a página /chances e a da seleção dividem a
 * mesma conta, e o polling ao vivo não refaz nada enquanto nenhum jogo acaba.
 */

import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { FIXTURES } from '../data/matches';
import { FIXTURE_TO_BRACKET_ID } from '../data/bracket';
import { DEFAULT_RUNS, simulateChances, type ChancesInput, type TeamChances } from '../utils/chances';
import { useResolvedFixtures } from './useResolvedFixtures';

const results = new Map<string, TeamChances[]>();
const listeners = new Set<() => void>();
let worker: Worker | null = null;
let workerBroken = false;
let pending: { key: string; input: ChancesInput } | null = null;
let queued: { key: string; input: ChancesInput } | null = null;

function done(key: string, result: TeamChances[]) {
  results.set(key, result);
  // Guarda só as últimas contas (cada uma tem 32 linhas).
  while (results.size > 4) results.delete(results.keys().next().value!);
  pending = null;
  for (const l of listeners) l();
  flush();
}

/** Sem Worker (ou se ele falhar): calcula na thread principal, depois do quadro atual. */
function runInline(job: { key: string; input: ChancesInput }) {
  setTimeout(() => done(job.key, simulateChances(job.input)), 0);
}

function getWorker(): Worker | null {
  if (worker || workerBroken || typeof Worker === 'undefined') return worker;
  try {
    worker = new Worker(new URL('../workers/chances.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent<{ key: string; result: TeamChances[] }>) => done(e.data.key, e.data.result);
    worker.onerror = () => {
      workerBroken = true;
      worker?.terminate();
      worker = null;
      if (pending) runInline(pending);
    };
  } catch {
    workerBroken = true;
    worker = null;
  }
  return worker;
}

function flush() {
  if (pending || !queued) return;
  const job = queued;
  queued = null;
  if (results.has(job.key)) return flush();
  pending = job;
  const w = getWorker();
  if (w) w.postMessage(job);
  else runInline(job);
}

function request(key: string, input: ChancesInput) {
  if (results.has(key) || pending?.key === key) return;
  queued = { key, input };
  flush();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export interface ChancesState {
  /** null enquanto a primeira conta não terminou. */
  chances: TeamChances[] | null;
  runs: number;
  /** Jogos já encerrados que entraram na conta (grupos + mata-mata). */
  played: number;
}

export function useChances(): ChancesState {
  const { resolve } = useResolvedFixtures();

  const input = useMemo((): ChancesInput => {
    const groups: ChancesInput['groups'] = {};
    const knockout: ChancesInput['knockout'] = {};
    for (const f of FIXTURES) {
      const r = resolve(f);
      if (f.phase === 'group') {
        if (r.state === 'post' && r.home != null && r.away != null) groups[f.id] = [r.home, r.away];
        continue;
      }
      const slot = FIXTURE_TO_BRACKET_ID[f.id];
      if (!slot) continue;
      const a = r.fixture.homeSlug !== 'tbd' ? r.fixture.homeTeam : null;
      const b = r.fixture.awaySlug !== 'tbd' ? r.fixture.awayTeam : null;
      const winner = r.state === 'post' ? (r.winner === 'home' ? 'A' : r.winner === 'away' ? 'B' : null) : null;
      if (a || b) knockout[slot] = { a, b, winner };
    }
    return { groups, knockout };
  }, [resolve]);

  const key = useMemo(() => JSON.stringify(input), [input]);
  useEffect(() => request(key, input), [key, input]);
  const chances = useSyncExternalStore(subscribe, () => results.get(key) ?? null);

  const played =
    Object.keys(input.groups).length + Object.values(input.knockout).filter((k) => k.winner !== null).length;
  return { chances, runs: DEFAULT_RUNS, played };
}
