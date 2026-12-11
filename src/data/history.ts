/**
 * História da Copa do Mundo Feminina (1991–2023): finais, pódio, Chuteira de
 * Ouro e a campanha do Brasil em cada edição.
 *
 * Fonte: Wikipédia em inglês, conferida em 11/dez/2026 (páginas em
 * HISTORY_SOURCES). Nada aqui é estimado. Quando a FIFA desempata a artilharia
 * (assistências e minutos), isso vai em `bootNote`, sem dizer qual critério
 * decidiu, porque as fontes não dizem.
 */

export interface Side {
  name: string;
  flag: string;
}

export interface WorldCupEdition {
  year: number;
  hosts: Side[];
  teams: number;
  champion: Side;
  runnerUp: Side;
  /** Placar da final do ponto de vista da campeã. */
  finalScore: string;
  /** "na prorrogação", "3–1 nos pênaltis"… */
  finalNote?: string;
  third: Side;
  fourth: Side;
  /** Placar da disputa do 3º lugar do ponto de vista da 3ª colocada. */
  thirdScore: string;
  thirdNote?: string;
  /** Chuteira de Ouro (Sapato de Ouro até 2007); duas em 1999. */
  goldenBoot: { player: string; team: Side }[];
  goldenBootGoals: number;
  bootNote?: string;
}

const US: Side = { name: 'EUA', flag: '🇺🇸' };
const NOR: Side = { name: 'Noruega', flag: '🇳🇴' };
const CHN: Side = { name: 'China', flag: '🇨🇳' };
const SWE: Side = { name: 'Suécia', flag: '🇸🇪' };
const GER: Side = { name: 'Alemanha', flag: '🇩🇪' };
const BRA: Side = { name: 'Brasil', flag: '🇧🇷' };
const JPN: Side = { name: 'Japão', flag: '🇯🇵' };
const ESP: Side = { name: 'Espanha', flag: '🇪🇸' };
const ENG: Side = { name: 'Inglaterra', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿' };
const NED: Side = { name: 'Holanda', flag: '🇳🇱' };
const CAN: Side = { name: 'Canadá', flag: '🇨🇦' };
const FRA: Side = { name: 'França', flag: '🇫🇷' };
const AUS: Side = { name: 'Austrália', flag: '🇦🇺' };
const NZL: Side = { name: 'Nova Zelândia', flag: '🇳🇿' };
const NGA: Side = { name: 'Nigéria', flag: '🇳🇬' };

export const EDITIONS: WorldCupEdition[] = [
  {
    year: 1991, hosts: [CHN], teams: 12,
    champion: US, runnerUp: NOR, finalScore: '2–1',
    third: SWE, fourth: GER, thirdScore: '4–0',
    goldenBoot: [{ player: 'Michelle Akers', team: US }], goldenBootGoals: 10,
  },
  {
    year: 1995, hosts: [SWE], teams: 12,
    champion: NOR, runnerUp: GER, finalScore: '2–0',
    third: US, fourth: CHN, thirdScore: '2–0',
    goldenBoot: [{ player: 'Ann Kristin Aarønes', team: NOR }], goldenBootGoals: 6,
  },
  {
    year: 1999, hosts: [US], teams: 16,
    champion: US, runnerUp: CHN, finalScore: '0–0', finalNote: 'na prorrogação; 5–4 nos pênaltis',
    third: BRA, fourth: NOR, thirdScore: '0–0', thirdNote: '5–4 nos pênaltis',
    goldenBoot: [{ player: 'Sun Wen', team: CHN }, { player: 'Sissi', team: BRA }], goldenBootGoals: 7,
    bootNote: 'Chuteira dividida entre as duas.',
  },
  {
    year: 2003, hosts: [US], teams: 16,
    champion: GER, runnerUp: SWE, finalScore: '2–1', finalNote: 'na prorrogação',
    third: US, fourth: CAN, thirdScore: '3–1',
    goldenBoot: [{ player: 'Birgit Prinz', team: GER }], goldenBootGoals: 7,
  },
  {
    year: 2007, hosts: [CHN], teams: 16,
    champion: GER, runnerUp: BRA, finalScore: '2–0',
    third: US, fourth: NOR, thirdScore: '4–1',
    goldenBoot: [{ player: 'Marta', team: BRA }], goldenBootGoals: 7,
  },
  {
    year: 2011, hosts: [GER], teams: 16,
    champion: JPN, runnerUp: US, finalScore: '2–2', finalNote: 'na prorrogação; 3–1 nos pênaltis',
    third: SWE, fourth: FRA, thirdScore: '2–1',
    goldenBoot: [{ player: 'Homare Sawa', team: JPN }], goldenBootGoals: 5,
  },
  {
    year: 2015, hosts: [CAN], teams: 24,
    champion: US, runnerUp: JPN, finalScore: '5–2',
    third: ENG, fourth: GER, thirdScore: '1–0', thirdNote: 'na prorrogação',
    goldenBoot: [{ player: 'Célia Šašić', team: GER }], goldenBootGoals: 6,
    bootNote: 'Empatou em gols com Carli Lloyd (EUA), atrás no desempate da FIFA.',
  },
  {
    year: 2019, hosts: [FRA], teams: 24,
    champion: US, runnerUp: NED, finalScore: '2–0',
    third: SWE, fourth: ENG, thirdScore: '2–1',
    goldenBoot: [{ player: 'Megan Rapinoe', team: US }], goldenBootGoals: 6,
    bootNote: 'Empatou em gols com Alex Morgan (EUA) e Ellen White (Inglaterra), atrás no desempate da FIFA.',
  },
  {
    year: 2023, hosts: [AUS, NZL], teams: 32,
    champion: ESP, runnerUp: ENG, finalScore: '1–0',
    third: SWE, fourth: AUS, thirdScore: '2–0',
    goldenBoot: [{ player: 'Hinata Miyazawa', team: JPN }], goldenBootGoals: 5,
  },
];

/** As sete seleções que jogaram todas as nove edições (1991–2023). */
export const EVERY_EDITION: Side[] = [BRA, GER, JPN, NGA, NOR, SWE, US];

export type BrazilResult = 'Fase de grupos' | 'Oitavas de final' | 'Quartas de final' | '3º lugar' | 'Vice-campeã';

export interface BrazilEdition {
  year: number;
  result: BrazilResult;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
}

export const BRAZIL_EDITIONS: BrazilEdition[] = [
  { year: 1991, result: 'Fase de grupos', played: 3, won: 1, drawn: 0, lost: 2, goalsFor: 1, goalsAgainst: 7 },
  { year: 1995, result: 'Fase de grupos', played: 3, won: 1, drawn: 0, lost: 2, goalsFor: 3, goalsAgainst: 8 },
  { year: 1999, result: '3º lugar', played: 6, won: 3, drawn: 2, lost: 1, goalsFor: 16, goalsAgainst: 9 },
  { year: 2003, result: 'Quartas de final', played: 4, won: 2, drawn: 1, lost: 1, goalsFor: 9, goalsAgainst: 4 },
  { year: 2007, result: 'Vice-campeã', played: 6, won: 5, drawn: 0, lost: 1, goalsFor: 17, goalsAgainst: 4 },
  { year: 2011, result: 'Quartas de final', played: 4, won: 3, drawn: 1, lost: 0, goalsFor: 9, goalsAgainst: 2 },
  { year: 2015, result: 'Oitavas de final', played: 4, won: 3, drawn: 0, lost: 1, goalsFor: 4, goalsAgainst: 1 },
  { year: 2019, result: 'Oitavas de final', played: 4, won: 2, drawn: 0, lost: 2, goalsFor: 7, goalsAgainst: 5 },
  { year: 2023, result: 'Fase de grupos', played: 3, won: 1, drawn: 1, lost: 1, goalsFor: 5, goalsAgainst: 2 },
];

/** Destaques do Brasil, cada um com a frase da fonte conferida. */
export const BRAZIL_FACTS: { title: string; text: string }[] = [
  { title: 'Vice em 2007', text: 'A melhor campanha do Brasil: perdeu a final para a Alemanha, por 2–0, na China.' },
  { title: 'Marta, 17 gols', text: 'Maior artilheira da história das Copas do Mundo, entre homens e mulheres. Jogou seis Copas, de 2003 a 2023.' },
  { title: 'Formiga, 7 Copas', text: 'Recorde de participações em Copas do Mundo, entre homens e mulheres: de 1995 a 2019.' },
  { title: 'Duas artilheiras', text: 'Sissi dividiu a Chuteira de Ouro em 1999 e Marta foi a artilheira de 2007, com 7 gols cada.' },
  { title: 'Presente em todas', text: 'O Brasil é uma das sete seleções que jogaram as nove Copas, de 1991 a 2023.' },
];

export const HISTORY_SOURCES: { label: string; url: string }[] = [
  { label: 'Copa do Mundo Feminina (resultados)', url: 'https://en.wikipedia.org/wiki/FIFA_Women%27s_World_Cup' },
  { label: 'Prêmios da Copa (Chuteira de Ouro)', url: 'https://en.wikipedia.org/wiki/FIFA_Women%27s_World_Cup_awards' },
  { label: 'Recordes e estatísticas', url: 'https://en.wikipedia.org/wiki/FIFA_Women%27s_World_Cup_records_and_statistics' },
  { label: 'Seleção brasileira feminina', url: 'https://en.wikipedia.org/wiki/Brazil_women%27s_national_football_team' },
  { label: 'Marta', url: 'https://en.wikipedia.org/wiki/Marta_(footballer)' },
  { label: 'Formiga', url: 'https://en.wikipedia.org/wiki/Formiga_(footballer,_born_1978)' },
  { label: 'Copa do Mundo Feminina de 2027', url: 'https://en.wikipedia.org/wiki/2027_FIFA_Women%27s_World_Cup' },
];

/** Títulos por seleção, derivados das finais (maior campeã primeiro). */
export function titlesByTeam(): { team: Side; years: number[] }[] {
  const map = new Map<string, { team: Side; years: number[] }>();
  for (const e of EDITIONS) {
    const entry = map.get(e.champion.name) ?? { team: e.champion, years: [] };
    entry.years.push(e.year);
    map.set(e.champion.name, entry);
  }
  return [...map.values()].sort((a, b) => b.years.length - a.years.length || a.years[0] - b.years[0]);
}
