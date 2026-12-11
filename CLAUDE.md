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
npm test           # vitest run (lógica pura: src/**/*.test.ts)
npm run preview    # serve o build de dist/
```

- Use **npm** (o CI roda `npm ci` com Node 24); o `pnpm-lock.yaml` existe e é mantido em dia (`pnpm install --lockfile-only`), mas não é o lockfile usado no deploy.
- **Testes:** Vitest só para a lógica pura, sem DOM (`src/utils/*.test.ts`): desempate e tabela do simulador, chaveamento, o link compartilhável, as datas, as rotas/dados estruturados das páginas de jogo, as sedes, a coerência do histórico e as chances por simulação. Para validar, rode `npm run build && npm run lint && npm test` (os três precisam passar limpos) e confira no browser.
- `tsconfig.app.json` liga `noUnusedLocals`, `noUnusedParameters`, `verbatimModuleSyntax` (importe tipos com `import type`) e `erasableSyntaxOnly` (sem `enum`, `namespace` nem parameter properties).
- O ESLint aplica `react-hooks/purity`: nada de `Date.now()` direto no render. Use helpers como `todayBRT()`.
- Os scripts em `scripts/*.mjs` (`npm run fetch-avatars`, `node scripts/fetch-espn-avatars.mjs`) **geram** `src/data/playerPhotos.ts` e `src/data/playerPhotosEspn.ts`. Hoje os dois estão vazios, à espera das convocações. Não edite à mão.

## Regras do projeto

- Todo texto visível ao usuário em **PT-BR**, incluindo nomes de seleções (Holanda, EUA, Coreia do Norte…). O torneio é feminino: "jogadoras", "goleira", "artilheiras".
- Hooks React sempre **antes** de qualquer `return` antecipado.
- Nada de biblioteca de animação: use CSS puro (`@keyframes`) ou Tailwind. Gráficos e campo tático são SVG puro.
- Prefira editar arquivos existentes a criar novos.
- **Sem backend e sem bolão**, por decisão do dono do projeto (11/dez/2026). Toda funcionalidade tem que caber no navegador: `localStorage`, links compartilháveis ou arquivos gerados no build. Contas, login, ligas, enquetes com votos agregados e push com o app fechado ficam de fora.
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
   - `utils/pathToFinal.ts` deriva do chaveamento o caminho de quem termina em 1º ou 2º de cada grupo (datas, sedes, adversária possível). `PathToFinal` o mostra na página da seleção e no Início até o fim da fase de grupos.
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
   - Barra ao vivo (`LiveBar`, montada em `App.tsx`): com jogo em andamento, placar e minuto em qualquer tela, a favorita primeiro. No celular fica fixa sobre a barra inferior (reserva o espaço com a variável CSS `--live-bar`); no computador, logo abaixo das abas. Some na página do próprio jogo. O placar do primeiro jogo ao vivo também vai na frente do título da aba (`liveTitlePrefix`, em `utils/liveTitle.ts`). Os jogos vêm de `useLiveMatches`, que só deriva de `useResolvedFixtures`.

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

Todas as datas e horários locais estão fixos em **BRT (UTC-3)**. Use `todayBRT()`, `brtDateOf()` (instante UTC da ESPN → dia em BRT, ambos em `data/tournament.ts`) e os helpers de `utils/matchDate.ts`. Jogo sem horário conta como futuro até o fim do seu dia. Não compare com `new Date()` ingênuo.

### Roteamento e deploy

- O base path vive só em `vite.config.ts` (`base: '/copa-do-mundo/'`) e precisa bater com o nome do repo. O `BrowserRouter` de `main.tsx` deriva o `basename` de `import.meta.env.BASE_URL`, e `404.html`, `index.html` e o manifest usam caminhos relativos.
- As rotas são `lazy()` em `src/App.tsx`. Uma rota nova exige:
  - o lazy import e o `<Route>` no `App.tsx`;
  - o destino em `components/TabNav.tsx` (`PRIMARY` ou `SECONDARY`), se for uma aba (rotas de detalhe como `/team/:slug` e `/jogo/:numero` não entram);
  - título e descrição em `src/data/routeMeta.ts`, e a rota em `prerenderRoutes()` para ter HTML próprio no build.
- **Navegação:** no desktop, abas no topo (`TabNav`): Início, Jogos, Grupos, Chave, a seleção favorita e as secundárias. No celular, barra inferior (`BottomNav`) com Início, Jogos, Grupos, Chave e "Mais", um `<dialog>` com a favorita no topo.
  - "Grupos" reúne grupos e classificação: `/classificacao` redireciona para `/grupos`.
  - "Chave" reúne `/knockout` (oficial) e `/bracket` (palpite), com o `BracketModeSwitch`.
- **Início (`/`, `HomeView`):** a "Central da Copa". O conteúdo muda pela data (BRT):
  - antes da Copa: favorita (próximo jogo, tabela do grupo, caminho até a final), calendário das fases, agenda e notícias;
  - durante: jogos de hoje com os ao vivo no topo (ou o próximo dia de jogos), "desde a sua última visita" (`…:last-visit:v1`) e a favorita;
  - depois: a final e a campeã.
  - Só compõe stores que já existem. O estado de qualquer jogo, de grupos ou de mata-mata, vem de `useResolvedFixtures`.
- **Sedes (`/sedes`, `/sedes/:slug`, `VenuesView`):** as 8 cidades, derivadas só de `FIXTURES` por `utils/venues.ts` (`VENUES`, `venueBySlug`, `venuePath`, `venueSlugOf`, `groupTeamsAt`). O slug é `toSlug(cidade)`. Capacidade e outros fatos de estádio só entram com fonte oficial citada. A ficha da página do jogo liga o estádio à sede.
- **História (`/historia`, `HistoryView`):** finais, pódio, Chuteira de Ouro e a campanha do Brasil de 1991 a 2023 ficam em `data/history.ts`, conferidos nas fontes de `HISTORY_SOURCES`. Não acrescente dado sem fonte. Os títulos por seleção são derivados das finais (`titlesByTeam`), e os testes cruzam o pódio com a campanha do Brasil e os totais. Quando a Copa de 2027 terminar, acrescente a edição.
- **Chances (`/chances`, `ChancesView`):** estimativa por simulação (Monte Carlo, 20 mil Copas) da chance de cada seleção terminar em 1º, passar do grupo e chegar a cada fase. A página da seleção mostra o resumo (`TeamChances`).
  - O modelo é lógica pura em `utils/chances.ts`: força pelos pontos do ranking FIFA (`data/fifaRanking.ts`), bônus de mando da sede, gols por Poisson, desempate do simulador (`rankGroup`) com sorteio no que sobra, prorrogação e pênaltis no mata-mata. É determinístico (semente fixa).
  - A repescagem é jogada dentro de cada simulação entre as candidatas de `PLAYOFF_CANDIDATES` (`data/groups.ts`).
  - Roda num Web Worker (`workers/chances.worker.ts`; `worker.format: 'es'` no `vite.config.ts`), com cache de módulo por entrada em `hooks/useChances.ts`. A entrada são só resultados reais encerrados, então o polling ao vivo não refaz a conta.
  - A página diz "Estimativa" e explica o método ao lado, com as fontes. Mudar um parâmetro do modelo exige atualizar esse texto.
- O Início tem o card "Conheça a Copa", com atalhos para Sedes, História e Chances.
- **Agendas assináveis:** o plugin `agendaFiles` (`vite.config.ts`) gera `agenda/copa.ics` e `agenda/<slug>.ics` (fase de grupos de cada seleção) com `agendaFeeds()` (`utils/calendar.ts`). No `npm run dev`, um middleware serve os mesmos arquivos.
  - `CalendarSubscribe` oferece Google (`calendar/render?cid=webcal://…`, não documentado), `webcal://` (Apple), copiar o link (Outlook e outros) e uma cópia avulsa.
  - Os UIDs são estáveis (`M1@copa2027f`): preencher `time` em `matches.ts` e publicar atualiza a agenda de quem assinou.
  - `utils/calendar.ts` também roda no Node (build): nada de DOM ali.
- **SEO e prévias:** o plugin `seoPages` (`vite.config.ts`) gera no build um HTML por rota de `prerenderRoutes()`, em `rota.html` e `rota/index.html`. Cada um tem título, descrição, canonical e Open Graph (`public/og.jpg`, 1200×630). O plugin também gera o `sitemap.xml`.
  - As 64 páginas de jogo levam também dados estruturados `SportsEvent` (`matchJsonLd` em `routeMeta.ts`). Vaga ainda sem seleção não vira `homeTeam`/`awayTeam`.
- **Página do jogo (`/jogo/1` … `/jogo/64`, `MatchPage`):** placar ou horário, ficha do jogo, detalhes da ESPN (`MatchDetailsPanel`), o grupo ou o que está em jogo no mata-mata, e os jogos vizinhos.
  - O número é o oficial da FIFA. Use `matchPath`, `matchNumber`, `fixtureByNumber` e `matchStageLabel` (`utils/matchDate.ts`), nunca a URL montada à mão.
  - Linkam para ela: `MatchRow` (Início), os cards de `/jogos`, a lista de jogos da seleção, os jogos do `GroupCard`, o quadro oficial (`ResultMatchCard`) e a análise do confronto.
  - Assim as rotas respondem 200, em vez de cair no 404.
  - No navegador, `useRouteMeta` (`App.tsx`) troca o `<title>` a cada rota.
- No GitHub Pages, as rotas dinâmicas (`/player/…`) ainda dependem do `public/404.html`. Ele codifica o path em `?p=/…`, que um script inline em `index.html` restaura. O mesmo script tira a barra final (`/jogos/` → `/jogos`).
- Push em `main` dispara `.github/workflows/deploy.yml`, que roda `npm ci`, `npm run lint`, `npm test` e `npm run build` (Node 24) e publica `dist/` no Pages. Lint ou teste falhando bloqueia o deploy.
- `public/sw.js` (PWA) só é registrado em produção. É network-first para assets do mesmo origin e nunca cacheia a ESPN. Só guarda resposta `ok`, e a navegação sem rede cai na página inicial em cache (`SHELL`). Troque o nome de `CACHE` (hoje `copa2027f-shell-v2`) quando o shell mudar de torneio ou quando corrigir o próprio SW.

### Componentes grandes, divididos

- Página da seleção: `TeamPage` (composição), `TeamSquad` (elenco e modal de jogadora), `TeamMatches` (linhas e destaques de jogo) e `utils/squad.ts` (modelo do elenco, lógica pura).
- Painel do jogo: `MatchDetailsPanel` (estatísticas, ficha, classificação), `MatchTimeline` (lances), `MatchExtras` (escalações, narração, últimos jogos, vídeos, notícias) e `utils/matchEvents.ts`.
- `/jogos`: `GamesView` (seções e filtros) e `GameCard` (card do jogo, sem a data, que fica no título do dia).
- `PastGameRow` é a linha única de jogo anterior (V/E/D, casa/fora), usada no painel e na análise do confronto.
- Em listas com `grid-cols-subgrid` em que a linha tem recuo lateral (`px-*`), as colunas das pontas precisam ser `auto`. O recuo entra nelas, e com largura fixa o conteúdo vaza.
- Arquivos `.tsx` exportam só componentes (regra `react-refresh/only-export-components`). Constantes e funções compartilhadas vão para `utils/` ou `data/`.

### Estado do cliente

- Não há Context. Os únicos stores globais são de módulo, com `useSyncExternalStore`: o scoreboard (`useScoreboard`), a preferência de alertas (`useGoalAlerts`), a seleção favorita (`useFavoriteTeam`, chave `…:favorite:v1`) e o cache das chances (`useChances`, só em memória).
- **Seleção favorita:** sem escolha, `slug` é null e as telas sugerem a seleção da casa (`SUGGESTED_FAVORITE`), sem tratá-la como escolhida.
  - Ela aparece no Início, na aba da favorita, com destaque na tabela do grupo (`GroupCard`) e nos cards de `/jogos`, e no filtro "Só {seleção}".
  - Na página da seleção, o botão "Favoritar" alterna a escolha.
  - A lista de seleções definidas é `DEFINED_TEAMS` (`data/groups.ts`), que exclui as vagas da repescagem.
- O `localStorage` usa chaves versionadas `${TOURNAMENT.storagePrefix}:<nome>:v<n>`, sempre com `try/catch` e validação de shape (ver `utils/myTeamStorage.ts`).
- O app só mostra placar real: o da ESPN ou o fixo de `matches.ts`. A edição manual de placar foi removida, e nada digitado pelo usuário pode aparecer como resultado oficial. Os ids de jogo (M1…) se repetem entre torneios, então nunca reaproveite o prefixo.
- **Simulador (`/bracket`, `BracketView`):** tem duas etapas.
  - **Grupos (`GroupSimCard`):** placar dos 48 jogos ou a ordem direta do grupo. Os resultados reais encerrados entram travados.
  - **Mata-mata:** as oitavas saem dos grupos (`seedKnockout`). As seleções reais da ESPN prevalecem, e os palpites são por nome do time.
  - Só dá para escolher quem avança com as duas seleções do jogo definidas (`pickWinner` e `MatchCard`). Um palpite guardado sem adversária fica dormente e passa a valer quando ela aparecer. Assim não existe campeã sem final.
- **Lógica pura do simulador (`utils/simulator.ts`):**
  - Desempate pelos critérios da Copa Feminina 2023, porque o regulamento de 2027 ainda não saiu: pontos, saldo, gols e, entre as empatadas, pontos, saldo e gols.
  - O empate que sobra (fair play e sorteio, no torneio) a pessoa resolve (`ties`). Se o regulamento de 2027 mudar a ordem, ajuste `rankGroup` e os testes.
  - O palpite inteiro cabe num link curto `?s=1.…` (`encodeSim`) e fica em `…:simulador:v1`. Links antigos `?b=` (só o mata-mata, base64url) ainda abrem.
  - **Imagem do palpite (`PalpiteImage`):** um SVG de 1080×1350 (campeã, pódio, 1º de cada grupo) desenhado com `FlagInSvg`, convertido em PNG no navegador por `utils/svgImage.ts`. No celular vai pela folha de compartilhamento (`utils/share.ts`); no computador, baixar (`utils/download.ts`) ou copiar. O SVG precisa ser autocontido: atributos em vez de classes, fontes do sistema, nada externo. A imagem diz "palpite" em destaque e só mostra o que a pessoa escolheu.
- `useSimulation` junta o palpite com os resultados reais e o quadro, e é usado também pelo card do Início. `resolveBracket` (`utils/bracketUtils.ts`) propaga os vencedores; o reset em cascata usa BFS sobre `next`.
- Eliminatórias e Simulador usam o mesmo `BracketBoard`, que se alinha sozinho, sem offsets fixos. A disputa do 3º lugar vai em `finalExtra`. Abaixo de 640 px ele mostra uma fase por vez, com abas, em vez da rolagem lateral.

### Tema e estilo

- `next-themes` com `attribute="class"`, `defaultTheme="light"` e `enableSystem={false}`. O toggle é binário light↔dark. O Tailwind usa `darkMode: 'class'`.
- Toda cor clara precisa do par `dark:`. Os tokens estão em `src/utils/theme.ts`. Escala padrão: página `gray-50`/`gray-900`, card `white`/`gray-800`, thead `gray-50`/`gray-700`, borda `gray-200`/`gray-700`.
- **Legibilidade:**
  - Texto secundário é `text-gray-500 dark:text-gray-400` (≥ 4,5:1). Não use `text-gray-400` sem par escuro nem `dark:text-gray-500` em texto.
  - O piso é `text-xs` (12 px). Exceções de 10 px só para glifos em bolinhas, eixo de gráfico, unidade da contagem regressiva e selo de vídeo.
- **Dados alinhados:** lista com campos que se repetem linha a linha (fase, dia, data, cidade, placar) vai em colunas reais. Use `<table>`, grid com colunas fixas ou `subgrid`, com `tabular-nums`. Não use texto corrido com "·", que desalinha quando as larguras variam. Confira em 1440 px e 390 px.
- **Datas na interface:** use `utils/dates.ts` (`dayMonth` "10/7", `weekdayShort` "sáb", `weekdayDayMonth` "sáb, 10/7", `dayMonthName` "24 jun", `dayMonthLong`, `fullDate`, `timeAgo`). Não crie cópias locais.
- Ícones são do `lucide-react`. Não use emoji como ícone, exceto nas medalhas da artilharia e na bola dos gols. Cartões e substituições da linha do tempo são desenhados (`EventIcon`, em `MatchTimeline.tsx`), com rótulo para leitor de tela.
- Selos de fase (`PhaseBadge`, em `GameCard.tsx`) usam só três cores: grupos (verde), mata-mata (azul) e final (dourado).
- Vaga vazia do mata-mata mostra a origem oficial ("Vencedora do Jogo 49", `slotSourceLabel` em `data/bracket.ts`), não "A definir".
- O ícone do app é o troféu do Lucide em dourado sobre o verde. Ficam em `public/favicon.svg` e `public/icons/` (192, 512, maskable 512 e apple-touch 180). Os PNG foram gerados do SVG com o Chrome headless; se o desenho mudar, gere de novo.
- **Bandeiras:**
  - Renderize sempre com `<Flag emoji={...} />` (`components/Flag.tsx`, SVGs do `country-flag-icons`), nunca o emoji cru: o Windows não desenha bandeira emoji.
  - Os dados continuam em emoji. Uma seleção nova precisa entrar no mapa `FLAGS` de `Flag.tsx`.
  - A única exceção é dentro de `<option>`, que não aceita SVG.
- **Cabeçalho:** o hero completo (contagem regressiva) só aparece no Início e só antes da Copa. Durante o torneio, o Início abre direto nos jogos do dia, e as outras rotas usam a barra compacta (`Header.tsx`). As abas (`TabNav`) ficam fixas no topo.

## Atualizações previstas

- **Horários oficiais:** preencher `time` em `matches.ts`.
- **Repescagem:** substituir os placeholders em `groups.ts` e `matches.ts`, e incluir a seleção em `teamCodes.ts` e `espnTeams.ts`. Tirar a vaga de `PLAYOFF_CANDIDATES`; a seleção já tem pontos em `fifaRanking.ts`.
- **Ranking FIFA:** a FIFA atualiza o ranking feminino em 8/mar/2027 (e de novo antes da Copa). Trocar `FIFA_RANKING_DATE` e os pontos em `data/fifaRanking.ts`, lidos na tabela completa de inside.fifa.com.
- **Convocações:** criar os elencos em `src/data/teams/` e rodar os scripts de fotos.
