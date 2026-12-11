/**
 * Linhas da tabela de um grupo, juntando a classificação da ESPN com os dados
 * locais (ordem do sorteio e vagas da repescagem). Usado pela página de grupos
 * e pelo bloco da favorita no Início.
 */

import type { Group, Team } from '../types';
import { GROUPS } from '../data/groups';
import { codeForSlug } from '../data/teamCodes';
import type { StandingRow } from '../hooks/useStandings';
import { toSlug } from './slug';

/** Slugs das anfitriãs (selo "Sede"). */
export const HOST_SLUGS: ReadonlySet<string> = new Set(
  GROUPS.flatMap((g) => g.teams.filter((t) => t.isHost).map((t) => toSlug(t.name))),
);

/** Linha zerada de uma seleção (antes do 1º jogo ou sem resposta da ESPN). */
function emptyRow(team: Team): StandingRow {
  const slug = team.isPlaceholder ? null : toSlug(team.name);
  return {
    code: (slug && codeForSlug(slug)) || team.name,
    slug,
    name: team.name,
    flag: team.flag,
    rank: 0,
    points: 0,
    played: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    goalsFor: 0,
    goalsAgainst: 0,
    goalDiff: 0,
    advanced: false,
  };
}

/**
 * Com jogo disputado, a ordem oficial da ESPN (+ vagas ainda abertas da
 * repescagem no fim); antes disso, a ordem do sorteio (groups.ts) — a ordem
 * da ESPN pré-torneio é arbitrária.
 */
export function groupRows(group: Group, espn: StandingRow[] | undefined): { rows: StandingRow[]; started: boolean } {
  const started = Boolean(espn?.some((r) => r.played > 0));
  if (started && espn) {
    const missing = group.teams.filter((t) => t.isPlaceholder).slice(0, Math.max(0, 4 - espn.length));
    return { rows: [...espn, ...missing.map(emptyRow)], started };
  }
  const bySlug = new Map((espn ?? []).filter((r) => r.slug).map((r) => [r.slug as string, r]));
  return {
    rows: group.teams.map((t) => (t.isPlaceholder ? emptyRow(t) : bySlug.get(toSlug(t.name)) ?? emptyRow(t))),
    started: false,
  };
}
