/**
 * Mapa slug → código FIFA de 3 letras das 29 seleções já classificadas para a
 * Copa do Mundo Feminina 2027 (as 3 vagas da repescagem entram quando definidas).
 *
 * Usado para casar times vindos da ESPN (que identifica seleções pela sigla em
 * `team.abbreviation`, não pelo nosso slug PT-BR) com os dados locais: nome,
 * bandeira e link /team/:slug. Sigla sem correspondência → o app cai no nome da
 * própria ESPN, sem quebrar.
 */

/** slug (homeSlug/awaySlug em FIXTURES) → código FIFA de 3 letras. */
export const TEAM_CODE_BY_SLUG: Record<string, string> = {
  alemanha: 'GER',
  argelia: 'ALG',
  argentina: 'ARG',
  australia: 'AUS',
  brasil: 'BRA',
  camaroes: 'CMR',
  canada: 'CAN',
  china: 'CHN',
  colombia: 'COL',
  'coreia-do-norte': 'PRK',
  'coreia-do-sul': 'KOR',
  dinamarca: 'DEN',
  espanha: 'ESP',
  eua: 'USA',
  filipinas: 'PHI',
  franca: 'FRA',
  holanda: 'NED',
  inglaterra: 'ENG',
  irlanda: 'IRL',
  islandia: 'ISL',
  italia: 'ITA',
  jamaica: 'JAM',
  japao: 'JPN',
  malawi: 'MWI',
  marrocos: 'MAR',
  mexico: 'MEX',
  noruega: 'NOR',
  'nova-zelandia': 'NZL',
  suecia: 'SWE',
};

export function codeForSlug(slug: string): string | null {
  return TEAM_CODE_BY_SLUG[slug] ?? null;
}

/** Confederação de cada seleção da Copa Feminina 2027, indexada pelo código FIFA. */
export const CONFEDERATION_BY_CODE: Record<string, string> = {
  // CONMEBOL
  ARG: 'CONMEBOL', BRA: 'CONMEBOL', COL: 'CONMEBOL',
  // CONCACAF
  CAN: 'CONCACAF', JAM: 'CONCACAF', MEX: 'CONCACAF', USA: 'CONCACAF',
  // UEFA
  DEN: 'UEFA', ENG: 'UEFA', ESP: 'UEFA', FRA: 'UEFA', GER: 'UEFA', IRL: 'UEFA',
  ISL: 'UEFA', ITA: 'UEFA', NED: 'UEFA', NOR: 'UEFA', SWE: 'UEFA',
  // CAF
  ALG: 'CAF', CMR: 'CAF', MAR: 'CAF', MWI: 'CAF',
  // AFC
  AUS: 'AFC', CHN: 'AFC', JPN: 'AFC', KOR: 'AFC', PHI: 'AFC', PRK: 'AFC',
  // OFC
  NZL: 'OFC',
};

/** Confederação a partir do slug PT-BR (ex. "malawi" → "CAF"). */
export function confederationForSlug(slug: string): string | null {
  const code = codeForSlug(slug);
  return code ? CONFEDERATION_BY_CODE[code] ?? null : null;
}

/** Mapa reverso código FIFA → slug (para casar times vindos da ESPN). */
export const SLUG_BY_TEAM_CODE: Record<string, string> = Object.fromEntries(
  Object.entries(TEAM_CODE_BY_SLUG).map(([slug, code]) => [code, slug]),
);

export function slugForCode(code: string): string | null {
  return SLUG_BY_TEAM_CODE[code] ?? null;
}
