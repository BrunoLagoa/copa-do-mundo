import { describe, expect, it } from 'vitest';
import { GROUPS, PLAYOFF_CANDIDATES } from '../data/groups';
import { FIFA_RANKING } from '../data/fifaRanking';
import { GROUP_MATCHES } from './simulator';
import { expectedGoals, pct, simulateChances, type ChancesInput } from './chances';

const EMPTY: ChancesInput = { groups: {}, knockout: {} };
const RUNS = 4000;
const base = simulateChances(EMPTY, RUNS, 7);
const byName = new Map(base.map((t) => [t.name, t]));
const sum = (k: 'first' | 'advance' | 'quarter' | 'semi' | 'final' | 'champion') =>
  base.reduce((s, t) => s + t[k], 0);

describe('chances por simulação', () => {
  it('toda seleção e toda candidata da repescagem tem pontos no ranking', () => {
    for (const g of GROUPS) for (const t of g.teams) if (!t.isPlaceholder) expect(FIFA_RANKING[t.name], t.name).toBeDefined();
    for (const c of Object.values(PLAYOFF_CANDIDATES).flat()) expect(FIFA_RANKING[c.name], c.name).toBeDefined();
  });

  it('as vagas de cada fase somam certo em cada Copa simulada', () => {
    expect(sum('first')).toBeCloseTo(8, 6);
    expect(sum('advance')).toBeCloseTo(16, 6);
    expect(sum('quarter')).toBeCloseTo(8, 6);
    expect(sum('semi')).toBeCloseTo(4, 6);
    expect(sum('final')).toBeCloseTo(2, 6);
    expect(sum('champion')).toBeCloseTo(1, 6);
    for (const g of GROUPS) {
      const inGroup = base.filter((t) => t.group === g.id);
      expect(inGroup.reduce((s, t) => s + t.advance, 0)).toBeCloseTo(2, 6);
    }
  });

  it('cada fase é no máximo a chance da anterior', () => {
    for (const t of base) {
      expect(t.first).toBeLessThanOrEqual(t.advance);
      expect(t.quarter).toBeLessThanOrEqual(t.advance);
      expect(t.semi).toBeLessThanOrEqual(t.quarter);
      expect(t.final).toBeLessThanOrEqual(t.semi);
      expect(t.champion).toBeLessThanOrEqual(t.final);
    }
  });

  it('é determinística com a mesma semente', () => {
    expect(simulateChances(EMPTY, 500, 11)).toEqual(simulateChances(EMPTY, 500, 11));
  });

  it('a mais forte tem mais chance que a mais fraca', () => {
    expect(byName.get('Espanha')!.champion).toBeGreaterThan(byName.get('Malawi')!.champion);
    expect(byName.get('Espanha')!.advance).toBeGreaterThan(0.8);
    expect(expectedGoals(0)).toEqual([1.3, 1.3]);
  });

  it('as candidatas da repescagem dividem a vaga', () => {
    for (const t of base.filter((x) => x.candidates)) {
      expect(t.candidates!.reduce((s, c) => s + c.share, 0)).toBeCloseTo(1, 6);
    }
  });

  it('resultados reais dos grupos valem', () => {
    // Grupo A decidido: Brasil vence tudo; Coreia do Norte vence as outras duas.
    const a = GROUPS.find((g) => g.id === 'A')!.teams.map((t) => t.name);
    const rank = (name: string) => ['Brasil', 'Coreia do Norte'].indexOf(name) >>> 0; // fora da lista = enorme
    const groups: ChancesInput['groups'] = {};
    for (const m of GROUP_MATCHES.filter((x) => x.group === 'A')) {
      groups[m.id] = rank(a[m.home]) < rank(a[m.away]) ? [2, 0] : [0, 2];
    }
    const r = new Map(simulateChances({ groups, knockout: {} }, 300, 3).map((t) => [t.name, t]));
    expect(r.get('Brasil')!.first).toBe(1);
    expect(r.get('Coreia do Norte')!.advance).toBe(1);
    expect(r.get('Nova Zelândia')!.advance).toBe(0);
  });

  it('a vencedora real do mata-mata vale', () => {
    const r = new Map(
      simulateChances({ groups: {}, knockout: { 'final-1': { a: 'Malawi', b: 'Espanha', winner: 'A' } } }, 300, 5).map((t) => [t.name, t]),
    );
    expect(r.get('Malawi')!.champion).toBe(1);
    expect(r.get('Espanha')!.champion).toBe(0);
  });

  it('formata as porcentagens', () => {
    expect(pct(0)).toBe('0%');
    expect(pct(0.003)).toBe('<1%');
    expect(pct(0.537)).toBe('54%');
    expect(pct(0.997)).toBe('>99%');
    expect(pct(1)).toBe('100%');
  });
});
