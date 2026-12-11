/**
 * Página de um jogo (`/jogo/1` … `/jogo/64`): o placar ou o horário, data e
 * local, os detalhes ao vivo da ESPN (lances, estatísticas, escalações), o
 * grupo ou o que está em jogo no mata-mata, e a navegação para os jogos
 * vizinhos. Cada jogo tem link próprio, com prévia gerada no build.
 */

import { useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CalendarPlus, Check, Share2, Star } from 'lucide-react';
import type { Fixture } from '../types';
import { FIXTURES } from '../data/matches';
import { GROUPS } from '../data/groups';
import { BRACKET_ID_TO_FIXTURE, FIXTURE_TO_BRACKET_ID, ROUNDS } from '../data/bracket';
import { TOURNAMENT } from '../data/tournament';
import { useResolvedFixtures, type ResolvedFixture } from '../hooks/useResolvedFixtures';
import { useLiveScores } from '../hooks/useLiveScores';
import { useKnockoutBracket } from '../hooks/useKnockoutBracket';
import { useStandings } from '../hooks/useStandings';
import { useFavoriteTeam } from '../hooks/useFavoriteTeam';
import { buildIcs, fixtureToEvent } from '../utils/calendar';
import { downloadIcs } from '../utils/download';
import { dayMonthLong, fullDate, weekdayDayMonth } from '../utils/dates';
import { fixtureByNumber, matchNumber, matchPath, matchStageLabel } from '../utils/matchDate';
import { groupRows, HOST_SLUGS } from '../utils/groupRows';
import { shareLink } from '../utils/share';
import { venueSlugOf } from '../utils/venues';
import { GroupCard } from './GroupCard';
import { MatchDetailsPanel } from './MatchDetailsPanel';
import { Flag } from './Flag';

const SLOTS = ROUNDS.flatMap((r) => r.matches);
const FIXTURE_BY_ID = new Map(FIXTURES.map((f) => [f.id, f]));
const THIRD_PLACE = FIXTURES.find((f) => f.phase === 'third') ?? null;

/** "as quartas de final", "a semifinal", "a final". */
const NEXT_STAGE: Partial<Record<Fixture['phase'], string>> = {
  quarter: 'as quartas de final',
  semi: 'a semifinal',
  final: 'a final',
};

/** Mata-mata: o jogo seguinte da vencedora e de onde vem a adversária. */
function knockoutNext(f: Fixture): { next: Fixture; sibling: Fixture | null } | null {
  const slotId = FIXTURE_TO_BRACKET_ID[f.id];
  const slot = SLOTS.find((m) => m.id === slotId);
  if (!slot?.next) return null;
  const nextId = slot.next.matchId;
  const next = FIXTURE_BY_ID.get(BRACKET_ID_TO_FIXTURE[nextId] ?? '');
  if (!next) return null;
  const siblingSlot = SLOTS.find((m) => m.next?.matchId === nextId && m.id !== slotId);
  const sibling = siblingSlot ? FIXTURE_BY_ID.get(BRACKET_ID_TO_FIXTURE[siblingSlot.id] ?? '') ?? null : null;
  return { next, sibling };
}

function TeamSide({ name, flag, slug, favorite }: { name: string; flag: string; slug: string; favorite: boolean }) {
  const content = (
    <>
      <Flag emoji={flag} className="text-4xl drop-shadow sm:text-5xl" />
      <span className={`mt-2 flex items-center gap-1 text-base font-bold leading-tight sm:text-lg ${slug === 'tbd' ? 'italic text-white/80' : ''}`}>
        {name}
        {favorite && <Star size={14} className="shrink-0 fill-amber-300 text-amber-300" aria-label="sua seleção" role="img" />}
      </span>
    </>
  );
  const cls = 'flex min-w-0 flex-col items-center text-center';
  // Vaga do mata-mata ("Vencedora do Jogo 49"): leva ao jogo de onde ela sai.
  const source = /Jogo (\d+)/.exec(name)?.[1];
  if (slug === 'tbd') {
    return source ? (
      <Link to={`/jogo/${source}`} className={`${cls} rounded-lg hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-white`}>
        {content}
      </Link>
    ) : (
      <div className={cls}>{content}</div>
    );
  }
  return (
    <Link to={`/team/${slug}`} className={`${cls} rounded-lg hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-white`}>
      {content}
    </Link>
  );
}

function ScoreCenter({ r }: { r: ResolvedFixture }) {
  if (r.state === 'pre') {
    return (
      <div className="text-center">
        <span className="text-3xl font-black text-white/70" aria-hidden>×</span>
        <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-white/85">
          {r.fixture.time ? `${r.fixture.time} · Brasília` : 'Horário a definir'}
        </p>
      </div>
    );
  }
  return (
    <div className="text-center">
      <p className="text-4xl font-black tabular-nums sm:text-5xl" aria-live={r.state === 'in' ? 'polite' : undefined} aria-atomic="true">
        <span className="sr-only">{`${r.fixture.homeTeam} `}</span>
        {r.home} <span className="text-white/60" aria-hidden>×</span>
        <span className="sr-only">{`, ${r.fixture.awayTeam}`}</span> {r.away}
      </p>
      {r.state === 'in' ? (
        <p className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-red-600 px-2.5 py-0.5 text-xs font-bold">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-white motion-reduce:animate-none" aria-hidden />
          Ao vivo{r.clock ? ` · ${r.clock}` : ''}
        </p>
      ) : (
        <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-white/85">
          {r.penalties ? 'Decidido nos pênaltis' : 'Encerrado'}
        </p>
      )}
    </div>
  );
}

const ACTION =
  'inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700';

export function MatchPage() {
  const { numero } = useParams<{ numero: string }>();
  const base = fixtureByNumber(Number(numero));
  const { resolve } = useResolvedFixtures();
  const { getEntry } = useLiveScores();
  const { byMatchId } = useKnockoutBracket();
  const { byGroup } = useStandings();
  const { slug: favoriteSlug } = useFavoriteTeam();
  const [copied, setCopied] = useState(false);

  if (!base) {
    return (
      <div className="px-4 py-16 text-center">
        <p className="text-lg font-semibold text-gray-700 dark:text-gray-200">Jogo não encontrado.</p>
        <Link to="/jogos" className="mt-3 inline-block text-sm font-semibold text-green-700 hover:underline dark:text-green-400">
          Ver todos os jogos
        </Link>
      </div>
    );
  }

  const r = resolve(base);
  const f = r.fixture;
  const n = matchNumber(f);
  const entry = f.phase === 'group' ? getEntry(f.id) : byMatchId[FIXTURE_TO_BRACKET_ID[f.id] ?? '']?.live ?? null;
  const group = f.phase === 'group' ? GROUPS.find((g) => g.id === f.group) : undefined;
  const ko = f.phase === 'group' ? null : knockoutNext(base);
  const prev = fixtureByNumber(n - 1);
  const next = fixtureByNumber(n + 1);
  const title = `${f.homeTeam} × ${f.awayTeam}`;

  async function share() {
    const result = await shareLink({
      title: `${title} · ${TOURNAMENT.name}`,
      text: `${title} · ${matchStageLabel(f)} · ${weekdayDayMonth(f.date)}, ${f.city}`,
      url: window.location.href,
    });
    if (result === 'copied') {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  const venueLink = (
    <Link to={`/sedes/${venueSlugOf(f)}`} className="text-green-700 hover:underline dark:text-green-400">
      {f.venue}
    </Link>
  );
  const info: [string, ReactNode][] = [
    ['Fase', matchStageLabel(f)],
    ['Data', fullDate(f.date)],
    ['Horário', f.time ? `${f.time} (Brasília)` : 'A definir pela FIFA'],
    ['Estádio', venueLink],
    ['Cidade', f.city],
  ];

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
      <Link to="/jogos" className="mb-3 inline-flex items-center gap-1 text-sm text-green-700 hover:underline dark:text-green-400">
        <ArrowLeft size={15} aria-hidden /> Todos os jogos
      </Link>

      {/* ── Placar ── */}
      <header className="rounded-2xl bg-gradient-to-br from-emerald-600 via-green-700 to-green-800 p-5 text-white shadow-lg dark:from-emerald-900 dark:via-green-950 dark:to-gray-900 sm:p-6">
        <p className="text-center text-xs font-bold uppercase tracking-[0.2em] text-amber-300">
          Jogo {n} · {matchStageLabel(f)}
        </p>
        <h1 className="sr-only">{title}</h1>
        <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
          <TeamSide name={f.homeTeam} flag={f.homeFlag} slug={f.homeSlug} favorite={f.homeSlug === favoriteSlug} />
          <ScoreCenter r={r} />
          <TeamSide name={f.awayTeam} flag={f.awayFlag} slug={f.awaySlug} favorite={f.awaySlug === favoriteSlug} />
        </div>
      </header>

      {/* ── Ficha do jogo (rótulo | valor, em colunas) ── */}
      <section aria-labelledby="ficha" className="mt-4 rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-800">
        <h2 id="ficha" className="sr-only">Ficha do jogo</h2>
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-6 gap-y-2 text-sm">
          {info.map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-gray-500 dark:text-gray-400">{label}</dt>
              <dd className="font-semibold text-gray-900 dark:text-gray-100">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={share} className={ACTION}>
            {copied ? <Check size={15} aria-hidden /> : <Share2 size={15} aria-hidden />}
            {copied ? 'Link copiado' : 'Compartilhar'}
          </button>
          <button
            type="button"
            onClick={() => downloadIcs(buildIcs([fixtureToEvent(f)], title), `${TOURNAMENT.storagePrefix}-jogo-${n}`)}
            className={ACTION}
          >
            <CalendarPlus size={15} aria-hidden /> Adicionar à agenda
          </button>
        </div>
        <span className="sr-only" aria-live="polite">{copied ? 'Link do jogo copiado' : ''}</span>
      </section>

      {/* ── Detalhes da ESPN (lances, estatísticas, escalações…) ── */}
      {entry?.espnEventId && (
        <section aria-labelledby="detalhes" className="mt-6">
          <h2 id="detalhes" className="mb-2 text-lg font-bold text-gray-900 dark:text-gray-100">
            {r.state === 'pre' ? 'Antes do jogo' : 'Detalhes do jogo'}
          </h2>
          <div className="overflow-hidden rounded-2xl border border-gray-200 dark:border-gray-700">
            <MatchDetailsPanel
              live={entry}
              homeName={f.homeTeam}
              awayName={f.awayTeam}
              info={{ venue: f.venue, city: f.city, country: TOURNAMENT.host.name, date: f.date, time: f.time }}
            />
          </div>
        </section>
      )}

      {/* ── Grupo ── */}
      {group && (
        <section aria-label={`Grupo ${group.id}`} className="mt-6">
          <GroupCard
            group={group}
            {...groupRows(group, byGroup[group.id])}
            hostSlugs={HOST_SLUGS}
            favoriteSlug={favoriteSlug}
            currentMatchId={f.id}
          />
        </section>
      )}

      {/* ── Mata-mata: o que está em jogo ── */}
      {ko && (
        <section aria-labelledby="em-jogo" className="mt-6 rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-800">
          <h2 id="em-jogo" className="text-lg font-bold text-gray-900 dark:text-gray-100">O que está em jogo</h2>
          <p className="mt-1 text-sm text-gray-700 dark:text-gray-300">
            Quem vencer joga{' '}
            <Link to={matchPath(ko.next)} className="font-semibold text-green-700 hover:underline dark:text-green-400">
              {NEXT_STAGE[ko.next.phase] ?? matchStageLabel(ko.next).toLowerCase()} (jogo {matchNumber(ko.next)})
            </Link>{' '}
            no dia {dayMonthLong(ko.next.date)}, em {ko.next.city}
            {ko.sibling && (
              <>
                , contra quem vencer o{' '}
                <Link to={matchPath(ko.sibling)} className="font-semibold text-green-700 hover:underline dark:text-green-400">
                  jogo {matchNumber(ko.sibling)}
                </Link>
              </>
            )}
            .
          </p>
          {f.phase === 'semi' && THIRD_PLACE && (
            <p className="mt-1 text-sm text-gray-700 dark:text-gray-300">
              Quem perder disputa o{' '}
              <Link to={matchPath(THIRD_PLACE)} className="font-semibold text-green-700 hover:underline dark:text-green-400">
                3º lugar (jogo {matchNumber(THIRD_PLACE)})
              </Link>{' '}
              no dia {dayMonthLong(THIRD_PLACE.date)}, em {THIRD_PLACE.city}.
            </p>
          )}
        </section>
      )}

      {/* ── Jogos vizinhos ── */}
      <nav aria-label="Outros jogos" className="mt-8 grid grid-cols-2 gap-3">
        {prev ? (
          <Link to={matchPath(prev)} className="rounded-xl border border-gray-200 bg-white p-3 transition-colors hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:hover:bg-gray-700/60">
            <span className="flex items-center gap-1 text-xs font-semibold text-gray-500 dark:text-gray-400">
              <ArrowLeft size={13} aria-hidden /> Jogo {matchNumber(prev)}
            </span>
            <span className="mt-0.5 block truncate text-sm font-semibold text-gray-900 dark:text-gray-100">
              {prev.homeTeam} × {prev.awayTeam}
            </span>
          </Link>
        ) : (
          <span />
        )}
        {next ? (
          <Link to={matchPath(next)} className="rounded-xl border border-gray-200 bg-white p-3 text-right transition-colors hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:hover:bg-gray-700/60">
            <span className="flex items-center justify-end gap-1 text-xs font-semibold text-gray-500 dark:text-gray-400">
              Jogo {matchNumber(next)} <ArrowRight size={13} aria-hidden />
            </span>
            <span className="mt-0.5 block truncate text-sm font-semibold text-gray-900 dark:text-gray-100">
              {next.homeTeam} × {next.awayTeam}
            </span>
          </Link>
        ) : (
          <span />
        )}
      </nav>
    </div>
  );
}
