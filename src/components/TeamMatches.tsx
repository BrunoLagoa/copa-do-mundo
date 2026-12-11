/**
 * Jogos na página da seleção: a linha de cada jogo (colunas fixas, alinhadas
 * entre as linhas) e o destaque do jogo ao vivo ou do próximo jogo.
 */

import { Link } from 'react-router-dom';
import { Calendar, ChevronRight, MapPin, Radio } from 'lucide-react';
import type { Fixture } from '../types';
import type { LiveScore } from '../hooks/useLiveScores';
import { fixtureTimeLabel, isFixtureFuture, matchPath } from '../utils/matchDate';
import { dayMonth, weekdayLong, weekdayShort } from '../utils/dates';
import { Flag } from './Flag';

/** "quinta-feira" → "Quinta-feira" (o `capitalize` do CSS faria "Quinta-Feira"). */
const capitalized = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

const PHASE_LABEL = (g: Fixture): string =>
  g.phase === 'group'
    ? `Grupo ${g.group} · R${g.matchday}`
    : g.phase === 'round-of-16' ? 'Oitavas'
    : g.phase === 'quarter' ? 'Quartas'
    : g.phase === 'semi' ? 'Semifinal'
    : g.phase === 'third' ? '3º lugar'
    : 'Final';

/* ── Linha de jogo da seleção: colunas fixas, alinhadas entre as linhas ──── */

const RESULT_BADGE: Record<'V' | 'E' | 'D', string> = {
  V: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300',
  E: 'bg-gray-200 text-gray-600 dark:bg-gray-700 dark:text-gray-300',
  D: 'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300',
};

export function TeamMatchRow({
  g,
  teamSlug,
  myScore,
  oppScore,
  clock,
}: {
  g: Fixture;
  teamSlug: string;
  myScore: number | null;
  oppScore: number | null;
  /** Minuto, só com o jogo ao vivo. */
  clock: string | null;
}) {
  const isHome = g.homeSlug === teamSlug;
  const opponent = isHome ? g.awayTeam : g.homeTeam;
  const opponentFlag = isHome ? g.awayFlag : g.homeFlag;
  const opponentSlug = isHome ? g.awaySlug : g.homeSlug;
  const played = myScore != null && oppScore != null;
  const res = played ? (myScore > oppScore ? 'V' : myScore < oppScore ? 'D' : 'E') : null;
  const future = isFixtureFuture(g);
  const name =
    opponentSlug !== 'tbd' ? (
      <Link to={`/team/${opponentSlug}`} className="truncate text-sm font-semibold text-gray-800 hover:underline dark:text-gray-200">
        {opponent}
      </Link>
    ) : (
      <span className="truncate text-sm italic text-gray-500 dark:text-gray-400">{opponent}</span>
    );

  return (
    <div className="grid grid-cols-[2.75rem_minmax(0,1fr)_auto_auto] items-center gap-2.5 sm:gap-3 rounded-xl border border-gray-200 bg-white px-3 py-2.5 shadow-sm dark:border-gray-700 dark:bg-gray-800 sm:grid-cols-[2.75rem_minmax(0,1fr)_10rem_6.5rem_auto]">
      <div className="text-center leading-tight">
        <span className="block text-xs text-gray-500 dark:text-gray-400">{weekdayShort(g.date)}</span>
        <span className="block text-sm font-bold tabular-nums text-gray-900 dark:text-gray-100">{dayMonth(g.date)}</span>
      </div>
      <div className="flex min-w-0 items-center gap-2">
        <Flag emoji={opponentFlag} className={`text-xl ${opponentSlug === 'tbd' ? 'opacity-60' : ''}`} />
        <div className="flex min-w-0 flex-col">
          {name}
          {/* Celular: a cidade (a coluna dela some); maior: fase e mando. */}
          <span className="truncate text-xs text-gray-500 dark:text-gray-400 sm:hidden">
            {g.phase === 'group' ? g.city : `${PHASE_LABEL(g)} · ${g.city}`}
          </span>
          <span className="hidden truncate text-xs text-gray-500 dark:text-gray-400 sm:block">
            {PHASE_LABEL(g)} · {isHome ? 'em casa' : 'fora'}
          </span>
        </div>
      </div>
      <span className="hidden truncate text-sm text-gray-600 dark:text-gray-300 sm:block">{g.city}</span>
      <div className="flex items-center justify-end gap-2">
        {played ? (
          <>
            {clock && (
              <span className="flex items-center gap-1 text-xs font-bold text-red-600 dark:text-red-400">
                <Radio size={10} className="animate-pulse motion-reduce:animate-none" aria-hidden />
                {clock}
              </span>
            )}
            <span className="text-base font-extrabold tabular-nums text-gray-900 dark:text-gray-100">
              {myScore} <span className="text-gray-400 dark:text-gray-500">-</span> {oppScore}
            </span>
            {res && <span className={`flex h-5 w-5 items-center justify-center rounded text-xs font-bold ${RESULT_BADGE[res]}`}>{res}</span>}
          </>
        ) : (
          <span
            className={`rounded px-2 py-0.5 text-xs font-semibold tabular-nums ${
              future ? 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-200' : 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300'
            }`}
          >
            {fixtureTimeLabel(g)}
          </span>
        )}
      </div>
      <Link
        to={matchPath(g)}
        aria-label={`Página do jogo: ${g.homeTeam} × ${g.awayTeam}`}
        className="-mr-1 flex h-8 w-7 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-gray-100 hover:text-green-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500 dark:text-gray-500 dark:hover:bg-gray-700 dark:hover:text-green-400"
      >
        <ChevronRight size={18} aria-hidden />
      </Link>
    </div>
  );
}

/* ── Jogo ao vivo / próximo jogo ─────────────────────────────────────────── */

export function LiveMatchCallout({
  fixture,
  teamSlug,
  teamFlag,
  live,
}: {
  fixture: Fixture;
  teamSlug: string;
  teamFlag: string;
  live: LiveScore;
}) {
  const isHome = fixture.homeSlug === teamSlug;
  const opponent = isHome ? fixture.awayTeam : fixture.homeTeam;
  const opponentFlag = isHome ? fixture.awayFlag : fixture.homeFlag;
  const myScore = isHome ? live.home : live.away;
  const oppScore = isHome ? live.away : live.home;
  return (
    <Link
      to={matchPath(fixture)}
      className="block rounded-2xl bg-gradient-to-r from-red-600 to-red-700 p-4 text-white shadow-md transition-colors hover:from-red-700 hover:to-red-800 live-card-pulse border-2 border-red-400/50"
    >
      <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider">
        <Radio size={12} className="animate-pulse" />
        Jogo ao vivo
        {live.clock && <span className="tabular-nums">· {live.clock}</span>}
        {live.statusDetail && <span className="normal-case opacity-90">· {live.statusDetail}</span>}
      </div>
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <Flag emoji={teamFlag} className="text-2xl" />
          <span className="text-sm font-medium opacity-90" aria-hidden>×</span>
          <Flag emoji={opponentFlag} className="text-2xl" />
          <span className="truncate text-base font-bold">{opponent}</span>
        </div>
        <div className="shrink-0 text-right">
          <div className="text-2xl font-black tabular-nums leading-none">
            {myScore}
            <span className="mx-1 text-lg font-bold opacity-60">-</span>
            {oppScore}
          </div>
        </div>
      </div>
      <div className="mt-2 flex items-center gap-3 text-xs opacity-90">
        <span>{capitalized(weekdayLong(fixture.date))}</span>
        <span>·</span>
        <span>{dayMonth(fixture.date)}</span>
        <span>·</span>
        <span className="flex items-center gap-1"><MapPin size={11} />{fixture.city}</span>
      </div>
    </Link>
  );
}

export function NextMatchCallout({ fixture, teamSlug, teamFlag }: { fixture: Fixture; teamSlug: string; teamFlag: string }) {
  const isHome = fixture.homeSlug === teamSlug;
  const opponent = isHome ? fixture.awayTeam : fixture.homeTeam;
  const opponentFlag = isHome ? fixture.awayFlag : fixture.homeFlag;
  return (
    <Link
      to={matchPath(fixture)}
      className="block rounded-2xl bg-gradient-to-r from-green-600 to-green-700 p-4 text-white shadow-md transition-colors hover:from-green-700 hover:to-green-800"
    >
      <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider opacity-90">
        <Calendar size={12} />
        Próximo jogo
      </div>
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <Flag emoji={teamFlag} className="text-2xl" />
          <span className="text-sm font-medium opacity-90" aria-hidden>×</span>
          <Flag emoji={opponentFlag} className="text-2xl" />
          <span className="truncate text-base font-bold">{opponent}</span>
        </div>
        <div className="shrink-0 text-right">
          {fixture.time ? (
            <>
              <div className="text-lg font-bold tabular-nums">{fixture.time}</div>
              <div className="text-xs uppercase opacity-80">BRT</div>
            </>
          ) : (
            <div className="text-xs font-semibold uppercase leading-tight opacity-90">
              Horário
              <br />a definir
            </div>
          )}
        </div>
      </div>
      <div className="mt-2 flex items-center gap-3 text-xs opacity-90">
        <span>{capitalized(weekdayLong(fixture.date))}</span>
        <span>·</span>
        <span>{dayMonth(fixture.date)}</span>
        <span>·</span>
        <span className="flex items-center gap-1"><MapPin size={11} />{fixture.city}</span>
      </div>
    </Link>
  );
}

