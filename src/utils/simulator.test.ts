import { describe, expect, it } from 'vitest';
import { ROUNDS } from '../data/bracket';
import type { GroupId } from '../types';
import {
  EMPTY_SIM,
  GROUP_MATCHES,
  decodeSim,
  encodeSim,
  groupTable,
  rankGroup,
  seedKnockout,
  allTables,
  teamAt,
  type Result,
  type SimState,
} from './simulator';
import { resolveBracket } from './bracketUtils';

/** Jogo entre índices do grupo, para montar cenários à mão. */
const g = (home: number, away: number, hg: number, ag: number) => ({ home, away, score: [hg, ag] as Result });
const order = (r: { rows: { team: number }[] }) => r.rows.map((x) => x.team);

/** Palpite completo de um grupo a partir de "time × time → placar" por índices do sorteio. */
function scoresFor(group: GroupId, results: Record<string, Result>): SimState['scores'] {
  const out: SimState['scores'] = {};
  for (const m of GROUP_MATCHES.filter((x) => x.group === group)) {
    const key = `${m.home}-${m.away}`;
    const rev = `${m.away}-${m.home}`;
    if (results[key]) out[m.id] = results[key];
    else if (results[rev]) out[m.id] = [results[rev][1], results[rev][0]];
  }
  return out;
}

describe('dados', () => {
  it('tem os 48 jogos da fase de grupos, 6 por grupo', () => {
    expect(GROUP_MATCHES).toHaveLength(48);
    for (const id of ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'] as GroupId[]) {
      const games = GROUP_MATCHES.filter((m) => m.group === id);
      expect(games).toHaveLength(6);
      // Cada par de seleções se enfrenta uma vez.
      const pairs = new Set(games.map((m) => [m.home, m.away].sort().join('-')));
      expect(pairs.size).toBe(6);
    }
  });
});

describe('rankGroup — critérios', () => {
  it('ordena por pontos', () => {
    const r = rankGroup([g(0, 1, 1, 0), g(2, 3, 0, 0), g(0, 2, 2, 0), g(1, 3, 0, 1), g(0, 3, 1, 1), g(1, 2, 3, 0)]);
    // 0: 7 pts · 3: 5 pts · 1: 3 pts · 2: 1 pt
    expect(order(r)).toEqual([0, 3, 1, 2]);
    expect(r.ties).toEqual([]);
  });

  it('desempata pelo saldo de gols', () => {
    // 0 e 1 com 7 pts; saldo +5 contra +2.
    const r = rankGroup([g(0, 2, 4, 0), g(0, 3, 1, 0), g(1, 2, 1, 0), g(1, 3, 1, 0), g(0, 1, 0, 0), g(2, 3, 0, 0)]);
    expect(order(r)).toEqual([0, 1, 3, 2]);
  });

  it('com o mesmo saldo, desempata pelos gols marcados', () => {
    // 0 e 1 com 5 pts e saldo +1; 1 marcou 4 contra 2.
    const r = rankGroup([g(0, 2, 1, 0), g(1, 2, 3, 2), g(0, 1, 1, 1), g(0, 3, 0, 0), g(1, 3, 0, 0), g(2, 3, 0, 0)]);
    expect(order(r)).toEqual([1, 0, 3, 2]);
  });

  it('com pontos, saldo e gols iguais, decide o confronto direto', () => {
    // 0 e 1: 6 pts, 3 gols marcados, saldo +2. 1 venceu 0.
    const r = rankGroup([g(1, 0, 1, 0), g(0, 2, 2, 0), g(0, 3, 1, 0), g(1, 2, 2, 0), g(1, 3, 0, 1), g(2, 3, 1, 1)]);
    expect(order(r)).toEqual([1, 0, 3, 2]);
    expect(r.ties).toEqual([]);
  });

  it('o que nenhum critério separa fica como empate; a escolha manual decide', () => {
    // Todos os jogos 1×1: as quatro empatam em tudo, inclusive entre si.
    const games = [g(0, 1, 1, 1), g(2, 3, 1, 1), g(0, 2, 1, 1), g(1, 3, 1, 1), g(0, 3, 1, 1), g(1, 2, 1, 1)];
    const r = rankGroup(games);
    expect(r.ties).toEqual([[0, 1, 2, 3]]);
    expect(order(r)).toEqual([0, 1, 2, 3]); // sem escolha: ordem do sorteio
    expect(order(rankGroup(games, [3, 1, 0, 2]))).toEqual([3, 1, 0, 2]);
  });

  it('triplo empate em pontos: gols separam uma; o confronto direto não separa as outras', () => {
    // 0, 1 e 2 com 5 pts e saldo +1; gols: 0 = 4, 2 = 4, 1 = 3. 0×2 foi 2×2.
    const r = rankGroup([g(0, 1, 1, 1), g(1, 2, 1, 1), g(2, 0, 2, 2), g(0, 3, 1, 0), g(1, 3, 1, 0), g(2, 3, 1, 0)]);
    expect(order(r)).toEqual([0, 2, 1, 3]);
    expect(r.ties).toEqual([[0, 2]]);
  });
});

describe('groupTable', () => {
  const complete = scoresFor('A', { '0-1': [2, 0], '0-2': [1, 0], '0-3': [3, 0], '1-2': [1, 0], '1-3': [2, 2], '2-3': [0, 1] });

  it('fica completo com os 6 placares e aponta 1º e 2º', () => {
    const t = groupTable('A', { ...EMPTY_SIM, scores: complete });
    expect(t.complete).toBe(true);
    expect(t.needsChoice).toBe(false);
    expect(t.rows[0].team).toBe(0);
    expect(t.played).toBe(6);
  });

  it('resultado real trava o placar e prevalece sobre o palpite', () => {
    const m1 = GROUP_MATCHES.find((m) => m.group === 'A' && m.home === 0 && m.away === 2)!;
    const t = groupTable('A', { ...EMPTY_SIM, scores: complete }, { [m1.id]: [0, 5] });
    const row0 = t.rows.find((r) => r.team === 0)!;
    expect(row0.ga).toBeGreaterThanOrEqual(5);
  });

  it('pede escolha quando o empate pendente toca o 1º ou 2º lugar', () => {
    const allDraws = Object.fromEntries(GROUP_MATCHES.filter((m) => m.group === 'B').map((m) => [m.id, [0, 0]]));
    const t = groupTable('B', { ...EMPTY_SIM, scores: allDraws as SimState['scores'] });
    expect(t.needsChoice).toBe(true);
    const chosen = groupTable('B', { ...EMPTY_SIM, scores: allDraws as SimState['scores'], ties: { B: [2, 0, 3, 1] } });
    expect(chosen.needsChoice).toBe(false);
    expect(chosen.rows.map((r) => r.team)).toEqual([2, 0, 3, 1]);
  });

  it('com resultado real no grupo, a ordem manual deixa de valer', () => {
    const m = GROUP_MATCHES.find((x) => x.group === 'C')!;
    const t = groupTable('C', { ...EMPTY_SIM, orders: { C: [3, 2, 1, 0] } }, { [m.id]: [1, 0] });
    expect(t.byOrder).toBe(false);
    expect(t.complete).toBe(false);
    expect(t.played).toBe(1);
  });

  it('modo ordem usa a ordem escolhida', () => {
    const t = groupTable('C', { ...EMPTY_SIM, orders: { C: [3, 2, 1, 0] } });
    expect(t.complete).toBe(true);
    expect(t.byOrder).toBe(true);
    expect(t.rows.map((r) => r.team)).toEqual([3, 2, 1, 0]);
  });
});

describe('oitavas a partir dos grupos', () => {
  it('coloca 1º do A × 2º do B no primeiro confronto, como no chaveamento oficial', () => {
    const sim: SimState = { ...EMPTY_SIM, orders: { A: [1, 0, 2, 3], B: [0, 1, 2, 3] } };
    const rounds = seedKnockout(ROUNDS, allTables(sim));
    const m = rounds[0].matches.find((x) => x.id === 'ro16-1')!;
    expect(m.teamA?.name).toBe(teamAt('A', 1).name);
    expect(m.teamA?.seed).toBe('1º A');
    expect(m.teamB?.name).toBe(teamAt('B', 1).name);
    expect(m.teamB?.isPlaceholder).toBeFalsy();
  });

  it('mantém a vaga em aberto enquanto o grupo não decide', () => {
    const rounds = seedKnockout(ROUNDS, allTables(EMPTY_SIM));
    expect(rounds[0].matches[0].teamA?.isPlaceholder).toBe(true);
  });

  it('propaga o palpite até a campeã, só com as duas seleções de cada jogo definidas', () => {
    const orders = Object.fromEntries(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'].map((g) => [g, [0, 1, 2, 3]]));
    const sim: SimState = { ...EMPTY_SIM, orders };
    const base = seedKnockout(ROUNDS, allTables(sim));
    const brasil = teamAt('A', 0).name;
    const picks: Record<string, string> = { 'ro16-1': brasil, 'qf-1': brasil, 'sf-1': brasil, 'final-1': brasil };

    // Sem o outro lado do chaveamento, as quartas não têm adversária: o palpite
    // fica guardado, mas só as oitavas valem. Nada de campeã sem final.
    const partial = resolveBracket(base, {}, picks);
    expect(partial.winners['ro16-1']?.name).toBe(brasil);
    expect(partial.winners['qf-1']).toBeUndefined();
    expect(partial.winners['final-1']).toBeUndefined();

    // Completando os outros jogos, os palpites guardados passam a valer.
    for (let i = 0; i < 4; i++) {
      const r = resolveBracket(base, {}, picks);
      for (const m of Object.values(r.matchIndex)) {
        if (!picks[m.id] && m.teamA && m.teamB) picks[m.id] = m.teamA.name;
      }
    }
    expect(resolveBracket(base, {}, picks).winners['final-1']?.name).toBe(brasil);
  });
});

describe('link', () => {
  it('codifica e decodifica o mesmo cenário', () => {
    const sim: SimState = {
      scores: { M1: [2, 1], M2: [0, null], M48: [10, 20] },
      orders: { D: [3, 1, 0, 2] },
      ties: { B: [2, 0, 3, 1] },
      picks: { 'ro16-1': teamAt('A', 0).name, 'final-1': teamAt('C', 2).name },
    };
    const text = encodeSim(sim);
    expect(text.length).toBeLessThan(200);
    expect(decodeSim(text)).toEqual(sim);
  });

  it('recusa texto inválido', () => {
    expect(decodeSim('')).toBeNull();
    expect(decodeSim('2.abc')).toBeNull();
    expect(decodeSim(encodeSim(EMPTY_SIM).slice(0, -1))).toBeNull();
  });

  it('ignora ordem que não é permutação', () => {
    const text = encodeSim(EMPTY_SIM).split('.');
    text[2] = '0000' + text[2].slice(4);
    expect(decodeSim(text.join('.'))?.orders).toEqual({});
  });
});
