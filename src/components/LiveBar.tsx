/**
 * Barra "ao vivo": com jogo em andamento, mostra placar e minuto em qualquer
 * tela (no celular, logo acima da barra inferior; no computador, abaixo das
 * abas). A favorita vem primeiro. Um toque abre a página do jogo.
 *
 * Fora dos dias de jogo não aparece. Na página do próprio jogo, ele sai da
 * barra (o placar já está na tela).
 */

import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Star } from 'lucide-react';
import { useLiveMatches, type LiveMatch } from '../hooks/useLiveMatches';
import { matchPath } from '../utils/matchDate';
import { teamShort } from '../utils/liveTitle';
import { Flag } from './Flag';

function Chip({ m }: { m: LiveMatch }) {
  const f = m.fixture;
  return (
    <Link
      to={matchPath(f)}
      aria-label={`Ao vivo: ${f.homeTeam} ${m.home ?? 0}, ${f.awayTeam} ${m.away ?? 0}${m.clock ? `, ${m.clock}` : ''}`}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500 ${
        m.favorite
          ? 'border-amber-300 bg-amber-50 text-amber-950 hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-900/40 dark:text-amber-50'
          : 'border-red-200 bg-white text-gray-900 hover:bg-red-50 dark:border-red-900 dark:bg-gray-800 dark:text-gray-100 dark:hover:bg-gray-700'
      }`}
    >
      {m.favorite && <Star size={11} className="fill-amber-400 text-amber-500" aria-hidden />}
      <Flag emoji={f.homeFlag} />
      <span>{teamShort(f.homeSlug, f.homeTeam)}</span>
      <span className="tabular-nums">
        {m.home ?? 0} × {m.away ?? 0}
      </span>
      <span>{teamShort(f.awaySlug, f.awayTeam)}</span>
      <Flag emoji={f.awayFlag} />
      {m.clock && <span className="font-bold tabular-nums text-red-600 dark:text-red-400">{m.clock}</span>}
    </Link>
  );
}

export function LiveBar() {
  const live = useLiveMatches();
  const { pathname } = useLocation();
  const shown = live.filter((m) => matchPath(m.fixture) !== pathname);
  const visible = shown.length > 0;

  // No celular a barra fica fixa sobre o rodapé: reserva o espaço dela no fim da página.
  useEffect(() => {
    const root = document.documentElement;
    if (visible) root.style.setProperty('--live-bar', '2.75rem');
    else root.style.removeProperty('--live-bar');
    return () => {
      root.style.removeProperty('--live-bar');
    };
  }, [visible]);

  if (!visible) return null;

  return (
    <div
      role="region"
      aria-label="Jogos ao vivo"
      className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-30 border-t border-red-200 bg-red-50/95 backdrop-blur dark:border-red-900 dark:bg-gray-900/95 md:sticky md:bottom-auto md:top-[calc(3.75rem+1px)] md:z-20 md:border-b md:border-t-0"
    >
      <div className="mx-auto flex max-w-7xl items-center gap-2 overflow-x-auto px-3 py-1.5 sm:px-4">
        <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-red-700 dark:text-red-400">
          <span className="relative flex h-2 w-2" aria-hidden>
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-red-500 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-red-600" />
          </span>
          Ao vivo
        </span>
        {shown.map((m) => (
          <Chip key={m.fixture.id} m={m} />
        ))}
      </div>
    </div>
  );
}
