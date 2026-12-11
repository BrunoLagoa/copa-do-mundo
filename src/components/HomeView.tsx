/**
 * Início — a "Central da Copa". Muda com o momento do torneio:
 *   - antes da Copa: a seleção da pessoa (próximo jogo, grupo, caminho até a
 *     final), o calendário das fases, a agenda e as notícias;
 *   - durante: jogos ao vivo e de hoje (ou o próximo dia de jogos), os
 *     resultados desde a última visita e, depois, a seleção da pessoa;
 *   - depois: a final e a campeã.
 *
 * Só compõe o que já existe (stores do scoreboard e da classificação, notícias,
 * FIXTURES): nenhuma requisição nova além das que esses hooks já fazem.
 */

import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, ChevronRight, History, MapPin, Percent, Star, Trophy } from 'lucide-react';
import type { Fixture, GroupId, MatchPhase } from '../types';
import { FIXTURES } from '../data/matches';
import { GROUPS, DEFINED_TEAMS } from '../data/groups';
import { TOURNAMENT, todayBRT } from '../data/tournament';
import { useFavoriteTeam, SUGGESTED_FAVORITE } from '../hooks/useFavoriteTeam';
import { useResolvedFixtures, type ResolvedFixture } from '../hooks/useResolvedFixtures';
import { useStandings } from '../hooks/useStandings';
import { useFootballNews } from '../hooks/useFootballNews';
import { useSimulation } from '../hooks/useSimulation';
import { EMPTY_SIM, GROUP_IDS, isEmptySim, loadSim } from '../utils/simulator';
import { groupRows, HOST_SLUGS } from '../utils/groupRows';
import { GROUP_STAGE_END } from '../utils/pathToFinal';
import { CalendarSubscribe } from './CalendarSubscribe';
import { GroupCard } from './GroupCard';
import { MatchRow } from './MatchRow';
import { PathToFinal } from './PathToFinal';
import { VENUES } from '../utils/venues';
import { Flag } from './Flag';
import { dayMonthName, timeAgo, weekdayDayMonth } from '../utils/dates';

type Stage = 'pre' | 'live' | 'post';

const LAST_VISIT_KEY = `${TOURNAMENT.storagePrefix}:last-visit:v1`;

function readLastVisit(): string | null {
  try {
    const v = localStorage.getItem(LAST_VISIT_KEY);
    return v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null;
  } catch {
    return null;
  }
}

const STATE_ORDER: Record<ResolvedFixture['state'], number> = { in: 0, pre: 1, post: 2 };

const byKickoff = (a: Fixture, b: Fixture) =>
  a.date.localeCompare(b.date) || (a.time ?? '99').localeCompare(b.time ?? '99') || a.id.localeCompare(b.id, 'en', { numeric: true });

// ─── Blocos comuns ───────────────────────────────────────────────────────────

function SectionTitle({ id, children, action }: { id: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="mb-2 flex items-center justify-between gap-3">
      <h2 id={id} className="text-lg font-bold text-gray-900 dark:text-gray-100">
        {children}
      </h2>
      {action}
    </div>
  );
}

function MatchList({ matches, showDate = false, favoriteSlug }: { matches: ResolvedFixture[]; showDate?: boolean; favoriteSlug: string | null }) {
  return (
    <ul className="divide-y divide-gray-100 overflow-hidden rounded-xl border border-gray-200 bg-white dark:divide-gray-700 dark:border-gray-700 dark:bg-gray-800">
      {matches.map((m) => (
        <MatchRow key={m.fixture.id} match={m} showDate={showDate} favoriteSlug={favoriteSlug} />
      ))}
    </ul>
  );
}

const MORE_LINK =
  'inline-flex items-center gap-1 rounded text-sm font-semibold text-green-700 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500 dark:text-green-400';

// ─── Jogos do dia (durante a Copa) ───────────────────────────────────────────

function MatchdaySection({ all, today, favoriteSlug }: { all: ResolvedFixture[]; today: string; favoriteSlug: string | null }) {
  const todays = all.filter((m) => m.fixture.date === today || m.state === 'in');
  const nextDate = all.find((m) => m.fixture.date > today)?.fixture.date ?? null;
  const showing = todays.length > 0 ? todays : nextDate ? all.filter((m) => m.fixture.date === nextDate) : [];
  if (showing.length === 0) return null;
  const sorted = [...showing].sort((a, b) => STATE_ORDER[a.state] - STATE_ORDER[b.state] || byKickoff(a.fixture, b.fixture));
  const liveCount = sorted.filter((m) => m.state === 'in').length;

  return (
    <section aria-labelledby="jogos-do-dia">
      <SectionTitle
        id="jogos-do-dia"
        action={
          <Link to="/jogos" className={MORE_LINK}>
            Todos os jogos <ArrowRight size={14} aria-hidden />
          </Link>
        }
      >
        {todays.length > 0 ? `Hoje · ${weekdayDayMonth(today)}` : `Próximos jogos · ${weekdayDayMonth(nextDate!)}`}
        {liveCount > 0 && (
          <span className="ml-2 rounded-full bg-red-600 px-2 py-0.5 align-middle text-xs font-bold text-white">
            {liveCount} ao vivo
          </span>
        )}
      </SectionTitle>
      <MatchList matches={sorted} favoriteSlug={favoriteSlug} />
    </section>
  );
}

/** Resultados desde a última visita (dias anteriores a hoje). */
function CatchUp({ all, today, since, favoriteSlug }: { all: ResolvedFixture[]; today: string; since: string | null; favoriteSlug: string | null }) {
  if (!since || since >= today) return null;
  const results = all
    .filter((m) => m.state === 'post' && m.fixture.date >= since && m.fixture.date < today)
    .sort((a, b) => byKickoff(b.fixture, a.fixture))
    .slice(0, 8);
  if (results.length === 0) return null;
  return (
    <section aria-labelledby="desde-a-visita">
      <SectionTitle id="desde-a-visita">Desde a sua última visita</SectionTitle>
      <MatchList matches={results} showDate favoriteSlug={favoriteSlug} />
    </section>
  );
}

/** Depois da Copa: a final e a campeã. */
function FinalSection({ all, favoriteSlug }: { all: ResolvedFixture[]; favoriteSlug: string | null }) {
  const final = all.find((m) => m.fixture.phase === 'final');
  if (!final) return null;
  const champion =
    final.winner === 'home' ? final.fixture.homeTeam : final.winner === 'away' ? final.fixture.awayTeam : null;
  const championFlag = final.winner === 'home' ? final.fixture.homeFlag : final.fixture.awayFlag;
  return (
    <section aria-labelledby="final">
      <SectionTitle id="final">A final</SectionTitle>
      {champion && (
        <p className="mb-2 flex items-center gap-2 rounded-xl bg-amber-100 px-3 py-2 text-base font-bold text-amber-900 dark:bg-amber-900/40 dark:text-amber-100">
          <Trophy size={18} aria-hidden /> Campeã: <Flag emoji={championFlag} /> {champion}
        </p>
      )}
      <MatchList matches={[final]} showDate favoriteSlug={favoriteSlug} />
    </section>
  );
}

// ─── Seleção favorita ────────────────────────────────────────────────────────

const ORDERED_TEAMS = [
  SUGGESTED_FAVORITE,
  ...DEFINED_TEAMS.filter((t) => t.slug !== SUGGESTED_FAVORITE.slug).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR')),
];

function FavoritePicker({ current, onPick, onCancel }: { current: string | null; onPick: (slug: string) => void; onCancel?: () => void }) {
  const grid = (
    <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
      {ORDERED_TEAMS.map((t) => {
        const on = t.slug === current;
        return (
          <button
            key={t.slug}
            type="button"
            onClick={() => onPick(t.slug)}
            aria-pressed={on}
            className={`flex min-h-[2.75rem] items-center gap-2 rounded-lg border px-2.5 text-left text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500 ${
              on
                ? 'border-amber-400 bg-amber-50 text-amber-900 dark:border-amber-600 dark:bg-amber-900/30 dark:text-amber-100'
                : 'border-gray-200 text-gray-800 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-700/60'
            }`}
          >
            <Flag emoji={t.flag} className="text-lg" />
            <span className="min-w-0 truncate">{t.name}</span>
            {on && <Check size={14} className="ml-auto shrink-0" aria-hidden />}
          </button>
        );
      })}
    </div>
  );

  return (
    <section aria-labelledby="escolha-selecao" className="rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-800 sm:p-5">
      <h2 id="escolha-selecao" className="text-lg font-bold text-gray-900 dark:text-gray-100">
        {current ? 'Trocar a sua seleção' : 'Qual seleção você vai acompanhar?'}
      </h2>
      <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
        Ela aparece primeiro aqui, com o próximo jogo e o caminho até a final, e em destaque nos grupos e nos jogos.
        Fica salva só neste navegador.
      </p>

      {current ? (
        grid
      ) : (
        <>
          <button
            type="button"
            onClick={() => onPick(SUGGESTED_FAVORITE.slug)}
            className="mt-4 inline-flex min-h-[2.75rem] items-center gap-2 rounded-xl bg-green-600 px-4 text-sm font-bold text-white shadow-sm transition-colors hover:bg-green-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-gray-800"
          >
            <Flag emoji={SUGGESTED_FAVORITE.flag} className="text-lg" />
            Acompanhar {SUGGESTED_FAVORITE.name === 'Brasil' ? 'o Brasil' : SUGGESTED_FAVORITE.name}
          </button>
          <details className="group mt-3">
            <summary className="cursor-pointer list-none rounded text-sm font-semibold text-green-700 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500 dark:text-green-400 [&::-webkit-details-marker]:hidden">
              Escolher outra seleção <span className="inline-block transition-transform group-open:rotate-90" aria-hidden>›</span>
            </summary>
            {grid}
          </details>
        </>
      )}

      {onCancel && (
        <button
          type="button"
          onClick={onCancel}
          className="mt-3 rounded text-sm font-semibold text-gray-600 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500 dark:text-gray-300"
        >
          Cancelar
        </button>
      )}
    </section>
  );
}

function FavoriteSection({ all, today }: { all: ResolvedFixture[]; today: string }) {
  const { slug, team, setFavorite } = useFavoriteTeam();
  const { byGroup } = useStandings();
  const [editing, setEditing] = useState(false);

  if (!team || editing) {
    return (
      <FavoritePicker
        current={slug}
        onPick={(s) => {
          setFavorite(s);
          setEditing(false);
        }}
        onCancel={editing ? () => setEditing(false) : undefined}
      />
    );
  }

  const ours = all.filter((m) => m.fixture.homeSlug === team.slug || m.fixture.awaySlug === team.slug);
  const next = ours.find((m) => m.state !== 'post') ?? null;
  const last = [...ours].reverse().find((m) => m.state === 'post') ?? null;
  const group = GROUPS.find((g) => g.id === team.group);
  const groupStage = today <= GROUP_STAGE_END;
  const { rows, started } = group ? groupRows(group, byGroup[group.id]) : { rows: [], started: false };
  const groupFixtures = FIXTURES.filter((f) => f.homeSlug === team.slug || f.awaySlug === team.slug);

  return (
    <section aria-labelledby="sua-selecao" className="space-y-4">
      <SectionTitle
        id="sua-selecao"
        action={
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="rounded text-sm font-semibold text-green-700 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500 dark:text-green-400"
          >
            Trocar
          </button>
        }
      >
        Sua seleção
      </SectionTitle>

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-800">
        <Flag emoji={team.flag} className="text-4xl" />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 text-xl font-black text-gray-900 dark:text-gray-100">
            {team.name}
            <Star size={16} className="fill-amber-400 text-amber-500" aria-hidden />
          </p>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Grupo {team.group}
            {team.isHost && ' · país-sede'}
          </p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
          <CalendarSubscribe slug={team.slug} teamName={team.name} fixtures={groupFixtures} />
          <Link to={`/team/${team.slug}`} className={MORE_LINK}>
            Página da seleção <ArrowRight size={14} aria-hidden />
          </Link>
        </div>
      </div>

      {next ? (
        <div>
          <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
            {next.state === 'in' ? 'Jogando agora' : 'Próximo jogo'}
          </h3>
          <MatchList matches={[next]} showDate favoriteSlug={team.slug} />
        </div>
      ) : (
        last && (
          <div>
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">Último jogo</h3>
            <MatchList matches={[last]} showDate favoriteSlug={team.slug} />
          </div>
        )
      )}

      {groupStage && group && (
        <>
          <GroupCard group={group} rows={rows} started={started} hostSlugs={HOST_SLUGS} favoriteSlug={team.slug} />
          <div>
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
              Caminho até a final
            </h3>
            <PathToFinal group={team.group as GroupId} compact />
            <Link to={`/team/${team.slug}#caminho`} className={`${MORE_LINK} mt-2`}>
              Sedes e adversárias possíveis <ArrowRight size={14} aria-hidden />
            </Link>
          </div>
        </>
      )}
    </section>
  );
}

// ─── Simulador ───────────────────────────────────────────────────────────────

function SimulatorCard() {
  const [saved] = useState(() => loadSim() ?? EMPTY_SIM);
  const { decided, bracket } = useSimulation(saved);
  const champion = bracket.winners['final-1'] ?? null;
  const started = !isEmptySim(saved);
  return (
    <section
      aria-labelledby="simulador-inicio"
      className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-800"
    >
      <Trophy size={28} className="shrink-0 text-amber-500" aria-hidden />
      <div className="min-w-0 flex-1">
        <h2 id="simulador-inicio" className="text-base font-bold text-gray-900 dark:text-gray-100">
          Simule a Copa
        </h2>
        <p className="mt-0.5 text-sm text-gray-600 dark:text-gray-300">
          {!started ? (
            'Dê o placar dos jogos dos grupos, monte o mata-mata até a campeã e compartilhe com os amigos.'
          ) : champion ? (
            <>
              Sua campeã: <Flag emoji={champion.flag} /> <strong>{champion.name}</strong> · {decided} de {GROUP_IDS.length} grupos
              definidos
            </>
          ) : (
            `${decided} de ${GROUP_IDS.length} grupos definidos no seu palpite.`
          )}
        </p>
      </div>
      <Link
        to="/bracket"
        className="inline-flex min-h-[2.75rem] items-center gap-1.5 rounded-xl bg-green-600 px-4 text-sm font-bold text-white shadow-sm transition-colors hover:bg-green-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-gray-800"
      >
        {started ? 'Continuar o palpite' : 'Começar a simular'} <ArrowRight size={15} aria-hidden />
      </Link>
    </section>
  );
}

// ─── Calendário das fases ────────────────────────────────────────────────────

interface StageRow {
  label: string;
  start: string;
  end: string;
  detail: string;
}

const PHASE_ROWS: { phase: MatchPhase; label: string }[] = [
  { phase: 'group', label: 'Fase de grupos' },
  { phase: 'round-of-16', label: 'Oitavas' },
  { phase: 'quarter', label: 'Quartas' },
  { phase: 'semi', label: 'Semifinais' },
  { phase: 'third', label: 'Disputa do 3º lugar' },
  { phase: 'final', label: 'Final' },
];

const STAGES: StageRow[] = (() => {
  const opening = [...FIXTURES].sort(byKickoff)[0];
  const rows: StageRow[] = [];
  if (opening) {
    rows.push({
      label: 'Abertura',
      start: opening.date,
      end: opening.date,
      detail: `${opening.homeTeam} × ${opening.awayTeam} · ${opening.venue}`,
    });
  }
  for (const { phase, label } of PHASE_ROWS) {
    const games = FIXTURES.filter((f) => f.phase === phase).sort(byKickoff);
    if (games.length === 0) continue;
    const one = games.length === 1 ? games[0] : null;
    rows.push({
      label,
      start: games[0].date,
      end: games[games.length - 1].date,
      detail: one ? `${one.venue}, ${one.city}` : `${games.length} jogos`,
    });
  }
  return rows;
})();

function PhaseTimeline({ today }: { today: string }) {
  return (
    <section aria-labelledby="calendario-fases">
      <SectionTitle id="calendario-fases">Calendário da Copa</SectionTitle>
      <ol className="rounded-xl border border-gray-200 bg-white px-3 py-2 dark:border-gray-700 dark:bg-gray-800">
        {STAGES.map((s) => {
          const done = s.end < today;
          const now = s.start <= today && today <= s.end;
          const range = s.start === s.end ? dayMonthName(s.start) : `${dayMonthName(s.start)} – ${dayMonthName(s.end)}`;
          return (
            <li key={s.label} className="grid grid-cols-[0.625rem_minmax(0,1fr)_auto] items-baseline gap-x-3 py-2" aria-current={now ? 'step' : undefined}>
              <span
                className={`h-2.5 w-2.5 self-start translate-y-1.5 rounded-full ${
                  now ? 'bg-green-500 ring-4 ring-green-100 dark:ring-green-900/60' : done ? 'bg-gray-300 dark:bg-gray-600' : 'border-2 border-green-600 dark:border-green-400'
                }`}
                aria-hidden
              />
              <span className={`min-w-0 text-sm font-semibold ${done ? 'text-gray-500 dark:text-gray-400' : 'text-gray-900 dark:text-gray-100'}`}>
                {s.label}
                {now && <span className="ml-1.5 text-xs font-bold text-green-700 dark:text-green-400">agora</span>}
                <span className="block truncate text-xs font-normal text-gray-500 dark:text-gray-400">{s.detail}</span>
              </span>
              {/* Datas em coluna própria, alinhadas à direita e sem quebrar. */}
              <span className="whitespace-nowrap text-right text-xs font-medium tabular-nums text-gray-500 dark:text-gray-400">{range}</span>
            </li>
          );
        })}
      </ol>
      <p className="mt-1.5 text-xs text-gray-500 dark:text-gray-400">Horários ainda não divulgados pela FIFA.</p>
    </section>
  );
}

// ─── Agenda e notícias ───────────────────────────────────────────────────────

/** Atalhos para o conteúdo que não muda com os jogos: sedes e história. */
function ExploreCard() {
  const items = [
    { to: '/sedes', icon: MapPin, title: `As ${VENUES.length} sedes`, text: 'Cidades, estádios e os jogos de cada uma' },
    { to: '/historia', icon: History, title: 'História da Copa', text: 'Campeãs, finais, artilheiras e o Brasil desde 1991' },
    { to: '/chances', icon: Percent, title: 'Chances de cada seleção', text: 'Estimativa por simulação, do grupo ao título' },
  ];
  return (
    <section aria-labelledby="conheca">
      <SectionTitle id="conheca">Conheça a Copa</SectionTitle>
      <ul className="divide-y divide-gray-100 overflow-hidden rounded-xl border border-gray-200 bg-white dark:divide-gray-700 dark:border-gray-700 dark:bg-gray-800">
        {items.map(({ to, icon: Icon, title, text }) => (
          <li key={to}>
            <Link to={to} className="flex items-center gap-3 px-3 py-3 transition-colors hover:bg-gray-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-green-500 dark:hover:bg-gray-700/50">
              <Icon size={18} className="shrink-0 text-green-600 dark:text-green-400" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-gray-900 dark:text-gray-100">{title}</span>
                <span className="block truncate text-xs text-gray-500 dark:text-gray-400">{text}</span>
              </span>
              <ChevronRight size={16} className="shrink-0 text-gray-400 dark:text-gray-500" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function AgendaCard() {
  return (
    <section aria-labelledby="agenda" className="rounded-xl border border-green-200 bg-green-50 p-4 dark:border-green-800 dark:bg-green-900/20">
      <h2 id="agenda" className="text-base font-bold text-gray-900 dark:text-gray-100">
        Os jogos na sua agenda
      </h2>
      <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">
        Assine e os horários entram sozinhos no seu calendário quando a FIFA divulgar.
      </p>
      <CalendarSubscribe slug={null} fixtures={FIXTURES} label="Assinar a Copa inteira" className="mt-3" />
    </section>
  );
}

function NewsSection() {
  const { articles, loading } = useFootballNews();
  const top = articles.slice(0, 3);
  if (top.length === 0 && !loading) return null;
  return (
    <section aria-labelledby="noticias-inicio">
      <SectionTitle
        id="noticias-inicio"
        action={
          <Link to="/noticias" className={MORE_LINK}>
            Todas <ArrowRight size={14} aria-hidden />
          </Link>
        }
      >
        Notícias
      </SectionTitle>
      {top.length === 0 ? (
        <div className="space-y-2" role="status" aria-label="Carregando notícias">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-14 animate-pulse rounded-xl bg-gray-100 motion-reduce:animate-none dark:bg-gray-800" />
          ))}
        </div>
      ) : (
        <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200 bg-white dark:divide-gray-700 dark:border-gray-700 dark:bg-gray-800">
          {top.map((a) => (
            <li key={a.id}>
              <a
                href={a.link ?? undefined}
                target="_blank"
                rel="noopener noreferrer"
                className="block px-3 py-2.5 hover:bg-gray-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-green-500 dark:hover:bg-gray-700/50"
              >
                <span className="line-clamp-2 text-sm font-semibold text-gray-900 dark:text-gray-100">{a.headline}</span>
                <span className="mt-0.5 block text-xs text-gray-500 dark:text-gray-400">ESPN · {timeAgo(a.published)}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// ─── Tela ────────────────────────────────────────────────────────────────────

export function HomeView() {
  const today = todayBRT();
  const stage: Stage = today < TOURNAMENT.startDate ? 'pre' : today > TOURNAMENT.endDate ? 'post' : 'live';
  const { resolve } = useResolvedFixtures();
  const { slug: favoriteSlug } = useFavoriteTeam();
  const all = useMemo(() => [...FIXTURES].sort(byKickoff).map(resolve), [resolve]);

  // Última visita: lida uma vez (antes de gravar a de hoje).
  const [lastVisit] = useState(readLastVisit);
  useEffect(() => {
    try {
      localStorage.setItem(LAST_VISIT_KEY, todayBRT());
    } catch {
      /* incognito / quota */
    }
  }, []);

  return (
    <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 lg:py-8">
      {stage !== 'pre' && <h1 className="sr-only">{TOURNAMENT.name}: início</h1>}
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-8">
          {stage === 'live' && <MatchdaySection all={all} today={today} favoriteSlug={favoriteSlug} />}
          {stage === 'post' && <FinalSection all={all} favoriteSlug={favoriteSlug} />}
          {stage === 'live' && <CatchUp all={all} today={today} since={lastVisit} favoriteSlug={favoriteSlug} />}
          <FavoriteSection all={all} today={today} />
          {stage !== 'post' && <SimulatorCard />}
        </div>
        <aside className="space-y-8" aria-label="Calendário, agenda e notícias">
          <PhaseTimeline today={today} />
          {stage !== 'post' && <AgendaCard />}
          <ExploreCard />
          <NewsSection />
        </aside>
      </div>
    </div>
  );
}
