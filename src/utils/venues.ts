/**
 * As sedes da Copa, derivadas só do calendário oficial (FIXTURES): cidade,
 * estádio, jogos, fases e período. Nenhum dado extra (capacidade etc.) sem
 * fonte oficial.
 */

import type { Fixture, MatchPhase } from '../types';
import { FIXTURES } from '../data/matches';
import { toSlug } from './slug';

export interface Venue {
  slug: string;
  city: string;
  stadium: string;
  fixtures: Fixture[];
  firstDate: string;
  lastDate: string;
  /** Fases que a sede recebe, na ordem do torneio. */
  phases: MatchPhase[];
  hasOpening: boolean;
  hasFinal: boolean;
}

const PHASE_ORDER: MatchPhase[] = ['group', 'round-of-16', 'quarter', 'semi', 'third', 'final'];

/** Rótulo curto de cada fase, para listas ("Grupos", "Oitavas"…). */
export const PHASE_SHORT: Record<MatchPhase, string> = {
  group: 'Grupos',
  'round-of-16': 'Oitavas',
  quarter: 'Quartas',
  semi: 'Semifinal',
  third: '3º lugar',
  final: 'Final',
};

export const venueSlugOf = (f: Pick<Fixture, 'city'>) => toSlug(f.city);

const OPENING_ID = [...FIXTURES].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id, undefined, { numeric: true }))[0]?.id;

function build(): Venue[] {
  const map = new Map<string, Fixture[]>();
  for (const f of FIXTURES) {
    const slug = venueSlugOf(f);
    const list = map.get(slug) ?? [];
    list.push(f);
    map.set(slug, list);
  }
  return [...map.entries()]
    .map(([slug, list]) => {
      const fixtures = [...list].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id, undefined, { numeric: true }));
      return {
        slug,
        city: fixtures[0].city,
        stadium: fixtures[0].venue,
        fixtures,
        firstDate: fixtures[0].date,
        lastDate: fixtures[fixtures.length - 1].date,
        phases: PHASE_ORDER.filter((p) => fixtures.some((f) => f.phase === p)),
        hasOpening: fixtures.some((f) => f.id === OPENING_ID),
        hasFinal: fixtures.some((f) => f.phase === 'final'),
      };
    })
    .sort((a, b) => a.city.localeCompare(b.city, 'pt-BR'));
}

export const VENUES: Venue[] = build();

const BY_SLUG = new Map(VENUES.map((v) => [v.slug, v]));

export function venueBySlug(slug: string | undefined): Venue | null {
  return (slug && BY_SLUG.get(slug)) || null;
}

/** Rota da página da sede ("/sedes/rio-de-janeiro"). */
export const venuePath = (v: Pick<Venue, 'slug'>) => `/sedes/${v.slug}`;

/** Seleções que jogam a fase de grupos na sede (sem as vagas a definir). */
export function groupTeamsAt(v: Venue): { slug: string; name: string; flag: string }[] {
  const seen = new Map<string, { slug: string; name: string; flag: string }>();
  for (const f of v.fixtures) {
    if (f.phase !== 'group') continue;
    for (const [slug, name, flag] of [
      [f.homeSlug, f.homeTeam, f.homeFlag],
      [f.awaySlug, f.awayTeam, f.awayFlag],
    ] as const) {
      if (slug !== 'tbd' && !seen.has(slug)) seen.set(slug, { slug, name, flag });
    }
  }
  return [...seen.values()].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}
