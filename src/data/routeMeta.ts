/**
 * Título e descrição de cada rota — fonte única para:
 *   - o `<title>`/description em tempo de execução (troca de rota na SPA);
 *   - as páginas HTML geradas no build (`vite.config.ts`), uma por rota, com
 *     Open Graph — assim o link compartilhado tem prévia e a rota responde 200
 *     (antes, toda rota profunda caía no 404.html do GitHub Pages).
 *
 * Sem dados inventados: só o que o app mostra (datas, grupos, sedes).
 */

import type { Fixture } from '../types';
import { DEFINED_TEAMS, type TeamRef } from './groups';
import { FIXTURES } from './matches';
import { TOURNAMENT } from './tournament';
import { dayMonthLong, fullDate } from '../utils/dates';
import { fixtureByNumber, matchNumber, matchPath, matchStageLabel } from '../utils/matchDate';
import { PHASE_SHORT, VENUES, venueBySlug, venuePath, type Venue } from '../utils/venues';

export interface RouteMeta {
  title: string;
  description: string;
  /** Página de jogo: o build acrescenta os dados estruturados (SportsEvent). */
  fixtureId?: string;
}

const SITE = TOURNAMENT.name;

export const DEFAULT_META: RouteMeta = {
  title: SITE,
  description: `Grupos, jogos, classificação e chaveamento da ${SITE}, no Brasil, com placar ao vivo, agenda e simulador da Copa.`,
};

/** Rotas fixas (sem o base path). As de jogadoras ficam fora até as convocações. */
export const STATIC_ROUTE_META: Record<string, RouteMeta> = {
  '/grupos': {
    title: `Grupos e classificação · ${SITE}`,
    description: `Os 8 grupos da ${SITE}: classificação ao vivo, quem avança às oitavas e as datas e sedes de cada jogo.`,
  },
  '/jogos': {
    title: `Jogos · ${SITE}`,
    description: `Os 64 jogos da ${SITE} com datas, sedes e placar ao vivo, em horário de Brasília.`,
  },
  '/knockout': {
    title: `Chaveamento oficial · ${SITE}`,
    description: `Mata-mata da ${SITE}: oitavas, quartas, semifinais, disputa do 3º lugar e final, atualizado ao vivo.`,
  },
  '/bracket': {
    title: `Simulador da Copa · ${SITE}`,
    description: `Simule os 48 jogos da fase de grupos e o mata-mata da ${SITE} até a campeã, e compartilhe o palpite com os amigos.`,
  },
  '/noticias': {
    title: `Notícias · ${SITE}`,
    description: `Últimas notícias da ${SITE}, no Brasil.`,
  },
  '/destaques': {
    title: `Artilharia · ${SITE}`,
    description: `Artilharia e gols da ${SITE}, atualizados ao vivo.`,
  },
  '/sedes': {
    title: `Sedes e estádios · ${SITE}`,
    description: `As ${VENUES.length} cidades e estádios da ${SITE}, com os jogos, as fases e as datas de cada sede.`,
  },
  '/chances': {
    title: `Chances de cada seleção · ${SITE}`,
    description: `Estimativa por simulação da chance de cada seleção passar do grupo, chegar à final e ser campeã da ${SITE}, pelo ranking FIFA e pelos resultados.`,
  },
  '/historia': {
    title: `História das Copas femininas · ${SITE}`,
    description: 'Todas as campeãs e finais da Copa do Mundo Feminina desde 1991, as artilheiras e a campanha do Brasil em cada edição.',
  },
};

function venueMeta(v: Venue): RouteMeta {
  const phases = v.phases.map((p) => PHASE_SHORT[p].toLowerCase()).join(', ');
  return {
    title: `${v.stadium}, ${v.city} · ${SITE}`,
    description: `${v.stadium} (${v.city}): ${v.fixtures.length} jogos da ${SITE} (${phases}), de ${dayMonthLong(v.firstDate)} a ${dayMonthLong(v.lastDate)}.`,
  };
}

const TEAM_BY_SLUG = new Map(DEFINED_TEAMS.map((t) => [t.slug, t]));

function teamMeta(t: TeamRef): RouteMeta {
  return {
    title: `${t.name} · ${SITE}`,
    description: `${t.name} no Grupo ${t.group} da ${SITE}: jogos, datas, sedes, classificação e próximo adversário.`,
  };
}

function matchMeta(f: Fixture): RouteMeta {
  const stage = f.phase === 'group' ? `fase de grupos (Grupo ${f.group}, rodada ${f.matchday})` : matchStageLabel(f).toLowerCase();
  const day = fullDate(f.date);
  const when = `${day[0].toUpperCase()}${day.slice(1)}, ${f.time ? `às ${f.time} (horário de Brasília)` : 'horário a definir'}`;
  return {
    title: `${f.homeTeam} × ${f.awayTeam} · ${matchStageLabel(f)} · ${SITE}`,
    description: `Jogo ${matchNumber(f)} da ${SITE}: ${f.homeTeam} × ${f.awayTeam}, ${stage}. ${when}. Local: ${f.venue}, ${f.city}.`,
    fixtureId: f.id,
  };
}

/**
 * Dados estruturados (schema.org SportsEvent) de um jogo, para a busca.
 * Só o que está nos dados oficiais: vaga ainda sem seleção não vira "time".
 */
export function matchJsonLd(fixtureId: string, url: string): Record<string, unknown> | null {
  const f = FIXTURES.find((x) => x.id === fixtureId);
  if (!f) return null;
  const team = (name: string, slug: string) => (slug === 'tbd' ? undefined : { '@type': 'SportsTeam', name });
  return {
    '@context': 'https://schema.org',
    '@type': 'SportsEvent',
    name: `${f.homeTeam} × ${f.awayTeam} · ${SITE}`,
    description: matchMeta(f).description,
    sport: 'Futebol',
    startDate: f.time ? `${f.date}T${f.time}:00-03:00` : f.date,
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    location: {
      '@type': 'Place',
      name: f.venue,
      address: { '@type': 'PostalAddress', addressLocality: f.city, addressCountry: 'BR' },
    },
    homeTeam: team(f.homeTeam, f.homeSlug),
    awayTeam: team(f.awayTeam, f.awaySlug),
    url,
  };
}

/** Meta de um pathname do app (sem o base path). Rotas desconhecidas → padrão. */
export function routeMeta(pathname: string): RouteMeta {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if (path === '/classificacao') return STATIC_ROUTE_META['/grupos'];
  const fixed = STATIC_ROUTE_META[path];
  if (fixed) return fixed;
  const venue = /^\/sedes\/([^/]+)$/.exec(path);
  if (venue) {
    const v = venueBySlug(venue[1]);
    if (v) return venueMeta(v);
  }
  const match = /^\/jogo\/(\d+)$/.exec(path);
  if (match) {
    const f = fixtureByNumber(Number(match[1]));
    if (f) return matchMeta(f);
  }
  const team = /^\/team\/([^/]+)$/.exec(path);
  if (team) {
    const t = TEAM_BY_SLUG.get(team[1]);
    if (t) return teamMeta(t);
  }
  return DEFAULT_META;
}

/** Rota canônica (aliases apontam para a rota principal). */
export function canonicalPath(pathname: string): string {
  return pathname === '/classificacao' ? '/grupos' : pathname;
}

/** Todas as rotas que ganham HTML próprio no build (sem o base path). */
export function prerenderRoutes(): string[] {
  return [
    ...Object.keys(STATIC_ROUTE_META),
    '/classificacao',
    ...DEFINED_TEAMS.map((t) => `/team/${t.slug}`),
    ...FIXTURES.map(matchPath),
    ...VENUES.map(venuePath),
  ];
}

/** Rotas listadas no sitemap (sem redirecionamentos). */
export function sitemapRoutes(): string[] {
  return ['/', ...Object.keys(STATIC_ROUTE_META), ...DEFINED_TEAMS.map((t) => `/team/${t.slug}`), ...FIXTURES.map(matchPath), ...VENUES.map(venuePath)];
}
