/**
 * Chaveamento da fase eliminatória — oficial e ao vivo, direto da ESPN.
 *
 * Por que ESPN: o mesmo scoreboard público que já alimenta os placares ao vivo
 * (CORS aberto, sem chave) JÁ traz os 16 jogos do mata-mata, as seleções
 * conforme vão sendo definidas, placar, vencedor e pênaltis. Assim o quadro se
 * preenche sozinho — sem edição manual.
 *
 * Casamento evento-da-ESPN ↔ confronto local (ro16-1 … final-1): pelo id do
 * evento ESPN gravado no fixture (`espnId`, M49…M64). Se a ESPN recriar o
 * evento, cai em DATA (BRT) + CIDADE-SEDE — no mata-mata nenhuma sede recebe
 * dois jogos no mesmo dia. Times só são considerados "definidos" quando o
 * código FIFA da ESPN casa com uma das seleções; rótulos provisórios ("TBD")
 * mantêm o placeholder descritivo do nosso `bracket.ts`.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { BracketTeam } from '../types';
import { buildLiveScore, type LiveScore } from './useLiveScores';
import { FIXTURE_TO_BRACKET_ID } from '../data/bracket';
import { FIXTURES } from '../data/matches';
import { slugForCode } from '../data/teamCodes';
import { getTeamDetail } from '../data/teams';
import { isTournamentLive } from '../data/tournament';
import { ESPN_SEASON_SCOREBOARD } from '../utils/espn';

const POLL_LIVE_MS = 15_000; // com jogo ao vivo
const POLL_IDLE_MS = 90_000; // sem jogo ao vivo

/** "São Paulo" / "Sao Paulo" → "sao paulo" (a ESPN escreve sem acento). */
function normCity(city: string): string {
  return city.split(',')[0].normalize('NFD').replace(/\p{Diacritic}/gu, '').trim().toLowerCase();
}

/** ISO UTC da ESPN → data no fuso BRT (UTC-3), ex. "2027-07-10". */
function brtDate(iso: string): string {
  return new Date(new Date(iso).getTime() - 3 * 3600_000).toISOString().slice(0, 10);
}

interface SlotIndex {
  byEspnId: Map<string, string>;
  byDateCity: Map<string, string>;
}

/** Índices id ESPN → slot e data+cidade → slot, a partir dos fixtures do mata-mata. */
function buildSlotIndex(): SlotIndex {
  const byEspnId = new Map<string, string>();
  const byDateCity = new Map<string, string>();
  for (const f of FIXTURES) {
    const slotId = FIXTURE_TO_BRACKET_ID[f.id];
    if (!slotId) continue;
    byEspnId.set(f.espnId, slotId);
    byDateCity.set(`${f.date}|${normCity(f.city)}`, slotId);
  }
  return { byEspnId, byDateCity };
}

export type KnockoutState = 'pre' | 'in' | 'post';

/** Dados de um confronto do mata-mata resolvidos para um slot do bracket. */
export interface KnockoutMatchData {
  teamA: BracketTeam | null; // seleção definida (senão null → mantém placeholder)
  teamB: BracketTeam | null;
  slugA: string | null;     // slug PT-BR do time A (para link /team/:slug)
  slugB: string | null;
  scoreA: number | null; // gols (ao vivo ou final)
  scoreB: number | null;
  winnerSlot: 'A' | 'B' | null; // só quando encerrado
  state: KnockoutState;
  isLive: boolean;
  isPenalty: boolean; // empate no tempo normal decidido nos pênaltis
  clock: string | null; // ex. "67'" — só ao vivo
  espnEventId: string | null;
  /**
   * Placar ao vivo no formato compartilhado com o scoreboard de grupos. O
   * useLiveScores ignora fixtures de mata-mata (slugs placeholder), então é por
   * aqui que o callout "ao vivo" e o painel de detalhes (useMatchDetails) recebem
   * os dados dos jogos eliminatórios. `home`/`away` = lado A/B do confronto.
   */
  live: LiveScore;
}

export interface KnockoutBracketState {
  available: boolean;
  byMatchId: Record<string, KnockoutMatchData>;
  liveCount: number;
  lastUpdated: Date | null;
  loading: boolean;
  error: boolean;
}

/* eslint-disable @typescript-eslint/no-explicit-any */

/** Código FIFA da ESPN → {team, slug}. null se for rótulo provisório. */
function teamFromCode(code: string | undefined): { team: BracketTeam; slug: string } | null {
  if (!code) return null;
  const slug = slugForCode(code);
  if (!slug) return null;
  const d = getTeamDetail(slug);
  if (!d) return null;
  return { team: { name: d.team.name, flag: d.team.flag, isHost: d.team.isHost }, slug };
}

function parseEspn(json: any, slotIndex: SlotIndex): Record<string, KnockoutMatchData> {
  const out: Record<string, KnockoutMatchData> = {};
  const events: any[] = Array.isArray(json?.events) ? json.events : [];

  for (const e of events) {
    const comp = e?.competitions?.[0];
    const cs: any[] = comp?.competitors ?? [];
    if (cs.length < 2) continue;

    // Fase de grupos não casa com nenhum slot e é descartada aqui.
    const slotId =
      (e?.id != null ? slotIndex.byEspnId.get(String(e.id)) : undefined) ??
      slotIndex.byDateCity.get(`${brtDate(e?.date ?? '')}|${normCity(comp?.venue?.address?.city ?? '')}`);
    if (!slotId) continue;

    const home = cs.find((c) => c?.homeAway === 'home') ?? cs[0];
    const away = cs.find((c) => c?.homeAway === 'away') ?? cs[1];

    const state: KnockoutState = e?.status?.type?.state ?? 'pre';
    const hasScore = state === 'in' || state === 'post';
    const scoreA = hasScore ? parseInt(home?.score, 10) || 0 : null;
    const scoreB = hasScore ? parseInt(away?.score, 10) || 0 : null;

    let winnerSlot: 'A' | 'B' | null = null;
    if (state === 'post') winnerSlot = home?.winner ? 'A' : away?.winner ? 'B' : null;

    const resolvedA = teamFromCode(home?.team?.abbreviation);
    const resolvedB = teamFromCode(away?.team?.abbreviation);
    out[slotId] = {
      teamA: resolvedA?.team ?? null,
      slugA: resolvedA?.slug ?? null,
      teamB: resolvedB?.team ?? null,
      slugB: resolvedB?.slug ?? null,
      scoreA,
      scoreB,
      winnerSlot,
      state,
      isLive: state === 'in',
      isPenalty: state === 'post' && scoreA != null && scoreA === scoreB,
      clock: state === 'in' ? e?.status?.displayClock ?? null : null,
      espnEventId: e?.id != null ? String(e.id) : null,
      live: buildLiveScore(home, away, comp, e),
    };
  }
  return out;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export function useKnockoutBracket(): KnockoutBracketState {
  const slotIndex = useMemo(() => buildSlotIndex(), []);

  const [byMatchId, setByMatchId] = useState<Record<string, KnockoutMatchData>>({});
  const [available, setAvailable] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const fetchBracket = useCallback(async (): Promise<boolean> => {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    try {
      // SEM lang=pt: a ESPN localizaria `team.abbreviation` (NED→HOL…) e
      // quebraria o casamento por código FIFA. Nome/bandeira vêm do data local.
      const res = await fetch(ESPN_SEASON_SCOREBOARD, { signal: ctrl.signal, cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const parsed = parseEspn(await res.json(), slotIndex);
      setByMatchId(parsed);
      setAvailable(true);
      setLastUpdated(new Date());
      setError(false);
      return Object.values(parsed).some((m) => m.isLive);
    } catch (err) {
      if ((err as Error).name !== 'AbortError') setError(true);
      return false;
    } finally {
      setLoading(false);
    }
  }, [slotIndex]);

  useEffect(() => {
    let pollTimer: ReturnType<typeof setTimeout> | null = null;
    let stopped = false;
    let running = false;

    const schedulePoll = (hasLive: boolean) => {
      // Fora do período do torneio o quadro não muda → sem polling.
      if (stopped || !isTournamentLive()) return;
      if (pollTimer) clearTimeout(pollTimer);
      pollTimer = setTimeout(() => void tick(), hasLive ? POLL_LIVE_MS : POLL_IDLE_MS);
    };

    const tick = async () => {
      if (running) return;
      if (document.visibilityState !== 'visible') {
        schedulePoll(false);
        return;
      }
      running = true;
      let hasLive = false;
      try {
        hasLive = await fetchBracket();
      } finally {
        running = false;
        schedulePoll(hasLive);
      }
    };

    void (async () => {
      const hasLive = await fetchBracket();
      schedulePoll(hasLive);
    })();

    const onVisible = () => {
      if (document.visibilityState === 'visible' && isTournamentLive()) void tick();
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      stopped = true;
      if (pollTimer) clearTimeout(pollTimer);
      document.removeEventListener('visibilitychange', onVisible);
      abortRef.current?.abort();
    };
  }, [fetchBracket]);

  const liveCount = useMemo(
    () => Object.values(byMatchId).filter((m) => m.isLive).length,
    [byMatchId],
  );

  return useMemo(
    () => ({ available, byMatchId, liveCount, lastUpdated, loading, error }),
    [available, byMatchId, liveCount, lastUpdated, loading, error],
  );
}
