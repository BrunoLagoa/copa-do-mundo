/**
 * Perfil da seleção, REAL e ao vivo, direto da ESPN (liga `fifa.wwc`).
 *
 * Três chamadas, sem backend e sem chave — só endpoints com CORS aberto:
 *   - core API `/leagues/{liga}/teams/{id}` → cores e escudo;
 *   - `/standings`                         → recorde no torneio (J/V/E/D, GP/GC,
 *                                            saldo, pontos) e posição no grupo;
 *   - `/teams/{id}/roster`                 → elenco: nº, posição, idade, foto.
 *
 * ⚠️ O detalhe do site API (`/teams/{id}`) NÃO manda `access-control-allow-origin`
 * — o browser bloqueia. Por isso cores vêm da core API e o recorde da classificação.
 * As chamadas são independentes (`allSettled`): uma falha não derruba as outras.
 *
 * O ID ESPN vem do slug PT-BR via `espnIdForSlug`. Recorde/posição são "ao vivo"
 * → poll de 60s com a aba visível durante o torneio; o elenco muda pouco → busca
 * 1x por seleção, e só a partir do início do torneio (`isEspnRosterTrusted`).
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { espnIdForSlug } from '../data/espnTeams';
import { TOURNAMENT, isEspnRosterTrusted, isTournamentLive } from '../data/tournament';
import { ESPN_SITE, ESPN_STANDINGS } from '../utils/espn';
import { fetchJson } from '../utils/fetchJson';

const ROSTER_BASE = `${ESPN_SITE}/teams`;
const CORE_TEAMS = `https://sports.core.api.espn.com/v2/sports/soccer/leagues/${TOURNAMENT.espnLeague}/teams`;
const POLL_MS = 60_000;

export type PosGroup = 'GK' | 'DEF' | 'MID' | 'FWD';

export interface TeamRecord {
  played: number;
  wins: number;
  draws: number;
  losses: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
  points: number;
}

export interface EspnPlayer {
  id: string;
  name: string;
  shortName: string;
  fullName: string | null;
  number: number | null;
  posGroup: PosGroup;
  posName: string;
  age: number | null;
  dateOfBirth: string | null;
  height: string | null;
  weight: string | null;
  photo: string | null;
  flag: string | null;
  injured: boolean;
  injuryDetail: string | null;
  status: string | null;
  citizenship: string | null;
  birthCountry: string | null;
  birthCity: string | null;
}

export interface TeamInfo {
  id: string;
  color: string | null;
  altColor: string | null;
  logo: string | null;
  /** "1º no Grupo A" — só depois do 1º jogo (antes a ordem da ESPN é arbitrária). */
  standingSummary: string | null;
  record: TeamRecord | null;
}

export interface TeamProfileState {
  loading: boolean;
  error: boolean;
  available: boolean;
  info: TeamInfo | null;
  players: EspnPlayer[];
  lastUpdated: Date | null;
}

/* eslint-disable @typescript-eslint/no-explicit-any */

const POS_GROUP: Record<string, PosGroup> = { G: 'GK', D: 'DEF', M: 'MID', F: 'FWD' };
const POS_ORDER: Record<PosGroup, number> = { GK: 0, DEF: 1, MID: 2, FWD: 3 };

/** stats da ESPN (recorde do time ou linha da classificação) → TeamRecord. */
function parseRecordStats(stats: any[] | undefined): TeamRecord | null {
  if (!Array.isArray(stats)) return null;
  const get = (n: string): number => Number(stats.find((s) => s?.name === n)?.value ?? 0);
  const played = get('gamesPlayed');
  const losses = get('losses');
  const draws = get('ties');
  const winsRaw = stats.find((s) => s?.name === 'wins')?.value;
  const wins = winsRaw != null ? Number(winsRaw) : Math.max(0, played - losses - draws);
  return {
    played,
    wins,
    draws,
    losses,
    goalsFor: get('pointsFor'),
    goalsAgainst: get('pointsAgainst'),
    goalDiff: get('pointDifferential'),
    points: get('points'),
  };
}

/** Cores e escudo da core API da ESPN. */
function parseCoreTeam(team: any): Pick<TeamInfo, 'color' | 'altColor' | 'logo'> {
  return {
    color: team?.color ?? null,
    altColor: team?.alternateColor ?? null,
    logo: team?.logos?.[0]?.href ?? null,
  };
}

/** Linha da seleção na classificação → recorde + "1º no Grupo A". */
function parseStandingFor(json: any, id: string): Pick<TeamInfo, 'record' | 'standingSummary'> | null {
  const groups: any[] = Array.isArray(json?.children) ? json.children : [];
  for (const g of groups) {
    const entries: any[] = g?.standings?.entries ?? [];
    const entry = entries.find((e) => String(e?.team?.id) === id);
    if (!entry) continue;
    const record = parseRecordStats(entry.stats);
    const rank = Number(entry.stats?.find((s: any) => s?.name === 'rank')?.value ?? 0);
    const letter = String(g?.name ?? '').replace(/group/i, '').trim().toUpperCase();
    const standingSummary = record && record.played > 0 && rank > 0 && letter ? `${rank}º no Grupo ${letter}` : null;
    return { record, standingSummary };
  }
  return null;
}

function parseRoster(json: any): EspnPlayer[] {
  // Elenco de outra temporada (a ESPN ainda devolve o da Copa 2023 para várias
  // seleções) não é a convocação deste torneio → descarta.
  if (Number(json?.season?.year) !== TOURNAMENT.espnSeason) return [];
  const athletes: any[] = Array.isArray(json?.athletes) ? json.athletes : [];
  const players: EspnPlayer[] = athletes.map((a) => {
    const abbr: string = a?.position?.abbreviation ?? '';
    const jersey = a?.jersey != null ? parseInt(String(a.jersey), 10) : NaN;
    const injury = Array.isArray(a?.injuries) && a.injuries.length > 0 ? a.injuries[0] : null;
    return {
      id: String(a?.id ?? ''),
      name: a?.displayName ?? a?.fullName ?? '—',
      shortName: a?.shortName ?? a?.displayName ?? '—',
      fullName: a?.fullName ?? null,
      number: Number.isFinite(jersey) ? jersey : null,
      posGroup: POS_GROUP[abbr] ?? 'MID',
      posName: a?.position?.name ?? '',
      age: a?.age != null ? Number(a.age) : null,
      dateOfBirth: a?.dateOfBirth ?? null,
      height: a?.displayHeight ?? null,
      weight: a?.displayWeight ?? null,
      photo: a?.headshot?.href ?? null,
      flag: a?.flag?.href ?? null,
      injured: Boolean(injury),
      injuryDetail: injury?.detail ?? injury?.type?.description ?? injury?.status ?? null,
      status: a?.status?.type ?? a?.status?.name ?? null,
      citizenship: a?.citizenship ?? a?.citizenshipCountry ?? null,
      birthCountry: a?.birthPlace?.country ?? a?.citizenship ?? null,
      birthCity: a?.birthPlace?.city ?? null,
    };
  });
  // Ordena por linha (GK→FWD) e, dentro da linha, por número da camisa.
  return players.sort(
    (x, y) =>
      POS_ORDER[x.posGroup] - POS_ORDER[y.posGroup] ||
      (x.number ?? 99) - (y.number ?? 99),
  );
}

/* eslint-enable @typescript-eslint/no-explicit-any */

export function useTeamProfile(slug: string | undefined): TeamProfileState {
  const id = slug ? espnIdForSlug(slug) : null;

  const [info, setInfo] = useState<TeamInfo | null>(null);
  const [players, setPlayers] = useState<EspnPlayer[]>([]);
  const [available, setAvailable] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  // Reset ao trocar de seleção (padrão React de "resetar estado quando a key muda",
  // feito na renderização — evita dados do time anterior piscarem).
  const [trackedId, setTrackedId] = useState(id);
  if (trackedId !== id) {
    setTrackedId(id);
    setInfo(null);
    setPlayers([]);
    setAvailable(false);
    setError(false);
    setLastUpdated(null);
  }

  // Recorde/posição mudam ao vivo; elenco quase nunca → busca só na 1ª vez.
  const fetchProfile = useCallback(
    async (withRoster: boolean) => {
      if (!id) return;
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      setLoading(true);
      try {
        // SEM lang=pt: localizaria códigos de posição e siglas, quebrando o
        // agrupamento por posição e o casamento por código.
        // Cache curto compartilhado: a classificação é a mesma do useStandings.
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const getJson = (url: string, maxAgeMs: number) => fetchJson<any>(url, { signal: ctrl.signal, maxAgeMs });
        const [teamRes, standingsRes, rosterRes] = await Promise.allSettled([
          getJson(`${CORE_TEAMS}/${id}`, 10 * 60_000),
          getJson(ESPN_STANDINGS, 30_000),
          withRoster && isEspnRosterTrusted()
            ? getJson(`${ROSTER_BASE}/${id}/roster`, 10 * 60_000)
            : Promise.resolve(null),
        ]);
        if (ctrl.signal.aborted) return;
        if (teamRes.status === 'rejected' && standingsRes.status === 'rejected') {
          throw teamRes.reason;
        }
        const brand = teamRes.status === 'fulfilled' ? parseCoreTeam(teamRes.value) : null;
        const standing = standingsRes.status === 'fulfilled' ? parseStandingFor(standingsRes.value, id) : null;
        // Mantém o que já havia quando só uma das fontes falha num poll.
        setInfo((prev) => ({
          id,
          color: brand?.color ?? prev?.color ?? null,
          altColor: brand?.altColor ?? prev?.altColor ?? null,
          logo: brand?.logo ?? prev?.logo ?? null,
          standingSummary: standing ? standing.standingSummary : prev?.standingSummary ?? null,
          record: standing ? standing.record : prev?.record ?? null,
        }));
        if (withRoster && rosterRes.status === 'fulfilled' && rosterRes.value) {
          setPlayers(parseRoster(rosterRes.value));
        }
        setAvailable(true);
        setError(false);
        setLastUpdated(new Date());
      } catch (err) {
        if ((err as Error).name !== 'AbortError') setError(true);
      } finally {
        setLoading(false);
      }
    },
    [id],
  );

  useEffect(() => {
    if (!id) return;

    const initial = setTimeout(() => void fetchProfile(true), 0);
    const tick = () => {
      // Fora do período do torneio recorde/posição não mudam → sem polling.
      if (document.visibilityState === 'visible' && isTournamentLive()) void fetchProfile(false);
    };
    const timer = setInterval(tick, POLL_MS);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearTimeout(initial);
      clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
      abortRef.current?.abort();
    };
  }, [id, fetchProfile]);

  return useMemo(
    () => ({ loading, error, available, info, players, lastUpdated }),
    [loading, error, available, info, players, lastUpdated],
  );
}
