import type { BracketTeam, BracketMatch, Round } from '../types';
import type { KnockoutMatchData } from '../hooks/useKnockoutBracket';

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

/** Palpite do mata-mata: confronto → NOME da seleção escolhida (robusto a mudanças no quadro). */
export type Picks = Record<string, string>;

/**
 * Vencedor efetivo de um confronto: o palpite tem prioridade; senão, o
 * resultado real da ESPN — mas só enquanto a vencedora ainda estiver no
 * confronto (depois de uma divergência a montante, o real "sai do caminho").
 * Rótulos de vaga ("1º do Grupo A") nunca vencem, nem vindos de link antigo.
 */
function pickWinner(m: BracketMatch, e: KnockoutMatchData | undefined, picks: Picks): BracketTeam | null {
  const present = (name: string | undefined): BracketTeam | null => {
    if (!name) return null;
    const t = m.teamA?.name === name ? m.teamA : m.teamB?.name === name ? m.teamB : null;
    return t && !t.isPlaceholder ? t : null;
  };
  // O palpite só vale com as duas seleções definidas; até lá ele fica guardado
  // (é por nome) e passa a valer quando a adversária aparecer.
  const bothReal = Boolean(m.teamA && !m.teamA.isPlaceholder && m.teamB && !m.teamB.isPlaceholder);
  const userPick = bothReal ? present(picks[m.id]) : null;
  if (userPick) return userPick;
  if (e?.state === 'post' && e.winnerSlot) return present((e.winnerSlot === 'A' ? e.teamA : e.teamB)?.name);
  return null;
}

export interface ResolvedBracket {
  /** Rodadas do quadro (sem o 3º lugar, que é desenhado à parte). */
  rounds: Round[];
  winners: Record<string, BracketTeam>;
  matchIndex: Record<string, BracketMatch>;
  third: BracketMatch | null;
}

/**
 * Propaga os vencedores (palpite + resultado real) rodada a rodada a partir de
 * `base` e monta a disputa do 3º lugar com os perdedores das semifinais.
 */
export function resolveBracket(
  base: Round[],
  byMatchId: Record<string, KnockoutMatchData>,
  picks: Picks,
): ResolvedBracket {
  let rounds = base;
  let winners: Record<string, BracketTeam> = {};
  for (let pass = 0; pass < 6; pass++) {
    const next: Record<string, BracketTeam> = {};
    for (const round of rounds) {
      for (const m of round.matches) {
        const t = pickWinner(m, byMatchId[m.id], picks);
        if (t) next[m.id] = t;
      }
    }
    winners = next;
    rounds = deriveRounds(base, winners);
  }
  const index = buildMatchIndex(rounds);

  const loserOf = (m: BracketMatch | undefined): BracketTeam | null => {
    const win = m && winners[m.id];
    if (!m || !win || !m.teamA || !m.teamB) return null;
    return win.name === m.teamA.name ? m.teamB : m.teamA;
  };
  let third: BracketMatch | null = null;
  const thirdSlot = index['third-1'];
  if (thirdSlot) {
    third = { ...thirdSlot, teamA: loserOf(index['sf-1']), teamB: loserOf(index['sf-2']) };
    index['third-1'] = third;
    const bronze = pickWinner(third, byMatchId['third-1'], picks);
    if (bronze) winners = { ...winners, 'third-1': bronze };
  }
  return { rounds: rounds.filter((r) => r.id !== 'third'), winners, matchIndex: index, third };
}
