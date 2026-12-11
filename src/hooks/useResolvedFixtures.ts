/**
 * Estado de qualquer jogo (grupos ou mata-mata) num formato só: seleções
 * (no mata-mata, as que a ESPN já definiu), placar, situação e minuto.
 *
 * Só deriva dos stores que já existem (scoreboard via `useLiveScores` e
 * `useKnockoutBracket`): nenhuma requisição nova. Placar só vem de fonte real —
 * a ESPN ou o placar fixo de `matches.ts`.
 */

import { useCallback } from 'react';
import type { Fixture } from '../types';
import { FIXTURE_TO_BRACKET_ID } from '../data/bracket';
import { useLiveScores } from './useLiveScores';
import { useKnockoutBracket } from './useKnockoutBracket';

export type FixtureState = 'pre' | 'in' | 'post';

export interface ResolvedFixture {
  /** O jogo, com as seleções do mata-mata já trocadas pelas reais quando definidas. */
  fixture: Fixture;
  state: FixtureState;
  home: number | null;
  away: number | null;
  /** Minuto ("67'"), só ao vivo. */
  clock: string | null;
  /** Lado vencedor, só encerrado (empate na fase de grupos → null). */
  winner: 'home' | 'away' | null;
  /** Mata-mata decidido nos pênaltis. */
  penalties: boolean;
}

function scoreWinner(home: number, away: number): 'home' | 'away' | null {
  return home > away ? 'home' : away > home ? 'away' : null;
}

export function useResolvedFixtures(): { resolve: (f: Fixture) => ResolvedFixture; available: boolean } {
  const { getLive, available: groupsAvailable } = useLiveScores();
  const { byMatchId, available: koAvailable } = useKnockoutBracket();

  const resolve = useCallback(
    (f: Fixture): ResolvedFixture => {
      const pre: ResolvedFixture = { fixture: f, state: 'pre', home: null, away: null, clock: null, winner: null, penalties: false };

      if (f.phase === 'group') {
        const e = getLive(f.id);
        if (e?.isLive) return { ...pre, state: 'in', home: e.home, away: e.away, clock: e.clock };
        if (e?.isFinished) return { ...pre, state: 'post', home: e.home, away: e.away, winner: scoreWinner(e.home, e.away) };
        if (f.homeScore != null && f.awayScore != null) {
          return { ...pre, state: 'post', home: f.homeScore, away: f.awayScore, winner: scoreWinner(f.homeScore, f.awayScore) };
        }
        return pre;
      }

      const bd = byMatchId[FIXTURE_TO_BRACKET_ID[f.id] ?? ''];
      if (!bd) return pre;
      const fixture: Fixture = {
        ...f,
        homeTeam: bd.teamA?.name ?? f.homeTeam,
        homeFlag: bd.teamA?.flag ?? f.homeFlag,
        homeSlug: bd.slugA ?? f.homeSlug,
        awayTeam: bd.teamB?.name ?? f.awayTeam,
        awayFlag: bd.teamB?.flag ?? f.awayFlag,
        awaySlug: bd.slugB ?? f.awaySlug,
      };
      if (bd.state === 'pre') return { ...pre, fixture };
      return {
        fixture,
        state: bd.state,
        home: bd.scoreA,
        away: bd.scoreB,
        clock: bd.isLive ? bd.clock : null,
        winner: bd.winnerSlot === 'A' ? 'home' : bd.winnerSlot === 'B' ? 'away' : null,
        penalties: bd.isPenalty,
      };
    },
    [getLive, byMatchId],
  );

  return { resolve, available: groupsAvailable || koAvailable };
}
