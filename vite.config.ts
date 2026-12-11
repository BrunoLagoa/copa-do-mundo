/// <reference types="vitest/config" />
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import {
  DEFAULT_META,
  canonicalPath,
  matchJsonLd,
  prerenderRoutes,
  routeMeta,
  sitemapRoutes,
  type RouteMeta,
} from './src/data/routeMeta'
import { agendaFeeds } from './src/utils/calendar'

/** Precisa bater com o nome do repositório (GitHub Pages de projeto). */
const BASE = '/copa-do-mundo/'
/** Endereço público, para URLs absolutas (canonical, Open Graph, sitemap). */
const SITE_URL = `https://brunolagoa.github.io${BASE.replace(/\/$/, '')}`

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const urlFor = (route: string) => `${SITE_URL}${route === '/' ? '/' : route}`

/** Dados estruturados da página de jogo (`<` escapado: nada fecha o script antes da hora). */
function jsonLdTag(meta: RouteMeta, url: string): string[] {
  const data = meta.fixtureId ? matchJsonLd(meta.fixtureId, url) : null
  if (!data) return []
  return [`<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`]
}

/** Bloco de SEO/Open Graph de uma rota, entre marcadores para poder ser trocado. */
function seoBlock(route: string, meta: RouteMeta): string {
  const url = urlFor(canonicalPath(route))
  return [
    '<!--seo:start-->',
    `<link rel="canonical" href="${url}" />`,
    '<meta property="og:type" content="website" />',
    `<meta property="og:site_name" content="${esc(DEFAULT_META.title)}" />`,
    '<meta property="og:locale" content="pt_BR" />',
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:title" content="${esc(meta.title)}" />`,
    `<meta property="og:description" content="${esc(meta.description)}" />`,
    `<meta property="og:image" content="${SITE_URL}/og.jpg" />`,
    '<meta property="og:image:width" content="1200" />',
    '<meta property="og:image:height" content="630" />',
    `<meta property="og:image:alt" content="${esc(DEFAULT_META.title)}" />`,
    '<meta name="twitter:card" content="summary_large_image" />',
    ...jsonLdTag(meta, url),
    '<!--seo:end-->',
  ].join('\n    ')
}

/** Aplica título, descrição e bloco de SEO de uma rota a um index.html. */
function applyMeta(html: string, route: string, meta: RouteMeta): string {
  let out = html
    .replace(/<title>[^<]*<\/title>/, `<title>${esc(meta.title)}</title>`)
    .replace(/<meta name="description" content="[^"]*"\s*\/?>/, `<meta name="description" content="${esc(meta.description)}" />`)
  const block = seoBlock(route, meta)
  out = /<!--seo:start-->[\s\S]*?<!--seo:end-->/.test(out)
    ? out.replace(/<!--seo:start-->[\s\S]*?<!--seo:end-->/, block)
    : out.replace('</head>', `    ${block}\n  </head>`)
  return out
}

/**
 * Gera uma página HTML por rota (mesmo app, meta própria) e o sitemap.
 *
 * Sem isso, toda rota profunda respondia HTTP 404 (o GitHub Pages caía no
 * 404.html, que redireciona) e todo link compartilhado tinha a mesma prévia.
 * Cada rota sai em `rota.html` (servida em `/rota`) e `rota/index.html`
 * (servida em `/rota/`). O 404.html continua cobrindo rotas dinâmicas.
 */
function seoPages(): Plugin {
  let outDir = 'dist'
  return {
    name: 'seo-pages',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir)
    },
    transformIndexHtml(html) {
      return applyMeta(html, '/', DEFAULT_META)
    },
    closeBundle() {
      const index = readFileSync(join(outDir, 'index.html'), 'utf8')
      const write = (file: string, content: string) => {
        mkdirSync(dirname(file), { recursive: true })
        writeFileSync(file, content)
      }
      for (const route of prerenderRoutes()) {
        const html = applyMeta(index, route, routeMeta(route))
        write(join(outDir, `${route}.html`), html)
        write(join(outDir, route, 'index.html'), html)
      }
      const urls = sitemapRoutes()
        .map((r) => `  <url><loc>${urlFor(r)}</loc></url>`)
        .join('\n')
      write(
        join(outDir, 'sitemap.xml'),
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
      )
    },
  }
}

/**
 * Agendas assináveis (.ics): `agenda/copa.ics` e uma por seleção. Saem no build
 * e, no `npm run dev`, são servidas na hora — o app de calendário relê o
 * arquivo e pega os horários quando eles entrarem em `matches.ts`.
 */
function agendaFiles(): Plugin {
  let outDir = 'dist'
  return {
    name: 'agenda-files',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir)
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = req.url?.split('?')[0] ?? ''
        if (!path.startsWith(`${BASE}agenda/`)) return next()
        const ics = agendaFeeds()[path.slice(BASE.length)]
        if (!ics) return next()
        res.setHeader('Content-Type', 'text/calendar; charset=utf-8')
        res.end(ics)
      })
    },
    closeBundle() {
      for (const [file, ics] of Object.entries(agendaFeeds())) {
        const target = join(outDir, file)
        mkdirSync(dirname(target), { recursive: true })
        writeFileSync(target, ics)
      }
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  base: BASE,
  plugins: [react(), seoPages(), agendaFiles()],
  // Worker das chances (`new Worker(..., { type: 'module' })`): saída ES, coerente com o tipo.
  worker: { format: 'es' },
  test: {
    // Só lógica pura (simulador, desempate, link): sem DOM.
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
})
