/** Placar ao vivo no título da aba e siglas curtas das seleções. */

import { codeForSlug } from '../data/teamCodes';

/** Sigla da seleção ("BRA"); vaga ainda sem seleção usa o começo do nome. */
export function teamShort(slug: string, name: string): string {
  return (slug !== 'tbd' && codeForSlug(slug)) || name.slice(0, 3).toUpperCase();
}

/** "BRA 1×0 NZL · " para a frente do título da aba; vazio sem jogo. */
export function liveTitlePrefix(
  m: { fixture: { homeSlug: string; homeTeam: string; awaySlug: string; awayTeam: string }; home: number | null; away: number | null } | undefined,
): string {
  if (!m) return '';
  const f = m.fixture;
  return `${teamShort(f.homeSlug, f.homeTeam)} ${m.home ?? 0}×${m.away ?? 0} ${teamShort(f.awaySlug, f.awayTeam)} · `;
}
