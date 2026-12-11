import { Fragment } from 'react';
import type { Group, GroupId } from '../types';
import { getGroupMatches } from '../utils/matchDate';
import { TeamRow } from './TeamRow';
import { Flag } from './Flag';

interface GroupCardProps {
  group: Group;
}

function formatShortDate(iso: string): string {
  const [, mm, dd] = iso.split('-');
  return `${parseInt(dd, 10)}/${parseInt(mm, 10)}`;
}

function GroupSchedule({ groupId }: { groupId: string }) {
  const matches = getGroupMatches(groupId as GroupId);
  if (matches.length === 0) return null;
  const anyTime = matches.some((m) => m.time);
  return (
    <div className="mt-3 pt-3 border-t border-gray-200 dark:border-gray-700">
      <p className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1.5">
        Jogos
        {!anyTime && (
          <span className="ml-1.5 font-medium normal-case tracking-normal" title="Horários ainda não divulgados pela FIFA">
            · horários a definir
          </span>
        )}
      </p>
      {/* data | mandante (bandeira junto do ×) | × | visitante — os nomes cortam pelas bordas */}
      <div
        className="gap-x-1.5 gap-y-1"
        style={{ display: 'grid', gridTemplateColumns: 'auto minmax(0,1fr) auto minmax(0,1fr)', alignItems: 'center' }}
      >
        {matches.map((m) => (
          <Fragment key={m.id}>
            <span className="text-xs tabular-nums text-gray-500 dark:text-gray-400 leading-tight">
              {formatShortDate(m.date)}
              {m.time && <span className="block font-bold text-green-700 dark:text-green-400">{m.time}</span>}
            </span>
            <span className="flex min-w-0 items-center justify-end gap-1 text-xs text-gray-700 dark:text-gray-300" title={m.homeTeam}>
              <span className="truncate">{m.homeTeam}</span>
              <Flag emoji={m.homeFlag} />
            </span>
            <span className="text-xs text-gray-400 dark:text-gray-500 select-none" aria-hidden>×</span>
            <span className="flex min-w-0 items-center gap-1 text-xs text-gray-700 dark:text-gray-300" title={m.awayTeam}>
              <Flag emoji={m.awayFlag} />
              <span className="truncate">{m.awayTeam}</span>
            </span>
          </Fragment>
        ))}
      </div>
    </div>
  );
}

export function GroupCard({ group }: GroupCardProps) {
  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-4">
      <h2 className="text-lg font-bold mb-3 text-gray-900 dark:text-gray-100 border-b border-gray-200 dark:border-gray-700 pb-2">
        Grupo {group.id}
      </h2>
      <ul>
        {group.teams.map((team, i) => (
          <TeamRow key={team.name} team={team} position={i + 1} />
        ))}
      </ul>
      <GroupSchedule groupId={group.id} />
    </div>
  );
}
