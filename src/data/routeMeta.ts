/**
 * Título e descrição de cada rota — fonte única para:
 *   - o `<title>`/description em tempo de execução (troca de rota na SPA);
 *   - as páginas HTML geradas no build (`vite.config.ts`), uma por rota, com
 *     Open Graph — assim o link compartilhado tem prévia e a rota responde 200
 *     (antes, toda rota profunda caía no 404.html do GitHub Pages).
 *
 * Sem dados inventados: só o que o app mostra (datas, grupos, sedes).
 */

import { DEFINED_TEAMS, type TeamRef } from './groups';
import { TOURNAMENT } from './tournament';

export interface RouteMeta {
  title: string;
  description: string;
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
};

const TEAM_BY_SLUG = new Map(DEFINED_TEAMS.map((t) => [t.slug, t]));

function teamMeta(t: TeamRef): RouteMeta {
  return {
    title: `${t.name} · ${SITE}`,
    description: `${t.name} no Grupo ${t.group} da ${SITE}: jogos, datas, sedes, classificação e próximo adversário.`,
  };
}

/** Meta de um pathname do app (sem o base path). Rotas desconhecidas → padrão. */
export function routeMeta(pathname: string): RouteMeta {
  const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if (path === '/classificacao') return STATIC_ROUTE_META['/grupos'];
  const fixed = STATIC_ROUTE_META[path];
  if (fixed) return fixed;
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
  return [...Object.keys(STATIC_ROUTE_META), '/classificacao', ...DEFINED_TEAMS.map((t) => `/team/${t.slug}`)];
}

/** Rotas listadas no sitemap (sem redirecionamentos). */
export function sitemapRoutes(): string[] {
  return ['/', ...Object.keys(STATIC_ROUTE_META), ...DEFINED_TEAMS.map((t) => `/team/${t.slug}`)];
}
