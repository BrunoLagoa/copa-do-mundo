/**
 * Placares ao vivo — 100% client-side, direto da API pública da ESPN.
 *
 * Por que ESPN: é a única fonte que junta os 3 requisitos para um site estático
 * (GitHub Pages, sem backend):
 *   1. CORS aberto (`access-control-allow-origin: *`) → o browser chama direto;
 *   2. Sem chave/secret → nada exposto, nada pra configurar;
 *   3. Jogo ao vivo de verdade (`state: in` + minuto via `displayClock`).
 *
 * Rede: os eventos vêm do store compartilhado `useScoreboard` (uma requisição
 * para o app inteiro, com polling de 5 s durante jogo ao vivo). Este hook só
 * casa os eventos com os fixtures locais.
 *
 * Casamento jogo-da-ESPN ↔ fixture local (M1…M48): pelo id do evento ESPN
 * gravado em cada fixture (`espnId`); se a ESPN recriar o evento, cai no par de
 * códigos FIFA {casa, fora} + data. Só a fase de grupos passa por aqui — o
 * mata-mata vem do `useKnockoutBracket`.
 */

import { useCallback, useMemo } from 'react';
import { FIXTURES } from '../data/matches';
import { codeForSlug } from '../data/teamCodes';
import { useScoreboard } from './useScoreboard';

/** Estatísticas de um time num jogo (vindas da ESPN, podem faltar). */
export interface TeamStats {
  possession: number | null;   // % posse de bola
  shots: number | null;        // finalizações totais
  shotsOnTarget: number | null;// finalizações no gol
  corners: number | null;      // escanteios
  fouls: number | null;        // faltas cometidas
}

/** Identidade visual de um time vinda da ESPN. */
export interface TeamBrand {
  id: string | null;       // id do time na ESPN (orienta a timeline)
  logo: string | null;     // URL do escudo/bandeira (CDN ESPN)
  color: string | null;    // cor primária (hex sem #)
  altColor: string | null; // cor alternativa (hex sem #) — usada quando a primária é clara demais
}

/** Placar ao vivo resolvido para um fixture local. */
export interface LiveScore {
  home: number;
  away: number;
  clock: string | null; // ex. "67'", "90'+8'" — só quando ao vivo
  isLive: boolean;       // state === 'in'
  isFinished: boolean;   // state === 'post'
  isPre: boolean;        // state === 'pre' (ainda não começou)
  /** Rótulo pt-BR do momento do jogo: "1º tempo", "Intervalo", "2º tempo", "Encerrado". */
  statusDetail: string;
  period: number;        // 1, 2, 3 (prorrogação)…
  /** Local do jogo segundo a ESPN (pode complementar o fixture local). */
  venue: { name: string | null; city: string | null; country: string | null } | null;
  /** Forma recente — string tipo "DWDDW" (mais recente à direita). */
  homeForm: string | null;
  awayForm: string | null;
  /** Estatísticas ao vivo (já vêm no scoreboard, sem fetch extra). */
  stats: { home: TeamStats; away: TeamStats } | null;
  /** Emissoras informadas pela ESPN (grade dos EUA). */
  broadcasts: string[];
  /** ID do evento na ESPN — usado para deep link e para buscar detalhes. */
  espnEventId: string | null;
  homeBrand: TeamBrand | null;
  awayBrand: TeamBrand | null;
}

export interface LiveScoresState {
  /** true assim que a ESPN responde válido ao menos uma vez → mostra a barra */
  available: boolean;
  /** Placar autoritativo — só jogos ao vivo/encerrados (futuros retornam null). */
  getLive: (matchId: string) => LiveScore | null;
  /** Entrada da ESPN em qualquer estado (inclui futuros) — p/ painel de detalhes. */
  getEntry: (matchId: string) => LiveScore | null;
  lastUpdated: Date | null;
  liveCount: number;
  loading: boolean;
  error: boolean;
}

interface FixtureRef {
  id: string;
  date: string;            // ISO BRT "2027-06-24"
  homeCode: string | null; // código FIFA do mandante no NOSSO fixture (null = vaga a definir)
  awayCode: string | null;
}

interface FixtureIndex {
  byEspnId: Map<string, FixtureRef>;
  byPair: Map<string, FixtureRef[]>;
}

const pairKey = (a: string, b: string) => [a, b].sort().join('-');

/** Índices dos jogos da fase de grupos: id ESPN → fixture e par-de-códigos → fixtures. */
function buildFixtureIndex(): FixtureIndex {
  const byEspnId = new Map<string, FixtureRef>();
  const byPair = new Map<string, FixtureRef[]>();
  for (const f of FIXTURES) {
    if (f.phase !== 'group') continue;
    const ref: FixtureRef = {
      id: f.id,
      date: f.date,
      homeCode: codeForSlug(f.homeSlug),
      awayCode: codeForSlug(f.awaySlug),
    };
    byEspnId.set(f.espnId, ref);
    if (!ref.homeCode || !ref.awayCode) continue; // vaga da repescagem: só pelo id
    const key = pairKey(ref.homeCode, ref.awayCode);
    const list = byPair.get(key) ?? [];
    list.push(ref);
    byPair.set(key, list);
  }
  return { byEspnId, byPair };
}

/** Data UTC ISO → data no fuso BRT (UTC-3), ex. "2027-06-24". */
function brtDate(utcISO: string): string {
  const t = new Date(utcISO).getTime();
  return new Date(t - 3 * 3600_000).toISOString().slice(0, 10);
}

/* eslint-disable @typescript-eslint/no-explicit-any */

/** Lê uma estatística (por nome) do array competitor.statistics da ESPN. */
function statValue(stats: any[], name: string): number | null {
  const s = Array.isArray(stats) ? stats.find((x) => x?.name === name) : null;
  if (!s) return null;
  const v = parseFloat(s.displayValue ?? s.value);
  return Number.isFinite(v) ? v : null;
}

export function teamStats(competitor: any): TeamStats {
  const st: any[] = competitor?.statistics ?? [];
  return {
    possession: statValue(st, 'possessionPct'),
    shots: statValue(st, 'totalShots'),
    shotsOnTarget: statValue(st, 'shotsOnTarget'),
    corners: statValue(st, 'wonCorners'),
    fouls: statValue(st, 'foulsCommitted'),
  };
}

export function teamBrand(competitor: any): TeamBrand {
  return {
    id: competitor?.team?.id != null ? String(competitor.team.id) : null,
    logo: competitor?.team?.logo ?? null,
    color: competitor?.team?.color ?? null,
    altColor: competitor?.team?.alternateColor ?? null,
  };
}

/** Monta o rótulo pt-BR do momento do jogo a partir de state/period/status. */
export function statusLabel(state: string, period: number, status: any, clock: string | null): string {
  if (state === 'post') return 'Encerrado';
  if (state !== 'in') return '';
  const name: string = status?.type?.name ?? '';
  if (name.includes('HALFTIME')) return 'Intervalo';
  const suffix = clock ? ` · ${clock}` : '';
  if (period >= 3) return `Prorrogação${suffix}`;
  if (period === 2) return `2º tempo${suffix}`;
  return `1º tempo${suffix}`;
}

/**
 * Monta um LiveScore a partir de dois competitors JÁ orientados ao nosso
 * mandante/visitante (a ESPN pode inverter a ordem). Compartilhado entre o
 * scoreboard de grupos (este hook) e o do mata-mata (useKnockoutBracket), que
 * batem no mesmo endpoint e têm a mesma estrutura de evento.
 */
export function buildLiveScore(ourHome: any, ourAway: any, comp: any, e: any): LiveScore {
  const state: string = e?.status?.type?.state; // 'pre' | 'in' | 'post'
  const homeScore = parseInt(ourHome?.score, 10) || 0;
  const awayScore = parseInt(ourAway?.score, 10) || 0;
  const clock = state === 'in' ? (e?.status?.displayClock ?? null) : null;
  const period: number = Number(e?.status?.period) || 1;
  const v = comp?.venue;
  const broadcasts: string[] = Array.isArray(comp?.broadcasts)
    ? comp.broadcasts.flatMap((b: any) => (Array.isArray(b?.names) ? b.names : [])).filter(Boolean)
    : [];
  return {
    home: homeScore,
    away: awayScore,
    clock,
    isLive: state === 'in',
    isFinished: state === 'post',
    isPre: state === 'pre',
    statusDetail: statusLabel(state, period, e?.status, clock),
    period,
    venue: v
      ? { name: v?.fullName ?? null, city: v?.address?.city ?? null, country: v?.address?.country ?? null }
      : null,
    homeForm: ourHome?.form ?? null,
    awayForm: ourAway?.form ?? null,
    stats: { home: teamStats(ourHome), away: teamStats(ourAway) },
    broadcasts,
    espnEventId: e?.id != null ? String(e.id) : null,
    homeBrand: teamBrand(ourHome),
    awayBrand: teamBrand(ourAway),
  };
}

/** Acha o fixture local de um evento da ESPN: pelo id; senão pelo par de códigos + data. */
function findFixture(e: any, ca: string | undefined, cb: string | undefined, index: FixtureIndex): FixtureRef | null {
  const byId = e?.id != null ? index.byEspnId.get(String(e.id)) : undefined;
  if (byId) return byId;
  if (!ca || !cb) return null;
  const candidates = index.byPair.get(pairKey(ca, cb));
  if (!candidates?.length) return null;
  const day = brtDate(e.date);
  return candidates.find((c) => c.date === day) ?? (candidates.length === 1 ? candidates[0] : null);
}

/** Converte a resposta da ESPN num mapa fixtureId → LiveScore. */
function parseEspn(json: any, index: FixtureIndex): Record<string, LiveScore> {
  const out: Record<string, LiveScore> = {};
  const events: any[] = Array.isArray(json?.events) ? json.events : [];

  for (const e of events) {
    const comp = e?.competitions?.[0];
    const cs: any[] = comp?.competitors ?? [];
    if (cs.length < 2) continue;

    const [a, b] = cs;
    const ca: string | undefined = a?.team?.abbreviation;
    const cb: string | undefined = b?.team?.abbreviation;

    const fx = findFixture(e, ca, cb, index);
    if (!fx) continue;

    // Orienta tudo para o NOSSO mandante/visitante (a ESPN pode inverter). Vaga
    // ainda sem seleção (repescagem) → usa o lado informado pela própria ESPN.
    const aIsOurHome = fx.homeCode
      ? ca === fx.homeCode
      : fx.awayCode
        ? ca !== fx.awayCode
        : a?.homeAway === 'home';
    const ourHome = aIsOurHome ? a : b;
    const ourAway = aIsOurHome ? b : a;

    out[fx.id] = buildLiveScore(ourHome, ourAway, comp, e);
  }
  return out;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/** Índice dos fixtures da fase de grupos (estático: os dados locais não mudam em runtime). */
const FIXTURE_INDEX = buildFixtureIndex();

export function useLiveScores(): LiveScoresState {
  const { events, available, lastUpdated, loading, error } = useScoreboard();
  const scores = useMemo(() => parseEspn({ events }, FIXTURE_INDEX), [events]);

  const getLive = useCallback(
    (matchId: string): LiveScore | null => {
      const e = scores[matchId];
      return e && !e.isPre ? e : null; // futuros não exibem placar
    },
    [scores],
  );

  const getEntry = useCallback(
    (matchId: string): LiveScore | null => scores[matchId] ?? null,
    [scores],
  );

  const liveCount = useMemo(
    () => Object.values(scores).filter((s) => s.isLive).length,
    [scores],
  );

  return useMemo(
    () => ({ available, getLive, getEntry, lastUpdated, liveCount, loading, error }),
    [available, getLive, getEntry, lastUpdated, liveCount, loading, error],
  );
}
