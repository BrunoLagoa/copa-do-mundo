/**
 * Caminho até a final de uma seleção: datas e sedes do mata-mata se ela
 * terminar o grupo em 1º ou em 2º. Só o chaveamento oficial, sem dado novo.
 *
 * Tabela de verdade (fase | dia | data | cidade): as colunas alinham linha a
 * linha, mesmo com dias e datas de larguras diferentes.
 */

import type { GroupId } from '../types';
import { pathToFinal } from '../utils/pathToFinal';
import { dayMonth, weekdayShort } from '../utils/dates';

interface PathToFinalProps {
  group: GroupId;
  /** Versão curta (Início): sem estádio nem adversária. */
  compact?: boolean;
}

export function PathToFinal({ group, compact = false }: PathToFinalProps) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {([1, 2] as const).map((pos) => (
        <div key={pos} className="rounded-xl border border-gray-200 bg-white p-3 dark:border-gray-700 dark:bg-gray-800">
          <table className="w-full text-sm">
            <caption className="mb-1.5 text-left text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
              Se terminar em {pos}º do Grupo {group}
            </caption>
            <thead className="sr-only">
              <tr>
                <th scope="col">Fase</th>
                <th scope="col">Dia</th>
                <th scope="col">Data</th>
                <th scope="col">Sede</th>
              </tr>
            </thead>
            <tbody>
              {pathToFinal(group, pos).map((step) => (
                <tr key={step.fixture.id} className="align-baseline">
                  <th scope="row" className="whitespace-nowrap py-1 pr-3 text-left text-xs font-bold text-green-700 dark:text-green-400">
                    {step.round}
                  </th>
                  <td className="py-1 pr-1.5 text-gray-500 dark:text-gray-400">{weekdayShort(step.fixture.date)}</td>
                  <td className="whitespace-nowrap py-1 pr-3 text-right font-semibold tabular-nums text-gray-900 dark:text-gray-100">
                    {dayMonth(step.fixture.date)}
                  </td>
                  <td className="w-full py-1 text-gray-800 dark:text-gray-200">
                    {step.fixture.city}
                    {!compact && (
                      <span className="block text-xs text-gray-500 dark:text-gray-400">
                        {step.fixture.venue}
                        {step.opponent && <span className="block">{step.opponent}</span>}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  );
}
