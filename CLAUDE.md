# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Visão geral

SPA estática (Vite 8 + React 19 + TypeScript 6 strict + Tailwind CSS **v3**, fixado de propósito) sobre a **Copa do Mundo Feminina 2027** (Brasil, 24/jun–25/jul/2027): 32 seleções, 8 grupos (A–H), 64 jogos e mata-mata a partir das oitavas. É publicada no GitHub Pages. Não há backend: os dados base vivem em constantes TypeScript em `src/data/`, e os dados ao vivo (placares, classificação, mata-mata, notícias, detalhes de partida) vêm direto da **API pública da ESPN** (liga `fifa.wwc`) no browser.

- A versão da Copa masculina 2026 está na tag git `copa-2026-masculina`.
- O repositório se chama `copa-do-mundo` (era `copa-do-mundo-2026` até 2026-12-11). O site fica em `https://brunolagoa.github.io/copa-do-mundo/`; o endereço antigo do Pages não redireciona.

## Comandos

```bash
npm install
npm run dev        # http://localhost:5173/copa-do-mundo/  (o base path é obrigatório)
npm run build      # tsc -b && vite build
npm run lint       # eslint .
npm run preview    # serve o build de dist/
```

- Use **npm** (o CI roda `npm ci` com Node 20); o `pnpm-lock.yaml` existe, mas não é o lockfile usado no deploy.
- **Não há testes automatizados.** Para validar, rode `npm run build && npm run lint` (os dois precisam passar limpos) e confira no browser.
- `tsconfig.app.json` liga `noUnusedLocals`, `noUnusedParameters`, `verbatimModuleSyntax` (importe tipos com `import type`) e `erasableSyntaxOnly` (sem `enum`, `namespace` nem parameter properties).
- O ESLint aplica `react-hooks/purity`: nada de `Date.now()` direto no render. Use helpers como `todayBRT()`.
- Os scripts em `scripts/*.mjs` (`npm run fetch-avatars`, `node scripts/fetch-espn-avatars.mjs`) **geram** `src/data/playerPhotos.ts` e `src/data/playerPhotosEspn.ts`. Hoje os dois estão vazios, à espera das convocações. Não edite à mão.

## Regras do projeto

- Todo texto visível ao usuário em **PT-BR**, incluindo nomes de seleções (Holanda, EUA, Coreia do Norte…). O torneio é feminino: "jogadoras", "goleira", "artilheiras".
- Hooks React sempre **antes** de qualquer `return` antecipado.
- Nada de biblioteca de animação: use CSS puro (`@keyframes`) ou Tailwind. Gráficos e campo tático são SVG puro.
- Prefira editar arquivos existentes a criar novos.
- `.agents/skills/` (registradas em `skills-lock.json`) traz guias de frontend-design, tailwind-design-system e vercel-react-best-practices. Não são skills do Claude Code, mas servem como referência de leitura.

## Arquitetura

### Configuração do torneio

`src/data/tournament.ts` (`TOURNAMENT`) concentra tudo o que é do torneio:
- nome, período e país-sede;
- `espnLeague: 'fifa.wwc'` e `espnSeason: 2027`;
- o prefixo do `localStorage` (`copa2027f`).

Ali também ficam os helpers `todayBRT()`, `isTournamentLive()` (liga o polling) e `isEspnRosterTrusted()`. As URLs da ESPN são montadas em `src/utils/espn.ts` (`ESPN_SITE`, `ESPN_STANDINGS`, `ESPN_SEASON_SCOREBOARD`). Não espalhe URLs pelos hooks.

### Duas camadas de dados

1. **Estática (`src/data/`)**:
   - `matches.ts` → `FIXTURES`: os 64 jogos `M1`…`M64`.
     - Numeração e chaveamento vêm da FIFA (`api.fifa.com`, `idCompetition=103`, `idSeason=289120`).
     - Cada jogo tem `espnId` (id do evento na ESPN), `date` em BRT e `time: string | null`. `null` significa "a definir"; use `fixtureTimeLabel`/`parseFixtureDateTime` de `utils/matchDate.ts`.
     - Mata-mata usa `homeSlug: 'tbd'` + `Placeholder`. As 3 vagas da repescagem (Grupos A, D e E) também usam `'tbd'`, e em `groups.ts` têm `isPlaceholder: true`.
   - `bracket.ts` → `ROUNDS` (`ro16-1`…`final-1`, mais `third-1`) é **derivado** de `FIXTURES`. A ordem em `ROUND_LAYOUT` define os pares: oitavas 1+2 → quartas 1. `FIXTURE_TO_BRACKET_ID` também é derivado.
   - `teams/index.ts`: `CURATED` (elencos locais) está vazio até as convocações. `HAS_SQUADS` liga as telas de jogadoras: Busca, Comparar, Minha Seleção e perfil de jogadora. Sem elenco, `App.tsx` mostra "Em breve" e o `TabNav` esconde as abas. `getTeamDetail` cai num esqueleto derivado de `groups.ts`, que exclui as vagas da repescagem.
2. **Ao vivo (`src/hooks/use*.ts`)**:
   - O **scoreboard** é um store de módulo único (`hooks/useScoreboard.ts`, via `useSyncExternalStore`). `useLiveScores`, `useKnockoutBracket` e `useTournamentLeaders` só derivam dados dos eventos crus dele. Nunca faça `fetch` do scoreboard num hook. O store faz uma requisição para o app inteiro:
     - na carga, a temporada (`?dates=2027&limit=100`);
     - durante o torneio, o dia de hoje a cada 5 s com jogo ao vivo e 60 s sem, e a temporada de novo a cada 3 min;
     - o polling pausa com a aba oculta e não roda fora do período do torneio.
   - Os demais endpoints (standings, schedule, summary, core team, news) passam por `utils/fetchJson.ts`, que deduplica pedidos simultâneos e guarda cache curto por URL (`maxAgeMs`). Não use `fetch` direto nos hooks.
   - Em caso de falha, o hook expõe `available: false` e a UI volta aos dados locais.
   - O filtro por intervalo `AAAAMMDD-AAAAMMDD` responde 400; use `?dates=2027`.
   - Alertas de gol: o `GoalAlertsWatcher`, montado uma vez em `App.tsx`, observa grupos **e** mata-mata em qualquer rota. A preferência fica em `useGoalAlertsPref` (`hooks/useGoalAlerts.ts`).

### Casamento ESPN ↔ dados locais

A chave de URL e de dados é o slug, gerado por `toSlug(nome PT-BR)` (`utils/slug.ts`). A partir dele:
- `codeForSlug`/`slugForCode` (`data/teamCodes.ts`) dão o código FIFA;
- `espnIdForSlug` (`data/espnTeams.ts`) dá o ID da seleção feminina na ESPN, diferente do masculino.

Como cada hook casa os dados:
- `useLiveScores` (só fase de grupos) e `useKnockoutBracket` casam pelo `espnId` do fixture. Como fallback, usam o par de códigos + data (grupos) ou data BRT + cidade sem acento (mata-mata).
- `useStandings`, `useTournamentLeaders` e `useMatchDetails` casam por `team.abbreviation`.

**Armadilhas da ESPN:**
- `withEspnLang()` (`lang=pt&region=br`) localiza as siglas (NED→HOL) e os códigos de posição. Só use em endpoints de conteúdo: notícias e narração.
- `/teams/{id}` do site API **não manda CORS**. Por isso `useTeamProfile` busca cores e escudo na core API (`sports.core.api.espn.com/.../teams/{id}`) e o recorde na classificação, com `Promise.allSettled`.
- O roster da ESPN às vezes devolve o elenco da Copa 2023 rotulado como 2027. Ele só é usado a partir do início do torneio (`isEspnRosterTrusted`).

### Fuso horário

Todas as datas e horários locais estão fixos em **BRT (UTC-3)**. Use `todayBRT()` e os helpers de `utils/matchDate.ts`. Jogo sem horário conta como futuro até o fim do seu dia. Não compare com `new Date()` ingênuo.

### Roteamento e deploy

- O base path vive só em `vite.config.ts` (`base: '/copa-do-mundo/'`) e precisa bater com o nome do repo. O `BrowserRouter` de `main.tsx` deriva o `basename` de `import.meta.env.BASE_URL`, e `404.html`, `index.html` e o manifest usam caminhos relativos.
- As rotas são `lazy()` em `src/App.tsx`. Uma rota nova exige:
  - o lazy import e o `<Route>` no `App.tsx`;
  - o destino em `components/TabNav.tsx` (`PRIMARY` ou `SECONDARY`);
  - título e descrição em `src/data/routeMeta.ts`.
- **Navegação:** no desktop, abas no topo (`TabNav`); no celular, barra inferior (`BottomNav`) com Grupos, Jogos, Chave, Brasil e "Mais", que abre um `<dialog>`.
  - "Grupos" reúne grupos e classificação: `/classificacao` redireciona para `/grupos`.
  - "Chave" reúne `/knockout` (oficial) e `/bracket` (palpite), com o `BracketModeSwitch`.
- **SEO e prévias:** o plugin `seoPages` (`vite.config.ts`) gera no build um HTML por rota de `prerenderRoutes()`, em `rota.html` e `rota/index.html`. Cada um tem título, descrição, canonical e Open Graph (`public/og.jpg`, 1200×630). O plugin também gera o `sitemap.xml`.
  - Assim as rotas respondem 200, em vez de cair no 404.
  - No navegador, `useRouteMeta` (`App.tsx`) troca o `<title>` a cada rota.
- No GitHub Pages, as rotas dinâmicas (`/player/…`) ainda dependem do `public/404.html`. Ele codifica o path em `?p=/…`, que um script inline em `index.html` restaura. O mesmo script tira a barra final (`/jogos/` → `/jogos`).
- Push em `main` dispara `.github/workflows/deploy.yml`, que roda só `npm ci` + `npm run build` (o lint não roda no CI) e publica `dist/` no Pages.
- `public/sw.js` (PWA) só é registrado em produção. É network-first para assets do mesmo origin e nunca cacheia a ESPN. Troque o nome de `CACHE` quando o shell mudar de torneio.

### Estado do cliente

- Não há Context. Os únicos stores globais são de módulo, com `useSyncExternalStore`: o scoreboard (`useScoreboard`) e a preferência de alertas (`useGoalAlerts`).
- O `localStorage` usa chaves versionadas `${TOURNAMENT.storagePrefix}:<nome>:v<n>`, sempre com `try/catch` e validação de shape (ver `utils/myTeamStorage.ts`).
- O app só mostra placar real: o da ESPN ou o fixo de `matches.ts`. A edição manual de placar foi removida, e nada digitado pelo usuário pode aparecer como resultado oficial. Os ids de jogo (M1…) se repetem entre torneios, então nunca reaproveite o prefixo.
- O palpite do Simulador (`BracketView`) vai para a URL em `?b=` (base64url, `utils/shareState.ts`). O reset em cascata usa BFS sobre `next` (`utils/bracketUtils.ts`).
- Eliminatórias e Simulador usam o mesmo `BracketBoard`, que se alinha sozinho, sem offsets fixos. A disputa do 3º lugar vai em `finalExtra`.

### Tema e estilo

- `next-themes` com `attribute="class"`, `defaultTheme="light"` e `enableSystem={false}`. O toggle é binário light↔dark. O Tailwind usa `darkMode: 'class'`.
- Toda cor clara precisa do par `dark:`. Os tokens estão em `src/utils/theme.ts`. Escala padrão: página `gray-50`/`gray-900`, card `white`/`gray-800`, thead `gray-50`/`gray-700`, borda `gray-200`/`gray-700`.
- **Legibilidade:**
  - Texto secundário é `text-gray-500 dark:text-gray-400` (≥ 4,5:1). Não use `text-gray-400` sem par escuro nem `dark:text-gray-500` em texto.
  - O piso é `text-xs` (12 px). Exceções de 10 px só para glifos em bolinhas, eixo de gráfico, unidade da contagem regressiva e selo de vídeo.
- **Bandeiras:**
  - Renderize sempre com `<Flag emoji={...} />` (`components/Flag.tsx`, SVGs do `country-flag-icons`), nunca o emoji cru: o Windows não desenha bandeira emoji.
  - Os dados continuam em emoji. Uma seleção nova precisa entrar no mapa `FLAGS` de `Flag.tsx`.
  - A única exceção é dentro de `<option>`, que não aceita SVG.
- **Cabeçalho:** o hero completo só aparece em `/` e `/grupos`; as outras rotas usam a barra compacta (`Header.tsx`, `HERO_PATHS`). As abas (`TabNav`) ficam fixas no topo.

## Atualizações previstas

- **Horários oficiais:** preencher `time` em `matches.ts`.
- **Repescagem:** substituir os placeholders em `groups.ts` e `matches.ts`, e incluir a seleção em `teamCodes.ts` e `espnTeams.ts`.
- **Convocações:** criar os elencos em `src/data/teams/` e rodar os scripts de fotos.
