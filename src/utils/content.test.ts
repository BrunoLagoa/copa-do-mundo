import { describe, expect, it } from 'vitest';
import { FIXTURES } from '../data/matches';
import { BRAZIL_EDITIONS, EDITIONS, EVERY_EDITION, titlesByTeam } from '../data/history';
import { prerenderRoutes, routeMeta } from '../data/routeMeta';
import { groupTeamsAt, VENUES, venueBySlug } from './venues';

describe('sedes', () => {
  it('as 8 sedes cobrem os 64 jogos, sem repetir', () => {
    expect(VENUES).toHaveLength(8);
    expect(VENUES.reduce((n, v) => n + v.fixtures.length, 0)).toBe(FIXTURES.length);
    const ids = VENUES.flatMap((v) => v.fixtures.map((f) => f.id));
    expect(new Set(ids).size).toBe(64);
  });

  it('cada sede tem um estádio só e os jogos em ordem de data', () => {
    for (const v of VENUES) {
      expect(new Set(v.fixtures.map((f) => f.venue)).size).toBe(1);
      const dates = v.fixtures.map((f) => f.date);
      expect([...dates].sort()).toEqual(dates);
      expect(v.firstDate).toBe(dates[0]);
      expect(v.lastDate).toBe(dates.at(-1));
    }
  });

  it('abertura e final saem do calendário', () => {
    const final = FIXTURES.find((f) => f.phase === 'final')!;
    const withFinal = VENUES.filter((v) => v.hasFinal);
    expect(withFinal).toHaveLength(1);
    expect(withFinal[0].city).toBe(final.city);
    expect(VENUES.filter((v) => v.hasOpening)).toHaveLength(1);
  });

  it('seleções da fase de grupos sem vagas a definir', () => {
    for (const v of VENUES) {
      for (const t of groupTeamsAt(v)) expect(t.slug).not.toBe('tbd');
    }
  });

  it('cada sede tem página, título e entra no build', () => {
    const rio = venueBySlug('rio-de-janeiro')!;
    expect(rio.city).toBe('Rio de Janeiro');
    expect(routeMeta('/sedes/rio-de-janeiro').title).toContain(rio.stadium);
    expect(venueBySlug('nao-existe')).toBeNull();
    expect(prerenderRoutes().filter((r) => r.startsWith('/sedes/'))).toHaveLength(8);
    expect(prerenderRoutes()).toContain('/historia');
    expect(prerenderRoutes()).toContain('/chances');
  });
});

describe('história', () => {
  it('nove edições em ordem, de 1991 a 2023', () => {
    expect(EDITIONS.map((e) => e.year)).toEqual([1991, 1995, 1999, 2003, 2007, 2011, 2015, 2019, 2023]);
    for (const e of EDITIONS) {
      expect(e.champion.name).not.toBe(e.runnerUp.name);
      expect(e.goldenBoot.length).toBeGreaterThan(0);
    }
  });

  it('títulos por seleção saem das finais', () => {
    const titles = titlesByTeam().map((t) => [t.team.name, t.years]);
    expect(titles[0]).toEqual(['EUA', [1991, 1999, 2015, 2019]]);
    expect(titles[1]).toEqual(['Alemanha', [2003, 2007]]);
    expect(titles).toHaveLength(5);
  });

  it('campanha do Brasil bate com o pódio e com os totais', () => {
    expect(BRAZIL_EDITIONS.map((e) => e.year)).toEqual(EDITIONS.map((e) => e.year));
    for (const b of BRAZIL_EDITIONS) {
      expect(b.played).toBe(b.won + b.drawn + b.lost);
      const e = EDITIONS.find((x) => x.year === b.year)!;
      if (b.result === 'Vice-campeã') expect(e.runnerUp.name).toBe('Brasil');
      if (b.result === '3º lugar') expect(e.third.name).toBe('Brasil');
    }
    const sum = (k: 'played' | 'won' | 'drawn' | 'lost' | 'goalsFor' | 'goalsAgainst') =>
      BRAZIL_EDITIONS.reduce((n, e) => n + e[k], 0);
    expect([sum('played'), sum('won'), sum('drawn'), sum('lost'), sum('goalsFor'), sum('goalsAgainst')]).toEqual([37, 21, 5, 11, 71, 42]);
    expect(EVERY_EDITION.map((s) => s.name)).toContain('Brasil');
    expect(EVERY_EDITION).toHaveLength(7);
  });
});
