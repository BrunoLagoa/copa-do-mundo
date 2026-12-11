/**
 * Simulador da Copa — lógica pura (sem React), coberta por `simulator.test.ts`.
 *
 * Fase de grupos: palpite de placar por jogo ou ordem direta do grupo (1º ao
 * 4º). Resultados reais já encerrados entram travados (o chamador os passa em
 * `real`). Os 1º e 2º de cada grupo vão para as oitavas pelo chaveamento
 * oficial (`homePlaceholder`/`awayPlaceholder` dos jogos M49–M56).
 *
 * Desempate: o regulamento da Copa de 2027 ainda não saiu. Usamos os critérios
 * da Copa Feminina de 2023 — pontos, saldo, gols; depois, entre as empatadas,
 * pontos, saldo e gols nos jogos entre elas. Fair play (cartões) e sorteio não
 * existem num palpite: o empate que sobra, a pessoa resolve (`ties`).
 */

import type { BracketTeam, GroupId, Placeholder, Round } from '../types';
import { GROUPS } from '../data/groups';
import { FIXTURES } from '../data/matches';
import { FIXTURE_TO_BRACKET_ID, ROUNDS } from '../data/bracket';
import { TOURNAMENT } from '../data/tournament';

export const GROUP_IDS = GROUPS.map((g) => g.id as GroupId);

/** Maior placar aceito por time num palpite. */
export const MAX_GOALS = 20;

// ─── Dados ───────────────────────────────────────────────────────────────────

/** Jogo da fase de grupos, com as seleções pelo índice no grupo (0–3, ordem do sorteio). */
export interface GroupMatch {
  id: string;
  group: GroupId;
  home: number;
  away: number;
  date: string;
}

export const GROUP_MATCHES: GroupMatch[] = FIXTURES.filter((f) => f.phase === 'group').map((f) => {
  const g = GROUPS.find((x) => x.id === f.group);
  const home = g?.teams.findIndex((t) => t.name === f.homeTeam) ?? -1;
  const away = g?.teams.findIndex((t) => t.name === f.awayTeam) ?? -1;
  if (!g || home < 0 || away < 0) throw new Error(`simulator.ts: ${f.id} não casa com groups.ts`);
  return { id: f.id, group: g.id as GroupId, home, away, date: f.date };
});

/** As 32 vagas na ordem dos grupos: índice global = grupo × 4 + posição no sorteio. */
const ALL_TEAMS = GROUPS.flatMap((g) => g.teams);
const TEAM_INDEX = new Map(ALL_TEAMS.map((t, i) => [t.name, i]));
const groupOffset = (g: GroupId) => GROUP_IDS.indexOf(g) * 4;

/** Todos os confrontos do mata-mata (oitavas → final, mais o 3º lugar), na ordem do quadro. */
const SLOT_IDS = ROUNDS.flatMap((r) => r.matches.map((m) => m.id));

// ─── Estado ──────────────────────────────────────────────────────────────────

export type Score = [number | null, number | null];
export type Result = [number, number];

export interface SimState {
  /** Palpites de placar (M1…M48). */
  scores: Record<string, Score>;
  /** Grupos no modo "ordem": índices do 1º ao 4º. */
  orders: Partial<Record<GroupId, number[]>>;
  /** Desempate escolhido pela pessoa: ordem de preferência dos índices do grupo. */
  ties: Partial<Record<GroupId, number[]>>;
  /** Mata-mata: confronto → nome da seleção escolhida. */
  picks: Record<string, string>;
}

export const EMPTY_SIM: SimState = { scores: {}, orders: {}, ties: {}, picks: {} };

const isPermutation = (a: unknown): a is number[] =>
  Array.isArray(a) && a.length === 4 && [0, 1, 2, 3].every((i) => a.includes(i));

// ─── Tabela e desempate ─────────────────────────────────────────────────────

export interface TableRow {
  team: number;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  gd: number;
  pts: number;
}

export interface GroupTable {
  group: GroupId;
  /** Linhas na ordem final (com o desempate escolhido, se houver). */
  rows: TableRow[];
  /** Jogos com placar (palpite ou real). */
  played: number;
  /** Os 6 jogos têm placar, ou o grupo está no modo "ordem". */
  complete: boolean;
  byOrder: boolean;
  /** Seleções que nenhum critério separa (com ou sem escolha da pessoa). */
  ties: number[][];
  /** Há empate sem escolha que muda quem avança ou em que posição (1º/2º). */
  needsChoice: boolean;
}

interface Played {
  home: number;
  away: number;
  score: Result;
}

function tally(teams: number[], games: Played[]): Map<number, TableRow> {
  const rows = new Map<number, TableRow>(
    teams.map((team) => [team, { team, played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, gd: 0, pts: 0 }]),
  );
  for (const { home, away, score } of games) {
    const h = rows.get(home);
    const a = rows.get(away);
    if (!h || !a) continue;
    const [hg, ag] = score;
    h.played++;
    a.played++;
    h.gf += hg;
    h.ga += ag;
    a.gf += ag;
    a.ga += hg;
    if (hg > ag) {
      h.won++;
      h.pts += 3;
      a.lost++;
    } else if (hg < ag) {
      a.won++;
      a.pts += 3;
      h.lost++;
    } else {
      h.drawn++;
      a.drawn++;
      h.pts++;
      a.pts++;
    }
  }
  for (const r of rows.values()) r.gd = r.gf - r.ga;
  return rows;
}

const cmp = (x: TableRow, y: TableRow) => y.pts - x.pts || y.gd - x.gd || y.gf - x.gf;

/** Fatia uma lista ordenada em blocos de itens iguais segundo `same`. */
function clusters<T>(sorted: T[], same: (a: T, b: T) => boolean): T[][] {
  const out: T[][] = [];
  for (const item of sorted) {
    const last = out.at(-1);
    if (last && same(last[0], item)) last.push(item);
    else out.push([item]);
  }
  return out;
}

/**
 * Ordena as 4 seleções de um grupo a partir dos jogos com placar.
 * Critérios: pontos, saldo, gols (todos os jogos); depois pontos, saldo e gols
 * nos jogos entre as empatadas; o que sobra fica na ordem `manual` (ou do sorteio).
 */
export function rankGroup(games: Played[], manual?: number[]): { rows: TableRow[]; ties: number[][] } {
  const overall = tally([0, 1, 2, 3], games);
  const sorted = [...overall.values()].sort((a, b) => cmp(a, b) || a.team - b.team);
  const ordered: TableRow[] = [];
  const ties: number[][] = [];
  const pref = (t: number) => (manual ? manual.indexOf(t) : t);

  for (const block of clusters(sorted, (a, b) => cmp(a, b) === 0)) {
    if (block.length === 1) {
      ordered.push(block[0]);
      continue;
    }
    // Confronto direto: só os jogos entre as seleções empatadas.
    const ids = block.map((r) => r.team);
    const h2h = tally(ids, games.filter((g) => ids.includes(g.home) && ids.includes(g.away)));
    const inner = [...h2h.values()].sort((a, b) => cmp(a, b) || a.team - b.team);
    for (const sub of clusters(inner, (a, b) => cmp(a, b) === 0)) {
      if (sub.length > 1) ties.push(sub.map((r) => r.team));
      for (const r of [...sub].sort((a, b) => pref(a.team) - pref(b.team))) ordered.push(overall.get(r.team)!);
    }
  }
  return { rows: ordered, ties };
}

/** Placares valendo: o real (travado) tem prioridade sobre o palpite. */
function gamesOf(group: GroupId, scores: SimState['scores'], real: Record<string, Result>): Played[] {
  const out: Played[] = [];
  for (const m of GROUP_MATCHES) {
    if (m.group !== group) continue;
    const s = real[m.id] ?? scores[m.id];
    if (s && s[0] != null && s[1] != null) out.push({ home: m.home, away: m.away, score: [s[0], s[1]] });
  }
  return out;
}

export function groupTable(group: GroupId, sim: SimState, real: Record<string, Result> = {}): GroupTable {
  const order = sim.orders[group];
  const games = gamesOf(group, sim.scores, real);
  const matches = GROUP_MATCHES.filter((m) => m.group === group);
  const total = matches.length;
  // Com resultado real no grupo, a realidade manda: a ordem manual deixa de valer.
  const hasReal = matches.some((m) => real[m.id]);

  if (order && isPermutation(order) && !hasReal) {
    const stats = tally([0, 1, 2, 3], games);
    return {
      group,
      rows: order.map((t) => stats.get(t)!),
      played: games.length,
      complete: true,
      byOrder: true,
      ties: [],
      needsChoice: false,
    };
  }

  const manual = sim.ties[group];
  const { rows, ties } = rankGroup(games, manual && isPermutation(manual) ? manual : undefined);
  const complete = games.length === total;
  // Só importa o empate que toca o 1º ou o 2º lugar (seed das oitavas ou vaga).
  const position = (t: number) => rows.findIndex((r) => r.team === t);
  const needsChoice =
    complete && !manual && ties.some((cluster) => Math.min(...cluster.map(position)) <= 1);
  return { group, rows, played: games.length, complete, byOrder: false, ties, needsChoice };
}

export function allTables(sim: SimState, real: Record<string, Result> = {}): GroupTable[] {
  return GROUP_IDS.map((g) => groupTable(g, sim, real));
}

/** O grupo já tem 1º e 2º definidos (completo e sem empate pendente). */
export const isDecided = (t: GroupTable) => t.complete && !t.needsChoice;

// ─── Oitavas a partir dos grupos ────────────────────────────────────────────

const R16_SEEDS: { slot: string; a: Placeholder; b: Placeholder }[] = FIXTURES.filter(
  (f) => f.phase === 'round-of-16' && f.homePlaceholder && f.awayPlaceholder,
).map((f) => ({ slot: FIXTURE_TO_BRACKET_ID[f.id], a: f.homePlaceholder!, b: f.awayPlaceholder! }));

/** Seleção (como BracketTeam) que ocupa uma vaga "1º/2º do Grupo X", se o grupo já decidiu. */
function qualifier(p: Placeholder, tables: Record<string, GroupTable>): BracketTeam | null {
  const t = tables[p.group];
  if (!t || !isDecided(t)) return null;
  const pos = p.kind === 'winner' ? 0 : 1;
  const team = GROUPS[GROUP_IDS.indexOf(p.group)].teams[t.rows[pos].team];
  // Vaga da repescagem que avança no palpite: entra como participante (pode receber palpite).
  return { name: team.name, flag: team.flag, isHost: team.isHost, seed: `${pos + 1}º ${p.group}` };
}

/** Quadro com as oitavas preenchidas pelos grupos já decididos (os demais seguem como vaga). */
export function seedKnockout(rounds: Round[], tables: GroupTable[]): Round[] {
  const byGroup = Object.fromEntries(tables.map((t) => [t.group, t]));
  const seeds = new Map(R16_SEEDS.map((s) => [s.slot, s]));
  return rounds.map((round, i) =>
    i !== 0
      ? round
      : {
          ...round,
          matches: round.matches.map((m) => {
            const s = seeds.get(m.id);
            if (!s) return m;
            return { ...m, teamA: qualifier(s.a, byGroup) ?? m.teamA, teamB: qualifier(s.b, byGroup) ?? m.teamB };
          }),
        },
  );
}

// ─── Link e armazenamento ───────────────────────────────────────────────────
//
// Formato v1, legível e curto (~185 caracteres):
//   1.<placares: 2 chars por jogo, M1…M48>.<ordem: 4 por grupo>.<desempate: 4 por grupo>.<mata-mata: 1 por confronto>
// Cada char é um dígito base 36; "-" = vazio.

const B36 = '0123456789abcdefghijklmnopqrstuvwxyz';
const VERSION = '1';

const enc = (n: number | null | undefined) => (n == null || n < 0 || n >= B36.length ? '-' : B36[n]);
const dec = (c: string): number | null => {
  const n = B36.indexOf(c);
  return n < 0 ? null : n;
};

export function encodeSim(sim: SimState): string {
  const scores = GROUP_MATCHES.map((m) => {
    const s = sim.scores[m.id];
    return enc(s?.[0]) + enc(s?.[1]);
  }).join('');
  const perm = (p: number[] | undefined) => (p && isPermutation(p) ? p.join('') : '----');
  const orders = GROUP_IDS.map((g) => perm(sim.orders[g])).join('');
  const ties = GROUP_IDS.map((g) => perm(sim.ties[g])).join('');
  const picks = SLOT_IDS.map((id) => enc(TEAM_INDEX.get(sim.picks[id] ?? ''))).join('');
  return [VERSION, scores, orders, ties, picks].join('.');
}

export function decodeSim(text: string): SimState | null {
  const parts = text.split('.');
  if (parts.length !== 5 || parts[0] !== VERSION) return null;
  const [, scores, orders, ties, picks] = parts;
  if (
    scores.length !== GROUP_MATCHES.length * 2 ||
    orders.length !== GROUP_IDS.length * 4 ||
    ties.length !== GROUP_IDS.length * 4 ||
    picks.length !== SLOT_IDS.length
  ) {
    return null;
  }

  const sim: SimState = { scores: {}, orders: {}, ties: {}, picks: {} };
  GROUP_MATCHES.forEach((m, i) => {
    const h = dec(scores[i * 2]);
    const a = dec(scores[i * 2 + 1]);
    if (h == null && a == null) return;
    sim.scores[m.id] = [h != null && h <= MAX_GOALS ? h : null, a != null && a <= MAX_GOALS ? a : null];
  });
  GROUP_IDS.forEach((g, i) => {
    const o = [...orders.slice(i * 4, i * 4 + 4)].map(dec);
    if (isPermutation(o)) sim.orders[g] = o;
    const t = [...ties.slice(i * 4, i * 4 + 4)].map(dec);
    if (isPermutation(t)) sim.ties[g] = t;
  });
  SLOT_IDS.forEach((id, i) => {
    const n = dec(picks[i]);
    const team = n != null ? ALL_TEAMS[n] : undefined;
    if (team) sim.picks[id] = team.name;
  });
  return sim;
}

/** Índice global → seleção, para testes e para o Início. */
export const teamAt = (group: GroupId, index: number) => ALL_TEAMS[groupOffset(group) + index];

/** O palpite não tem nada preenchido. */
export function isEmptySim(sim: SimState): boolean {
  return (
    Object.keys(sim.scores).length === 0 &&
    Object.keys(sim.orders).length === 0 &&
    Object.keys(sim.ties).length === 0 &&
    Object.keys(sim.picks).length === 0
  );
}

// ─── Persistência (só no navegador) ─────────────────────────────────────────

const STORAGE_KEY = `${TOURNAMENT.storagePrefix}:simulador:v1`;

export function loadSim(): SimState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? decodeSim(raw) : null;
  } catch {
    return null;
  }
}

export function saveSim(sim: SimState): void {
  try {
    if (isEmptySim(sim)) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, encodeSim(sim));
  } catch {
    /* incognito / quota — vale só nesta sessão */
  }
}
