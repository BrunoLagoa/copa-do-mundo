/**
 * Chances por simulação (Monte Carlo): a Copa é jogada milhares de vezes, do
 * jogo que falta até a final, e a chance de cada seleção é a fração das Copas
 * em que ela chegou a cada fase.
 *
 * Modelo (explicado ao lado da tabela, em ChancesView):
 *   - força = pontos do ranking FIFA (`data/fifaRanking.ts`); a sede ganha
 *     HOST_BONUS pontos;
 *   - gols de cada seleção ~ Poisson(λ), com λ = BASE_GOALS · e^(±K · diferença);
 *   - grupos: desempate do simulador (`rankGroup`); o empate que sobra é sorteado;
 *   - mata-mata: empate → prorrogação (λ/3) → pênaltis, 50% para cada lado;
 *   - repescagem: em cada Copa, a vaga é disputada no mesmo modelo entre as
 *     duas candidatas;
 *   - jogo encerrado entra com o resultado real (grupos) ou com a vencedora
 *     real (mata-mata).
 *
 * É lógica pura (roda no Web Worker e nos testes) e determinística: a mesma
 * entrada e a mesma semente dão o mesmo resultado, para os números não
 * mudarem a cada visita.
 */

import { FIXTURES } from '../data/matches';
import { FIXTURE_TO_BRACKET_ID, ROUNDS } from '../data/bracket';
import { GROUPS, PLAYOFF_CANDIDATES } from '../data/groups';
import { FIFA_RANKING } from '../data/fifaRanking';
import { GROUP_IDS, GROUP_MATCHES, rankGroup, type Result } from './simulator';

export const BASE_GOALS = 1.3;
export const K = 0.0015;
export const HOST_BONUS = 100;
export const DEFAULT_RUNS = 20000;
export const DEFAULT_SEED = 2027;

/** O que já aconteceu de verdade (só dados reais: ESPN ou `matches.ts`). */
export interface ChancesInput {
  /** Placar final dos jogos de grupo encerrados (M1…M48). */
  groups: Record<string, Result>;
  /** Mata-mata, por vaga do quadro (ro16-1…): seleções reais e a vencedora, se já houver. */
  knockout: Record<string, { a: string | null; b: string | null; winner: 'A' | 'B' | null }>;
}

export interface TeamChances {
  /** Nome da vaga como em `groups.ts` ("Brasil", "Repescagem 1"). */
  name: string;
  flag: string;
  group: string;
  /** Candidatas, só nas vagas da repescagem. */
  candidates?: { name: string; flag: string; share: number }[];
  first: number;
  advance: number;
  quarter: number;
  semi: number;
  final: number;
  champion: number;
}

// ─── Números aleatórios com semente ─────────────────────────────────────────

/** mulberry32: rápido, 32 bits, bom o bastante para Monte Carlo de brinquedo. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function poisson(lambda: number, rand: () => number): number {
  const limit = Math.exp(-lambda);
  let k = 0;
  let p = rand();
  while (p > limit) {
    k++;
    p *= rand();
  }
  return k;
}

/** Ordem aleatória de 0…3 (Fisher–Yates), para o sorteio do desempate. */
function shuffle4(rand: () => number): number[] {
  const a = [0, 1, 2, 3];
  for (let i = 3; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Gols esperados de cada lado para uma diferença de força `diff` (casa − fora). */
export function expectedGoals(diff: number): [number, number] {
  return [BASE_GOALS * Math.exp(K * diff), BASE_GOALS * Math.exp(-K * diff)];
}

function playScore(diff: number, rand: () => number): Result {
  const [lh, la] = expectedGoals(diff);
  return [poisson(lh, rand), poisson(la, rand)];
}

/** Jogo eliminatório: true = o lado A avança. */
function knockoutWinsA(diff: number, rand: () => number): boolean {
  const [h, a] = playScore(diff, rand);
  if (h !== a) return h > a;
  const [lh, la] = expectedGoals(diff);
  const eh = poisson(lh / 3, rand);
  const ea = poisson(la / 3, rand);
  if (eh !== ea) return eh > ea;
  return rand() < 0.5;
}

// ─── Estrutura fixa do torneio ──────────────────────────────────────────────

const ALL = GROUPS.flatMap((g) => g.teams.map((t, i) => ({ ...t, group: g.id, index: i })));
const INDEX_BY_NAME = new Map(ALL.map((t, i) => [t.name, i]));

function basePoints(name: string): number {
  const r = FIFA_RANKING[name];
  if (!r) throw new Error(`chances.ts: ${name} sem pontos no ranking`);
  return r.points;
}

/** Oitavas: vaga do quadro → [grupo, posição] de cada lado. */
const R16 = FIXTURES.filter((f) => f.phase === 'round-of-16' && f.homePlaceholder && f.awayPlaceholder).map((f) => ({
  slot: FIXTURE_TO_BRACKET_ID[f.id],
  a: { group: f.homePlaceholder!.group, pos: f.homePlaceholder!.kind === 'winner' ? 0 : 1 },
  b: { group: f.awayPlaceholder!.group, pos: f.awayPlaceholder!.kind === 'winner' ? 0 : 1 },
}));

/** Ordem de disputa do mata-mata (oitavas → semis, depois 3º lugar e final). */
const KO_ORDER = ROUNDS.flatMap((r) => r.matches.map((m) => ({ round: r.id, ...m })));
const STAGE_OF_ROUND: Record<string, 'quarter' | 'semi' | 'final' | null> = {
  ro16: 'quarter',
  qf: 'semi',
  sf: 'final',
  third: null,
  final: null,
};

// ─── Simulação ──────────────────────────────────────────────────────────────

export function simulateChances(input: ChancesInput, runs = DEFAULT_RUNS, seed = DEFAULT_SEED): TeamChances[] {
  const rand = rng(seed);
  const n = ALL.length;
  const count = {
    first: new Float64Array(n),
    advance: new Float64Array(n),
    quarter: new Float64Array(n),
    semi: new Float64Array(n),
    final: new Float64Array(n),
    champion: new Float64Array(n),
  };
  const playoffWins = new Map<string, Float64Array>();
  for (const [slot, cands] of Object.entries(PLAYOFF_CANDIDATES)) playoffWins.set(slot, new Float64Array(cands.length));

  const strength = new Float64Array(n);
  const realKoTeam = (name: string | null) => (name ? (INDEX_BY_NAME.get(name) ?? null) : null);

  for (let run = 0; run < runs; run++) {
    // Força desta Copa (a vaga da repescagem depende de quem venceu o jogo único).
    for (let i = 0; i < n; i++) {
      const t = ALL[i];
      const cands = t.isPlaceholder ? PLAYOFF_CANDIDATES[t.name] : undefined;
      if (cands && cands.length === 2) {
        const winsA = knockoutWinsA(basePoints(cands[0].name) - basePoints(cands[1].name), rand);
        const w = winsA ? 0 : 1;
        playoffWins.get(t.name)![w]++;
        strength[i] = basePoints(cands[w].name);
      } else {
        strength[i] = basePoints(t.name) + (t.isHost ? HOST_BONUS : 0);
      }
    }

    // Fase de grupos.
    const standings: Record<string, number[]> = {};
    for (let g = 0; g < GROUP_IDS.length; g++) {
      const group = GROUP_IDS[g];
      const offset = g * 4;
      const games: { home: number; away: number; score: Result }[] = [];
      for (const m of GROUP_MATCHES) {
        if (m.group !== group) continue;
        const score = input.groups[m.id] ?? playScore(strength[offset + m.home] - strength[offset + m.away], rand);
        games.push({ home: m.home, away: m.away, score });
      }
      // Empate que sobra depois dos critérios: sorteio.
      const lots = shuffle4(rand);
      const order = rankGroup(games, lots).rows.map((r) => offset + r.team);
      standings[group] = order;
      count.first[order[0]]++;
      count.advance[order[0]]++;
      count.advance[order[1]]++;
    }

    // Mata-mata.
    const slots = new Map<string, [number | null, number | null]>();
    for (const s of R16) slots.set(s.slot, [standings[s.a.group][s.a.pos], standings[s.b.group][s.b.pos]]);
    for (const m of KO_ORDER) {
      const sim = slots.get(m.id) ?? [null, null];
      const real = input.knockout[m.id];
      const a = realKoTeam(real?.a ?? null) ?? sim[0];
      const b = realKoTeam(real?.b ?? null) ?? sim[1];
      if (a == null || b == null) continue;
      const winsA = real?.winner ? real.winner === 'A' : knockoutWinsA(strength[a] - strength[b], rand);
      const winner = winsA ? a : b;
      const loser = winsA ? b : a;

      const stage = STAGE_OF_ROUND[m.round];
      if (stage) count[stage][winner]++;
      if (m.round === 'final') count.champion[winner]++;
      if (m.next) {
        const cur = slots.get(m.next.matchId) ?? [null, null];
        cur[m.next.slot === 'teamA' ? 0 : 1] = winner;
        slots.set(m.next.matchId, cur);
      }
      if (m.round === 'sf') {
        const cur = slots.get('third-1') ?? [null, null];
        cur[m.id === 'sf-1' ? 0 : 1] = loser;
        slots.set('third-1', cur);
      }
    }
  }

  return ALL.map((t, i) => {
    const cands = t.isPlaceholder ? PLAYOFF_CANDIDATES[t.name] : undefined;
    const wins = playoffWins.get(t.name);
    return {
      name: t.name,
      flag: t.flag,
      group: t.group,
      ...(cands && wins ? { candidates: cands.map((c, k) => ({ ...c, share: wins[k] / runs })) } : {}),
      first: count.first[i] / runs,
      advance: count.advance[i] / runs,
      quarter: count.quarter[i] / runs,
      semi: count.semi[i] / runs,
      final: count.final[i] / runs,
      champion: count.champion[i] / runs,
    };
  });
}

/** "54%", "<1%" (aconteceu, mas arredonda a zero), "0%" e ">99%" (só não aconteceu o contrário). */
export function pct(p: number): string {
  if (p <= 0) return '0%';
  if (p >= 1) return '100%';
  if (p < 0.005) return '<1%';
  if (p > 0.995) return '>99%';
  return `${Math.round(p * 100)}%`;
}
