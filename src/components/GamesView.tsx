import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, BellRing, CalendarX, CheckCircle, ChevronDown, ChevronRight, Clock, Landmark, MapPin, Radio, Star, Trophy } from 'lucide-react';
import {
  buildMatchList,
  getFixturesByPhase,
  type MatchEntry,
} from '../utils/matchDate';
import { FIXTURES } from '../data/matches';
import { CalendarSubscribe } from './CalendarSubscribe';
import { timeAgo } from '../utils/dates';
import { useFavoriteTeam } from '../hooks/useFavoriteTeam';
import { useLiveScores, type LiveScore } from '../hooks/useLiveScores';
import { matchPath } from '../utils/matchDate';
import { useKnockoutBracket, type KnockoutMatchData } from '../hooks/useKnockoutBracket';
import { useGoalAlertsPref, type GoalAlertsState } from '../hooks/useGoalAlerts';
import { FIXTURE_TO_BRACKET_ID } from '../data/bracket';
import { MatchDetailsPanel } from './MatchDetailsPanel';
import type { MatchPhase } from '../types';
import { Flag } from './Flag';

const ALL_MATCHES = buildMatchList();

const PHASE_BADGE: Record<MatchPhase, { label: string; classes: string }> = {
  group: { label: 'Grupos', classes: 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-200' },
  'round-of-16': { label: 'Oitavas', classes: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-200' },
  quarter: { label: 'Quartas', classes: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-200' },
  semi: { label: 'Semifinal', classes: 'bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-200' },
  third: { label: '3º lugar', classes: 'bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-200' },
  final: { label: 'Final', classes: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-200' },
};

const KO_PHASES: MatchPhase[] = ['round-of-16', 'quarter', 'semi', 'third', 'final'];

// ─── PhaseBadge ─────────────────────────────────────────────────────────────

function PhaseBadge({ phase }: { phase: MatchPhase }) {
  return (
    <span className={`text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded ${PHASE_BADGE[phase].classes}`}>
      {PHASE_BADGE[phase].label}
    </span>
  );
}

// ─── TeamCell ────────────────────────────────────────────────────────────────

function TeamCell({ slug, name, flag, side }: { slug: string; name: string; flag: string; side: 'home' | 'away' }) {
  const alignClass = side === 'home' ? 'text-right' : 'text-left';
  if (slug === 'tbd') {
    const isKnown = flag !== '🏳️'; // time confirmado pela ESPN, slug ainda não resolvido
    return (
      <div className={`flex flex-col items-center gap-1 min-w-0 flex-1 ${alignClass}`}>
        <Flag emoji={flag} className={`text-2xl ${isKnown ? '' : 'opacity-60'}`} />
        <span className={`text-xs leading-tight text-center ${isKnown ? 'font-semibold text-gray-800 dark:text-gray-100' : 'text-gray-500 dark:text-gray-400 italic'}`}>
          {name}
        </span>
      </div>
    );
  }
  return (
    <Link
      to={`/team/${slug}`}
      className={`flex flex-col items-center gap-1 min-w-0 flex-1 group ${alignClass}`}
    >
      <Flag emoji={flag} className="text-2xl" />
      <span className="text-xs font-semibold text-gray-800 dark:text-gray-100 text-center truncate w-full group-hover:text-green-600 dark:group-hover:text-green-400 transition-colors leading-tight">
        {name}
      </span>
    </Link>
  );
}

// ─── Fase de um jogo de hoje pelo horário ────────────────────────────────────

/** Onde o jogo de hoje está em relação ao seu pontapé inicial.
 *  `upcoming` = ainda não começou · `live` = pode estar rolando ·
 *  `over` = já passou tempo suficiente (~2h30) para ter acabado. */
function todayKickoffPhase(parsedDate: Date): 'upcoming' | 'live' | 'over' {
  const since = Date.now() - parsedDate.getTime();
  if (since <= 0) return 'upcoming';
  if (since > 150 * 60_000) return 'over'; // 90' + intervalo + acréscimos + prorrogação/pênaltis
  return 'live';
}

// ─── ScoreCenter ─────────────────────────────────────────────────────────────

interface ScoreCenterProps {
  match: MatchEntry;
  /** Placar a exibir: fixo de matches.ts ou final do mata-mata (ESPN). */
  displayHome: number | null;
  displayAway: number | null;
  /** Placar ao vivo (proxy). Quando presente, é autoritativo e read-only. */
  live?: LiveScore | null;
}

function ScoreCenter({ match, displayHome, displayAway, live }: ScoreCenterProps) {
  const { status, time, date } = match;

  // Placar ao vivo (real) — autoritativo.
  if (live) {
    const isHalftime = live.statusDetail === 'Intervalo';
    const half = live.period >= 3 ? 'Prorrogação' : live.period === 2 ? '2º tempo' : '1º tempo';
    const liveScoreColor = live.isFinished
      ? 'text-gray-900 dark:text-gray-100'
      : 'text-red-600 dark:text-red-400';
    return (
      <div className="flex flex-col items-center gap-1 px-2 shrink-0">
        {/* Placar — vermelho enquanto ao vivo para chamar atenção */}
        <div className="flex items-center gap-1.5">
          <span className={`text-xl font-bold tabular-nums ${liveScoreColor}`}>{live.home}</span>
          <span className="text-sm text-gray-500 dark:text-gray-600 font-bold">×</span>
          <span className={`text-xl font-bold tabular-nums ${liveScoreColor}`}>{live.away}</span>
        </div>

        {live.isFinished ? (
          <span className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wider">Encerrado</span>
        ) : (
          <div className="flex flex-col items-center gap-1">
            {/* "AO VIVO" com bolinha pulsando */}
            <span className="inline-flex items-center gap-1 text-xs font-extrabold text-red-600 dark:text-red-400 uppercase tracking-wider">
              <span className="h-2 w-2 rounded-full bg-red-500 animate-pulse" />
              Ao vivo
            </span>
            {/* Tempo de jogo logo ABAIXO — com contexto do período */}
            {isHalftime ? (
              <span className="rounded-full bg-amber-100 dark:bg-amber-900/40 px-2 py-0.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                Intervalo
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-red-50 dark:bg-red-900/30 px-2 py-0.5 text-xs font-semibold text-red-700 dark:text-red-300">
                <Clock size={9} className="shrink-0" />
                <span>{half}</span>
                {live.clock && <span className="tabular-nums font-bold">· {live.clock}</span>}
              </span>
            )}
          </div>
        )}
        <span className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{date}</span>
      </div>
    );
  }

  // Jogos passados — exibe placar efetivo (nunca inputs contínuos)
  if (status === 'past') {
    const hasScore = displayHome !== null && displayAway !== null;
    return (
      <div className="flex flex-col items-center gap-0.5 px-2 shrink-0">
        {hasScore ? (
          <div className="flex items-center gap-1.5">
            <span className="text-xl font-bold tabular-nums text-gray-500 dark:text-gray-400">{displayHome}</span>
            <span className="text-sm text-gray-500 dark:text-gray-600 font-bold">×</span>
            <span className="text-xl font-bold tabular-nums text-gray-500 dark:text-gray-400">{displayAway}</span>
          </div>
        ) : (
          <span className="text-base font-bold text-gray-500 dark:text-gray-600">— × —</span>
        )}
        <span className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wider">Encerrado</span>
        <span className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{date}</span>
      </div>
    );
  }

  // Jogo de hoje — placar somente leitura (a fonte é o placar ao vivo da ESPN).
  // O horário do jogo importa: antes do apito é "Hoje · HH:MM"; depois do
  // pontapé (sem placar ao vivo da ESPN casado) o card precisa refletir que a
  // bola já rolou — "Em andamento" enquanto pode estar jogando e "Encerrado"
  // quando claramente acabou — em vez de fingir um jogo que ainda não começou.
  if (status === 'today') {
    // Sem horário divulgado não dá para saber se já começou → "Hoje".
    const phase = time ? todayKickoffPhase(match.parsedDate) : 'upcoming';
    const hasScore = displayHome !== null && displayAway !== null;
    return (
      <div className="flex flex-col items-center gap-1 px-1 shrink-0">
        {hasScore ? (
          <div className="flex items-center gap-1.5">
            <span className="text-xl font-bold tabular-nums text-gray-900 dark:text-gray-100">{displayHome}</span>
            <span className="text-sm text-gray-500 dark:text-gray-600 font-bold">×</span>
            <span className="text-xl font-bold tabular-nums text-gray-900 dark:text-gray-100">{displayAway}</span>
          </div>
        ) : (
          <span className="text-lg font-bold text-gray-300 dark:text-gray-600">— × —</span>
        )}
        {phase === 'over' ? (
          <span className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wider">Encerrado</span>
        ) : phase === 'live' ? (
          <span className="inline-flex items-center gap-1 text-xs text-red-600 dark:text-red-400 uppercase tracking-wider font-semibold">
            <span className="h-1.5 w-1.5 rounded-full bg-red-500 animate-pulse" />
            Em andamento · {time}
          </span>
        ) : (
          <span className="text-xs text-green-600 dark:text-green-400 uppercase tracking-wider font-semibold">
            {time ? `Hoje · ${time} BRT` : 'Hoje · horário a definir'}
          </span>
        )}
        <span className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{date}</span>
      </div>
    );
  }

  // Jogo futuro
  return (
    <div className="flex flex-col items-center gap-0.5 px-2 shrink-0">
      {time ? (
        <>
          <span className="text-lg font-bold tabular-nums text-gray-900 dark:text-gray-100">{time}</span>
          <span className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wider">BRT</span>
        </>
      ) : (
        <span
          className="text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400"
          title="Horário ainda não divulgado pela FIFA"
        >
          Horário
          <br />a definir
        </span>
      )}
      <span className="text-xs font-bold text-gray-300 dark:text-gray-600 mt-0.5">— × —</span>
      <span className="text-xs text-gray-500 dark:text-gray-400">{date}</span>
    </div>
  );
}

// ─── GameCard: card de jogo em /jogos (o do chaveamento é components/MatchCard) ───

interface GameCardProps {
  match: MatchEntry;
  displayHome: number | null;
  displayAway: number | null;
  live?: LiveScore | null;
  meta?: LiveScore | null;
  /** Jogo da seleção favorita (card em destaque). */
  isFavorite?: boolean;
}

function GameCard({ match, displayHome, displayAway, live, meta, isFavorite = false }: GameCardProps) {
  const [showDetails, setShowDetails] = useState(false);
  const isLiveNow = Boolean(live?.isLive);
  // Detalhes da ESPN existem para qualquer jogo com event id (inclui futuros).
  const detailsEntry = meta ?? live ?? null;
  const canShowDetails = Boolean(detailsEntry?.espnEventId);

  return (
    <div
      className={`bg-white dark:bg-gray-800 rounded-xl border overflow-hidden transition-shadow ${isLiveNow ? 'border-2 border-red-400 live-card-pulse' : isFavorite ? 'border-amber-300 ring-1 ring-amber-200 dark:border-amber-600 dark:ring-amber-800' : 'border-gray-200 dark:border-gray-700'} hover:shadow-md`}
    >
      {/* Cabeçalho */}
      <div className="flex items-center justify-between px-4 py-2 bg-gray-50 dark:bg-gray-700 border-b border-gray-100 dark:border-gray-600">
        <div className="flex items-center gap-2">
          <PhaseBadge phase={match.phase} />
          {match.phase === 'group' && match.group && (
            <span className="text-xs text-gray-500 dark:text-gray-400 font-medium">
              Grupo {match.group}
            </span>
          )}
          {isFavorite && <Star size={12} className="fill-amber-400 text-amber-500" aria-label="Jogo da sua seleção" role="img" />}
        </div>
        <div className="flex items-center gap-2">
          <span className="flex items-center gap-1 text-xs text-gray-500 dark:text-gray-400">
            <MapPin size={10} />
            {match.city}
          </span>
        </div>
      </div>

      {/* Placar central */}
      <div className="flex items-center justify-between gap-2 px-4 py-3">
        <TeamCell slug={match.homeSlug} name={match.homeTeam} flag={match.homeFlag} side="home" />
        <ScoreCenter
          match={match}
          displayHome={displayHome}
          displayAway={displayAway}
          live={live}
        />
        <TeamCell slug={match.awaySlug} name={match.awayTeam} flag={match.awayFlag} side="away" />
      </div>

      {/* Rodapé */}
      <div className="px-4 py-1.5 border-t border-gray-100 dark:border-gray-700 flex items-center justify-center gap-1.5">
        <Landmark size={10} className="text-gray-500 dark:text-gray-400" aria-hidden />
        <p className="text-xs text-center text-gray-500 dark:text-gray-400">{match.venue}</p>
      </div>

      {/* Toggle de detalhes ESPN — gols, cartões, estatísticas */}
      <div className={`grid border-t border-gray-100 dark:border-gray-700 ${canShowDetails ? 'grid-cols-2 divide-x divide-gray-100 dark:divide-gray-700' : 'grid-cols-1'}`}>
        {canShowDetails && (
          <button
            type="button"
            onClick={() => setShowDetails((v) => !v)}
            className="flex items-center justify-center gap-1 py-1.5 text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
            aria-expanded={showDetails}
          >
            {showDetails ? 'Ocultar detalhes' : 'Detalhes'}
            <ChevronDown size={12} className={`transition-transform ${showDetails ? 'rotate-180' : ''}`} />
          </button>
        )}
        <Link
          to={matchPath({ id: match.key })}
          className="flex items-center justify-center gap-1 py-1.5 text-xs font-semibold uppercase tracking-wider text-green-700 dark:text-green-400 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
        >
          Página do jogo <ChevronRight size={12} aria-hidden />
        </Link>
      </div>

      {/* Painel de detalhes ESPN */}
      {canShowDetails && showDetails && detailsEntry && (
        <MatchDetailsPanel
          live={detailsEntry}
          homeName={match.homeTeam}
          awayName={match.awayTeam}
          info={{ venue: match.venue, city: match.city, country: match.country, date: match.fullDate, time: match.time }}
        />
      )}

    </div>
  );
}

// ─── Agrupa partidas por data ─────────────────────────────────────────────────

function groupByShortDate(matches: MatchEntry[]): { date: string; games: MatchEntry[] }[] {
  const map = new Map<string, MatchEntry[]>();
  for (const m of matches) {
    const list = map.get(m.date) ?? [];
    list.push(m);
    map.set(m.date, list);
  }
  return Array.from(map.entries()).map(([date, games]) => ({ date, games }));
}

// ─── Tipos compartilhados ─────────────────────────────────────────────────────

type CardPropsGetter = (m: MatchEntry) => {
  displayHome: number | null;
  displayAway: number | null;
  live: LiveScore | null;
  meta: LiveScore | null;
  isFavorite: boolean;
};

// ─── DateGroup ────────────────────────────────────────────────────────────────

function DateGroup({ date, games, cardProps }: { date: string; games: MatchEntry[]; cardProps: CardPropsGetter }) {
  return (
    <section>
      <h3 className="text-sm font-bold text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-3 px-1">
        {date}
      </h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 items-start">
        {games.map((m) => (
          <GameCard key={m.key} match={m} {...cardProps(m)} />
        ))}
      </div>
    </section>
  );
}

// ─── GamesView — View principal ──────────────────────────────────────────────

// Quantas datas mostrar de início e quantas revelar a cada "Ver mais" —
// vale p/ "Resultados anteriores" e "Próximos jogos". O Mata-mata usa 3
// (uma data por linha tende a ter menos jogos que a fase de grupos).
const DATES_INITIAL = 2;
const DATES_STEP = 2;
const KO_DATES_INITIAL = 3;
const KO_DATES_STEP = 3;

// ─── Barra de status ao vivo ─────────────────────────────────────────────────

function LiveStatusBar({ state, alerts }: { state: ReturnType<typeof useLiveScores>; alerts: GoalAlertsState }) {
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick((n) => n + 1), 10_000);
    return () => clearInterval(id);
  }, []);

  if (!state.available) return null; // ESPN ainda não respondeu → barra some

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 px-3 py-2 sm:flex-row sm:items-center sm:justify-between sm:gap-2">
      <div className="flex items-center gap-2 min-w-0">
        {state.error ? (
          <>
            <span className="h-2 w-2 rounded-full bg-gray-400 shrink-0" />
            <span className="text-xs text-gray-500 dark:text-gray-400 truncate">
              Placares ao vivo indisponíveis no momento
            </span>
          </>
        ) : (
          <>
            <span className={`inline-flex h-2 w-2 rounded-full shrink-0 ${state.liveCount > 0 ? 'bg-red-500 animate-pulse' : 'bg-green-500'}`} />
            <span className="text-xs font-semibold text-gray-700 dark:text-gray-200 truncate">
              {state.liveCount > 0 ? `${state.liveCount} jogo${state.liveCount > 1 ? 's' : ''} ao vivo agora` : 'Placares ao vivo ligados'}
            </span>
          </>
        )}
      </div>
      <div className="flex items-center justify-between gap-2 sm:shrink-0">
        {alerts.supported && alerts.permission !== 'denied' && (
          <button
            onClick={alerts.toggle}
            className={`flex items-center gap-1.5 rounded-full font-bold transition-colors ${
              alerts.enabled
                ? 'px-2 py-0.5 text-xs bg-green-100 text-green-700 hover:bg-green-200 dark:bg-green-900/40 dark:text-green-300 dark:hover:bg-green-900/60'
                : 'goal-alert-pulse px-2.5 py-1 text-xs bg-green-500 text-white shadow-sm hover:bg-green-600'
            }`}
            title={alerts.enabled ? 'Alertas de gol ligados (som + notificação) — toque para desligar' : 'Ative para receber som + notificação a cada gol'}
            aria-pressed={alerts.enabled}
          >
            {alerts.enabled ? (
              <>
                <BellRing size={11} />
                <span>Alerta de gols</span>
                <CheckCircle size={11} className="shrink-0" />
              </>
            ) : (
              <>
                <Bell size={12} className="goal-bell-ring shrink-0" />
                <span className="sm:hidden">Ativar alertas</span>
                <span className="hidden sm:inline">Ativar alerta de gols</span>
              </>
            )}
          </button>
        )}
        <div className="flex items-center gap-1.5 text-xs sm:text-xs text-gray-500 dark:text-gray-400 shrink-0">
          <Radio size={11} className={state.loading ? 'animate-pulse text-green-500' : ''} />
          <span className="tabular-nums whitespace-nowrap">
            {state.lastUpdated ? `atualizado ${timeAgo(state.lastUpdated)}` : 'atualizando…'}
          </span>
        </div>
      </div>
    </div>
  );
}

/** Enriquece um fixture placeholder com os times reais vindos do bracket ESPN. */
function applyBracketTeams(
  match: MatchEntry,
  byMatchId: Record<string, KnockoutMatchData>,
): MatchEntry {
  if (!match.isPlaceholder) return match;
  const bracketId = FIXTURE_TO_BRACKET_ID[match.key];
  if (!bracketId) return match;
  const bd = byMatchId[bracketId];
  if (!bd) return match;
  return {
    ...match,
    homeTeam: bd.teamA?.name ?? match.homeTeam,
    homeFlag: bd.teamA?.flag ?? match.homeFlag,
    homeSlug: bd.slugA ?? match.homeSlug,
    awayTeam: bd.teamB?.name ?? match.awayTeam,
    awayFlag: bd.teamB?.flag ?? match.awayFlag,
    awaySlug: bd.slugB ?? match.awaySlug,
  };
}

export function GamesView() {
  const live = useLiveScores();
  const { byMatchId: bracketByMatchId } = useKnockoutBracket();
  const alerts = useGoalAlertsPref();
  const { team: favorite } = useFavoriteTeam();
  const [onlyFavorite, setOnlyFavorite] = useState(false);
  const phases = getFixturesByPhase();
  const koPhases = phases.filter((p) => KO_PHASES.includes(p.phase));

  const isFavoriteMatch = (m: MatchEntry) =>
    Boolean(favorite) && (m.homeSlug === favorite?.slug || m.awaySlug === favorite?.slug);
  // Filtro "só a minha seleção" (só existe com favorita escolhida).
  const keep = (m: MatchEntry) => !onlyFavorite || !favorite || isFavoriteMatch(m);

  const pastGames = ALL_MATCHES.filter((m) => m.status === 'past')
    .map((m) => applyBracketTeams(m, bracketByMatchId))
    .filter(keep);
  const todayGames = ALL_MATCHES.filter((m) => m.status === 'today')
    .map((m) => applyBracketTeams(m, bracketByMatchId))
    .filter(keep);
  // Cada jogo aparece uma vez: hoje e resultados (qualquer fase), próximos da
  // fase de grupos aqui e próximos do mata-mata na seção própria, por fase.
  const upcomingGames = ALL_MATCHES.filter((m) => m.status === 'future' && m.phase === 'group').filter(keep);
  const upcomingGroups = groupByShortDate(upcomingGames);
  const pastGroups = groupByShortDate([...pastGames].reverse());
  const hasAnyContent = ALL_MATCHES.length > 0;

  const [visiblePastDates, setVisiblePastDates] = useState(DATES_INITIAL);
  const visiblePastGroups = pastGroups.slice(0, visiblePastDates);
  const hasMorePast = visiblePastDates < pastGroups.length;

  const [visibleUpcomingDates, setVisibleUpcomingDates] = useState(DATES_INITIAL);
  const visibleUpcomingGroups = upcomingGroups.slice(0, visibleUpcomingDates);
  const hasMoreUpcoming = visibleUpcomingDates < upcomingGroups.length;

  // Mata-mata achatado em grupos-de-data (fase → data), p/ paginar por DATA
  // como as outras seções, mas mantendo o cabeçalho da fase quando ela muda.
  const koDateGroups = koPhases.flatMap((p) => {
    const games = ALL_MATCHES.filter((m) => m.phase === p.phase && m.status === 'future')
      .map((m) => applyBracketTeams(m, bracketByMatchId))
      .filter(keep);
    return groupByShortDate(games).map((g) => ({
      phase: p.phase,
      label: p.label,
      count: games.length,
      date: g.date,
      games: g.games,
    }));
  });
  const [visibleKoDates, setVisibleKoDates] = useState(KO_DATES_INITIAL);
  const visibleKoGroups = koDateGroups.slice(0, visibleKoDates);
  const hasMoreKo = visibleKoDates < koDateGroups.length;

  /**
   * Monta as props de cada card. Só dados reais: placar fixo de matches.ts
   * (jogos passados), placar ao vivo/final da ESPN. Sem placar → "— × —".
   */
  function cardProps(m: MatchEntry): ReturnType<CardPropsGetter> {
    let displayHome: number | null = m.status === 'past' ? m.homeScore ?? null : null;
    let displayAway: number | null = m.status === 'past' ? m.awayScore ?? null : null;

    const liveScore = live.getLive(m.key);
    // Entrada da ESPN em qualquer estado (inclui futuros) → habilita "Detalhes".
    const metaEntry = live.getEntry(m.key);
    // Mata-mata: o useLiveScores ignora fixtures com slug placeholder, então o
    // placar ao vivo e os detalhes dos jogos eliminatórios vêm do bracket ESPN.
    const ko = bracketByMatchId[FIXTURE_TO_BRACKET_ID[m.key] ?? ''] ?? null;
    const koLive = ko?.live ?? null;

    // Jogo eliminatório encerrado: o placar final vem do bracket (fixtures de
    // mata-mata não têm homeScore/awayScore estático nem entrada no useLiveScores).
    // Vale para "hoje" também: um jogo de hoje que já terminou precisa mostrar o
    // placar final, não inputs vazios.
    if (displayHome === null && ko?.state === 'post') {
      displayHome = ko.scoreA;
      displayAway = ko.scoreB;
    }

    return {
      displayHome,
      displayAway,
      // Mata-mata: placar autoritativo só quando está ao vivo (o final entra
      // em displayHome/displayAway acima).
      live: liveScore ?? (koLive?.isLive ? koLive : null),
      meta: metaEntry ?? koLive,
      isFavorite: isFavoriteMatch(m),
    };
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-10">
      {/* Barra de status ao vivo + exportar próximos jogos para a agenda */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-stretch sm:gap-3">
        <div className="min-w-0 w-full sm:flex-1">
          <LiveStatusBar state={live} alerts={alerts} />
        </div>
        <div className="flex shrink-0 gap-2">
          {favorite && (
            <button
              type="button"
              onClick={() => setOnlyFavorite((v) => !v)}
              aria-pressed={onlyFavorite}
              className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500 sm:flex-none ${
                onlyFavorite
                  ? 'border-amber-400 bg-amber-100 text-amber-900 dark:border-amber-600 dark:bg-amber-900/40 dark:text-amber-100'
                  : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700'
              }`}
            >
              <Star size={13} className={onlyFavorite ? 'fill-amber-400 text-amber-500' : ''} aria-hidden />
              Só {favorite.name}
            </button>
          )}
          <CalendarSubscribe slug={null} fixtures={FIXTURES} className="flex-1 justify-center sm:flex-none" />
        </div>
      </div>

      {onlyFavorite && favorite && pastGames.length + todayGames.length + upcomingGames.length + koDateGroups.length === 0 && (
        <p className="py-10 text-center text-sm text-gray-500 dark:text-gray-400">
          Nenhum jogo de {favorite.name} por aqui. O mata-mata aparece quando a vaga for decidida.
        </p>
      )}

      {/* Jogos de hoje */}
      {todayGames.length > 0 && (
        <section>
          <div className="flex items-center gap-2 mb-4">
            <span className="inline-flex h-2.5 w-2.5 rounded-full bg-green-500 animate-pulse" />
            <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100">Jogos de Hoje</h2>
            <span className="text-xs text-gray-500 dark:text-gray-400">({todayGames.length})</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 items-start">
            {todayGames.map((m) => (
              <GameCard key={m.key} match={m} {...cardProps(m)} />
            ))}
          </div>
        </section>
      )}

      {/* Resultados anteriores — logo após "Hoje", antes dos próximos */}
      {pastGames.length > 0 && (
        <section>
          <div className="flex items-center gap-2 mb-5">
            <CheckCircle size={16} className="text-gray-500 dark:text-gray-400" />
            <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100">Resultados anteriores</h2>
            <span className="text-xs text-gray-500 dark:text-gray-400">({pastGames.length})</span>
          </div>
          <div className="space-y-8">
            {visiblePastGroups.map(({ date, games }) => (
              <DateGroup key={date} date={date} games={games} cardProps={cardProps} />
            ))}
          </div>
          {hasMorePast && (
            <div className="mt-6 flex flex-col items-center gap-1">
              <button
                onClick={() => setVisiblePastDates((n) => n + DATES_STEP)}
                className="px-5 py-2 rounded-lg border border-gray-300 dark:border-gray-600 text-sm font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
              >
                Ver mais resultados
              </button>
              <span className="text-xs text-gray-500 dark:text-gray-400">
                {visiblePastDates} de {pastGroups.length} datas
              </span>
            </div>
          )}
        </section>
      )}

      {/* Próximos jogos — todos, por data */}
      {upcomingGames.length > 0 && (
        <section>
          <div className="flex items-center gap-2 mb-5">
            <Trophy size={16} className="text-green-600 dark:text-green-400" />
            <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100">Próximos jogos</h2>
            <span className="text-xs text-gray-500 dark:text-gray-400">({upcomingGames.length})</span>
          </div>
          <div className="space-y-8">
            {visibleUpcomingGroups.map(({ date, games }) => (
              <DateGroup key={date} date={date} games={games} cardProps={cardProps} />
            ))}
          </div>
          {hasMoreUpcoming && (
            <div className="mt-6 flex flex-col items-center gap-1">
              <button
                onClick={() => setVisibleUpcomingDates((n) => n + DATES_STEP)}
                className="px-5 py-2 rounded-lg border border-gray-300 dark:border-gray-600 text-sm font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
              >
                Ver mais jogos
              </button>
              <span className="text-xs text-gray-500 dark:text-gray-400">
                {visibleUpcomingDates} de {upcomingGroups.length} datas
              </span>
            </div>
          )}
        </section>
      )}

      {/* Mata-mata — por data, com cabeçalho de fase */}
      {koDateGroups.length > 0 && (
        <section>
          <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100 mb-5">Mata-mata</h2>
          <div className="space-y-6">
            {visibleKoGroups.map((g, i) => {
              const newPhase = i === 0 || visibleKoGroups[i - 1].phase !== g.phase;
              return (
                <div key={`${g.phase}-${g.date}`} className="space-y-2">
                  {newPhase && (
                    <div className="flex items-center gap-2 pt-2 mb-3">
                      <span className={`text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded ${PHASE_BADGE[g.phase].classes}`}>
                        {g.label}
                      </span>
                      <span className="text-xs text-gray-500 dark:text-gray-400">({g.count} jogos)</span>
                    </div>
                  )}
                  <h4 className="text-xs text-gray-500 dark:text-gray-400 uppercase tracking-wider mb-2 px-1">
                    {g.date}
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 items-start">
                    {g.games.map((m) => (
                      <GameCard key={m.key} match={m} {...cardProps(m)} />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
          {hasMoreKo && (
            <div className="mt-6 flex flex-col items-center gap-1">
              <button
                onClick={() => setVisibleKoDates((n) => n + KO_DATES_STEP)}
                className="px-5 py-2 rounded-lg border border-gray-300 dark:border-gray-600 text-sm font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
              >
                Ver mais jogos
              </button>
              <span className="text-xs text-gray-500 dark:text-gray-400">
                {visibleKoGroups.length} de {koDateGroups.length} datas
              </span>
            </div>
          )}
        </section>
      )}

      {/* Vazio */}
      {!hasAnyContent && (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <CalendarX size={44} className="mb-4 text-gray-400 dark:text-gray-500" aria-hidden />
          <p className="text-gray-500 dark:text-gray-400 text-sm">
            Nenhum jogo programado no momento.
          </p>
        </div>
      )}
    </div>
  );
}
