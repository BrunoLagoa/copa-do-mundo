/**
 * Chances por simulação (/chances): a chance de cada seleção chegar a cada
 * fase, em milhares de Copas simuladas pelo ranking FIFA e pelos resultados
 * reais. Com o rótulo de estimativa e o método explicado ao lado.
 */

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Loader2, Star } from 'lucide-react';
import { GROUP_IDS } from '../utils/simulator';
import { HOST_BONUS, BASE_GOALS, pct, type TeamChances } from '../utils/chances';
import { FIFA_RANKING, FIFA_RANKING_DATE, FIFA_RANKING_SOURCE } from '../data/fifaRanking';
import { PLAYOFF_CANDIDATES, PLAYOFF_SOURCE } from '../data/groups';
import { longDate } from '../utils/dates';
import { toSlug } from '../utils/slug';
import { useChances } from '../hooks/useChances';
import { useFavoriteTeam } from '../hooks/useFavoriteTeam';
import { Flag } from './Flag';

const CARD = 'rounded-2xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800';
/** No celular, sem caixa alta: "Quartas" precisa caber em 3,5rem. */
const TH = 'py-2 text-xs font-bold text-gray-500 dark:text-gray-400 sm:uppercase sm:tracking-wider';
const NUM = 'px-1 py-2 text-right tabular-nums sm:px-2.5';

const STAGES: { key: keyof Pick<TeamChances, 'first' | 'advance' | 'quarter' | 'semi' | 'final' | 'champion'>; label: string; title?: string; hideMobile?: boolean }[] = [
  { key: 'first', label: '1º', title: 'Terminar em 1º do grupo', hideMobile: true },
  { key: 'advance', label: 'Oitavas', title: 'Passar do grupo' },
  { key: 'quarter', label: 'Quartas' },
  { key: 'semi', label: 'Semi', hideMobile: true },
  { key: 'final', label: 'Final' },
  { key: 'champion', label: 'Título' },
];

const points = (name: string) => FIFA_RANKING[name]?.points ?? 0;

function sortRows(rows: TeamChances[], byGroup: boolean): TeamChances[] {
  const order: (keyof TeamChances)[] = byGroup
    ? ['advance', 'first', 'champion']
    : ['champion', 'final', 'semi', 'quarter', 'advance'];
  return [...rows].sort((a, b) => {
    for (const k of order) {
      const d = (b[k] as number) - (a[k] as number);
      if (d !== 0) return d;
    }
    return points(b.name) - points(a.name);
  });
}

/** Fundo verde proporcional à chance: lê-se a tabela de relance. */
const tint = (p: number) => ({ backgroundColor: `rgba(22, 163, 74, ${(Math.min(Math.max(p, 0), 1) * 0.3).toFixed(3)})` });

function TeamCell({ t, favorite }: { t: TeamChances; favorite: boolean }) {
  const placeholder = Boolean(t.candidates);
  const name = (
    <span className="flex min-w-0 items-center gap-1.5">
      <Flag emoji={t.flag} />
      <span className={`min-w-0 leading-tight sm:truncate ${placeholder ? 'italic text-gray-600 dark:text-gray-300' : 'font-semibold text-gray-900 dark:text-gray-100'}`}>
        {t.name}
      </span>
      {favorite && <Star size={12} className="shrink-0 fill-amber-400 text-amber-500" aria-label="Sua seleção" />}
    </span>
  );
  return (
    <td className="max-w-0 py-2 pl-3 pr-1 sm:pl-4">
      {placeholder ? name : (
        <Link to={`/team/${toSlug(t.name)}`} className="rounded hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500">
          {name}
        </Link>
      )}
      {/* Celular: o grupo vem aqui, no lugar da coluna. */}
      <span className={`mt-0.5 block text-xs text-gray-500 dark:text-gray-400 sm:truncate ${t.candidates ? '' : 'sm:hidden'}`}>
        <span className="sm:hidden">Grupo {t.group}</span>
        {t.candidates && (
          <>
            <span className="sm:hidden"> · </span>
            {t.candidates.map((c) => c.name).join(' ou ')}
          </>
        )}
      </span>
    </td>
  );
}

export function ChancesView() {
  const { chances, runs, played } = useChances();
  const { slug: favoriteSlug } = useFavoriteTeam();
  const [group, setGroup] = useState<string | null>(null);

  const rows = chances ? sortRows(group ? chances.filter((t) => t.group === group) : chances, group !== null) : [];
  const chip = (active: boolean) =>
    `shrink-0 rounded-full px-3 py-1.5 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500 ${
      active
        ? 'bg-green-600 text-white'
        : 'bg-white text-gray-700 ring-1 ring-gray-200 hover:bg-gray-50 dark:bg-gray-800 dark:text-gray-200 dark:ring-gray-700 dark:hover:bg-gray-700'
    }`;

  return (
    <div className="px-4 py-6 sm:px-6">
      <div className="mx-auto max-w-6xl">
        <header>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-black text-gray-900 dark:text-gray-100 sm:text-3xl">Chances de cada seleção</h1>
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider text-amber-900 dark:bg-amber-900/40 dark:text-amber-200">
              Estimativa
            </span>
          </div>
          <p className="mt-2 max-w-3xl text-sm text-gray-600 dark:text-gray-300">
            A chance de cada seleção chegar a cada fase, em {runs.toLocaleString('pt-BR')} Copas simuladas a partir do
            ranking FIFA e dos resultados já disputados.{' '}
            {played === 0
              ? 'Antes do primeiro jogo, a conta usa só o ranking.'
              : `Já entram ${played} ${played === 1 ? 'jogo encerrado' : 'jogos encerrados'}.`}
          </p>
        </header>

        <div className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Filtrar por grupo">
          <button type="button" className={chip(group === null)} aria-pressed={group === null} onClick={() => setGroup(null)}>
            Todas
          </button>
          {GROUP_IDS.map((g) => (
            <button key={g} type="button" className={chip(group === g)} aria-pressed={group === g} onClick={() => setGroup(g)}>
              Grupo {g}
            </button>
          ))}
        </div>

        <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className={`${CARD} self-start overflow-x-auto`}>
            <table className="w-full table-fixed text-sm">
              <thead className="bg-gray-50 dark:bg-gray-700/60">
                <tr>
                  <th scope="col" className={`${TH} pl-3 text-left sm:pl-4`}>Seleção</th>
                  <th scope="col" className={`${TH} hidden w-16 px-1 text-center sm:table-cell`}>
                    Grupo
                  </th>
                  <th scope="col" className={`${TH} hidden w-20 px-2 text-right sm:table-cell`} title="Posição no ranking FIFA">
                    Ranking
                  </th>
                  {STAGES.map((s) => (
                    <th key={s.key} scope="col" title={s.title} className={`${TH} ${NUM} w-14 sm:w-[4.75rem] ${s.hideMobile ? 'hidden sm:table-cell' : ''} ${s.key === 'champion' ? 'pr-3 sm:pr-4' : ''}`}>
                      {s.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
                {!chances && (
                  <tr>
                    <td colSpan={9} className="px-4 py-10 text-center text-sm text-gray-500 dark:text-gray-400">
                      <Loader2 size={18} className="mr-2 inline animate-spin align-[-3px]" aria-hidden />
                      Simulando {runs.toLocaleString('pt-BR')} Copas…
                    </td>
                  </tr>
                )}
                {rows.map((t) => {
                  const rank = FIFA_RANKING[t.name]?.rank;
                  return (
                    <tr key={t.name}>
                      <TeamCell t={t} favorite={favoriteSlug !== null && toSlug(t.name) === favoriteSlug} />
                      <td className="hidden px-1 py-2 text-center text-gray-500 dark:text-gray-400 sm:table-cell">{t.group}</td>
                      <td className="hidden px-2 py-2 text-right tabular-nums text-gray-500 dark:text-gray-400 sm:table-cell">
                        {rank ? `${rank}º` : '—'}
                      </td>
                      {STAGES.map((s) => (
                        <td
                          key={s.key}
                          style={tint(t[s.key])}
                          className={`${NUM} text-gray-900 dark:text-gray-100 ${s.hideMobile ? 'hidden sm:table-cell' : ''} ${
                            s.key === 'champion' ? 'pr-3 font-bold sm:pr-4' : ''
                          }`}
                        >
                          {pct(t[s.key])}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <aside className={`${CARD} h-fit p-4 text-sm text-gray-700 dark:text-gray-300`} aria-labelledby="metodo">
            <h2 id="metodo" className="text-base font-bold text-gray-900 dark:text-gray-100">Como calculamos</h2>
            <ol className="mt-2 list-decimal space-y-2 pl-5">
              <li>
                <strong>Força:</strong> os pontos do ranking FIFA feminino de {longDate(FIFA_RANKING_DATE)}.
                O Brasil, sede, ganha {HOST_BONUS} pontos de mando.
              </li>
              <li>
                <strong>Cada jogo:</strong> os gols de cada lado são sorteados (distribuição de Poisson). Num jogo equilibrado, a
                média é {BASE_GOALS.toLocaleString('pt-BR')} gol por seleção; ela cresce para a mais forte conforme a diferença de pontos.
              </li>
              <li>
                <strong>Grupos:</strong> os critérios de desempate do simulador (os da Copa de 2023, até sair o regulamento de 2027).
                O empate que sobra é sorteado.
              </li>
              <li>
                <strong>Mata-mata:</strong> empate vai à prorrogação e, se continuar, aos pênaltis, com 50% para cada lado.
              </li>
              <li>
                <strong>Repescagem:</strong> em cada Copa simulada, a vaga é decidida antes, no mesmo modelo:{' '}
                {Object.entries(PLAYOFF_CANDIDATES)
                  .map(([, c]) => c.map((x) => x.name).join(' × '))
                  .join('; ')}
                .
              </li>
              <li>
                <strong>Resultados reais:</strong> jogo encerrado entra com o placar real, e a conta é refeita a cada resultado.
              </li>
            </ol>
            <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
              É uma estimativa, não uma previsão: o ranking não sabe de lesões, convocações nem do momento de cada seleção. “0%”
              quer dizer que não aconteceu em nenhuma das {runs.toLocaleString('pt-BR')} Copas simuladas.
            </p>
            <h3 className="mt-4 text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">Fontes</h3>
            <ul className="mt-1 space-y-1 text-xs">
              <li>
                <a href={FIFA_RANKING_SOURCE} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-green-700 hover:underline dark:text-green-400">
                  Ranking FIFA feminino <ExternalLink size={12} aria-hidden />
                </a>
              </li>
              <li>
                <a href={PLAYOFF_SOURCE} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-green-700 hover:underline dark:text-green-400">
                  Repescagem intercontinental (Wikipédia) <ExternalLink size={12} aria-hidden />
                </a>
              </li>
            </ul>
          </aside>
        </div>
      </div>
    </div>
  );
}
