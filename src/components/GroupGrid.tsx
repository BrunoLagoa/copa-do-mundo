import { Radio } from 'lucide-react';
import type { Group, Team } from '../types';
import { GROUPS } from '../data/groups';
import { codeForSlug } from '../data/teamCodes';
import { useStandings, type StandingRow } from '../hooks/useStandings';
import { toSlug } from '../utils/slug';
import { GroupCard } from './GroupCard';

interface GroupGridProps {
  groups: Group[];
}

const HOST_SLUGS: ReadonlySet<string> = new Set(
  GROUPS.flatMap((g) => g.teams.filter((t) => t.isHost).map((t) => toSlug(t.name))),
);

/** Linha zerada de uma seleção (antes do 1º jogo ou sem resposta da ESPN). */
function emptyRow(team: Team): StandingRow {
  const slug = team.isPlaceholder ? null : toSlug(team.name);
  return {
    code: (slug && codeForSlug(slug)) || team.name,
    slug,
    name: team.name,
    flag: team.flag,
    rank: 0,
    points: 0,
    played: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    goalsFor: 0,
    goalsAgainst: 0,
    goalDiff: 0,
    advanced: false,
  };
}

/**
 * Linhas do grupo: com jogo disputado, a ordem oficial da ESPN (+ vagas ainda
 * abertas da repescagem no fim); antes disso, a ordem do sorteio (groups.ts) —
 * a ordem da ESPN pré-torneio é arbitrária.
 */
function rowsFor(group: Group, espn: StandingRow[] | undefined): { rows: StandingRow[]; started: boolean } {
  const started = Boolean(espn?.some((r) => r.played > 0));
  if (started && espn) {
    const missing = group.teams.filter((t) => t.isPlaceholder).slice(0, Math.max(0, 4 - espn.length));
    return { rows: [...espn, ...missing.map(emptyRow)], started };
  }
  const bySlug = new Map((espn ?? []).filter((r) => r.slug).map((r) => [r.slug as string, r]));
  return {
    rows: group.teams.map((t) => (t.isPlaceholder ? emptyRow(t) : bySlug.get(toSlug(t.name)) ?? emptyRow(t))),
    started: false,
  };
}

function timeAgo(date: Date): string {
  const s = Math.max(0, Math.round((Date.now() - date.getTime()) / 1000));
  if (s < 60) return `há ${s}s`;
  const m = Math.round(s / 60);
  if (m < 60) return `há ${m}min`;
  return `há ${Math.round(m / 60)}h`;
}

export function GroupGrid({ groups }: GroupGridProps) {
  const { available, byGroup, lastUpdated, loading, error } = useStandings();

  return (
    <div className="p-4 md:p-6">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-gray-500 dark:text-gray-400">
        <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-1 rounded-sm bg-green-500" aria-hidden /> 1º e 2º avançam às oitavas
          </span>
          <span><span className="font-semibold text-green-700 dark:text-green-400">✓</span> classificada</span>
        </p>
        {available && (
          <span className="flex items-center gap-1.5 tabular-nums">
            <Radio size={12} className={loading ? 'animate-pulse text-green-600 motion-reduce:animate-none' : ''} aria-hidden />
            {error ? 'classificação ao vivo indisponível' : lastUpdated ? `atualizado ${timeAgo(lastUpdated)}` : 'atualizando…'}
          </span>
        )}
      </div>

      {groups.length === 0 ? (
        <p className="py-16 text-center text-sm text-gray-500 dark:text-gray-400">Nenhuma seleção encontrada.</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {groups.map((group) => {
            const { rows, started } = rowsFor(group, byGroup[group.id]);
            return <GroupCard key={group.id} group={group} rows={rows} started={started} hostSlugs={HOST_SLUGS} />;
          })}
        </div>
      )}
    </div>
  );
}
