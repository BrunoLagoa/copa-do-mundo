/**
 * Card de um grupo no simulador: palpite de placar dos 6 jogos (ou a ordem
 * direta do 1º ao 4º), tabela recalculada na hora e o desempate que os
 * critérios não resolvem. Resultados reais aparecem travados.
 */

import { ArrowDown, ArrowUp, Eraser, Lock } from 'lucide-react';
import { GROUPS } from '../data/groups';
import type { LiveHint } from '../hooks/useSimulation';
import { GROUP_MATCHES, MAX_GOALS, type GroupTable, type Result, type Score } from '../utils/simulator';
import { Flag } from './Flag';

interface GroupSimCardProps {
  table: GroupTable;
  scores: Record<string, Score>;
  real: Record<string, Result>;
  live: Record<string, LiveHint>;
  /** A pessoa já escolheu o desempate deste grupo. */
  tieChosen: boolean;
  onScore: (matchId: string, side: 0 | 1, value: number | null) => void;
  onOrderMode: (on: boolean) => void;
  onMove: (position: number, dir: -1 | 1) => void;
  onTieFirst: (team: number) => void;
  onTieReset: () => void;
  onClear: () => void;
}

function shortDate(iso: string): string {
  const [, m, d] = iso.split('-').map(Number);
  return `${d}/${m}`;
}

function GoalInput({ value, label, onChange }: { value: number | null; label: string; onChange: (v: number | null) => void }) {
  return (
    <input
      type="text"
      inputMode="numeric"
      pattern="[0-9]*"
      maxLength={2}
      enterKeyHint="next"
      autoComplete="off"
      aria-label={label}
      value={value ?? ''}
      onFocus={(e) => e.currentTarget.select()}
      onChange={(e) => {
        const digits = e.target.value.replace(/\D/g, '');
        onChange(digits === '' ? null : Math.min(MAX_GOALS, Number(digits)));
      }}
      className="h-9 w-8 rounded-md border sm:w-9 border-gray-300 bg-white text-center text-sm font-bold tabular-nums text-gray-900 focus:border-green-500 focus:outline-none focus:ring-2 focus:ring-green-500/40 dark:border-gray-600 dark:bg-gray-900 dark:text-gray-100"
    />
  );
}

const MODE_BTN =
  'rounded-full px-2.5 py-1 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500 disabled:cursor-not-allowed disabled:opacity-50';

export function GroupSimCard({
  table,
  scores,
  real,
  live,
  tieChosen,
  onScore,
  onOrderMode,
  onMove,
  onTieFirst,
  onTieReset,
  onClear,
}: GroupSimCardProps) {
  const group = GROUPS.find((g) => g.id === table.group)!;
  const teams = group.teams;
  const matches = GROUP_MATCHES.filter((m) => m.group === table.group);
  const hasReal = matches.some((m) => real[m.id]);
  const hasInput = matches.some((m) => scores[m.id]) || table.byOrder || tieChosen;
  const position = (t: number) => table.rows.findIndex((r) => r.team === t);
  // Só interessa o empate que toca o 1º ou o 2º lugar (vaga e posição nas oitavas).
  const relevantTies = table.complete && !table.byOrder ? table.ties.filter((c) => Math.min(...c.map(position)) <= 1) : [];

  const status = table.needsChoice
    ? { label: 'Desempate', cls: 'bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-100' }
    : table.complete
      ? { label: 'Definido', cls: 'bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-200' }
      : { label: `${table.played}/6 jogos`, cls: 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300' };

  return (
    <section
      id={`sim-grupo-${table.group}`}
      aria-labelledby={`sim-grupo-${table.group}-titulo`}
      className="scroll-mt-20 rounded-xl border border-gray-200 bg-white p-3 shadow-sm dark:border-gray-700 dark:bg-gray-800 sm:p-4"
    >
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <h2 id={`sim-grupo-${table.group}-titulo`} className="text-lg font-bold text-gray-900 dark:text-gray-100">
          Grupo {table.group}
        </h2>
        <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${status.cls}`}>{status.label}</span>
        <div className="ml-auto inline-flex rounded-full bg-gray-100 p-0.5 dark:bg-gray-700" role="group" aria-label="Como palpitar">
          <button
            type="button"
            aria-pressed={!table.byOrder}
            onClick={() => onOrderMode(false)}
            className={`${MODE_BTN} ${!table.byOrder ? 'bg-white text-green-800 shadow-sm dark:bg-gray-900 dark:text-green-300' : 'text-gray-600 dark:text-gray-300'}`}
          >
            Placar
          </button>
          <button
            type="button"
            aria-pressed={table.byOrder}
            disabled={hasReal}
            title={hasReal ? 'Este grupo já tem resultado real: palpite por placar' : 'Só a ordem do 1º ao 4º, sem placares'}
            onClick={() => onOrderMode(true)}
            className={`${MODE_BTN} ${table.byOrder ? 'bg-white text-green-800 shadow-sm dark:bg-gray-900 dark:text-green-300' : 'text-gray-600 dark:text-gray-300'}`}
          >
            Ordem
          </button>
        </div>
      </div>

      {table.byOrder ? (
        <ol className="space-y-1.5">
          {table.rows.map((r, i) => {
            const t = teams[r.team];
            return (
              <li
                key={r.team}
                className={`flex items-center gap-2 rounded-lg border px-2 py-1.5 ${i < 2 ? 'border-green-300 bg-green-50 dark:border-green-800 dark:bg-green-900/20' : 'border-gray-200 dark:border-gray-700'}`}
              >
                <span className="w-6 text-center text-sm font-bold tabular-nums text-gray-500 dark:text-gray-400">{i + 1}º</span>
                <Flag emoji={t.flag} className="text-base" />
                <span className={`min-w-0 flex-1 truncate text-sm font-semibold ${t.isPlaceholder ? 'italic text-gray-500 dark:text-gray-400' : 'text-gray-900 dark:text-gray-100'}`}>
                  {t.name}
                </span>
                <button
                  type="button"
                  onClick={() => onMove(i, -1)}
                  disabled={i === 0}
                  aria-label={`Subir ${t.name}`}
                  className="rounded-md p-1.5 text-gray-600 hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500 disabled:opacity-30 dark:text-gray-300 dark:hover:bg-gray-700"
                >
                  <ArrowUp size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => onMove(i, 1)}
                  disabled={i === 3}
                  aria-label={`Descer ${t.name}`}
                  className="rounded-md p-1.5 text-gray-600 hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500 disabled:opacity-30 dark:text-gray-300 dark:hover:bg-gray-700"
                >
                  <ArrowDown size={16} />
                </button>
              </li>
            );
          })}
        </ol>
      ) : (
        <>
          <ul className="divide-y divide-gray-100 dark:divide-gray-700">
            {matches.map((m) => {
              const home = teams[m.home];
              const away = teams[m.away];
              const locked = real[m.id];
              const now = live[m.id];
              const s = scores[m.id];
              return (
                // No celular a coluna de data some, para os nomes caberem.
                <li
                  key={m.id}
                  className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-x-1.5 py-1.5 sm:grid-cols-[2.25rem_minmax(0,1fr)_auto_minmax(0,1fr)] sm:gap-x-2"
                >
                  <span className="hidden text-xs tabular-nums leading-tight text-gray-500 dark:text-gray-400 sm:block">
                    {now ? (
                      <span className="font-bold text-red-600 dark:text-red-400" title={`Ao vivo: ${now.score[0]} × ${now.score[1]}`}>
                        {now.clock ?? 'Vivo'}
                      </span>
                    ) : (
                      shortDate(m.date)
                    )}
                  </span>
                  <span className="flex min-w-0 items-center justify-end gap-1.5 text-xs text-gray-800 dark:text-gray-200 sm:text-sm" title={home.name}>
                    {now && (
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-red-500 sm:hidden" title={`Ao vivo: ${now.score[0]} × ${now.score[1]}`} aria-hidden />
                    )}
                    <span className={`truncate ${home.isPlaceholder ? 'italic text-gray-500 dark:text-gray-400' : ''}`}>{home.name}</span>
                    <Flag emoji={home.flag} />
                  </span>
                  {locked ? (
                    <span
                      className="inline-flex h-9 items-center gap-1 rounded-md bg-gray-100 px-2 text-sm font-bold tabular-nums text-gray-900 dark:bg-gray-700 dark:text-gray-100"
                      title="Resultado real"
                    >
                      <Lock size={11} className="text-gray-500 dark:text-gray-400" aria-hidden />
                      {locked[0]} × {locked[1]}
                      <span className="sr-only">(resultado real)</span>
                    </span>
                  ) : (
                    <span className="flex items-center gap-1">
                      <GoalInput
                        value={s?.[0] ?? null}
                        label={`Gols de ${home.name} contra ${away.name}`}
                        onChange={(v) => onScore(m.id, 0, v)}
                      />
                      <span className="text-xs text-gray-500 dark:text-gray-400" aria-hidden>×</span>
                      <GoalInput
                        value={s?.[1] ?? null}
                        label={`Gols de ${away.name} contra ${home.name}`}
                        onChange={(v) => onScore(m.id, 1, v)}
                      />
                    </span>
                  )}
                  <span className="flex min-w-0 items-center gap-1.5 text-xs text-gray-800 dark:text-gray-200 sm:text-sm" title={away.name}>
                    <Flag emoji={away.flag} />
                    <span className={`truncate ${away.isPlaceholder ? 'italic text-gray-500 dark:text-gray-400' : ''}`}>{away.name}</span>
                  </span>
                </li>
              );
            })}
          </ul>

          <table className="mt-3 w-full text-sm">
            <caption className="sr-only">Classificação do Grupo {table.group} no seu palpite</caption>
            <thead>
              <tr className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
                <th scope="col" className="w-7 py-1 text-center"><span className="sr-only">Posição</span><span aria-hidden>#</span></th>
                <th scope="col" className="py-1 text-left">Seleção</th>
                <th scope="col" className="w-7 py-1 text-center" title="Jogos">J</th>
                <th scope="col" className="w-9 py-1 text-center" title="Saldo de gols">SG</th>
                <th scope="col" className="w-8 py-1 text-center" title="Gols marcados">GP</th>
                <th scope="col" className="w-7 py-1 text-center" title="Pontos">P</th>
              </tr>
            </thead>
            <tbody>
              {table.rows.map((r, i) => {
                const t = teams[r.team];
                const zone = table.complete && !table.needsChoice && i < 2;
                return (
                  <tr key={r.team} className={`border-t border-gray-100 dark:border-gray-700 border-l-2 ${zone ? 'border-l-green-500' : 'border-l-transparent'}`}>
                    <td className="py-1 text-center text-xs font-bold tabular-nums text-gray-500 dark:text-gray-400">{i + 1}</td>
                    <td className="max-w-0 py-1">
                      <span className="flex min-w-0 items-center gap-1.5">
                        <Flag emoji={t.flag} />
                        <span className={`truncate font-semibold ${t.isPlaceholder ? 'italic text-gray-500 dark:text-gray-400' : 'text-gray-900 dark:text-gray-100'}`}>{t.name}</span>
                      </span>
                    </td>
                    <td className="py-1 text-center text-xs tabular-nums text-gray-600 dark:text-gray-300">{r.played}</td>
                    <td className="py-1 text-center text-xs tabular-nums text-gray-600 dark:text-gray-300">{r.gd > 0 ? `+${r.gd}` : r.gd}</td>
                    <td className="py-1 text-center text-xs tabular-nums text-gray-600 dark:text-gray-300">{r.gf}</td>
                    <td className="py-1 text-center text-xs font-bold tabular-nums text-gray-900 dark:text-gray-100">{r.pts}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {relevantTies.map((cluster) => (
            <div
              key={cluster.join('-')}
              className={`mt-3 rounded-lg border px-3 py-2 text-sm ${
                table.needsChoice
                  ? 'border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-700 dark:bg-amber-900/30 dark:text-amber-100'
                  : 'border-gray-200 bg-gray-50 text-gray-700 dark:border-gray-700 dark:bg-gray-700/40 dark:text-gray-200'
              }`}
            >
              <p className="font-semibold">
                {table.needsChoice ? 'Empate que os critérios não separam' : 'Desempate escolhido por você'}
              </p>
              <p className="mt-0.5 text-xs">
                No torneio, decidem o fair play e o sorteio. Toque em quem fica à frente
                {cluster.length > 2 ? ' (toque na ordem inversa para definir todas as posições)' : ''}.
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {[...cluster].sort((a, b) => position(a) - position(b)).map((team) => (
                  <button
                    key={team}
                    type="button"
                    onClick={() => onTieFirst(team)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-gray-300 bg-white px-2.5 py-1 text-xs font-semibold text-gray-900 hover:bg-gray-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100 dark:hover:bg-gray-700"
                  >
                    <span className="tabular-nums text-gray-500 dark:text-gray-400">{position(team) + 1}º</span>
                    <Flag emoji={teams[team].flag} /> {teams[team].name}
                  </button>
                ))}
                {tieChosen && (
                  <button
                    type="button"
                    onClick={onTieReset}
                    className="rounded-full px-2.5 py-1 text-xs font-semibold text-gray-600 underline-offset-2 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500 dark:text-gray-300"
                  >
                    Desfazer
                  </button>
                )}
              </div>
            </div>
          ))}
        </>
      )}

      {hasInput && (
        <button
          type="button"
          onClick={onClear}
          className="mt-3 inline-flex items-center gap-1 rounded text-xs font-semibold text-gray-500 hover:text-gray-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500 dark:text-gray-400 dark:hover:text-gray-200"
        >
          <Eraser size={13} aria-hidden /> Limpar grupo
        </button>
      )}
    </section>
  );
}
