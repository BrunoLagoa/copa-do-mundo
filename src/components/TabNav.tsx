import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { CalendarDays, Ellipsis, House, LayoutGrid, Star, Trophy, X, type LucideIcon } from 'lucide-react';
import { HAS_SQUADS } from '../data/teams';
import { useFavoriteTeam } from '../hooks/useFavoriteTeam';
import { Flag } from './Flag';

/**
 * Navegação do app.
 *   - Desktop (md+): abas fixas no topo, com a seleção favorita depois de Chave.
 *   - Celular: barra inferior com os 4 destinos principais + "Mais" (a favorita
 *     abre o painel — e também está no topo do Início).
 *
 * "Grupos" reúne grupos e classificação; "Chave" reúne o quadro oficial e o
 * simulador (`/knockout` e `/bracket`). Sem favorita escolhida, a aba sugere a
 * seleção da casa.
 */

interface Dest {
  to: string;
  label: string;
  icon?: LucideIcon;
  flag?: string;
  /** Outras rotas que também ativam este destino. */
  alsoActive?: string[];
  /** Depende das convocações (oculto até elas saírem). */
  squads?: boolean;
}

const PRIMARY: Dest[] = [
  { to: '/', label: 'Início', icon: House },
  { to: '/jogos', label: 'Jogos', icon: CalendarDays },
  { to: '/grupos', label: 'Grupos', icon: LayoutGrid, alsoActive: ['/classificacao'] },
  { to: '/knockout', label: 'Chave', icon: Trophy, alsoActive: ['/bracket'] },
];

/** Destino da seleção favorita (ou da sugerida, sem escolha). */
function useFavoriteDest(): Dest & { chosen: boolean } {
  const { team, teamOrSuggested } = useFavoriteTeam();
  return { to: `/team/${teamOrSuggested.slug}`, label: teamOrSuggested.name, flag: teamOrSuggested.flag, chosen: Boolean(team) };
}

const SECONDARY: Dest[] = [
  { to: '/noticias', label: 'Notícias' },
  { to: '/destaques', label: 'Artilharia' },
  { to: '/sedes', label: 'Sedes' },
  { to: '/historia', label: 'História' },
  { to: '/chances', label: 'Chances' },
  { to: '/busca', label: 'Busca', squads: true },
  { to: '/comparar', label: 'Comparar', squads: true },
  { to: '/minha-selecao', label: 'Minha Seleção', squads: true },
].filter((d) => HAS_SQUADS || !d.squads);

function isActive(d: Dest, pathname: string): boolean {
  if (d.to === '/') return pathname === '/';
  return pathname === d.to || pathname.startsWith(`${d.to}/`) || Boolean(d.alsoActive?.includes(pathname));
}

// ─── Desktop: abas no topo ───────────────────────────────────────────────────

export function TabNav() {
  const navRef = useRef<HTMLElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });
  const { pathname } = useLocation();
  const favorite = useFavoriteDest();

  const updateEdges = useCallback(() => {
    const el = navRef.current;
    if (!el) return;
    const left = el.scrollLeft > 4;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
    setEdges((prev) => (prev.left === left && prev.right === right ? prev : { left, right }));
  }, []);

  // Aba ativa visível + bordas atualizadas a cada troca de rota (fora do render).
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      const active = navRef.current?.querySelector<HTMLElement>('[aria-current="page"]');
      active?.scrollIntoView({ block: 'nearest', inline: 'center' });
      updateEdges();
    });
    return () => cancelAnimationFrame(id);
  }, [pathname, updateEdges]);

  useEffect(() => {
    window.addEventListener('resize', updateEdges);
    return () => window.removeEventListener('resize', updateEdges);
  }, [updateEdges]);

  const base =
    'inline-flex items-center whitespace-nowrap px-4 py-2 text-sm font-semibold rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500 shrink-0';
  const activeCls = 'bg-green-600 text-white shadow-sm';
  const inactive = 'text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700';
  const fade = 'pointer-events-none absolute inset-y-0 w-10 from-white dark:from-gray-900 to-transparent';

  return (
    <div className="sticky top-0 z-30 hidden border-b border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-900 md:block">
      <nav
        ref={navRef}
        aria-label="Seções do site"
        onScroll={updateEdges}
        className="mx-auto flex max-w-7xl gap-2 overflow-x-auto px-4 py-3 scrollbar-none sm:px-6"
      >
        {[...PRIMARY, favorite, ...SECONDARY].map((d) => {
          const on = isActive(d, pathname);
          return (
            <Link
              key={d.to}
              to={d.to}
              aria-current={on ? 'page' : undefined}
              className={`${base} ${on ? activeCls : inactive}`}
            >
              {d.flag && <Flag emoji={d.flag} className="mr-1.5" />}
              {d.label}
              {d === favorite && favorite.chosen && (
                <Star size={12} className={`ml-1.5 ${on ? 'fill-white' : 'fill-amber-400 text-amber-500'}`} aria-label="sua seleção" role="img" />
              )}
            </Link>
          );
        })}
      </nav>
      {edges.left && <div className={`${fade} left-0 bg-gradient-to-r`} aria-hidden />}
      {edges.right && <div className={`${fade} right-0 bg-gradient-to-l`} aria-hidden />}
    </div>
  );
}

// ─── Celular: barra inferior ─────────────────────────────────────────────────

const ITEM =
  'flex min-h-[3.5rem] flex-1 flex-col items-center justify-center gap-0.5 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-green-500';

export function BottomNav() {
  const { pathname } = useLocation();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const favorite = useFavoriteDest();
  const panel = [favorite, ...SECONDARY];
  const moreActive = panel.some((d) => isActive(d, pathname));

  // Fecha o painel "Mais" ao navegar.
  useEffect(() => {
    dialogRef.current?.close();
  }, [pathname]);

  const tone = (on: boolean) => (on ? 'text-green-700 dark:text-green-400' : 'text-gray-600 dark:text-gray-300');

  return (
    <>
      <nav
        aria-label="Seções do site"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-gray-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur dark:border-gray-700 dark:bg-gray-900/95 md:hidden"
      >
        <div className="flex">
          {PRIMARY.map((d) => {
            const on = isActive(d, pathname);
            const Icon = d.icon;
            return (
              <Link key={d.to} to={d.to} aria-current={on ? 'page' : undefined} className={`${ITEM} ${tone(on)}`}>
                {Icon ? (
                  <Icon size={22} strokeWidth={on ? 2.4 : 2} aria-hidden />
                ) : (
                  <span className="flex h-[22px] items-center" aria-hidden>
                    <Flag emoji={d.flag} className="text-[20px]" />
                  </span>
                )}
                {d.label}
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => dialogRef.current?.showModal()}
            aria-haspopup="dialog"
            className={`${ITEM} ${tone(moreActive)}`}
          >
            <Ellipsis size={22} aria-hidden />
            Mais
          </button>
        </div>
      </nav>

      <dialog
        ref={dialogRef}
        aria-label="Mais seções"
        onClick={(e) => {
          if (e.target === e.currentTarget) dialogRef.current?.close(); // toque fora fecha
        }}
        className="m-0 mt-auto w-full max-w-none rounded-t-2xl bg-white p-0 text-gray-900 shadow-2xl backdrop:bg-black/40 dark:bg-gray-800 dark:text-gray-100"
      >
        <div className="px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-bold text-gray-500 dark:text-gray-400">Mais</p>
            <button
              type="button"
              onClick={() => dialogRef.current?.close()}
              aria-label="Fechar"
              className="rounded-full p-2 text-gray-500 hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500 dark:text-gray-400 dark:hover:bg-gray-700"
            >
              <X size={20} />
            </button>
          </div>
          <ul className="divide-y divide-gray-100 dark:divide-gray-700">
            {panel.map((d) => (
              <li key={d.to}>
                <NavLink
                  to={d.to}
                  className={({ isActive: on }) =>
                    `flex min-h-[3rem] items-center rounded-lg px-2 text-base font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500 ${
                      on ? 'text-green-700 dark:text-green-400' : ''
                    }`
                  }
                >
                  {d.flag && <Flag emoji={d.flag} className="mr-2 text-lg" />}
                  {d.label}
                  {d === favorite && (
                    <span className="ml-2 text-sm font-medium text-gray-500 dark:text-gray-400">
                      {favorite.chosen ? 'sua seleção' : 'escolha a sua no Início'}
                    </span>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      </dialog>
    </>
  );
}
