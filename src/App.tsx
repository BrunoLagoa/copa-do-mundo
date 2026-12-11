import { lazy, Suspense, useEffect, useState } from 'react';
import { Routes, Route, Navigate, Link, useLocation } from 'react-router-dom';
import { ClipboardList, Search } from 'lucide-react';
import { GROUPS } from './data/groups';
import { HAS_SQUADS } from './data/teams';
import { Header } from './components/Header';
import { BottomNav, TabNav } from './components/TabNav';
import { GoalAlertsWatcher } from './components/GoalAlertsWatcher';
import { routeMeta } from './data/routeMeta';
import { LiveBar } from './components/LiveBar';
import { useLiveMatches } from './hooks/useLiveMatches';
import { liveTitlePrefix } from './utils/liveTitle';

// Rotas carregadas sob demanda (code-splitting) → bundle inicial menor.
const HomeView = lazy(() => import('./components/HomeView').then((m) => ({ default: m.HomeView })));
const GroupGrid = lazy(() => import('./components/GroupGrid').then((m) => ({ default: m.GroupGrid })));
const BracketView = lazy(() => import('./components/BracketView').then((m) => ({ default: m.BracketView })));
const KnockoutView = lazy(() => import('./components/KnockoutView').then((m) => ({ default: m.KnockoutView })));
const TeamPage = lazy(() => import('./components/TeamPage').then((m) => ({ default: m.TeamPage })));
const PlayerPage = lazy(() => import('./components/PlayerPage').then((m) => ({ default: m.PlayerPage })));
const GamesView = lazy(() => import('./components/GamesView').then((m) => ({ default: m.GamesView })));
const PlayerSearchView = lazy(() => import('./components/PlayerSearchView').then((m) => ({ default: m.PlayerSearchView })));
const RankingsView = lazy(() => import('./components/RankingsView').then((m) => ({ default: m.RankingsView })));
const PlayerComparatorView = lazy(() => import('./components/PlayerComparatorView').then((m) => ({ default: m.PlayerComparatorView })));
const MyTeamView = lazy(() => import('./components/MyTeamView').then((m) => ({ default: m.MyTeamView })));
const MatchPage = lazy(() => import('./components/MatchPage').then((m) => ({ default: m.MatchPage })));
const VenuesView = lazy(() => import('./components/VenuesView').then((m) => ({ default: m.VenuesView })));
const VenuePage = lazy(() => import('./components/VenuesView').then((m) => ({ default: m.VenuePage })));
const ChancesView = lazy(() => import('./components/ChancesView').then((m) => ({ default: m.ChancesView })));
const HistoryView = lazy(() => import('./components/HistoryView').then((m) => ({ default: m.HistoryView })));
const NewsView = lazy(() => import('./components/NewsView').then((m) => ({ default: m.NewsView })));

function RouteFallback() {
  return (
    <div className="flex items-center justify-center py-24">
      <span role="status" aria-label="Carregando" className="h-6 w-6 animate-spin rounded-full border-2 border-green-500 border-t-transparent motion-reduce:animate-none" />
    </div>
  );
}

/** Telas de jogadoras enquanto as convocações não saem (sem elencos cadastrados). */
function SquadsPending() {
  return (
    <div className="mx-auto max-w-md px-4 py-16 text-center">
      <ClipboardList size={36} className="mx-auto text-gray-400 dark:text-gray-500" aria-hidden />
      <h2 className="mt-3 text-lg font-bold text-gray-900 dark:text-gray-100">Em breve</h2>
      <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
        Busca, comparador de jogadoras e Minha Seleção voltam quando as seleções
        divulgarem as convocações para a Copa, perto do torneio.
      </p>
      <Link
        to="/grupos"
        className="mt-5 inline-block text-sm font-semibold text-green-600 hover:underline dark:text-green-400"
      >
        Ver os grupos →
      </Link>
    </div>
  );
}

function SearchBar({ query, onChange }: { query: string; onChange: (v: string) => void }) {
  return (
    <div className="px-4 md:px-6 py-3 bg-white dark:bg-gray-900 border-b border-gray-200 dark:border-gray-700">
      <div className="relative max-w-sm">
        <Search
          size={15}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 dark:text-gray-400 pointer-events-none"
        />
        <input
          type="text"
          value={query}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Buscar seleção..."
          className="w-full pl-8 pr-3 py-1.5 text-sm rounded-lg border border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition"
        />
      </div>
    </div>
  );
}

/** Título e descrição da aba acompanham a rota (as páginas do build já vêm com eles). */
/** Título e descrição da rota; com jogo ao vivo, o placar vai na frente do título. */
function useRouteMeta(pathname: string, livePrefix: string) {
  useEffect(() => {
    const meta = routeMeta(pathname);
    document.title = livePrefix + meta.title;
    document.querySelector('meta[name="description"]')?.setAttribute('content', meta.description);
  }, [pathname, livePrefix]);
}

function SiteFooter() {
  return (
    <footer className="mx-auto max-w-7xl px-4 pb-8 pt-4 text-center text-xs text-gray-500 dark:text-gray-400 sm:px-6">
      <p>
        Site não oficial, sem vínculo com a FIFA. Dados ao vivo: ESPN. Horários de Brasília.
      </p>
    </footer>
  );
}

function AppRoutes() {
  const [query, setQuery] = useState('');
  const location = useLocation();
  const live = useLiveMatches();
  useRouteMeta(location.pathname, liveTitlePrefix(live[0]));
  const isGroups = location.pathname === '/grupos';
  const isBracket = location.pathname === '/bracket' || location.pathname === '/knockout';

  const filteredGroups = query.trim()
    ? GROUPS.filter((g) =>
        g.teams.some((t) =>
          t.name.toLowerCase().includes(query.toLowerCase())
        )
      )
    : GROUPS;

  return (
    <>
      {isGroups && <SearchBar query={query} onChange={setQuery} />}
      <main id="conteudo" tabIndex={-1} className={`focus:outline-none ${isBracket ? 'w-full' : 'max-w-7xl mx-auto'}`}>
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route path="/" element={<HomeView />} />
            <Route path="/grupos" element={<GroupGrid groups={filteredGroups} />} />
            <Route path="/classificacao" element={<Navigate to="/grupos" replace />} />
            <Route path="/bracket" element={<BracketView />} />
            <Route path="/knockout" element={<KnockoutView />} />
            <Route path="/jogos" element={<GamesView />} />
            <Route path="/jogo/:numero" element={<MatchPage />} />
            <Route path="/sedes" element={<VenuesView />} />
            <Route path="/sedes/:slug" element={<VenuePage />} />
            <Route path="/historia" element={<HistoryView />} />
            <Route path="/chances" element={<ChancesView />} />
            <Route path="/noticias" element={<NewsView />} />
            <Route path="/busca" element={HAS_SQUADS ? <PlayerSearchView /> : <SquadsPending />} />
            <Route path="/destaques" element={<RankingsView />} />
            <Route path="/comparar" element={HAS_SQUADS ? <PlayerComparatorView /> : <SquadsPending />} />
            <Route path="/minha-selecao" element={HAS_SQUADS ? <MyTeamView /> : <SquadsPending />} />
            <Route path="/team/:slug" element={<TeamPage />} />
            <Route path="/player/:teamSlug/:playerNumber" element={HAS_SQUADS ? <PlayerPage /> : <SquadsPending />} />
          </Routes>
        </Suspense>
      </main>
    </>
  );
}

function App() {
  return (
    <div className="min-h-screen bg-gray-50 pb-[calc(3.5rem+env(safe-area-inset-bottom)+var(--live-bar,0px))] dark:bg-gray-900 md:pb-0">
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-green-800 focus:shadow-lg"
      >
        Pular para o conteúdo
      </a>
      <GoalAlertsWatcher />
      <Header />
      <TabNav />
      <LiveBar />
      <AppRoutes />
      <SiteFooter />
      <BottomNav />
    </div>
  );
}

export default App;
