/**
 * Sedes da Copa: a lista das oito cidades (/sedes) e a página de cada uma
 * (/sedes/:slug), com os jogos que ela recebe. Tudo sai do calendário oficial.
 *
 * As colunas das pontas são `auto`: o recuo lateral da linha (subgrid) entra
 * nelas; com largura fixa, o conteúdo vazaria.
 *
 * Listas em colunas fixas (cidade | estádio | jogos | fases | período e
 * dia | data | fase | confronto | horário), alinhadas linha a linha.
 */

import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ChevronRight, MapPin } from 'lucide-react';
import { TOURNAMENT } from '../data/tournament';
import { useResolvedFixtures } from '../hooks/useResolvedFixtures';
import { useFavoriteTeam } from '../hooks/useFavoriteTeam';
import { dayMonth, dayMonthLong, weekdayShort } from '../utils/dates';
import { matchNumber, matchPath } from '../utils/matchDate';
import { groupTeamsAt, PHASE_SHORT, VENUES, venueBySlug, venuePath, type Venue } from '../utils/venues';
import { Flag } from './Flag';

const CARD = 'rounded-2xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800';

function Badges({ v }: { v: Venue }) {
  return (
    <>
      {v.hasOpening && (
        <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-bold text-green-800 dark:bg-green-900/40 dark:text-green-200">Abertura</span>
      )}
      {v.hasFinal && (
        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900 dark:bg-amber-900/40 dark:text-amber-200">Final</span>
      )}
    </>
  );
}

// ─── /sedes ──────────────────────────────────────────────────────────────────

export function VenuesView() {
  const total = VENUES.reduce((n, v) => n + v.fixtures.length, 0);
  const first = VENUES.map((v) => v.firstDate).sort()[0];
  const last = VENUES.map((v) => v.lastDate).sort().at(-1)!;

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
      <h1 className="text-2xl font-black text-gray-900 dark:text-gray-100">As {VENUES.length} sedes da Copa</h1>
      <p className="mt-1 max-w-2xl text-sm text-gray-600 dark:text-gray-300">
        {VENUES.length} cidades recebem os {total} jogos da {TOURNAMENT.name}, de {dayMonthLong(first)} a {dayMonthLong(last)}.
        Toque numa sede para ver os jogos dela.
      </p>

      {/* Colunas: cidade | estádio | jogos | fases | período (no celular: cidade | jogos). */}
      <ul className={`${CARD} mt-5 grid grid-cols-[minmax(0,1fr)_auto_auto] overflow-hidden sm:grid-cols-[minmax(9.5rem,auto)_minmax(0,1fr)_3.5rem_minmax(0,1fr)_7.5rem_auto]`}>
        <li className="col-span-full hidden grid-cols-subgrid gap-x-4 border-b border-gray-200 bg-gray-50 px-4 py-2 text-xs font-bold uppercase tracking-wider text-gray-500 dark:border-gray-700 dark:bg-gray-700 dark:text-gray-400 sm:grid" aria-hidden>
          <span>Cidade</span>
          <span>Estádio</span>
          <span className="text-right">Jogos</span>
          <span>Fases</span>
          <span>Período</span>
          <span />
        </li>
        {VENUES.map((v) => (
          <li key={v.slug} className="col-span-full grid grid-cols-subgrid border-b border-gray-100 last:border-b-0 dark:border-gray-700">
            <Link
              to={venuePath(v)}
              className="col-span-full grid grid-cols-subgrid items-center gap-x-4 px-4 py-3 transition-colors hover:bg-gray-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-green-500 dark:hover:bg-gray-700/50"
            >
              <span className="min-w-0">
                <span className="block whitespace-nowrap font-bold text-gray-900 dark:text-gray-100">{v.city}</span>
                <span className="block truncate text-xs text-gray-500 dark:text-gray-400 sm:hidden">
                  {v.stadium} · {v.phases.map((p) => PHASE_SHORT[p]).join(', ')}
                </span>
                {(v.hasOpening || v.hasFinal) && (
                  <span className="mt-1 flex gap-1 sm:hidden"><Badges v={v} /></span>
                )}
              </span>
              <span className="hidden min-w-0 items-center gap-1.5 text-sm text-gray-700 dark:text-gray-300 sm:flex">
                <span className="truncate">{v.stadium}</span>
                <Badges v={v} />
              </span>
              <span className="text-right text-sm font-bold tabular-nums text-gray-900 dark:text-gray-100">
                {v.fixtures.length}
                <span className="font-normal text-gray-500 dark:text-gray-400 sm:hidden"> jogos</span>
              </span>
              <span className="hidden min-w-0 text-xs text-gray-600 dark:text-gray-300 sm:block">
                {v.phases.map((p) => PHASE_SHORT[p]).join(', ')}
              </span>
              <span className="hidden text-sm tabular-nums text-gray-600 dark:text-gray-300 sm:block">
                {dayMonth(v.firstDate)} – {dayMonth(v.lastDate)}
              </span>
              <ChevronRight size={16} className="text-gray-400 dark:text-gray-500" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">Fonte: calendário oficial da FIFA. Horários em Brasília, quando divulgados.</p>
    </div>
  );
}

// ─── /sedes/:slug ────────────────────────────────────────────────────────────

export function VenuePage() {
  const { slug } = useParams<{ slug: string }>();
  const v = venueBySlug(slug);
  const { resolve } = useResolvedFixtures();
  const { slug: favoriteSlug } = useFavoriteTeam();

  if (!v) {
    return (
      <div className="px-4 py-16 text-center">
        <p className="text-lg font-semibold text-gray-700 dark:text-gray-200">Sede não encontrada.</p>
        <Link to="/sedes" className="mt-3 inline-block text-sm font-semibold text-green-700 hover:underline dark:text-green-400">
          Ver todas as sedes
        </Link>
      </div>
    );
  }

  const teams = groupTeamsAt(v);
  const others = VENUES.filter((o) => o.slug !== v.slug);

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
      <Link to="/sedes" className="mb-3 inline-flex items-center gap-1 text-sm text-green-700 hover:underline dark:text-green-400">
        <ArrowLeft size={15} aria-hidden /> Todas as sedes
      </Link>

      <header className="rounded-2xl bg-gradient-to-br from-emerald-600 via-green-700 to-green-800 p-5 text-white shadow-lg dark:from-emerald-900 dark:via-green-950 dark:to-gray-900 sm:p-6">
        <p className="flex items-center gap-1.5 text-sm font-semibold text-green-100">
          <MapPin size={15} aria-hidden /> {v.city}
        </p>
        <h1 className="mt-1 text-2xl font-black sm:text-3xl">{v.stadium}</h1>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          <span className="rounded-full bg-black/20 px-2.5 py-1 font-semibold tabular-nums">{v.fixtures.length} jogos</span>
          <span className="rounded-full bg-black/20 px-2.5 py-1 tabular-nums">
            {dayMonthLong(v.firstDate)} a {dayMonthLong(v.lastDate)}
          </span>
          <Badges v={v} />
        </div>
      </header>

      {/* Jogos: dia | data | fase | confronto | horário ou placar (no celular: data | fase+confronto). */}
      <section aria-labelledby="jogos-sede" className="mt-6">
        <h2 id="jogos-sede" className="mb-2 text-lg font-bold text-gray-900 dark:text-gray-100">Jogos nesta sede</h2>
        <ul className={`${CARD} grid grid-cols-[auto_minmax(0,1fr)_auto_auto] overflow-hidden sm:grid-cols-[auto_3rem_5.5rem_minmax(0,1fr)_auto_auto]`}>
          {v.fixtures.map((f) => {
            const r = resolve(f);
            const fx = r.fixture;
            const fav = (s: string) => favoriteSlug !== null && s === favoriteSlug;
            const status =
              r.state === 'pre' ? (
                <span className="text-xs text-gray-500 dark:text-gray-400">{fx.time ?? 'A definir'}</span>
              ) : (
                <span className={`text-sm font-bold tabular-nums ${r.state === 'in' ? 'text-red-600 dark:text-red-400' : 'text-gray-900 dark:text-gray-100'}`}>
                  {r.home} × {r.away}
                </span>
              );
            return (
              <li key={f.id} className="col-span-full grid grid-cols-subgrid border-b border-gray-100 last:border-b-0 dark:border-gray-700">
                <Link
                  to={matchPath(f)}
                  aria-label={`Jogo ${matchNumber(f)}: ${fx.homeTeam} × ${fx.awayTeam}, ${dayMonth(f.date)}`}
                  className={`col-span-full grid grid-cols-subgrid items-center gap-x-3 px-4 py-2.5 transition-colors hover:bg-gray-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-green-500 dark:hover:bg-gray-700/50 ${
                    fav(fx.homeSlug) || fav(fx.awaySlug) ? 'bg-amber-50/70 dark:bg-amber-900/15' : ''
                  }`}
                >
                  {/* Celular: dia em cima da data; maior: colunas próprias. */}
                  <span className="text-center leading-tight sm:hidden">
                    <span className="block text-xs text-gray-500 dark:text-gray-400">{weekdayShort(f.date)}</span>
                    <span className="block text-sm font-bold tabular-nums text-gray-900 dark:text-gray-100">{dayMonth(f.date)}</span>
                  </span>
                  <span className="hidden text-sm text-gray-500 dark:text-gray-400 sm:block">{weekdayShort(f.date)}</span>
                  <span className="hidden text-right text-sm font-bold tabular-nums text-gray-900 dark:text-gray-100 sm:block">{dayMonth(f.date)}</span>
                  <span className="hidden text-xs font-semibold text-green-700 dark:text-green-400 sm:block">
                    {f.phase === 'group' ? `Grupo ${f.group}` : PHASE_SHORT[f.phase]}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold text-green-700 dark:text-green-400 sm:hidden">
                      {f.phase === 'group' ? `Grupo ${f.group}` : PHASE_SHORT[f.phase]}
                    </span>
                    {/* Celular: uma seleção por linha; maior: "A × B" numa linha só. */}
                    <span className="flex min-w-0 flex-col text-sm text-gray-800 dark:text-gray-200 sm:flex-row sm:items-center sm:gap-1.5">
                      <span className="flex min-w-0 items-center gap-1.5">
                        <Flag emoji={fx.homeFlag} />
                        <span className={`truncate ${fx.homeSlug === 'tbd' ? 'italic text-gray-500 dark:text-gray-400' : ''}`}>{fx.homeTeam}</span>
                      </span>
                      <span className="hidden shrink-0 text-gray-400 dark:text-gray-500 sm:inline" aria-hidden>×</span>
                      <span className="flex min-w-0 items-center gap-1.5">
                        <Flag emoji={fx.awayFlag} />
                        <span className={`truncate ${fx.awaySlug === 'tbd' ? 'italic text-gray-500 dark:text-gray-400' : ''}`}>{fx.awayTeam}</span>
                      </span>
                    </span>
                  </span>
                  <span className="text-right">{status}</span>
                  <ChevronRight size={16} className="text-gray-400 dark:text-gray-500" aria-hidden />
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      {teams.length > 0 && (
        <section aria-labelledby="selecoes-sede" className="mt-6">
          <h2 id="selecoes-sede" className="mb-2 text-lg font-bold text-gray-900 dark:text-gray-100">Seleções na fase de grupos</h2>
          <ul className="flex flex-wrap gap-2">
            {teams.map((t) => (
              <li key={t.slug}>
                <Link
                  to={`/team/${t.slug}`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-3 py-1.5 text-sm font-semibold text-gray-800 transition-colors hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700"
                >
                  <Flag emoji={t.flag} /> {t.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <nav aria-label="Outras sedes" className="mt-8">
        <h2 className="mb-2 text-sm font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">Outras sedes</h2>
        <ul className="flex flex-wrap gap-2">
          {others.map((o) => (
            <li key={o.slug}>
              <Link
                to={venuePath(o)}
                className="inline-flex rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-sm text-gray-700 transition-colors hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700"
              >
                {o.city}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
