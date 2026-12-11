/**
 * História da Copa do Mundo Feminina (/historia): campeãs, todas as finais,
 * Chuteira de Ouro e o Brasil em cada edição. Dados de `data/history.ts`,
 * conferidos nas fontes listadas no rodapé.
 *
 * Tabelas de verdade, com números em `tabular-nums` alinhados à direita.
 */

import { ExternalLink } from 'lucide-react';
import { BRAZIL_EDITIONS, BRAZIL_FACTS, EDITIONS, EVERY_EDITION, HISTORY_SOURCES, titlesByTeam, type BrazilResult, type Side } from '../data/history';
import { TOURNAMENT } from '../data/tournament';
import { Flag } from './Flag';

/** Campanha em poucas letras, para a tabela caber no celular. */
const RESULT_SHORT: Record<BrazilResult, string> = {
  'Fase de grupos': 'Grupos',
  'Oitavas de final': 'Oitavas',
  'Quartas de final': 'Quartas',
  '3º lugar': '3º lugar',
  'Vice-campeã': 'Vice',
};

const CARD = 'rounded-2xl border border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-800';
/** Cabeçalho sem padding lateral: cada coluna diz o seu (classes de padding repetidas brigam no Tailwind). */
const TH = 'py-2 text-left text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400';
const THX = `${TH} px-3`;
const THN = `${TH} px-1.5 text-right sm:px-2`;
const TD = 'px-3 py-2.5 align-top';
const NUM = 'px-1.5 py-2.5 text-right align-top tabular-nums sm:px-2';

function Team({ side, strong = false }: { side: Side; strong?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap ${strong ? 'font-bold text-gray-900 dark:text-gray-100' : ''}`}>
      <Flag emoji={side.flag} /> {side.name}
    </span>
  );
}

function SectionTitle({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <h2 id={id} className="mb-3 text-xl font-black text-gray-900 dark:text-gray-100">
      {children}
    </h2>
  );
}

export function HistoryView() {
  const titles = titlesByTeam();
  const maxTitles = titles[0]?.years.length ?? 1;
  const totals = BRAZIL_EDITIONS.reduce(
    (t, e) => ({
      played: t.played + e.played,
      won: t.won + e.won,
      drawn: t.drawn + e.drawn,
      lost: t.lost + e.lost,
      goalsFor: t.goalsFor + e.goalsFor,
      goalsAgainst: t.goalsAgainst + e.goalsAgainst,
    }),
    { played: 0, won: 0, drawn: 0, lost: 0, goalsFor: 0, goalsAgainst: 0 },
  );
  const first = EDITIONS[0].year;
  const last = EDITIONS[EDITIONS.length - 1].year;

  const stats: [string, string][] = [
    [`${EDITIONS.length}`, `edições, de ${first} a ${last}`],
    [`${titles.length}`, 'campeãs diferentes'],
    [`${maxTitles}`, `títulos dos ${titles[0]?.team.name}, a maior campeã`],
    ['17', 'gols de Marta, recorde das Copas'],
  ];

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
      <h1 className="text-2xl font-black text-gray-900 dark:text-gray-100 sm:text-3xl">História da Copa do Mundo Feminina</h1>
      <p className="mt-1 max-w-2xl text-sm text-gray-600 dark:text-gray-300">
        {EDITIONS.length} edições, de {first} a {last}. A de 2027, no Brasil, é a 10ª e a primeira na América do Sul.
      </p>

      <dl className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {stats.map(([value, label]) => (
          <div key={label} className={`${CARD} px-4 py-3`}>
            <dt className="sr-only">{label}</dt>
            <dd>
              <span className="block text-3xl font-black tabular-nums text-green-700 dark:text-green-400">{value}</span>
              <span className="mt-0.5 block text-xs text-gray-600 dark:text-gray-300">{label}</span>
            </dd>
          </div>
        ))}
      </dl>

      {/* ── Campeãs: seleção | barra | títulos | anos ── */}
      <section aria-labelledby="campeas" className="mt-8">
        <SectionTitle id="campeas">Campeãs</SectionTitle>
        <ul className={`${CARD} grid grid-cols-[8.5rem_minmax(0,1fr)_1.5rem] gap-x-3 gap-y-3 p-4 sm:grid-cols-[9rem_minmax(0,1fr)_1.5rem_11rem]`}>
          {titles.map(({ team, years }) => (
            <li key={team.name} className="col-span-full grid grid-cols-subgrid items-center">
              <Team side={team} strong />
              <span className="h-3 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-700" aria-hidden>
                <span className="block h-full rounded-full bg-amber-400" style={{ width: `${(years.length / maxTitles) * 100}%` }} />
              </span>
              <span className="text-right text-sm font-bold tabular-nums text-gray-900 dark:text-gray-100">
                {years.length}
                <span className="sr-only"> {years.length === 1 ? 'título' : 'títulos'}</span>
              </span>
              <span className="col-span-full text-xs tabular-nums text-gray-500 dark:text-gray-400 sm:col-span-1 sm:text-sm">{years.join(', ')}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* ── Todas as finais ── */}
      <section aria-labelledby="finais" className="mt-8">
        <SectionTitle id="finais">Todas as finais</SectionTitle>

        {/* Celular: um cartão por edição, com rótulo | valor em colunas. */}
        <ol className="space-y-3 sm:hidden">
          {[...EDITIONS].reverse().map((e) => (
            <li key={e.year} className={`${CARD} p-4`}>
              <p className="flex items-baseline justify-between gap-3">
                <span className="text-lg font-black tabular-nums text-gray-900 dark:text-gray-100">{e.year}</span>
                <span className="text-xs text-gray-500 dark:text-gray-400">
                  {e.hosts.map((h) => h.name).join(' e ')} · {e.teams} seleções
                </span>
              </p>
              <dl className="mt-2 grid grid-cols-[4.5rem_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-sm text-gray-700 dark:text-gray-300">
                <dt className="text-gray-500 dark:text-gray-400">Campeã</dt>
                <dd><Team side={e.champion} strong /></dd>
                <dt className="text-gray-500 dark:text-gray-400">Final</dt>
                <dd>
                  <span className="font-semibold tabular-nums">{e.finalScore}</span> contra <Team side={e.runnerUp} />
                  {e.finalNote && <span className="block text-xs text-gray-500 dark:text-gray-400">{e.finalNote}</span>}
                </dd>
                <dt className="text-gray-500 dark:text-gray-400">3º lugar</dt>
                <dd><Team side={e.third} /></dd>
              </dl>
            </li>
          ))}
        </ol>

        <div className={`${CARD} hidden overflow-hidden sm:block`}>
          <table className="w-full text-sm text-gray-700 dark:text-gray-300">
            <thead className="border-b border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-700">
              <tr>
                <th scope="col" className={THX}>Ano</th>
                <th scope="col" className={THX}>Sede</th>
                <th scope="col" className={THX}>Campeã</th>
                <th scope="col" className={`${THX} text-center`}>Final</th>
                <th scope="col" className={THX}>Vice</th>
                <th scope="col" className={THX}>3º lugar</th>
                <th scope="col" className={`${THX} text-right`}>Seleções</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {[...EDITIONS].reverse().map((e) => (
                <tr key={e.year}>
                  <th scope="row" className={`${TD} text-left font-black tabular-nums text-gray-900 dark:text-gray-100`}>{e.year}</th>
                  <td className={TD}>{e.hosts.map((h) => h.name).join(' e ')}</td>
                  <td className={TD}><Team side={e.champion} strong /></td>
                  <td className={`${TD} text-center`}>
                    <span className="font-semibold tabular-nums text-gray-900 dark:text-gray-100">{e.finalScore}</span>
                    {e.finalNote && <span className="block text-xs text-gray-500 dark:text-gray-400">{e.finalNote}</span>}
                  </td>
                  <td className={TD}><Team side={e.runnerUp} /></td>
                  <td className={TD}><Team side={e.third} /></td>
                  <td className={`${NUM} pr-3 sm:pr-3`}>{e.teams}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">Placar da final do ponto de vista da campeã.</p>
      </section>

      {/* ── Chuteira de Ouro ── */}
      <section aria-labelledby="artilheiras" className="mt-8">
        <SectionTitle id="artilheiras">Chuteira de Ouro</SectionTitle>
        <div className={`${CARD} overflow-hidden`}>
          <table className="w-full text-sm text-gray-700 dark:text-gray-300">
            <thead className="border-b border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-700">
              <tr>
                <th scope="col" className={THX}>Ano</th>
                <th scope="col" className={THX}>Artilheira</th>
                <th scope="col" className={`${THX} hidden sm:table-cell`}>Seleção</th>
                <th scope="col" className={`${THX} text-right`}>Gols</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {[...EDITIONS].reverse().map((e) => (
                <tr key={e.year}>
                  <th scope="row" className={`${TD} text-left font-black tabular-nums text-gray-900 dark:text-gray-100`}>{e.year}</th>
                  <td className={TD}>
                    {e.goldenBoot.map((b) => (
                      <span key={b.player} className="block font-semibold text-gray-900 dark:text-gray-100">
                        {b.player}
                        <span className="ml-1.5 font-normal text-gray-500 dark:text-gray-400 sm:hidden">
                          <Flag emoji={b.team.flag} /> {b.team.name}
                        </span>
                      </span>
                    ))}
                    {e.bootNote && <span className="mt-0.5 block text-xs text-gray-500 dark:text-gray-400">{e.bootNote}</span>}
                  </td>
                  <td className={`${TD} hidden sm:table-cell`}>
                    {e.goldenBoot.map((b) => (
                      <span key={b.player} className="block"><Team side={b.team} /></span>
                    ))}
                  </td>
                  <td className={`${NUM} pr-3 font-bold text-gray-900 dark:text-gray-100`}>{e.goldenBootGoals}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
          Com empate em gols, a FIFA desempata por assistências e, depois, por menos minutos jogados. Até 2007 o prêmio se chamava Sapato de Ouro.
        </p>
      </section>

      {/* ── O Brasil nas Copas ── */}
      <section aria-labelledby="brasil" className="mt-8">
        <SectionTitle id="brasil">
          <Flag emoji="🇧🇷" className="mr-2" />O Brasil nas Copas
        </SectionTitle>

        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {BRAZIL_FACTS.map((f) => (
            <li key={f.title} className={`${CARD} p-4`}>
              <p className="font-bold text-gray-900 dark:text-gray-100">{f.title}</p>
              <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">{f.text}</p>
            </li>
          ))}
        </ul>

        <div className={`${CARD} mt-4 overflow-x-auto`}>
          <table className="w-full text-sm text-gray-700 dark:text-gray-300">
            <caption className="sr-only">Campanha do Brasil em cada Copa: jogos, vitórias, empates, derrotas, gols pró e contra</caption>
            <thead className="border-b border-gray-200 bg-gray-50 dark:border-gray-700 dark:bg-gray-700">
              <tr>
                <th scope="col" className={THX}>Ano</th>
                <th scope="col" className={THX}>Campanha</th>
                <th scope="col" className={THN} title="Jogos">J</th>
                <th scope="col" className={THN} title="Vitórias">V</th>
                <th scope="col" className={THN} title="Empates">E</th>
                <th scope="col" className={THN} title="Derrotas">D</th>
                <th scope="col" className={THN} title="Gols pró">GP</th>
                <th scope="col" className={`${THN} pr-3 sm:pr-3`} title="Gols contra">GC</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
              {[...BRAZIL_EDITIONS].reverse().map((e) => {
                const best = e.result === 'Vice-campeã' || e.result === '3º lugar';
                return (
                  <tr key={e.year}>
                    <th scope="row" className={`${TD} text-left font-black tabular-nums text-gray-900 dark:text-gray-100`}>{e.year}</th>
                    <td className={`${TD} ${best ? 'font-bold text-amber-800 dark:text-amber-300' : ''}`}>
                      <span className="sm:hidden">{RESULT_SHORT[e.result]}</span>
                      <span className="hidden sm:inline">{e.result}</span>
                    </td>
                    <td className={NUM}>{e.played}</td>
                    <td className={NUM}>{e.won}</td>
                    <td className={NUM}>{e.drawn}</td>
                    <td className={NUM}>{e.lost}</td>
                    <td className={NUM}>{e.goalsFor}</td>
                    <td className={`${NUM} pr-3 sm:pr-3`}>{e.goalsAgainst}</td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="border-t-2 border-gray-200 bg-gray-50 font-bold text-gray-900 dark:border-gray-600 dark:bg-gray-700/60 dark:text-gray-100">
              <tr>
                <th scope="row" colSpan={2} className={`${TD} text-left`}>Total</th>
                <td className={NUM}>{totals.played}</td>
                <td className={NUM}>{totals.won}</td>
                <td className={NUM}>{totals.drawn}</td>
                <td className={NUM}>{totals.lost}</td>
                <td className={NUM}>{totals.goalsFor}</td>
                <td className={`${NUM} pr-3 sm:pr-3`}>{totals.goalsAgainst}</td>
              </tr>
            </tfoot>
          </table>
        </div>

        <p className="mt-4 text-sm text-gray-600 dark:text-gray-300">Seleções que jogaram todas as {EDITIONS.length} edições:</p>
        <ul className="mt-2 flex flex-wrap gap-2">
          {EVERY_EDITION.map((s) => (
            <li key={s.name} className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-3 py-1 text-sm dark:border-gray-700 dark:bg-gray-800">
              <Team side={s} />
            </li>
          ))}
        </ul>
      </section>

      <footer className="mt-10 border-t border-gray-200 pt-4 text-xs text-gray-500 dark:border-gray-700 dark:text-gray-400">
        <p>Fontes (conferidas em dezembro de 2026). A {TOURNAMENT.name} entra aqui quando terminar.</p>
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
          {HISTORY_SOURCES.map((s) => (
            <li key={s.url}>
              <a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-green-700 hover:underline dark:hover:text-green-400">
                {s.label} <ExternalLink size={11} aria-hidden />
              </a>
            </li>
          ))}
        </ul>
      </footer>
    </div>
  );
}
