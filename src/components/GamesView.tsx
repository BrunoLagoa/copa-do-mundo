import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, BellRing, CheckCircle, ChevronDown, Clock, MapPin, Pencil, Radio, Trophy, X } from 'lucide-react';
import {
  buildMatchList,
  getFixturesByPhase,
  isFixtureFuture,
  isFixtureToday,
  type MatchEntry,
} from '../utils/matchDate';
import { FIXTURES } from '../data/matches';
import { AddToCalendarButton } from './AddToCalendarButton';
import { useGroupScores } from '../hooks/useGroupScores';
import { useLiveScores, type LiveScore } from '../hooks/useLiveScores';
import { useKnockoutBracket, type KnockoutMatchData } from '../hooks/useKnockoutBracket';
import { useGoalAlerts, type GoalAlertsState } from '../hooks/useGoalAlerts';
import { FIXTURE_TO_BRACKET_ID } from '../data/bracket';
import { MatchDetailsPanel } from './MatchDetailsPanel';
import type { MatchPhase } from '../types';
import { TOURNAMENT } from '../data/tournament';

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
    <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${PHASE_BADGE[phase].classes}`}>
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
        <span className={`text-2xl leading-none ${isKnown ? '' : 'opacity-60'}`}>{flag}</span>
        <span className={`text-[10px] leading-tight text-center ${isKnown ? 'font-semibold text-gray-800 dark:text-gray-100' : 'text-gray-400 dark:text-gray-500 italic'}`}>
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
      <span className="text-2xl leading-none">{flag}</span>
      <span className="text-[10px] font-semibold text-gray-800 dark:text-gray-100 text-center truncate w-full group-hover:text-green-600 dark:group-hover:text-green-400 transition-colors leading-tight">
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
  /** Placar efetivo a exibir (localStorage tem prioridade sobre matches.ts) */
  displayHome: number | null;
  displayAway: number | null;
  /** Placar ao vivo (proxy). Quando presente, é autoritativo e read-only. */
  live?: LiveScore | null;
}

function ScoreCenter({ match, displayHome, displayAway, live }: ScoreCenterProps) {
  const { status, time, date } = match;

  // Placar ao vivo (real) — autoritativo: sobrepõe inputs/placar manual.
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
          <span className="text-sm text-gray-400 dark:text-gray-600 font-bold">×</span>
          <span className={`text-xl font-bold tabular-nums ${liveScoreColor}`}>{live.away}</span>
        </div>

        {live.isFinished ? (
          <span className="text-[9px] text-gray-400 dark:text-gray-500 uppercase tracking-wider">Encerrado</span>
        ) : (
          <div className="flex flex-col items-center gap-1">
            {/* "AO VIVO" com bolinha pulsando */}
            <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-red-600 dark:text-red-400 uppercase tracking-wider">
              <span className="h-2 w-2 rounded-full bg-red-500 animate-pulse" />
              Ao vivo
            </span>
            {/* Tempo de jogo logo ABAIXO — com contexto do período */}
            {isHalftime ? (
              <span className="rounded-full bg-amber-100 dark:bg-amber-900/40 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                Intervalo
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-red-50 dark:bg-red-900/30 px-2 py-0.5 text-[10px] font-semibold text-red-700 dark:text-red-300">
                <Clock size={9} className="shrink-0" />
                <span>{half}</span>
                {live.clock && <span className="tabular-nums font-bold">· {live.clock}</span>}
              </span>
            )}
          </div>
        )}
        <span className="text-[9px] text-gray-400 dark:text-gray-500 mt-0.5">{date}</span>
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
            <span className="text-sm text-gray-400 dark:text-gray-600 font-bold">×</span>
            <span className="text-xl font-bold tabular-nums text-gray-500 dark:text-gray-400">{displayAway}</span>
          </div>
        ) : (
          <span className="text-base font-bold text-gray-400 dark:text-gray-600">— × —</span>
        )}
        <span className="text-[9px] text-gray-400 dark:text-gray-500 uppercase tracking-wider">Encerrado</span>
        <span className="text-[9px] text-gray-400 dark:text-gray-500 mt-0.5">{date}</span>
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
            <span className="text-sm text-gray-400 dark:text-gray-600 font-bold">×</span>
            <span className="text-xl font-bold tabular-nums text-gray-900 dark:text-gray-100">{displayAway}</span>
          </div>
        ) : (
          <span className="text-lg font-bold text-gray-300 dark:text-gray-600">— × —</span>
        )}
        {phase === 'over' ? (
          <span className="text-[9px] text-gray-400 dark:text-gray-500 uppercase tracking-wider">Encerrado</span>
        ) : phase === 'live' ? (
          <span className="inline-flex items-center gap-1 text-[9px] text-red-600 dark:text-red-400 uppercase tracking-wider font-semibold">
            <span className="h-1.5 w-1.5 rounded-full bg-red-500 animate-pulse" />
            Em andamento · {time}
          </span>
        ) : (
          <span className="text-[9px] text-green-600 dark:text-green-400 uppercase tracking-wider font-semibold">
            {time ? `Hoje · ${time} BRT` : 'Hoje · horário a definir'}
          </span>
        )}
        <span className="text-[9px] text-gray-400 dark:text-gray-500 mt-0.5">{date}</span>
      </div>
    );
  }

  // Jogo futuro
  return (
    <div className="flex flex-col items-center gap-0.5 px-2 shrink-0">
      {time ? (
        <>
          <span className="text-lg font-bold tabular-nums text-gray-900 dark:text-gray-100">{time}</span>
          <span className="text-[9px] text-gray-400 dark:text-gray-500 uppercase tracking-wider">BRT</span>
        </>
      ) : (
        <span
          className="text-[10px] font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400"
          title="Horário ainda não divulgado pela FIFA"
        >
          Horário
          <br />a definir
        </span>
      )}
      <span className="text-[10px] font-bold text-gray-300 dark:text-gray-600 mt-0.5">— × —</span>
      <span className="text-[9px] text-gray-400 dark:text-gray-500">{date}</span>
    </div>
  );
}

// ─── ScoreEditInline — edição inline para jogos encerrados ──────────────────

interface ScoreEditInlineProps {
  match: MatchEntry;
  initialHome: number;
  initialAway: number;
  onSave: (home: number, away: number) => void;
  onCancel: () => void;
}

function ScoreEditInline({ match, initialHome, initialAway, onSave, onCancel }: ScoreEditInlineProps) {
  // String para permitir o campo vazio durante a edição (parse no salvar).
  const [home, setHome] = useState(String(initialHome));
  const [away, setAway] = useState(String(initialAway));

  return (
    <div className="px-4 pb-3 pt-2 border-t border-gray-100 dark:border-gray-700 bg-gray-50 dark:bg-gray-800/60">
      <p className="text-[10px] text-gray-500 dark:text-gray-400 text-center mb-2 font-medium uppercase tracking-wider">
        Corrigir placar
      </p>
      <div className="flex items-center justify-center gap-2 mb-3">
        {/* Time mandante */}
        <div className="flex flex-col items-center gap-1 min-w-0 flex-1">
          <span className="text-base leading-none">{match.homeFlag}</span>
          <span className="text-[9px] text-gray-500 dark:text-gray-400 truncate max-w-full text-center">{match.homeTeam}</span>
        </div>
        {/* Inputs */}
        <div className="flex items-center gap-1.5 shrink-0">
          <input
            type="number"
            min={0}
            max={99}
            value={home}
            onChange={(e) => setHome(e.target.value.replace(/\D/g, '').slice(0, 2))}
            className="w-10 text-center text-lg font-bold tabular-nums rounded border border-blue-400 dark:border-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 py-0.5"
            aria-label={`Gols ${match.homeTeam}`}
            autoFocus
          />
          <span className="text-sm text-gray-400 dark:text-gray-500 font-bold">×</span>
          <input
            type="number"
            min={0}
            max={99}
            value={away}
            onChange={(e) => setAway(e.target.value.replace(/\D/g, '').slice(0, 2))}
            className="w-10 text-center text-lg font-bold tabular-nums rounded border border-blue-400 dark:border-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 py-0.5"
            aria-label={`Gols ${match.awayTeam}`}
          />
        </div>
        {/* Time visitante */}
        <div className="flex flex-col items-center gap-1 min-w-0 flex-1">
          <span className="text-base leading-none">{match.awayFlag}</span>
          <span className="text-[9px] text-gray-500 dark:text-gray-400 truncate max-w-full text-center">{match.awayTeam}</span>
        </div>
      </div>
      <div className="flex gap-2">
        <button
          onClick={() => onSave(Number(home) || 0, Number(away) || 0)}
          className="flex-1 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition-colors"
        >
          Salvar
        </button>
        <button
          onClick={onCancel}
          className="px-3 py-1.5 rounded-lg border border-gray-300 dark:border-gray-600 text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700 text-xs transition-colors"
          aria-label="Cancelar edição"
        >
          <X size={13} />
        </button>
      </div>
    </div>
  );
}

// ─── MatchCard ───────────────────────────────────────────────────────────────

interface MatchCardProps {
  match: MatchEntry;
  displayHome: number | null;
  displayAway: number | null;
  onSaveScore: (home: number, away: number) => void;
  live?: LiveScore | null;
  meta?: LiveScore | null;
}

function MatchCard({ match, displayHome, displayAway, onSaveScore, live, meta }: MatchCardProps) {
  const [editing, setEditing] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const isPast = match.status === 'past';
  const isLiveNow = Boolean(live?.isLive);
  // Detalhes da ESPN existem para qualquer jogo com event id (inclui futuros).
  const detailsEntry = meta ?? live ?? null;
  const canShowDetails = Boolean(detailsEntry?.espnEventId);

  function handleSave(home: number, away: number) {
    onSaveScore(home, away);
    setEditing(false);
  }

  return (
    <div
      className={`bg-white dark:bg-gray-800 rounded-xl border overflow-hidden transition-shadow ${isLiveNow ? 'border-2 border-red-400 live-card-pulse' : 'border-gray-200 dark:border-gray-700'} ${match.isPlaceholder ? 'opacity-80' : ''} ${isPast && !editing && !live ? 'opacity-75 hover:opacity-100' : ''} ${editing ? 'ring-2 ring-blue-400 dark:ring-blue-500 shadow-md' : 'hover:shadow-md'}`}
    >
      {/* Cabeçalho */}
      <div className="flex items-center justify-between px-4 py-2 bg-gray-50 dark:bg-gray-700 border-b border-gray-100 dark:border-gray-600">
        <div className="flex items-center gap-2">
          <PhaseBadge phase={match.phase} />
          {match.phase === 'group' && match.group && (
            <span className="text-[10px] text-gray-500 dark:text-gray-400 font-medium">
              Grupo {match.group}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {/* Botão editar — apenas em jogos encerrados, fora do modo de edição */}
          {isPast && !editing && !live && (
            <button
              onClick={() => setEditing(true)}
              className="flex items-center gap-1 text-[10px] text-gray-400 dark:text-gray-500 hover:text-blue-500 dark:hover:text-blue-400 transition-colors"
              aria-label="Editar placar"
              title="Editar placar"
            >
              <Pencil size={10} />
              <span>editar</span>
            </button>
          )}
          <span className="flex items-center gap-1 text-[10px] text-gray-500 dark:text-gray-400">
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
        <Clock size={10} className="text-gray-400" />
        <p className="text-[10px] text-center text-gray-500 dark:text-gray-400">{match.venue}</p>
      </div>

      {/* Toggle de detalhes ESPN — gols, cartões, estatísticas */}
      {canShowDetails && (
        <button
          onClick={() => setShowDetails((v) => !v)}
          className="w-full flex items-center justify-center gap-1 py-1.5 border-t border-gray-100 dark:border-gray-700 text-[10px] font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
          aria-expanded={showDetails}
        >
          {showDetails ? 'Ocultar detalhes' : 'Detalhes'}
          <ChevronDown size={12} className={`transition-transform ${showDetails ? 'rotate-180' : ''}`} />
        </button>
      )}

      {/* Painel de detalhes ESPN */}
      {canShowDetails && showDetails && detailsEntry && (
        <MatchDetailsPanel
          live={detailsEntry}
          homeName={match.homeTeam}
          awayName={match.awayTeam}
          info={{ venue: match.venue, city: match.city, country: match.country, date: match.fullDate, time: match.time }}
        />
      )}

      {/* Painel de edição inline — apenas jogos encerrados em modo edição */}
      {isPast && editing && (
        <ScoreEditInline
          match={match}
          initialHome={displayHome ?? 0}
          initialAway={displayAway ?? 0}
          onSave={handleSave}
          onCancel={() => setEditing(false)}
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
  onSaveScore: (home: number, away: number) => void;
  live: LiveScore | null;
  meta: LiveScore | null;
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
          <MatchCard key={m.key} match={m} {...cardProps(m)} />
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

function timeAgo(date: Date): string {
  const s = Math.max(0, Math.round((Date.now() - date.getTime()) / 1000));
  if (s < 60) return `há ${s}s`;
  const m = Math.round(s / 60);
  if (m < 60) return `há ${m}min`;
  return `há ${Math.round(m / 60)}h`;
}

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
                ? 'px-2 py-0.5 text-[10px] bg-green-100 text-green-700 hover:bg-green-200 dark:bg-green-900/40 dark:text-green-300 dark:hover:bg-green-900/60'
                : 'goal-alert-pulse px-2.5 py-1 text-[11px] bg-green-500 text-white shadow-sm hover:bg-green-600'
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
        <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] text-gray-400 dark:text-gray-500 shrink-0">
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
  const { getScore, setScore } = useGroupScores();
  const live = useLiveScores();
  const { byMatchId: bracketByMatchId } = useKnockoutBracket();
  const teamNames = useMemo(
    () => Object.fromEntries(ALL_MATCHES.map((m) => [m.key, { home: m.homeTeam, away: m.awayTeam }])),
    [],
  );
  const alerts = useGoalAlerts(live, teamNames);
  const phases = getFixturesByPhase();
  const koPhases = phases.filter((p) => KO_PHASES.includes(p.phase));

  const pastGames = ALL_MATCHES.filter((m) => m.status === 'past')
    .map((m) => applyBracketTeams(m, bracketByMatchId));
  const todayGames = ALL_MATCHES.filter((m) => m.status === 'today')
    .map((m) => applyBracketTeams(m, bracketByMatchId));
  const upcomingGames = ALL_MATCHES.filter((m) => m.status === 'future')
    .map((m) => applyBracketTeams(m, bracketByMatchId));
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
  const koDateGroups = koPhases.flatMap((p) =>
    groupByShortDate(
      ALL_MATCHES.filter((m) => m.phase === p.phase)
        .map((m) => applyBracketTeams(m, bracketByMatchId)),
    ).map((g) => ({
      phase: p.phase,
      label: p.label,
      count: p.fixtures.length,
      date: g.date,
      games: g.games,
    })),
  );
  const [visibleKoDates, setVisibleKoDates] = useState(KO_DATES_INITIAL);
  const visibleKoGroups = koDateGroups.slice(0, visibleKoDates);
  const hasMoreKo = visibleKoDates < koDateGroups.length;

  /**
   * Monta as props de cada card.
   * Para jogos passados: localStorage tem PRIORIDADE sobre o placar fixo do matches.ts.
   * Para jogos de hoje: localStorage é a fonte (inputs contínuos).
   * Para futuros: sem score.
   */
  function cardProps(m: MatchEntry): ReturnType<CardPropsGetter> {
    const saved = getScore(m.key);

    // Placar efetivo: localStorage primeiro, fallback para matches.ts (apenas past)
    let displayHome: number | null = saved?.home ?? null;
    let displayAway: number | null = saved?.away ?? null;
    if (m.status === 'past' && displayHome === null && m.homeScore !== undefined) {
      displayHome = m.homeScore;
    }
    if (m.status === 'past' && displayAway === null && m.awayScore !== undefined) {
      displayAway = m.awayScore;
    }

    // Placar ao vivo (real, vindo do proxy) é injetado apenas no display —
    // NÃO é gravado no localStorage, para não sobrescrever o chute do usuário.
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
      onSaveScore: (home: number, away: number) => setScore(m.key, home, away),
      // Placar autoritativo só quando o mata-mata está ao vivo (não sobrescreve
      // o card de jogos futuros/passados editáveis).
      live: liveScore ?? (koLive?.isLive ? koLive : null),
      meta: metaEntry ?? koLive,
    };
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-10">
      {/* Barra de status ao vivo + exportar próximos jogos para a agenda */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-stretch sm:gap-3">
        <div className="min-w-0 w-full sm:flex-1">
          <LiveStatusBar state={live} alerts={alerts} />
        </div>
        <AddToCalendarButton
          fixtures={FIXTURES.filter((f) => isFixtureToday(f) || isFixtureFuture(f))}
          calName={TOURNAMENT.name}
          filename={`${TOURNAMENT.storagePrefix}-jogos`}
          label="Próximos na agenda"
          className="w-full shrink-0 justify-center sm:w-auto sm:justify-start"
        />
      </div>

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
              <MatchCard key={m.key} match={m} {...cardProps(m)} />
            ))}
          </div>
        </section>
      )}

      {/* Resultados anteriores — logo após "Hoje", antes dos próximos */}
      {pastGames.length > 0 && (
        <section>
          <div className="flex items-center gap-2 mb-5">
            <CheckCircle size={16} className="text-gray-400 dark:text-gray-500" />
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
              <span className="text-[10px] text-gray-400 dark:text-gray-500">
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
              <span className="text-[10px] text-gray-400 dark:text-gray-500">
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
                      <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${PHASE_BADGE[g.phase].classes}`}>
                        {g.label}
                      </span>
                      <span className="text-xs text-gray-500 dark:text-gray-400">({g.count} jogos)</span>
                    </div>
                  )}
                  <h4 className="text-xs text-gray-400 dark:text-gray-500 uppercase tracking-wider mb-2 px-1">
                    {g.date}
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 items-start">
                    {g.games.map((m) => (
                      <MatchCard key={m.key} match={m} {...cardProps(m)} />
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
              <span className="text-[10px] text-gray-400 dark:text-gray-500">
                {visibleKoGroups.length} de {koDateGroups.length} datas
              </span>
            </div>
          )}
        </section>
      )}

      {/* Vazio */}
      {!hasAnyContent && (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <span className="text-5xl mb-4">⚽</span>
          <p className="text-gray-500 dark:text-gray-400 text-sm">
            Nenhum jogo programado no momento.
          </p>
        </div>
      )}
    </div>
  );
}
