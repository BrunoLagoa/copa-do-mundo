import { describe, expect, it } from 'vitest';
import { dayMonth, dayMonthLong, dayMonthName, fullDate, timeAgo, weekdayDayMonth, weekdayDayMonthLong, weekdayLong, weekdayShort } from './dates';
import { brtDateOf } from '../data/tournament';
import { slotSourceLabel } from '../data/bracket';
import { FIXTURES } from '../data/matches';
import { fixtureByNumber, matchNumber, matchPath, matchStageLabel } from './matchDate';
import { matchJsonLd, prerenderRoutes, routeMeta } from '../data/routeMeta';

describe('datas', () => {
  it('formata dia, mês e dia da semana (BRT, sem fuso do sistema)', () => {
    expect(dayMonth('2027-07-10')).toBe('10/7');
    expect(weekdayShort('2027-07-10')).toBe('sáb');
    expect(weekdayDayMonth('2027-07-25')).toBe('dom, 25/7');
    expect(dayMonthName('2027-06-24')).toBe('24 jun');
    expect(dayMonthLong('2027-07-20')).toBe('20 de julho');
    expect(fullDate('2027-06-24')).toBe('quinta-feira, 24 de junho de 2027');
    expect(weekdayLong('2027-06-24')).toBe('quinta-feira');
    expect(weekdayDayMonthLong('2027-06-25')).toBe('sexta-feira, 25 de junho');
  });

  it('instante UTC da ESPN → dia em Brasília', () => {
    expect(brtDateOf('2027-06-25T01:00Z')).toBe('2027-06-24');
    expect(brtDateOf('2027-06-25T03:00Z')).toBe('2027-06-25');
    expect(brtDateOf('')).toBe('');
  });

  it('tempo desde a atualização', () => {
    const now = Date.UTC(2027, 5, 24, 12);
    expect(timeAgo(null, now)).toBe('');
    expect(timeAgo(new Date(now - 30_000), now)).toBe('há 30 s');
    expect(timeAgo(new Date(now - 5 * 60_000), now)).toBe('há 5 min');
    expect(timeAgo(new Date(now - 3 * 3_600_000), now)).toBe('há 3 h');
    expect(timeAgo(new Date(now - 26 * 3_600_000), now)).toBe('há 1 dia');
  });
});

describe('chaveamento', () => {
  it('vaga vazia diz de onde vem a seleção', () => {
    expect(slotSourceLabel('qf-1', 'A')).toBe('Vencedora do Jogo 49');
    expect(slotSourceLabel('final-1', 'B')).toBe('Vencedora do Jogo 62');
    expect(slotSourceLabel('third-1', 'A')).toBe('Perdedora do Jogo 61');
    expect(slotSourceLabel('nada', 'A')).toBeNull();
  });
});

describe('página do jogo', () => {
  it('cada um dos 64 jogos tem rota própria e volta pelo número', () => {
    expect(FIXTURES).toHaveLength(64);
    for (const f of FIXTURES) {
      expect(matchPath(f)).toBe(`/jogo/${matchNumber(f)}`);
      expect(fixtureByNumber(matchNumber(f))?.id).toBe(f.id);
    }
    expect(fixtureByNumber(0)).toBeNull();
    expect(fixtureByNumber(65)).toBeNull();
    expect(prerenderRoutes().filter((r) => r.startsWith('/jogo/'))).toHaveLength(64);
  });

  it('meta e dados estruturados só com o que está nos dados oficiais', () => {
    const m1 = fixtureByNumber(1)!;
    const meta = routeMeta('/jogo/1');
    expect(meta.fixtureId).toBe(m1.id);
    expect(meta.title).toContain(`${m1.homeTeam} × ${m1.awayTeam}`);
    expect(matchStageLabel(m1)).toBe(`Grupo ${m1.group} · Rodada 1`);

    const ld = matchJsonLd(m1.id, 'https://exemplo/jogo/1')!;
    expect(ld['@type']).toBe('SportsEvent');
    expect(ld.homeTeam).toEqual({ '@type': 'SportsTeam', name: m1.homeTeam });

    // Mata-mata sem seleções definidas: nada de time inventado.
    const final = FIXTURES.find((f) => f.phase === 'final')!;
    const ldFinal = matchJsonLd(final.id, 'https://exemplo/jogo/64')!;
    expect(ldFinal.homeTeam).toBeUndefined();
    expect(ldFinal.awayTeam).toBeUndefined();
    expect(ldFinal.startDate).toBe(final.time ? `${final.date}T${final.time}:00-03:00` : final.date);
  });
});
