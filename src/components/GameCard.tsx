/**
 * Card de um jogo em /jogos: fase, local, as duas seleções e o placar (ao
 * vivo, final ou horário). A data fica no título do dia, fora do card.
 * O do chaveamento é outro componente (MatchCard/ResultMatchCard).
 */

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ChevronRight, Clock, MapPin, Star } from 'lucide-react';
import type { MatchEntry } from '../utils/matchDate';
import { matchPath } from '../utils/matchDate';
import type { LiveScore } from '../hooks/useLiveScores';
import type { MatchPhase } from '../types';
import { MatchDetailsPanel } from './MatchDetailsPanel';
import { Flag } from './Flag';

/** Três cores só: grupos (verde), mata-mata (azul) e a final (dourado). */
const PHASE_LABEL: Record<MatchPhase, string> = {
  group: 'Grupos',
  'round-of-16': 'Oitavas',
  quarter: 'Quartas',
  semi: 'Semifinal',
  third: '3º lugar',
  final: 'Final',
};
const BADGE_CLASS = {
  group: 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-200',
  knockout: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-200',
  final: 'bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200',
};

// ─── PhaseBadge ─────────────────────────────────────────────────────────────

export function PhaseBadge({ phase, label }: { phase: MatchPhase; label?: string }) {
  const tone = phase === 'group' ? BADGE_CLASS.group : phase === 'final' ? BADGE_CLASS.final : BADGE_CLASS.knockout;
  return (
    <span className={`shrink-0 text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded ${tone}`}>
      {label ?? PHASE_LABEL[phase]}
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
  const { status, time } = match;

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
        {!live.isFinished && (
          <span className="sr-only" aria-live="polite" aria-atomic="true">
            {`${match.homeTeam} ${live.home}, ${match.awayTeam} ${live.away}`}
          </span>
        )}
        <div className="flex items-center gap-1.5" aria-hidden={!live.isFinished || undefined}>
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

export function GameCard({ match, displayHome, displayAway, live, meta, isFavorite = false }: GameCardProps) {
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
      <div className="flex items-center justify-between gap-3 px-4 py-2 bg-gray-50 dark:bg-gray-700 border-b border-gray-100 dark:border-gray-600">
        <div className="flex shrink-0 items-center gap-2">
          <PhaseBadge phase={match.phase} label={match.phase === 'group' && match.group ? `Grupo ${match.group}` : undefined} />
          {isFavorite && <Star size={12} className="fill-amber-400 text-amber-500" aria-label="Jogo da sua seleção" role="img" />}
        </div>
        <span className="flex min-w-0 items-center gap-1 text-xs text-gray-500 dark:text-gray-400" title={`${match.venue}, ${match.city}`}>
          <MapPin size={11} className="shrink-0" aria-hidden />
          <span className="truncate">
            <span className="font-medium text-gray-700 dark:text-gray-300">{match.city}</span>
            <span className="hidden sm:inline"> · {match.venue}</span>
          </span>
        </span>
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

