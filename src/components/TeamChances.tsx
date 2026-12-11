/** Resumo das chances da seleção (estimativa), na página da seleção. */

import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { pct, type TeamChances as Chances } from '../utils/chances';
import { useChances } from '../hooks/useChances';

const STAGES: { key: keyof Pick<Chances, 'advance' | 'quarter' | 'semi' | 'final' | 'champion'>; label: string }[] = [
  { key: 'advance', label: 'Oitavas' },
  { key: 'quarter', label: 'Quartas' },
  { key: 'semi', label: 'Semi' },
  { key: 'final', label: 'Final' },
  { key: 'champion', label: 'Título' },
];

export function TeamChances({ name }: { name: string }) {
  const { chances } = useChances();
  const t = chances?.find((c) => c.name === name);

  return (
    <section className="mt-8" aria-labelledby="chances">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="chances" className="text-lg font-bold text-gray-800 dark:text-gray-200">Chances na Copa</h2>
        <Link to="/chances" className="inline-flex shrink-0 items-center text-sm font-semibold text-green-700 hover:underline dark:text-green-400">
          Como calculamos <ChevronRight size={16} aria-hidden />
        </Link>
      </div>
      <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
        Estimativa por simulação, pelo ranking FIFA e pelos resultados já disputados.
      </p>
      <dl className="mt-3 grid grid-cols-5 gap-1.5 sm:gap-2">
        {STAGES.map((s) => (
          <div key={s.key} className="rounded-xl border border-gray-200 bg-white px-1 py-2.5 text-center dark:border-gray-700 dark:bg-gray-800">
            <dd className="text-lg font-black tabular-nums text-gray-900 dark:text-gray-100 sm:text-2xl">
              {t ? pct(t[s.key]) : '…'}
            </dd>
            <dt className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">{s.label}</dt>
          </div>
        ))}
      </dl>
    </section>
  );
}
