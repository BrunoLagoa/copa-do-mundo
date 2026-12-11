/**
 * Chaveamento da fase eliminatória — oficial e ao vivo, direto da ESPN.
 *
 * Os eventos vêm do store compartilhado `useScoreboard` (mesma requisição dos
 * placares da fase de grupos e da artilharia); aqui só se casa evento ↔ slot.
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

import { useMemo } from 'react';
import type { BracketTeam } from '../types';
import { buildLiveScore, type LiveScore } from './useLiveScores';
import { useScoreboard } from './useScoreboard';
import { FIXTURE_TO_BRACKET_ID } from '../data/bracket';
import { FIXTURES } from '../data/matches';
import { slugForCode } from '../data/teamCodes';
import { getTeamDetail } from '../data/teams';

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

/** Índice dos slots do mata-mata (estático). */
const SLOT_INDEX = buildSlotIndex();

export function useKnockoutBracket(): KnockoutBracketState {
  const { events, available, lastUpdated, loading, error } = useScoreboard();
  const byMatchId = useMemo(() => parseEspn({ events }, SLOT_INDEX), [events]);

  const liveCount = useMemo(
    () => Object.values(byMatchId).filter((m) => m.isLive).length,
    [byMatchId],
  );

  return useMemo(
    () => ({ available, byMatchId, liveCount, lastUpdated, loading, error }),
    [available, byMatchId, liveCount, lastUpdated, loading, error],
  );
}
