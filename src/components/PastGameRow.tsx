/**
 * Jogo anterior de uma seleção (últimos jogos, confronto direto). Colunas fixas:
 * resultado | mando | adversária | placar, alinhadas linha a linha.
 *
 * A ESPN manda o resultado em inglês (W/D/L) e o mando como "@"/"vs": aqui
 * vira V/E/D e "casa"/"fora".
 */

import type { PastGame } from '../hooks/useMatchDetails';

const RESULT_PT: Record<NonNullable<PastGame['result']>, { letter: string; label: string; color: string }> = {
  W: { letter: 'V', label: 'Vitória', color: 'bg-green-600' },
  D: { letter: 'E', label: 'Empate', color: 'bg-gray-500' },
  L: { letter: 'D', label: 'Derrota', color: 'bg-red-600' },
};

export function PastGameRow({ g }: { g: PastGame }) {
  const r = g.result ? RESULT_PT[g.result] : null;
  return (
    <div className="grid grid-cols-[1rem_2rem_minmax(0,1fr)_auto] items-center gap-x-1.5 text-xs text-gray-600 dark:text-gray-300">
      <span
        className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold text-white ${r?.color ?? 'bg-gray-400 dark:bg-gray-600'}`}
        title={r?.label}
      >
        <span aria-hidden>{r?.letter ?? '–'}</span>
        <span className="sr-only">{r?.label ?? 'Sem resultado'}</span>
      </span>
      <span className="text-gray-500 dark:text-gray-400">{g.atVs === '@' ? 'fora' : 'casa'}</span>
      <span className="flex min-w-0 items-center gap-1">
        {g.opponentLogo && <img src={g.opponentLogo} alt="" className="h-3 w-3 shrink-0 object-contain" loading="lazy" />}
        <span className="truncate" title={g.opponent}>{g.opponent}</span>
      </span>
      <span className="text-right font-semibold tabular-nums">{g.score}</span>
    </div>
  );
}
