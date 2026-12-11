import { useState, type ReactNode } from 'react';
import { ArrowRight } from 'lucide-react';
import type { BracketMatch, Round } from '../types';

/**
 * Chaveamento linear (Oitavas → Final) que se auto-alinha. Usado pelas
 * Eliminatórias (resultado real) e pelo Simulador (palpite).
 *
 * A ideia: todas as colunas têm a MESMA altura (flex `items-stretch`), e cada
 * rodada divide sua altura em "slots" iguais — um slot por par de confrontos.
 * Dentro do slot, os dois cards ficam a 25%/75% (via `justify-around`), de modo
 * que o card da rodada seguinte (que ocupa 1 slot inteiro) cai exatamente no
 * ponto médio entre seus dois classificadores. Nenhum offset fixo é necessário:
 * o alinhamento é 100% proporcional e sobrevive a qualquer altura de card.
 *
 * As linhas de conexão (─┐ ├ └─) são desenhadas por pseudo-elementos em
 * `index.css`, também proporcionais à altura do slot.
 *
 * No celular (< 640 px) o quadro lado a lado exigia rolagem lateral: ali ele
 * vira uma fase por vez, com abas e um botão para a fase seguinte.
 */

interface BracketBoardProps {
  /** As rodadas em ordem: Oitavas, Quartas, Semifinal, Final. */
  rounds: Round[];
  /** Renderiza o card de um confronto. `isFinal` habilita o visual de destaque. */
  renderMatch: (match: BracketMatch, isFinal: boolean) => ReactNode;
  /**
   * Conteúdo ancorado logo abaixo do card da Final (ex.: disputa do 3º lugar).
   * Posicionado de forma absoluta para não deslocar a Final do centro — assim a
   * linha vindas das semifinais continua apontando exatamente para ela.
   */
  finalExtra?: ReactNode;
}

function pairUp(matches: BracketMatch[]): BracketMatch[][] {
  const slots: BracketMatch[][] = [];
  for (let i = 0; i < matches.length; i += 2) slots.push(matches.slice(i, i + 2));
  return slots;
}

function isFinalRound(round: Round): boolean {
  return round.id.includes('final') || round.label.toLowerCase() === 'final';
}

/** Celular: uma fase por vez. */
function RoundTabs({ rounds, renderMatch, finalExtra }: BracketBoardProps) {
  const [active, setActive] = useState(0);
  const round = rounds[Math.min(active, rounds.length - 1)];
  if (!round) return null;
  const final = isFinalRound(round);
  const next = rounds[active + 1];

  return (
    <div className="px-2 sm:hidden">
      <div role="tablist" aria-label="Fase do mata-mata" className="mb-3 flex gap-1 rounded-xl bg-gray-100 p-1 dark:bg-gray-800">
        {rounds.map((r, i) => (
          <button
            key={r.id}
            type="button"
            role="tab"
            id={`fase-${r.id}`}
            aria-selected={i === active}
            aria-controls="fase-painel"
            onClick={() => setActive(i)}
            className={`flex-1 rounded-lg px-1 py-2 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500 ${
              i === active ? 'bg-white text-green-800 shadow-sm dark:bg-gray-700 dark:text-green-300' : 'text-gray-600 dark:text-gray-300'
            }`}
          >
            {r.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" id="fase-painel" aria-labelledby={`fase-${round.id}`} className="mx-auto max-w-sm space-y-3">
        {round.matches.map((match) => (
          <div key={match.id}>{renderMatch(match, final)}</div>
        ))}
        {final && finalExtra && <div className="pt-3">{finalExtra}</div>}
        {next && (
          <button
            type="button"
            onClick={() => {
              setActive(active + 1);
              document.getElementById('fase-painel')?.scrollIntoView({ block: 'nearest' });
            }}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-gray-300 py-2.5 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-700"
          >
            {next.label} <ArrowRight size={15} aria-hidden />
          </button>
        )}
      </div>
    </div>
  );
}

export function BracketBoard({ rounds, renderMatch, finalExtra }: BracketBoardProps) {
  return (
    <>
      <RoundTabs rounds={rounds} renderMatch={renderMatch} finalExtra={finalExtra} />
      <div className="hidden overflow-x-auto pb-4 sm:block">
        <div className="bkt flex items-stretch w-max mx-auto">
          {rounds.map((round, ri) => {
            const final = isFinalRound(round);
            const isLast = ri === rounds.length - 1;
            const slots = pairUp(round.matches);

            return (
              <div
                key={round.id}
                className={`bkt-round flex flex-col ${final ? 'w-[248px]' : 'w-[204px]'} ${
                  isLast ? 'bkt-round-last' : ''
                }`}
              >
                <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 text-center pb-1.5 mb-1 border-b border-gray-100 dark:border-gray-700">
                  {round.label}
                </h3>

                <div className="bkt-body flex-1 flex flex-col">
                  {slots.map((pair, si) => (
                    <div
                      key={pair[0]?.id ?? si}
                      className="bkt-slot relative flex-1 flex flex-col justify-around"
                    >
                      {pair.map((match) => (
                        <div key={match.id} className="bkt-cell relative">
                          {renderMatch(match, final)}
                          {final && finalExtra && (
                            <div className="absolute inset-x-0 top-full pt-5">{finalExtra}</div>
                          )}
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
