import { useEffect, useState } from 'react';
import { Bell, BellRing, CalendarX, CheckCircle, Radio, Star, Trophy } from 'lucide-react';
import {
  buildMatchList,
  getFixturesByPhase,
  type MatchEntry,
} from '../utils/matchDate';
import { FIXTURES } from '../data/matches';
import { CalendarSubscribe } from './CalendarSubscribe';
import { timeAgo, weekdayDayMonthLong } from '../utils/dates';
import { useFavoriteTeam } from '../hooks/useFavoriteTeam';
import { useLiveScores, type LiveScore } from '../hooks/useLiveScores';
import { useKnockoutBracket, type KnockoutMatchData } from '../hooks/useKnockoutBracket';
import { useGoalAlertsPref, type GoalAlertsState } from '../hooks/useGoalAlerts';
import { FIXTURE_TO_BRACKET_ID } from '../data/bracket';
import { GameCard, PhaseBadge } from './GameCard';
import type { MatchPhase } from '../types';

const ALL_MATCHES = buildMatchList();

const KO_PHASES: MatchPhase[] = ['round-of-16', 'quarter', 'semi', 'third', 'final'];

// ─── Agrupa partidas por data ─────────────────────────────────────────────────

/** Agrupa por dia; o título leva o dia da semana ("quinta-feira, 24 de junho"). */
function groupByShortDate(matches: MatchEntry[]): { date: string; games: MatchEntry[] }[] {
  const map = new Map<string, MatchEntry[]>();
  for (const m of matches) {
    const list = map.get(m.fullDate) ?? [];
    list.push(m);
    map.set(m.fullDate, list);
  }
  return Array.from(map.entries()).map(([iso, games]) => ({ date: weekdayDayMonthLong(iso), games }));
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
                      <PhaseBadge phase={g.phase} label={g.label} />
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
