import { Link, useLocation } from 'react-router-dom';
import { useTheme } from 'next-themes';
import { Moon, Sun, Trophy } from 'lucide-react';
import {
  ThemeToggler,
  type ThemeSelection,
  type Resolved,
} from './animate-ui/effects/theme-toggler';
import { useLiveScores } from '../hooks/useLiveScores';
import { useKnockoutBracket } from '../hooks/useKnockoutBracket';
import { TournamentCountdown } from './TournamentCountdown';
import { TOURNAMENT, todayBRT } from '../data/tournament';
import { Flag } from './Flag';


/** Selo "ao vivo" — só quando há jogo rolando; leva para /jogos. */
function LiveBadge({ count }: { count: number }) {
  return (
    <Link
      to="/jogos"
      aria-label={`${count} ${count === 1 ? 'jogo ao vivo' : 'jogos ao vivo'}: ver jogos`}
      className="inline-flex items-center gap-1.5 rounded-full bg-red-500 px-2.5 py-1 text-xs font-bold text-white shadow-lg shadow-red-900/30 ring-1 ring-white/20 transition-colors hover:bg-red-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
    >
      <span className="relative flex h-2 w-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75 motion-reduce:hidden" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-white" />
      </span>
      {count} ao vivo
    </Link>
  );
}

function ThemeButton() {
  const { theme, resolvedTheme, setTheme } = useTheme();
  return (
    <ThemeToggler
      theme={(theme ?? 'light') as ThemeSelection}
      resolvedTheme={(resolvedTheme ?? 'light') as Resolved}
      setTheme={setTheme as (t: ThemeSelection) => void}
      direction="ttb"
    >
      {({ resolved, toggleTheme }) => {
        const isDark = resolved === 'dark';
        return (
          <button
            onClick={() => toggleTheme(isDark ? 'light' : 'dark')}
            aria-label={isDark ? 'Mudar para tema claro' : 'Mudar para tema escuro'}
            className="rounded-full bg-white/10 p-2 ring-1 ring-white/15 backdrop-blur transition-colors hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            {/* mostra o ícone do tema atual: sol = light, lua = dark */}
            {isDark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        );
      }}
    </ThemeToggler>
  );
}

export function Header() {
  const { pathname } = useLocation();
  // Jogos ao vivo vêm de duas fontes: fase de grupos (useLiveScores) e
  // mata-mata (useKnockoutBracket). Ambas leem o mesmo store do scoreboard.
  const groups = useLiveScores();
  const knockout = useKnockoutBracket();
  const liveCount = groups.liveCount + knockout.liveCount;
  const showLive = (groups.available || knockout.available) && liveCount > 0;

  // Hero (com a contagem regressiva) só no Início e só antes da Copa: durante o
  // torneio, o Início abre direto nos jogos do dia; nas demais rotas, barra compacta.
  const hero = pathname === '/' && todayBRT() < TOURNAMENT.startDate;
  if (!hero) {
    return (
      <header className="bg-gradient-to-r from-emerald-700 to-green-800 text-white dark:from-emerald-950 dark:to-gray-950">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-3 px-4 sm:px-6">
          <Link
            to="/"
            className="flex min-w-0 items-center gap-2 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <Trophy size={18} className="shrink-0 text-amber-300" aria-hidden />
            <span className="truncate text-base font-black tracking-tight sm:text-lg">{TOURNAMENT.name}</span>
          </Link>
          <div className="ml-auto flex shrink-0 items-center gap-2">
            {showLive && <LiveBadge count={liveCount} />}
            <ThemeButton />
          </div>
        </div>
        <div className="h-[2px] w-full bg-gradient-to-r from-amber-400/0 via-amber-400 to-amber-400/0" aria-hidden />
      </header>
    );
  }

  return (
    <header className="relative overflow-hidden bg-gradient-to-br from-emerald-600 via-green-700 to-green-800 text-white dark:from-emerald-950 dark:via-green-950 dark:to-gray-950">
      {/* textura de pontos sutil */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.08]"
        style={{ backgroundImage: 'radial-gradient(circle, #fff 1px, transparent 1px)', backgroundSize: '22px 22px' }}
        aria-hidden
      />

      {showLive && (
        <div className="absolute left-4 top-4 z-10">
          <LiveBadge count={liveCount} />
        </div>
      )}

      {/* toggle de tema (canto superior direito) */}
      <div className="absolute right-4 top-4 z-10">
        <ThemeButton />
      </div>

      {/* conteúdo centralizado */}
      <div className="relative mx-auto max-w-4xl px-4 pb-6 pt-12 text-center sm:py-11">
        {/* kicker */}
        <div className="mb-3 hidden items-center justify-center gap-2.5 sm:flex">
          <span className="h-px w-6 bg-amber-300/50" />
          <span className="text-xs font-bold uppercase tracking-[0.3em] text-amber-300">
            Futebol feminino
          </span>
          <span className="h-px w-6 bg-amber-300/50" />
        </div>

        <h1 className="text-[1.7rem] font-black leading-tight tracking-tight drop-shadow-sm sm:text-4xl md:text-5xl">
          {TOURNAMENT.name}
        </h1>

        {/* período e sede */}
        <p className="mt-1.5 text-sm font-medium text-green-50 sm:mt-2 sm:text-base">
          {TOURNAMENT.periodLabel} · <Flag emoji={TOURNAMENT.host.flag} /> {TOURNAMENT.host.name}
        </p>

        {/* estatísticas (só telas maiores: no celular o espaço vai para o conteúdo) */}
        <div className="mt-4 hidden flex-wrap items-center justify-center gap-1.5 sm:flex">
          {TOURNAMENT.facts.map((s) => (
            <span
              key={s}
              className="rounded-full bg-white/10 px-2.5 py-1 text-xs font-semibold text-green-50 ring-1 ring-white/15"
            >
              {s}
            </span>
          ))}
        </div>

        {/* contagem regressiva até a abertura (e, depois dela, até a final) */}
        <TournamentCountdown />
      </div>

      {/* linha dourada (acento de campeonato) */}
      <div className="h-[3px] w-full bg-gradient-to-r from-amber-400/0 via-amber-400 to-amber-400/0" aria-hidden />
    </header>
  );
}
