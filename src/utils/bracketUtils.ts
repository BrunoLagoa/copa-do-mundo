import type { BracketTeam, BracketMatch, Round } from '../types';

/** Build a lookup: matchId → BracketMatch (across all rounds) */
export function buildMatchIndex(rounds: Round[]): Record<string, BracketMatch> {
  const index: Record<string, BracketMatch> = {};
  for (const round of rounds) {
    for (const match of round.matches) {
      index[match.id] = match;
    }
  }
  return index;
}

/** Collect all matchIds that are downstream of a given matchId (inclusive) */
export function collectDependents(
  startMatchId: string,
  matchIndex: Record<string, BracketMatch>,
): string[] {
  const result: string[] = [];
  const queue = [startMatchId];
  while (queue.length > 0) {
    const id = queue.shift()!;
    result.push(id);
    const match = matchIndex[id];
    if (match?.next) queue.push(match.next.matchId);
  }
  return result;
}

/**
 * Sobrepõe as seleções resolvidas pela ESPN (por matchId) ao esqueleto,
 * mantendo o placeholder local onde a ESPN ainda não definiu o time.
 */
export function overlayTeams(
  rounds: Round[],
  teamsByMatch: Record<string, { teamA: BracketTeam | null; teamB: BracketTeam | null }>,
): Round[] {
  return rounds.map((round) => ({
    ...round,
    matches: round.matches.map((m) => {
      const e = teamsByMatch[m.id];
      return { ...m, teamA: e?.teamA ?? m.teamA, teamB: e?.teamB ?? m.teamB };
    }),
  }));
}

/** Derive effective rounds: fill QF/SF/Final slots from winners map */
export function deriveRounds(
  rounds: Round[],
  winners: Record<string, BracketTeam>,
): Round[] {
  const slotMap: Record<string, BracketTeam> = {};
  for (const round of rounds) {
    for (const match of round.matches) {
      const winner = winners[match.id];
      if (winner && match.next) {
        const key = `${match.next.matchId}:${match.next.slot}`;
        slotMap[key] = winner;
      }
    }
  }
  return rounds.map((round) => ({
    ...round,
    matches: round.matches.map((match) => ({
      ...match,
      teamA: slotMap[`${match.id}:teamA`] ?? match.teamA,
      teamB: slotMap[`${match.id}:teamB`] ?? match.teamB,
    })),
  }));
}
