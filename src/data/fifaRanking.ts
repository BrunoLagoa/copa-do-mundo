/**
 * Ranking FIFA feminino (FIFA/Coca-Cola Women's World Ranking) de 7/dez/2026,
 * lido na tabela completa do site da FIFA em 11/dez/2026. Próxima
 * atualização da FIFA: 8/mar/2027 — troque `date` e os pontos quando sair.
 *
 * Usado só como medida de força nas chances por simulação (`utils/chances.ts`).
 * Inclui as seis candidatas da repescagem (ver `PLAYOFF_CANDIDATES`, em `groups.ts`).
 */

export const FIFA_RANKING_DATE = '2026-12-07';
export const FIFA_RANKING_SOURCE = 'https://inside.fifa.com/fifa-world-ranking/women';

/** Nome em PT-BR (como em `groups.ts`) → posição e pontos. */
export const FIFA_RANKING: Record<string, { rank: number; points: number }> = {
  Espanha: { rank: 1, points: 2120.53 },
  Inglaterra: { rank: 2, points: 2029.92 },
  Alemanha: { rank: 3, points: 2025.08 },
  EUA: { rank: 4, points: 2005.84 },
  Japão: { rank: 5, points: 1994.49 },
  França: { rank: 6, points: 1982.7 },
  Brasil: { rank: 7, points: 1971.41 },
  Canadá: { rank: 8, points: 1933.96 },
  Holanda: { rank: 9, points: 1927.08 },
  Suécia: { rank: 10, points: 1920.73 },
  Dinamarca: { rank: 11, points: 1920.33 },
  'Coreia do Norte': { rank: 12, points: 1916.52 },
  Noruega: { rank: 13, points: 1897.4 },
  Itália: { rank: 14, points: 1892.8 },
  Austrália: { rank: 15, points: 1831.39 },
  Islândia: { rank: 16, points: 1827.04 },
  Irlanda: { rank: 17, points: 1796.14 },
  China: { rank: 19, points: 1785.81 },
  'Coreia do Sul': { rank: 20, points: 1784.72 },
  Colômbia: { rank: 22, points: 1780.26 },
  Áustria: { rank: 23, points: 1759.12 },
  México: { rank: 28, points: 1709.17 },
  Argentina: { rank: 29, points: 1698.83 },
  'Nova Zelândia': { rank: 33, points: 1651.87 },
  Jamaica: { rank: 35, points: 1611.04 },
  Filipinas: { rank: 39, points: 1556.45 },
  Venezuela: { rank: 42, points: 1515.27 },
  Haiti: { rank: 45, points: 1503.69 },
  'África do Sul': { rank: 49, points: 1485.9 },
  Gana: { rank: 55, points: 1449.07 },
  Camarões: { rank: 60, points: 1434.63 },
  Marrocos: { rank: 65, points: 1393.9 },
  Argélia: { rank: 73, points: 1349.19 },
  'El Salvador': { rank: 77, points: 1304.65 },
  Malawi: { rank: 99, points: 1198.47 },
};
