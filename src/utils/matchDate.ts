import { FIXTURES } from '../data/matches';
import { TOURNAMENT, todayBRT } from '../data/tournament';
import type { Fixture, GroupId, MatchPhase } from '../types';
import { dayMonthName } from './dates';

/** Texto exibido quando a FIFA ainda não divulgou o horário do jogo. */
export const TIME_TBD_LABEL = 'A definir';

/**
 * ISO "2027-06-24" + "HH:MM" BRT → Date em horário local do browser.
 * Sem horário divulgado (`time: null`), usa 00:00 BRT do dia — serve só para
 * ordenar e comparar datas; para exibir, use `fixtureTimeLabel`.
 */
export function parseFixtureDateTime(f: Fixture): Date {
  // BRT (UTC-3) → soma 3h para obter UTC, depois Date aplica offset local.
  const [y, m, d] = f.date.split('-').map(Number);
  const [hh, mm] = (f.time ?? '00:00').split(':').map(Number);
  return new Date(Date.UTC(y, m - 1, d, hh + 3, mm));
}

/** "16:00" ou "A definir" quando o horário ainda não saiu. */
export function fixtureTimeLabel(f: Pick<Fixture, 'time'>): string {
  return f.time ?? TIME_TBD_LABEL;
}

/** Dia no fuso BRT (UTC-3), ex. "2027-06-24" — fronteira de dia estável em
 *  qualquer fuso do browser (sem isso, "hoje" erra fora do horário de Brasília). */
function brtDay(d: Date): string {
  return new Date(d.getTime() - 3 * 3600_000).toISOString().slice(0, 10);
}

export function isDateToday(d: Date): boolean {
  return brtDay(d) === brtDay(new Date());
}

export function isDateFuture(d: Date): boolean {
  return d.getTime() > Date.now();
}

export function isDatePast(d: Date): boolean {
  return d.getTime() < Date.now();
}

export function isFixtureToday(f: Fixture): boolean {
  return isDateToday(parseFixtureDateTime(f));
}

/** Ainda vai acontecer. Sem horário divulgado, o jogo conta como futuro até o fim do dia. */
export function isFixtureFuture(f: Fixture): boolean {
  if (!f.time) return f.date >= todayBRT();
  return isDateFuture(parseFixtureDateTime(f));
}

/** Já aconteceu. Sem horário divulgado, só depois que o dia do jogo termina. */
export function isFixturePast(f: Fixture): boolean {
  if (!f.time) return f.date < todayBRT();
  return isDatePast(parseFixtureDateTime(f));
}

// ─── Lookups ────────────────────────────────────────────────────────────────

/** Número oficial do jogo ("M49" → 49). */
export function matchNumber(f: Pick<Fixture, 'id'>): number {
  return Number(f.id.slice(1));
}

/** Rota da página do jogo ("M1" → "/jogo/1"). */
export function matchPath(f: Pick<Fixture, 'id'>): string {
  return `/jogo/${matchNumber(f)}`;
}

const BY_NUMBER = new Map(FIXTURES.map((f) => [matchNumber(f), f]));

/** Jogo pelo número oficial (1–64), ou null. */
export function fixtureByNumber(n: number): Fixture | null {
  return BY_NUMBER.get(n) ?? null;
}

/** "Grupo A · Rodada 1" ou "Oitavas de final". */
export function matchStageLabel(f: Fixture): string {
  if (f.phase === 'group') return `Grupo ${f.group} · Rodada ${f.matchday}`;
  const labels: Partial<Record<MatchPhase, string>> = {
    'round-of-16': 'Oitavas de final',
    quarter: 'Quartas de final',
    semi: 'Semifinal',
    third: 'Disputa do 3º lugar',
    final: 'Final',
  };
  return labels[f.phase] ?? '';
}

export function getTeamMatches(slug: string): Fixture[] {
  return FIXTURES.filter((f) => f.homeSlug === slug || f.awaySlug === slug).sort(
    (a, b) => parseFixtureDateTime(a).getTime() - parseFixtureDateTime(b).getTime(),
  );
}

export function getGroupMatches(group: GroupId): Fixture[] {
  return FIXTURES.filter((f) => f.group === group && f.phase === 'group').sort(
    (a, b) => parseFixtureDateTime(a).getTime() - parseFixtureDateTime(b).getTime(),
  );
}

export function getNextTeamMatch(slug: string): Fixture | null {
  return getTeamMatches(slug).find(isFixtureFuture) ?? null;
}

/** A grande final (M64). */
export function getFinalFixture(): Fixture | null {
  return FIXTURES.find((f) => f.phase === 'final') ?? null;
}

/** O jogo de abertura (M1) — primeiro jogo do calendário. */
export function getOpeningFixture(): Fixture | null {
  return FIXTURES.find((f) => f.id === 'M1') ?? null;
}

// ─── Agrupamentos ───────────────────────────────────────────────────────────

export function getFixturesByDate(): { date: string; fixtures: Fixture[] }[] {
  const map = new Map<string, Fixture[]>();
  for (const f of FIXTURES) {
    const list = map.get(f.date) ?? [];
    list.push(f);
    map.set(f.date, list);
  }
  return Array.from(map.entries())
    .map(([date, fixtures]) => ({
      date,
      fixtures: fixtures.sort(
        (a, b) => parseFixtureDateTime(a).getTime() - parseFixtureDateTime(b).getTime(),
      ),
    }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export interface PhaseGroup {
  phase: MatchPhase;
  label: string;
  fixtures: Fixture[];
}

export function getFixturesByPhase(): PhaseGroup[] {
  const labels: Record<MatchPhase, string> = {
    group: 'Fase de Grupos',
    'round-of-16': 'Oitavas de final',
    quarter: 'Quartas de final',
    semi: 'Semifinais',
    third: 'Disputa de 3º lugar',
    final: 'Final',
  };
  const order: MatchPhase[] = [
    'group',
    'round-of-16',
    'quarter',
    'semi',
    'third',
    'final',
  ];
  return order
    .map((phase) => ({
      phase,
      label: labels[phase],
      fixtures: FIXTURES.filter((f) => f.phase === phase).sort(
        (a, b) => parseFixtureDateTime(a).getTime() - parseFixtureDateTime(b).getTime(),
      ),
    }))
    .filter((g) => g.fixtures.length > 0);
}

// ─── MatchEntry (compat legada usada por GamesView existente) ───────────────

export type MatchStatus = 'past' | 'today' | 'future';

/** Retorna o status de um jogo baseado na data+hora BRT vs agora. */
export function getMatchStatus(parsedDate: Date): MatchStatus {
  if (isDateToday(parsedDate)) return 'today';
  if (parsedDate.getTime() < Date.now()) return 'past';
  return 'future';
}

export interface MatchEntry {
  key: string;
  date: string; // ex: "12 Jun"
  round: string;
  homeSlug: string;
  homeTeam: string;
  homeFlag: string;
  awaySlug: string;
  awayTeam: string;
  awayFlag: string;
  city: string;
  venue: string;
  score: string | null;
  result: 'V' | 'E' | 'D' | null;
  parsedDate: Date;
  time: string | null;   // "HH:MM" BRT — null enquanto não divulgado
  fullDate: string;      // ISO "2027-06-24"
  phase: MatchPhase;
  group?: GroupId;       // apenas group
  country: string;
  isPlaceholder: boolean;
  homeScore?: number;    // placar fixo (presente apenas em jogos passados com score no matches.ts)
  awayScore?: number;
  status: MatchStatus;
}


export function formatShortDate(iso: string): string {
  return dayMonthName(iso);
}

function phaseLabel(f: Fixture): string {
  if (f.phase === 'group') {
    return `Grupo ${f.group} — Rodada ${f.matchday}`;
  }
  const labels: Partial<Record<MatchPhase, string>> = {
    'round-of-16': 'Oitavas',
    quarter: 'Quartas',
    semi: 'Semifinal',
    third: '3º lugar',
    final: 'Final',
  };
  return labels[f.phase] ?? '';
}

export function buildMatchList(): MatchEntry[] {
  return FIXTURES.map((f): MatchEntry => {
    const isPlaceholder = f.homeSlug === 'tbd' || f.awaySlug === 'tbd';
    const parsedDate = parseFixtureDateTime(f);
    return {
      key: f.id,
      date: formatShortDate(f.date),
      round: phaseLabel(f),
      homeSlug: f.homeSlug,
      homeTeam: f.homeTeam,
      homeFlag: f.homeFlag,
      awaySlug: f.awaySlug,
      awayTeam: f.awayTeam,
      awayFlag: f.awayFlag,
      city: f.city,
      venue: f.venue,
      score: null,
      result: null,
      parsedDate,
      time: f.time,
      fullDate: f.date,
      phase: f.phase,
      group: f.group,
      country: TOURNAMENT.host.name,
      isPlaceholder,
      homeScore: f.homeScore,
      awayScore: f.awayScore,
      status: getMatchStatus(parsedDate),
    };
  }).sort((a, b) => a.parsedDate.getTime() - b.parsedDate.getTime());
}
