/**
 * Scoreboard da ESPN compartilhado por todo o app — UMA fonte, UM polling.
 *
 * Antes, `useLiveScores`, `useKnockoutBracket` e `useTournamentLeaders` baixavam
 * cada um o scoreboard da temporada (≈340 KB) e faziam polling por conta
 * própria; com o Header montando dois deles em toda rota, abrir /jogos gerava 4
 * downloads idênticos. Agora existe um store de módulo (fora do React) e os
 * hooks só derivam dados dos eventos crus que ele guarda.
 *
 * Estratégia de rede:
 *   - 1ª assinatura: temporada inteira (`?dates=2027`, 64 jogos numa chamada);
 *   - durante o torneio: o dia de hoje (payload pequeno) a cada 5 s com jogo ao
 *     vivo e 60 s sem; a temporada é refeita a cada 3 min (times definidos para
 *     o mata-mata, resultados de outros dias);
 *   - aba oculta não busca; ao voltar, atualiza na hora;
 *   - fora do período do torneio não há polling (os dados não mudam).
 *
 * Os eventos do dia SOBREPÕEM os da temporada pelo id do evento ESPN.
 * SEM `lang=pt`: a ESPN localizaria `team.abbreviation` (NED→HOL) e quebraria o
 * casamento por código FIFA feito pelos hooks consumidores.
 */

import { useSyncExternalStore } from 'react';
import { isTournamentLive, todayBRT } from '../data/tournament';
import { ESPN_SEASON_SCOREBOARD, ESPN_SITE } from '../utils/espn';

/* eslint-disable @typescript-eslint/no-explicit-any */
export type EspnEvent = any;
/* eslint-enable @typescript-eslint/no-explicit-any */

export interface ScoreboardSnapshot {
  /** Eventos crus da ESPN, na ordem da temporada. Referência nova a cada mudança. */
  events: readonly EspnEvent[];
  /** true assim que a ESPN respondeu válido ao menos uma vez. */
  available: boolean;
  lastUpdated: Date | null;
  loading: boolean;
  /** Última tentativa falhou (os eventos anteriores continuam valendo). */
  error: boolean;
}

const POLL_LIVE_MS = 5_000;
const POLL_IDLE_MS = 60_000;
const SEASON_REFRESH_MS = 3 * 60_000;
/** Sem nenhuma carga bem-sucedida ainda: tenta de novo nesse intervalo (mesmo fora do torneio). */
const RETRY_MS = 30_000;
/** Atraso para desligar o polling sem assinantes (absorve o remount do StrictMode e trocas de rota). */
const STOP_DELAY_MS = 2_000;

let snapshot: ScoreboardSnapshot = {
  events: [],
  available: false,
  lastUpdated: null,
  loading: false,
  error: false,
};
const listeners = new Set<() => void>();
const byId = new Map<string, EspnEvent>();

let seasonFetchedAt = 0;
let lastFetchAt = 0;
let pollTimer: ReturnType<typeof setTimeout> | null = null;
let stopTimer: ReturnType<typeof setTimeout> | null = null;
let running = false;
let active = false;

function emit(patch: Partial<ScoreboardSnapshot>) {
  snapshot = { ...snapshot, ...patch };
  for (const l of listeners) l();
}

function hasLiveEvent(): boolean {
  for (const e of byId.values()) if (e?.status?.type?.state === 'in') return true;
  return false;
}

/** Busca uma URL do scoreboard e funde os eventos no mapa por id. true = sucesso. */
async function load(url: string): Promise<boolean> {
  emit({ loading: true });
  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    const events: EspnEvent[] = Array.isArray(json?.events) ? json.events : [];
    for (const e of events) if (e?.id != null) byId.set(String(e.id), e);
    lastFetchAt = Date.now();
    emit({ events: [...byId.values()], available: true, lastUpdated: new Date(), error: false });
    return true;
  } catch {
    emit({ error: true });
    return false;
  } finally {
    emit({ loading: false });
  }
}

function schedule() {
  if (pollTimer) clearTimeout(pollTimer);
  pollTimer = null;
  if (!active) return;
  if (seasonFetchedAt === 0) {
    pollTimer = setTimeout(() => void tick(), RETRY_MS);
    return;
  }
  if (!isTournamentLive()) return;
  pollTimer = setTimeout(() => void tick(), hasLiveEvent() ? POLL_LIVE_MS : POLL_IDLE_MS);
}

async function tick() {
  if (running) return;
  if (document.visibilityState !== 'visible' && seasonFetchedAt > 0) {
    schedule();
    return;
  }
  running = true;
  try {
    const seasonDue = seasonFetchedAt === 0 || Date.now() - seasonFetchedAt > SEASON_REFRESH_MS;
    if (seasonDue) {
      if (await load(ESPN_SEASON_SCOREBOARD)) seasonFetchedAt = Date.now();
    } else {
      await load(`${ESPN_SITE}/scoreboard?dates=${todayBRT().replace(/-/g, '')}`);
    }
  } finally {
    running = false;
    schedule();
  }
}

function onVisible() {
  if (document.visibilityState === 'visible' && isTournamentLive()) void tick();
}

function start() {
  active = true;
  document.addEventListener('visibilitychange', onVisible);
  const interval = hasLiveEvent() ? POLL_LIVE_MS : POLL_IDLE_MS;
  const stale = isTournamentLive() && Date.now() - lastFetchAt > interval;
  if (seasonFetchedAt === 0 || stale) void tick();
  else schedule();
}

function stop() {
  active = false;
  document.removeEventListener('visibilitychange', onVisible);
  if (pollTimer) clearTimeout(pollTimer);
  pollTimer = null;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (stopTimer) {
    clearTimeout(stopTimer);
    stopTimer = null;
  }
  if (!active) start();
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      stopTimer = setTimeout(() => {
        stopTimer = null;
        if (listeners.size === 0) stop();
      }, STOP_DELAY_MS);
    }
  };
}

function getSnapshot(): ScoreboardSnapshot {
  return snapshot;
}

/** Eventos do scoreboard da ESPN, compartilhados (uma requisição para o app inteiro). */
export function useScoreboard(): ScoreboardSnapshot {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
