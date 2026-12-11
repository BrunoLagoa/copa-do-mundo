import { Radio } from 'lucide-react';
import type { Group } from '../types';
import { useStandings } from '../hooks/useStandings';
import { useFavoriteTeam } from '../hooks/useFavoriteTeam';
import { groupRows, HOST_SLUGS } from '../utils/groupRows';
import { GroupCard } from './GroupCard';

interface GroupGridProps {
  groups: Group[];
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
  const { slug: favoriteSlug } = useFavoriteTeam();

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
            const { rows, started } = groupRows(group, byGroup[group.id]);
            return (
              <GroupCard
                key={group.id}
                group={group}
                rows={rows}
                started={started}
                hostSlugs={HOST_SLUGS}
                favoriteSlug={favoriteSlug}
                dense
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
