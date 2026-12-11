/**
 * Caminho até a final de uma seleção: datas e sedes do mata-mata se ela
 * terminar o grupo em 1º ou em 2º. Só o chaveamento oficial, sem dado novo.
 */

import type { GroupId } from '../types';
import { pathToFinal } from '../utils/pathToFinal';

const WEEKDAY = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

/** "2027-07-10" → "sáb, 10/7". */
function dayLabel(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return `${WEEKDAY[new Date(Date.UTC(y, m - 1, d)).getUTCDay()]}, ${d}/${m}`;
}

interface PathToFinalProps {
  group: GroupId;
  /** Versão curta (Início): só fase, data e cidade. */
  compact?: boolean;
}

export function PathToFinal({ group, compact = false }: PathToFinalProps) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {([1, 2] as const).map((pos) => (
        <div key={pos} className="rounded-xl border border-gray-200 bg-white p-3 dark:border-gray-700 dark:bg-gray-800">
          <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
            Se terminar em {pos}º do Grupo {group}
          </h3>
          <ol className="mt-2 space-y-2">
            {pathToFinal(group, pos).map((step) => (
              <li key={step.fixture.id} className="flex gap-3">
                <span className="w-[4.5rem] shrink-0 text-xs font-bold leading-5 text-green-700 dark:text-green-400">
                  {step.round}
                </span>
                <span className="min-w-0 text-sm leading-5 text-gray-800 dark:text-gray-200">
                  <span className="whitespace-nowrap font-semibold tabular-nums">{dayLabel(step.fixture.date)}</span> ·{' '}
                  <span className="whitespace-nowrap">{step.fixture.city}</span>
                  {!compact && (
                    <span className="block text-xs text-gray-500 dark:text-gray-400">
                      {step.fixture.venue}
                      {step.opponent && ` · ${step.opponent}`}
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ol>
        </div>
      ))}
    </div>
  );
}
