/**
 * Caminho até a final de quem termina em 1º ou 2º de um grupo: datas, sedes e
 * a adversária possível de cada fase do mata-mata.
 *
 * Derivado só do chaveamento oficial (FIXTURES + ROUNDS): nenhum dado novo.
 */

import type { Fixture, GroupId, MatchPhase } from '../types';
import { FIXTURES } from '../data/matches';
import { FIXTURE_TO_BRACKET_ID, ROUNDS } from '../data/bracket';

export interface PathStep {
  round: string;
  fixture: Fixture;
  /** Adversária possível, quando dá para dizer (oitavas e quartas): "contra o 2º do Grupo B". */
  opponent: string | null;
}

const ROUND_LABEL: Partial<Record<MatchPhase, string>> = {
  'round-of-16': 'Oitavas',
  quarter: 'Quartas',
  semi: 'Semifinal',
  final: 'Final',
};

const FIXTURE_BY_ID = new Map(FIXTURES.map((f) => [f.id, f]));
const BRACKET_TO_FIXTURE = new Map(Object.entries(FIXTURE_TO_BRACKET_ID).map(([fx, slot]) => [slot, fx]));
const SLOTS = ROUNDS.flatMap((r) => r.matches);
const SLOT_BY_ID = new Map(SLOTS.map((m) => [m.id, m]));

const fixtureOfSlot = (slotId: string) => FIXTURE_BY_ID.get(BRACKET_TO_FIXTURE.get(slotId) ?? '');

/** "1º do Grupo C" → "1º C". */
const shortSeed = (name: string) => name.replace(/ do Grupo /, ' ');

export function pathToFinal(group: GroupId, position: 1 | 2): PathStep[] {
  const kind = position === 1 ? 'winner' : 'runner';
  const isOurs = (p: Fixture['homePlaceholder']) => p?.kind === kind && p.group === group;
  const r16 = FIXTURES.find((f) => f.phase === 'round-of-16' && (isOurs(f.homePlaceholder) || isOurs(f.awayPlaceholder)));
  if (!r16) return [];

  const steps: PathStep[] = [
    { round: ROUND_LABEL[r16.phase] ?? '', fixture: r16, opponent: `contra o ${isOurs(r16.homePlaceholder) ? r16.awayTeam : r16.homeTeam}` },
  ];

  let slotId = FIXTURE_TO_BRACKET_ID[r16.id];
  for (let next = SLOT_BY_ID.get(slotId)?.next; next; next = SLOT_BY_ID.get(slotId)?.next) {
    const fixture = fixtureOfSlot(next.matchId);
    if (!fixture) break;
    let opponent: string | null = null;
    if (fixture.phase === 'quarter') {
      // Quem chega pelo outro lado: o vencedor do outro jogo de oitavas que alimenta estas quartas.
      const sibling = SLOTS.find((m) => m.next?.matchId === next.matchId && m.id !== slotId);
      const sib = sibling ? fixtureOfSlot(sibling.id) : undefined;
      if (sib) opponent = `contra quem vencer ${shortSeed(sib.homeTeam)} × ${shortSeed(sib.awayTeam)}`;
    }
    steps.push({ round: ROUND_LABEL[fixture.phase] ?? '', fixture, opponent });
    slotId = next.matchId;
  }
  return steps;
}

/** Último dia da fase de grupos: depois dele, o caminho real está no chaveamento. */
export const GROUP_STAGE_END = FIXTURES.filter((f) => f.phase === 'group')
  .map((f) => f.date)
  .sort()
  .at(-1) ?? '';
