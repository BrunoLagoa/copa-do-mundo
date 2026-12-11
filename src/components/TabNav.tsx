import { useCallback, useEffect, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { HAS_SQUADS } from '../data/teams';
import { Flag } from './Flag';

/** `squads`: aba que depende das convocações (fica oculta até elas saírem). */
const ALL_TABS: { to: string; label: string; flag?: string; squads?: boolean }[] = [
  { to: '/grupos',        label: 'Grupos' },
  { to: '/classificacao', label: 'Classificação' },
  { to: '/knockout',      label: 'Eliminatórias' },
  { to: '/bracket',       label: 'Simulador' },
  { to: '/jogos',         label: 'Jogos' },
  { to: '/team/brasil',   label: 'Brasil', flag: '🇧🇷' },
  { to: '/noticias',      label: 'Notícias' },
  { to: '/busca',         label: 'Busca', squads: true },
  { to: '/destaques',     label: 'Destaques' },
  { to: '/comparar',      label: 'Comparar', squads: true },
  { to: '/minha-selecao', label: 'Minha Seleção', squads: true },
];

const TABS = ALL_TABS.filter((t) => HAS_SQUADS || !t.squads);

/**
 * Abas fixas no topo ao rolar. No celular elas transbordam: um degradê nas
 * bordas indica que há mais abas, e a aba ativa é trazida para a área visível.
 */
export function TabNav() {
  const navRef = useRef<HTMLElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });
  const { pathname } = useLocation();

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
    'whitespace-nowrap px-3 py-1.5 sm:px-5 sm:py-2 text-sm font-semibold rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500 shrink-0';
  const active   = 'bg-green-600 text-white shadow-sm';
  const inactive = 'text-gray-600 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-700';
  const fade = 'pointer-events-none absolute inset-y-0 w-10 from-white dark:from-gray-900 to-transparent';

  return (
    <div className="sticky top-0 z-30 border-b border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-900">
      <nav
        ref={navRef}
        aria-label="Seções do site"
        onScroll={updateEdges}
        className="flex gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 sm:py-3 overflow-x-auto scrollbar-none"
      >
        {TABS.map(({ to, label, flag }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) => `${base} ${isActive ? active : inactive}`}
          >
            {flag && <Flag emoji={flag} className="mr-1.5" />}
            {label}
          </NavLink>
        ))}
      </nav>
      {edges.left && <div className={`${fade} left-0 bg-gradient-to-r`} aria-hidden />}
      {edges.right && <div className={`${fade} right-0 bg-gradient-to-l`} aria-hidden />}
    </div>
  );
}
