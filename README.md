# 🏆 Copa do Mundo Feminina 2027

> 32 seleções. 8 grupos. 64 jogos. 8 sedes. 1 troféu — no Brasil.
> Acompanhe os grupos, a classificação e o mata-mata ao vivo, monte o seu palpite e leve os jogos para a agenda.

---

## O que é isso?

Uma SPA 100% estática sobre a Copa do Mundo Feminina da FIFA 2027, de 24 de junho a 25 de julho, com jogos em 8 cidades brasileiras. Os grupos são os do sorteio oficial de 11/dez/2026.

Não tem backend. O calendário, os grupos e o chaveamento ficam em constantes TypeScript. Placares, classificação, mata-mata, notícias e detalhes das partidas vêm direto da **API pública da ESPN** (liga `fifa.wwc`), chamada pelo próprio navegador: o CORS é aberto e não precisa de chave.

> A versão anterior do app, da Copa do Mundo masculina 2026, está preservada na tag git `copa-2026-masculina`.

---

## Funcionalidades

| Feature | Descrição |
|---|---|
| 🗂 **Grupos** | 8 grupos (A–H) com os jogos de cada um. As vagas da repescagem aparecem como "A definir". Busca por seleção. |
| 📊 **Classificação** | Tabelas ao vivo (ESPN), com o cenário de classificação dos 2 primeiros de cada grupo. |
| 📋 **Eliminatórias** | Quadro oficial das oitavas à final, mais a disputa do 3º lugar, preenchido ao vivo. |
| 🔮 **Simulador** | Palpite do mata-mata a partir dos resultados reais, compartilhável por link (`?b=`). |
| 📅 **Jogos** | Os 64 jogos com data, estádio e cidade, e horário de Brasília assim que a FIFA divulgar. Detalhes de cada partida: lances, mapa de chutes, momentum, estatísticas e escalações. |
| 👕 **Perfil de seleção** | Jogos, cores, recorde no torneio e análise do confronto. Elenco e escalação aparecem quando há convocação. |
| 📰 **Notícias** | Manchetes da ESPN em português. |
| 🌟 **Destaques** | Artilharia e gols do torneio, ao vivo. |
| 🗓 **Agenda** | Exporta jogos em `.ics`. Jogo sem horário vira evento de dia inteiro. |
| 🔔 **Alerta de gols** | Notificação no navegador quando sai gol. |
| 🌙 **Tema dark/light** | Alternância manual pelo ícone no cabeçalho. |
| 📲 **PWA** | Instalável, com shell offline básico. |

Busca, Comparar, Minha Seleção e o perfil de jogadora ficam em **"Em breve"** até as convocações oficiais (ver [Como atualizar](#como-atualizar-quando-sair-novidade)).

---

## Como rodar

**Pré-requisito:** Node.js 20 (o mesmo do CI)

```bash
npm install
npm run dev
```

Acesse [http://localhost:5173/copa-do-mundo-2026/](http://localhost:5173/copa-do-mundo-2026/). O caminho base segue o nome do repositório no GitHub Pages.

### Outros comandos

```bash
npm run build    # tsc -b && vite build
npm run lint     # ESLint
npm run preview  # preview do build
```

---

## Rotas

| Rota | Página |
|---|---|
| `/grupos` | Fase de grupos (com busca) |
| `/classificacao` | Classificação ao vivo |
| `/knockout` | Eliminatórias — quadro oficial |
| `/bracket` | Simulador de palpite |
| `/jogos` | Calendário completo |
| `/team/brasil` | Atalho para a página do Brasil 🇧🇷 |
| `/team/:slug` | Perfil de qualquer seleção |
| `/noticias` | Notícias |
| `/destaques` | Artilharia e gols |
| `/busca`, `/comparar`, `/minha-selecao`, `/player/:teamSlug/:playerNumber` | Telas de jogadoras (aguardam as convocações) |

---

## Stack

| Camada | Tecnologia |
|---|---|
| Framework | React 19 |
| Linguagem | TypeScript 6 (`strict: true`) |
| Bundler | Vite 8 |
| Estilo | Tailwind CSS **3.4** |
| Roteamento | React Router 7 |
| Ícones | Lucide React |
| Tema | next-themes |

---

## Dados e fontes

- **Torneio:** `src/data/tournament.ts` reúne nome, período, país-sede, liga e temporada da ESPN e o prefixo do `localStorage`.
- **Calendário:** `src/data/matches.ts` tem os 64 jogos (M1–M64). A numeração, os grupos e o chaveamento vêm da API da FIFA (`idCompetition=103`, `idSeason=289120`). As seleções de cada jogo e o id do evento (`espnId`) vêm da ESPN. As duas fontes foram cruzadas por data e cidade-sede, e os 64 jogos casaram.
- **Grupos:** `src/data/groups.ts`, com o sorteio de 11/dez/2026.
- **Chaveamento:** `src/data/bracket.ts`, derivado de `matches.ts`. Oitavas 1A×2B, 1C×2D…; quartas W49×W50…
- **Ao vivo:** os hooks em `src/hooks/` consultam a ESPN. O scoreboard da temporada vem numa única chamada (`?dates=2027`), porque o filtro por intervalo de datas responde 400.
- **Horários:** ainda não divulgados pela FIFA (`time: null`, exibido como "A definir").
- **Repescagem:** 3 vagas (Grupos A, D e E) seguem como placeholder.

---

## Como atualizar quando sair novidade

- **Horários dos jogos:** preencha `time` (`"HH:MM"` em horário de Brasília) em `src/data/matches.ts`.
- **Seleções da repescagem:** atualize nome e bandeira em `groups.ts` (removendo `isPlaceholder`) e em `matches.ts`, e adicione o código em `teamCodes.ts` (slug → código FIFA, confederação) e o id em `espnTeams.ts` (veja `/apis/site/v2/sports/soccer/fifa.wwc/teams`).
- **Convocações:** adicione os elencos em `src/data/teams/` (um arquivo por grupo, incluído em `CURATED` no `index.ts`). Isso liga automaticamente Busca, Comparar e Minha Seleção. As fotos saem dos scripts `scripts/fetch-*.mjs`. Durante o torneio, a página da seleção usa o elenco da ESPN.

---

## Decisões técnicas relevantes

- **Tailwind v3** fixado (a v4 tem breaking changes).
- **Sem Context/Store global.** O estado é local, e os dados ao vivo ficam nos hooks.
- **Casamento ESPN ↔ dados locais** pelo id do evento ESPN (`espnId`). Como fallback, usa o par de códigos FIFA + data (grupos) ou data + cidade (mata-mata).
- **Endpoints da ESPN sem CORS** (`/teams/{id}`) não são usados: as cores vêm da core API e o recorde vem da classificação.
- **Elenco da ESPN** só é usado a partir do início do torneio. Antes disso, ela devolve listas antigas (Copa 2023) rotuladas como 2027.
- **Polling** só durante o torneio. Fora dele, há uma busca por visita.
- **Placares manuais e Minha Seleção** ficam no `localStorage` com prefixo `copa2027f:`.
- **Fuso BRT fixo**, o fuso do país-sede.

---

*POC desenvolvida com [OpenCode](https://opencode.ai) + Serena MCP e Claude Code.*
