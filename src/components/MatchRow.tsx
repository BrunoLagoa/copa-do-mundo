/**
 * Linha densa de partida (~64 px): situação à esquerda, as duas seleções com
 * placar e, embaixo, fase e cidade. Usada no Início, onde cabem vários jogos
 * por tela no celular (o card de /jogos tem ~180 px).
 */

import { Link } from 'react-router-dom';
import { ChevronRight, Star } from 'lucide-react';
import type { ResolvedFixture } from '../hooks/useResolvedFixtures';
import type { MatchPhase } from '../types';
import { Flag } from './Flag';
import { dayMonth } from '../utils/dates';
import { matchNumber, matchPath } from '../utils/matchDate';

const PHASE: Record<MatchPhase, string> = {
  group: 'Grupo',
  'round-of-16': 'Oitavas',
  quarter: 'Quartas',
  semi: 'Semifinal',
  third: '3º lugar',
  final: 'Final',
};

interface MatchRowProps {
  match: ResolvedFixture;
  /** Mostra a data (listas que atravessam vários dias). */
  showDate?: boolean;
  favoriteSlug?: string | null;
}

function TeamLine({
  name,
  flag,
  slug,
  score,
  won,
  favorite,
}: {
  name: string;
  flag: string;
  slug: string;
  score: number | null;
  won: boolean;
  favorite: boolean;
}) {
  const defined = slug !== 'tbd';
  const label = (
    <span className="flex min-w-0 items-center gap-2">
      <Flag emoji={flag} className="text-base" />
      <span
        className={`truncate ${defined ? 'text-gray-900 dark:text-gray-100' : 'italic text-gray-500 dark:text-gray-400'} ${won || favorite ? 'font-bold' : 'font-medium'}`}
      >
        {name}
      </span>
      {favorite && <Star size={12} className="shrink-0 fill-amber-400 text-amber-500" aria-label="Sua seleção" role="img" />}
    </span>
  );
  return (
    <div className="flex items-center justify-between gap-3 text-sm">
      {defined ? (
        <Link
          to={`/team/${slug}`}
          className="min-w-0 rounded hover:text-green-700 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500 dark:hover:text-green-400"
        >
          {label}
        </Link>
      ) : (
        label
      )}
      {score != null && (
        <span className={`shrink-0 tabular-nums ${won ? 'font-black text-gray-900 dark:text-white' : 'font-semibold text-gray-600 dark:text-gray-300'}`}>
          {score}
        </span>
      )}
    </div>
  );
}

export function MatchRow({ match, showDate = false, favoriteSlug = null }: MatchRowProps) {
  const { fixture: f, state, home, away, clock, winner, penalties } = match;
  const isFav = (slug: string) => slug !== 'tbd' && slug === favoriteSlug;
  const meta = [f.phase === 'group' ? `Grupo ${f.group}` : PHASE[f.phase], f.city].join(' · ');

  let status: React.ReactNode;
  if (state === 'in') {
    status = (
      <span className="flex items-center justify-center gap-1 font-bold text-red-600 dark:text-red-400">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-500 motion-reduce:animate-none" aria-hidden />
        {clock ?? 'Ao vivo'}
      </span>
    );
  } else if (state === 'post') {
    status = <span className="font-semibold text-gray-500 dark:text-gray-400">{penalties ? 'Pên.' : 'Fim'}</span>;
  } else {
    status = <span className="font-semibold text-gray-700 dark:text-gray-200">{f.time ?? 'A definir'}</span>;
  }

  return (
    <li
      className={`flex items-center gap-3 px-3 py-2.5 ${state === 'in' ? 'bg-red-50/60 dark:bg-red-950/20' : ''}`}
    >
      <div className="w-14 shrink-0 text-center text-xs leading-tight">
        {showDate && <span className="block tabular-nums text-gray-500 dark:text-gray-400">{dayMonth(f.date)}</span>}
        {status}
        {state === 'in' && (
          <span className="sr-only" aria-live="polite" aria-atomic="true">
            {`ao vivo: ${f.homeTeam} ${home ?? 0}, ${f.awayTeam} ${away ?? 0}`}
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1 space-y-1">
        <TeamLine
          name={f.homeTeam}
          flag={f.homeFlag}
          slug={f.homeSlug}
          score={home}
          won={winner === 'home'}
          favorite={isFav(f.homeSlug)}
        />
        <TeamLine
          name={f.awayTeam}
          flag={f.awayFlag}
          slug={f.awaySlug}
          score={away}
          won={winner === 'away'}
          favorite={isFav(f.awaySlug)}
        />
        <p className="truncate text-xs text-gray-500 dark:text-gray-400">{meta}</p>
      </div>
      <Link
        to={matchPath(f)}
        aria-label={`Página do jogo ${matchNumber(f)}: ${f.homeTeam} × ${f.awayTeam}`}
        className="-mr-1 shrink-0 self-stretch rounded-lg px-1.5 text-gray-400 transition-colors hover:bg-gray-100 hover:text-green-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500 dark:text-gray-500 dark:hover:bg-gray-700 dark:hover:text-green-400"
      >
        <span className="flex h-full items-center">
          <ChevronRight size={18} aria-hidden />
        </span>
      </Link>
    </li>
  );
}
