/**
 * Mapa código FIFA (3 letras) → ID numérico da seleção FEMININA na ESPN
 * (liga `fifa.wwc`). Os IDs das seleções femininas são diferentes dos das
 * masculinas (ex.: Brasil = 2752, não 205).
 *
 * Capturado de `/apis/site/v2/sports/soccer/fifa.wwc/teams` em 11/dez/2026
 * (29 seleções; as 3 vagas da repescagem aparecem como "TBD" até a definição).
 * Combinado com `codeForSlug` resolve slug PT-BR → ID ESPN sem fetch extra,
 * alimentando `useTeamProfile`, `useTeamLineup` e `useTeamStats`.
 */

import { codeForSlug } from './teamCodes';

export const ESPN_ID_BY_CODE: Record<string, string> = {
  ALG: '21302', ARG: '2750', AUS: '2751', BRA: '2752', CAN: '2753',
  CHN: '2754', CMR: '13310', COL: '11337', DEN: '2896', ENG: '5159',
  ESP: '17640', FRA: '2755', GER: '2756', IRL: '4178', ISL: '3683',
  ITA: '2792', JAM: '2893', JPN: '2758', KOR: '17639', MAR: '18221',
  MEX: '2812', MWI: '22060', NED: '7151', NOR: '2762', NZL: '4153',
  PHI: '21546', PRK: '2759', SWE: '2764', USA: '2765',
};

/** slug PT-BR (ex. "eua") → ID ESPN (ex. "2765"). */
export function espnIdForSlug(slug: string): string | null {
  const code = codeForSlug(slug);
  return code ? ESPN_ID_BY_CODE[code] ?? null : null;
}
