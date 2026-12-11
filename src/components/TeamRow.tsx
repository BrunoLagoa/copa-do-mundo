import { Link } from 'react-router-dom';
import type { Team } from '../types';
import { toSlug } from '../utils/slug';
import { Flag } from './Flag';

interface TeamRowProps {
  team: Team;
  position: number;
}

export function TeamRow({ team }: TeamRowProps) {
  // Vaga da repescagem: ainda sem seleção → sem página, só o rótulo.
  if (team.isPlaceholder) {
    return (
      <li className="border-b border-gray-100 dark:border-gray-700 last:border-0">
        <div className="flex items-center gap-2 py-1.5" title="Vaga decidida na repescagem intercontinental">
          <Flag emoji={team.flag} className="text-xl opacity-60" />
          <span className="flex-1 text-sm italic text-gray-500 dark:text-gray-400">{team.name}</span>
          <span className="text-xs bg-gray-100 text-gray-500 dark:bg-gray-700 dark:text-gray-400 px-1.5 py-0.5 rounded font-semibold whitespace-nowrap">
            A definir
          </span>
        </div>
      </li>
    );
  }
  return (
    <li className="border-b border-gray-100 dark:border-gray-700 last:border-0">
      <Link
        to={`/team/${toSlug(team.name)}`}
        className="flex items-center gap-2 py-1.5 hover:bg-gray-50 dark:hover:bg-gray-700 rounded transition-colors"
      >
        <Flag emoji={team.flag} className="text-xl" />
        <span className="flex-1 text-sm font-medium text-gray-800 dark:text-gray-200">{team.name}</span>
        {team.isHost && (
          <span className="text-xs bg-yellow-100 text-yellow-800 px-1.5 py-0.5 rounded font-semibold whitespace-nowrap">
            Anfitrião
          </span>
        )}
      </Link>
    </li>
  );
}
