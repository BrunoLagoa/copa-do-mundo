/**
 * Card de um grupo: tabela de classificação (ao vivo, via ESPN), cenário de
 * classificação (top 2) e os 6 jogos do grupo. Substitui a antiga dupla
 * "Grupos" (lista estática) + "Classificação" (tabelas), que mostravam as
 * mesmas 32 seleções em duas telas.
 */

import { Link } from 'react-router-dom';
import { Star } from 'lucide-react';
import type { Group, GroupId } from '../types';
import type { StandingRow } from '../hooks/useStandings';
import { getGroupMatches, matchNumber, matchPath } from '../utils/matchDate';
import { groupScenarios, type QualStatus } from '../utils/qualification';
import { Flag } from './Flag';
import { dayMonth } from '../utils/dates';

interface GroupCardProps {
  group: Group;
  /** Linhas da tabela, já ordenadas (ordem do sorteio antes do 1º jogo). */
  rows: StandingRow[];
  /** O grupo já teve jogo: antes disso não há posição nem zona. */
  started: boolean;
  /** Slugs das seleções anfitriãs (selo "Sede"). */
  hostSlugs: ReadonlySet<string>;
  /** Seleção favorita da pessoa (linha em destaque). */
  favoriteSlug?: string | null;
  /** Card estreito (grade de 4 colunas no desktop): esconde V/E/D a partir de xl. */
  dense?: boolean;
  /** Página de jogo: destaca este jogo na lista do grupo. */
  currentMatchId?: string;
}

// ─── Tabela ──────────────────────────────────────────────────────────────────

const NUM = 'px-1 py-1.5 text-center text-xs tabular-nums text-gray-600 dark:text-gray-300';

interface RowProps {
  row: StandingRow;
  started: boolean;
  isHost: boolean;
  isFavorite: boolean;
  /** Classe das colunas V/E/D (somem no card estreito). */
  wdl: string;
}

function Row({ row, started, isHost, isFavorite, wdl }: RowProps) {
  const inZone = started && row.rank >= 1 && row.rank <= 2;
  const placeholder = !row.slug;
  const name = (
    <span className="flex min-w-0 items-center gap-1.5">
      <Flag emoji={row.flag} className="text-base" />
      <span className={`truncate ${placeholder ? 'italic text-gray-500 dark:text-gray-400' : 'text-gray-900 dark:text-gray-100'}`}>
        {row.name}
      </span>
      {isFavorite && (
        <Star size={12} className="shrink-0 fill-amber-400 text-amber-500" aria-label="Sua seleção" role="img" />
      )}
      {isHost && (
        <span className="shrink-0 rounded bg-yellow-100 px-1 py-px text-xs font-semibold text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-200">
          Sede
        </span>
      )}
      {row.advanced && (
        <span className="shrink-0 text-xs font-semibold text-green-700 dark:text-green-400" title="Classificada às oitavas">
          ✓
        </span>
      )}
    </span>
  );
  return (
    <tr
      className={`border-b border-gray-100 last:border-b-0 dark:border-gray-700 border-l-2 ${inZone ? 'border-l-green-500' : 'border-l-transparent'} ${isFavorite ? 'bg-amber-50 dark:bg-amber-900/20' : ''}`}
      title={placeholder ? 'Vaga decidida na repescagem intercontinental' : undefined}
    >
      <td className="py-1.5 pl-2 pr-1 text-center text-xs font-bold tabular-nums text-gray-500 dark:text-gray-400">
        {(started && row.rank) || '–'}
      </td>
      <td className="w-full max-w-0 py-1.5 pr-2 text-sm font-semibold">
        {row.slug ? (
          <Link to={`/team/${row.slug}`} className="rounded hover:text-green-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500 dark:hover:text-green-400">
            {name}
          </Link>
        ) : (
          name
        )}
      </td>
      <td className={NUM}>{row.played}</td>
      <td className={`${NUM} ${wdl}`}>{row.wins}</td>
      <td className={`${NUM} ${wdl}`}>{row.draws}</td>
      <td className={`${NUM} ${wdl}`}>{row.losses}</td>
      <td className={NUM}>{row.goalDiff > 0 ? `+${row.goalDiff}` : row.goalDiff}</td>
      <td className="px-1 py-1.5 pr-2 text-center text-xs font-bold tabular-nums text-gray-900 dark:text-gray-100">{row.points}</td>
    </tr>
  );
}

// ─── Cenário (top 2) ─────────────────────────────────────────────────────────

const SCENARIO: { status: QualStatus; label: string; dot: string; text: string }[] = [
  { status: 'qualified', label: 'Classificadas', dot: 'bg-green-500', text: 'text-green-800 dark:text-green-300' },
  { status: 'contention', label: 'Em disputa', dot: 'bg-amber-500', text: 'text-amber-800 dark:text-amber-300' },
  { status: 'eliminated', label: 'Sem chances', dot: 'bg-red-500', text: 'text-red-700 dark:text-red-300' },
];

function ScenarioFooter({ rows }: { rows: StandingRow[] }) {
  const anyPlayed = rows.some((r) => r.played > 0);
  const anyLeft = rows.some((r) => r.played < 3);
  if (!anyPlayed || !anyLeft) return null; // só faz sentido com o grupo em andamento
  const sc = groupScenarios(rows);

  return (
    <div className="mt-2 space-y-0.5 rounded-lg bg-gray-50 px-2.5 py-2 dark:bg-gray-700/40">
      <p className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">Cenário · top 2</p>
      {SCENARIO.map(({ status, label, dot, text }) => {
        const named = rows.filter((r) => sc[r.code]?.status === status);
        if (named.length === 0) return null;
        return (
          <p key={status} className={`flex items-start gap-1.5 text-xs ${text}`}>
            <span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${dot}`} aria-hidden />
            <span>
              <span className="font-bold">{label}:</span>{' '}
              {status === 'contention'
                ? named.map((r) => `${r.name} (máx. ${sc[r.code]!.maxPoints})`).join(', ')
                : named.map((r) => r.name).join(', ')}
            </span>
          </p>
        );
      })}
    </div>
  );
}

// ─── Jogos do grupo ──────────────────────────────────────────────────────────

function GroupSchedule({ groupId, currentMatchId }: { groupId: string; currentMatchId?: string }) {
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
      {/* data | mandante (bandeira junto do ×) | × | visitante. Cada linha é um link
          para a página do jogo e herda as colunas da lista (subgrid): tudo alinha. */}
      <ul className="grid grid-cols-[auto_minmax(0,1fr)_auto_minmax(0,1fr)] gap-x-1.5">
        {matches.map((m) => {
          const current = m.id === currentMatchId;
          return (
            <li key={m.id} className="col-span-4 grid grid-cols-subgrid">
              <Link
                to={matchPath(m)}
                aria-current={current ? 'page' : undefined}
                aria-label={`Jogo ${matchNumber(m)}: ${m.homeTeam} × ${m.awayTeam}, ${dayMonth(m.date)}`}
                className={`col-span-4 grid grid-cols-subgrid items-center rounded py-0.5 transition-colors hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500 dark:hover:bg-gray-700/60 ${
                  current ? 'bg-amber-50 font-semibold dark:bg-amber-900/20' : ''
                }`}
              >
                <span className="pl-1 text-right text-xs tabular-nums leading-tight text-gray-500 dark:text-gray-400">
                  {dayMonth(m.date)}
                  {m.time && <span className="block font-bold text-green-700 dark:text-green-400">{m.time}</span>}
                </span>
                <span className="flex min-w-0 items-center justify-end gap-1 text-xs text-gray-700 dark:text-gray-300" title={m.homeTeam}>
                  <span className="truncate">{m.homeTeam}</span>
                  <Flag emoji={m.homeFlag} />
                </span>
                <span className="text-xs text-gray-400 dark:text-gray-500 select-none" aria-hidden>×</span>
                <span className="flex min-w-0 items-center gap-1 pr-1 text-xs text-gray-700 dark:text-gray-300" title={m.awayTeam}>
                  <Flag emoji={m.awayFlag} />
                  <span className="truncate">{m.awayTeam}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// ─── Card ────────────────────────────────────────────────────────────────────

export function GroupCard({ group, rows, started, hostSlugs, favoriteSlug = null, dense = false, currentMatchId }: GroupCardProps) {
  // No card estreito (4 colunas, xl), V/E/D somem para os nomes caberem.
  const wdl = dense ? 'xl:hidden' : '';
  return (
    <section
      aria-labelledby={`grupo-${group.id}`}
      className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-4"
    >
      <h2 id={`grupo-${group.id}`} className="text-lg font-bold mb-2 text-gray-900 dark:text-gray-100">
        Grupo {group.id}
      </h2>
      <table className="w-full">
        <thead>
          <tr className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">
            <th className="py-1 pl-2 pr-1 font-bold" scope="col"><span className="sr-only">Posição</span><span aria-hidden>#</span></th>
            <th className="py-1 pr-2 text-left font-bold" scope="col">Seleção</th>
            <th className="px-1 py-1 font-bold" scope="col" title="Jogos">J</th>
            <th className={`px-1 py-1 font-bold ${wdl}`} scope="col" title="Vitórias">V</th>
            <th className={`px-1 py-1 font-bold ${wdl}`} scope="col" title="Empates">E</th>
            <th className={`px-1 py-1 font-bold ${wdl}`} scope="col" title="Derrotas">D</th>
            <th className="px-1 py-1 font-bold" scope="col" title="Saldo de gols">SG</th>
            <th className="px-1 py-1 pr-2 font-bold" scope="col" title="Pontos">P</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <Row
              key={r.slug ?? r.name}
              row={r}
              started={started}
              isHost={Boolean(r.slug && hostSlugs.has(r.slug))}
              isFavorite={Boolean(r.slug && r.slug === favoriteSlug)}
              wdl={wdl}
            />
          ))}
        </tbody>
      </table>
      <ScenarioFooter rows={rows} />
      <GroupSchedule groupId={group.id} currentMatchId={currentMatchId} />
    </section>
  );
}
