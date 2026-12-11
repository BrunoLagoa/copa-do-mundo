import type { BracketMatch, BracketTeam, Round } from '../types';
import { FIXTURES } from './matches';
import { weekdayDayMonth } from '../utils/dates';

/**
 * Chaveamento da fase eliminatória — 16 seleções (oitavas → final), 16 jogos.
 *
 * Estrutura oficial da FIFA (M49…M64): oitavas 1A×2B, 1C×2D…; quartas
 * W49×W50, W53×W54, W51×W52, W55×W56; semis W57×W58 e W59×W60; 3º lugar entre
 * os perdedores das semis (M63); final M64.
 *
 * A ordem dos jogos em cada rodada é a do quadro: os pares consecutivos
 * alimentam o jogo seguinte (oitavas 1+2 → quartas 1, 3+4 → quartas 2…).
 * Data, horário e cidade vêm de FIXTURES — não há cópia manual aqui.
 *
 * As oitavas começam com placeholders descritivos (1º do Grupo A, 2º do
 * Grupo B…); os times reais chegam pela ESPN (`useKnockoutBracket`) e os
 * vencedores são propagados pelo KnockoutView/BracketView.
 */

/** Placeholder flag para jogos ainda sem equipe definida */
const TBD_FLAG = '🏳️';

const ROUND_LAYOUT: { id: string; label: string; fixtures: string[] }[] = [
  { id: 'ro16', label: 'Oitavas', fixtures: ['M49', 'M50', 'M53', 'M54', 'M51', 'M52', 'M55', 'M56'] },
  { id: 'qf', label: 'Quartas', fixtures: ['M57', 'M58', 'M59', 'M60'] },
  { id: 'sf', label: 'Semifinal', fixtures: ['M61', 'M62'] },
  { id: 'third', label: '3º lugar', fixtures: ['M63'] },
  { id: 'final', label: 'Final', fixtures: ['M64'] },
];

/** Rodada que recebe os vencedores (3º lugar e final não avançam). */
const NEXT_ROUND: Record<string, string> = { ro16: 'qf', qf: 'sf', sf: 'final' };

const FIXTURE_BY_ID = new Map(FIXTURES.map((f) => [f.id, f]));

/**
 * "1º do Grupo A" → { name, seed: "1º A", isPlaceholder }; jogos sem placeholder
 * de grupo → null. É só um RÓTULO de vaga: não é seleção e não pode receber
 * palpite no Simulador.
 */
function seedFor(name: string, placeholder: { kind: 'winner' | 'runner'; group: string } | undefined): BracketTeam | null {
  if (!placeholder) return null;
  const pos = placeholder.kind === 'winner' ? '1º' : '2º';
  return { name, flag: TBD_FLAG, isHost: false, isPlaceholder: true, seed: `${pos} ${placeholder.group}` };
}

export const ROUNDS: Round[] = ROUND_LAYOUT.map((round) => ({
  id: round.id,
  label: round.label,
  matches: round.fixtures.map((fixtureId, i): BracketMatch => {
    const f = FIXTURE_BY_ID.get(fixtureId);
    if (!f) throw new Error(`bracket.ts: fixture ${fixtureId} não existe em matches.ts`);
    const next = NEXT_ROUND[round.id];
    return {
      id: `${round.id}-${i + 1}`,
      teamA: seedFor(f.homeTeam, f.homePlaceholder),
      teamB: seedFor(f.awayTeam, f.awayPlaceholder),
      date: weekdayDayMonth(f.date), // "sáb, 10/7", como no resto do app
      time: f.time ?? '',
      city: f.city,
      next: next
        ? { matchId: `${next}-${Math.floor(i / 2) + 1}`, slot: i % 2 === 0 ? 'teamA' : 'teamB' }
        : null,
    };
  }),
}));

/** Mapeamento fixtureId (M49…M64) → bracketSlotId (ro16-1…final-1). */
export const FIXTURE_TO_BRACKET_ID: Record<string, string> = Object.fromEntries(
  ROUND_LAYOUT.flatMap((round) => round.fixtures.map((fixtureId, i) => [fixtureId, `${round.id}-${i + 1}`])),
);

/** O inverso: bracketSlotId (ro16-1…) → fixtureId (M49…). */
export const BRACKET_ID_TO_FIXTURE: Record<string, string> = Object.fromEntries(
  Object.entries(FIXTURE_TO_BRACKET_ID).map(([fixtureId, slotId]) => [slotId, fixtureId]),
);

/**
 * Rótulo oficial de uma vaga ainda vazia do confronto ("Vencedora do Jogo 49",
 * "Perdedora do Jogo 61"), para a tela não dizer só "A definir".
 */
export function slotSourceLabel(slotId: string, side: 'A' | 'B'): string | null {
  const f = FIXTURES.find((x) => x.id === BRACKET_ID_TO_FIXTURE[slotId]);
  if (!f) return null;
  return side === 'A' ? f.homeTeam : f.awayTeam;
}
