import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, RefreshCw, Share2, Trash2, Trophy } from 'lucide-react';
import type { BracketTeam, GroupId } from '../types';
import { TOURNAMENT } from '../data/tournament';
import { BracketBoard } from './BracketBoard';
import { BracketModeSwitch } from './BracketModeSwitch';
import { MatchCard } from './MatchCard';
import { GroupSimCard } from './GroupSimulator';
import ConfirmModal from './ConfirmModal';
import { Flag } from './Flag';
import { collectDependents, type Picks } from '../utils/bracketUtils';
import { useKnockoutBracket } from '../hooks/useKnockoutBracket';
import { useSimulation } from '../hooks/useSimulation';
import { PalpiteImage } from './PalpiteImage';
import { shareLink } from '../utils/share';
import { decodeState } from '../utils/shareState';
import {
  EMPTY_SIM,
  GROUP_IDS,
  GROUP_MATCHES,
  decodeSim,
  encodeSim,
  isDecided,
  isEmptySim,
  loadSim,
  saveSim,
  type GroupTable,
  type SimState,
} from '../utils/simulator';

/**
 * Simulador da Copa ("Meu palpite"), em duas etapas:
 *   1. Fase de grupos — placar dos 48 jogos ou a ordem direta de cada grupo;
 *      resultados reais entram travados; a tabela recalcula na hora;
 *   2. Mata-mata — as oitavas saem dos grupos (ou da ESPN, quando reais) e a
 *      pessoa escolhe quem avança até a campeã.
 *
 * O palpite fica no navegador e vai inteiro num link curto (`?s=`). Links
 * antigos (`?b=`, só o mata-mata) continuam abrindo.
 */

type Step = 'grupos' | 'mata-mata';

/** Palpite inicial: o do link (se houver) ou o salvo neste navegador. */
function initialSim(params: URLSearchParams): { sim: SimState; fromLink: boolean } {
  const s = params.get('s');
  const shared = s ? decodeSim(s) : null;
  if (shared) return { sim: shared, fromLink: true };
  const b = params.get('b');
  const legacy = b ? decodeState<Record<string, unknown>>(b) : null;
  if (legacy) {
    const picks = Object.fromEntries(Object.entries(legacy).filter((e): e is [string, string] => typeof e[1] === 'string'));
    return { sim: { ...EMPTY_SIM, picks }, fromLink: true };
  }
  return { sim: loadSim() ?? EMPTY_SIM, fromLink: false };
}

/** Nova ordem completa do grupo com `team` à frente das outras do mesmo empate. */
function putFirstInTie(table: GroupTable, team: number): number[] {
  const order = table.rows.map((r) => r.team);
  const cluster = table.ties.find((c) => c.includes(team));
  if (!cluster) return order;
  const slots = order.map((t, i) => (cluster.includes(t) ? i : -1)).filter((i) => i >= 0);
  const members = slots.map((i) => order[i]);
  const reordered = [team, ...members.filter((t) => t !== team)];
  slots.forEach((pos, k) => {
    order[pos] = reordered[k];
  });
  return order;
}

const STEP_BTN =
  'flex-1 rounded-lg px-3 py-2 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500';

export function BracketView() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { available, liveCount, lastUpdated } = useKnockoutBracket();

  const [boot] = useState(() => initialSim(searchParams));
  const [sim, setSim] = useState<SimState>(boot.sim);
  const [fromLink, setFromLink] = useState(boot.fromLink);
  const [copied, setCopied] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const { real, live, tables, decided, bracket } = useSimulation(sim);
  const { rounds, winners, matchIndex, third } = bracket;
  const champion = winners['final-1'] ?? null;
  const [step, setStep] = useState<Step>(() => (decided === GROUP_IDS.length ? 'mata-mata' : 'grupos'));

  // O próprio palpite fica salvo; um palpite aberto de link só vira o seu ao ser editado.
  useEffect(() => {
    if (!fromLink) saveSim(sim);
  }, [sim, fromLink]);

  function edit(fn: (s: SimState) => SimState) {
    setSim(fn);
    if (fromLink) {
      setFromLink(false);
      const next = new URLSearchParams(searchParams);
      next.delete('s');
      next.delete('b');
      setSearchParams(next, { replace: true });
    }
  }

  function showMine() {
    setSim(loadSim() ?? EMPTY_SIM);
    setFromLink(false);
    setSearchParams({}, { replace: true });
  }

  // ─── Fase de grupos ──
  const byGroup = Object.fromEntries(tables.map((t) => [t.group, t])) as Record<GroupId, GroupTable>;
  const predicted = GROUP_MATCHES.filter((m) => {
    if (real[m.id]) return true;
    const s = sim.scores[m.id];
    return s?.[0] != null && s?.[1] != null;
  }).length;

  function setScore(matchId: string, side: 0 | 1, value: number | null) {
    edit((s) => {
      const cur = s.scores[matchId] ?? [null, null];
      const next: [number | null, number | null] = side === 0 ? [value, cur[1]] : [cur[0], value];
      const scores = { ...s.scores };
      if (next[0] == null && next[1] == null) delete scores[matchId];
      else scores[matchId] = next;
      return { ...s, scores };
    });
  }

  function setOrderMode(g: GroupId, on: boolean) {
    edit((s) => {
      const orders = { ...s.orders };
      if (on) orders[g] = byGroup[g].rows.map((r) => r.team);
      else delete orders[g];
      return { ...s, orders };
    });
  }

  function move(g: GroupId, position: number, dir: -1 | 1) {
    edit((s) => {
      const order = [...(s.orders[g] ?? byGroup[g].rows.map((r) => r.team))];
      const to = position + dir;
      if (to < 0 || to > 3) return s;
      [order[position], order[to]] = [order[to], order[position]];
      return { ...s, orders: { ...s.orders, [g]: order } };
    });
  }

  function setTie(g: GroupId, order: number[] | null) {
    edit((s) => {
      const ties = { ...s.ties };
      if (order) ties[g] = order;
      else delete ties[g];
      return { ...s, ties };
    });
  }

  function clearGroup(g: GroupId) {
    edit((s) => {
      const scores = { ...s.scores };
      for (const m of GROUP_MATCHES) if (m.group === g) delete scores[m.id];
      const orders = { ...s.orders };
      const ties = { ...s.ties };
      delete orders[g];
      delete ties[g];
      return { ...s, scores, orders, ties };
    });
  }

  // ─── Mata-mata ──
  function handleSelectWinner(matchId: string, team: BracketTeam) {
    edit((s) => {
      const picks: Picks = { ...s.picks };
      const dependents = collectDependents(matchId, matchIndex);
      if (picks[matchId] === team.name) {
        // Tocar de novo na escolhida desfaz o palpite (e os seguintes).
        for (const id of dependents) delete picks[id];
      } else {
        for (const id of dependents) if (id !== matchId) delete picks[id];
        picks[matchId] = team.name;
      }
      return { ...s, picks };
    });
  }

  const r16Open = rounds[0]?.matches.filter((m) => m.teamA?.isPlaceholder || m.teamB?.isPlaceholder).length ?? 0;

  // ─── Compartilhar / limpar ──
  async function handleShare() {
    const url = new URL(window.location.href);
    url.search = '';
    url.hash = '';
    url.searchParams.set('s', encodeSim(sim));
    const text = champion
      ? `Meu palpite para a ${TOURNAMENT.name}: ${champion.name} campeã.`
      : `Meu palpite para a ${TOURNAMENT.name}.`;
    const result = await shareLink({ title: 'Simulador da Copa', text, url: url.toString() });
    if (result === 'copied') {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } else if (result === 'failed') {
      // Sem área de transferência: deixa o link na barra de endereço.
      setSearchParams({ s: encodeSim(sim) }, { replace: true });
    }
  }

  function goTo(next: Step) {
    setStep(next);
    window.scrollTo({ top: 0 });
  }

  const empty = isEmptySim(sim);

  return (
    <section className="px-2 py-4 md:px-4 md:py-5">
      <BracketModeSwitch />

      <div className="mx-auto max-w-6xl px-2 md:px-0">
        {/* ── Cabeçalho ── */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-xl font-black text-gray-900 dark:text-gray-100 sm:text-2xl">Simule a Copa</h1>
          {!empty && (
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={handleShare}
                className="inline-flex items-center gap-1.5 rounded-lg bg-green-600 px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-green-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500 focus-visible:ring-offset-2"
              >
                {copied ? <Check size={15} aria-hidden /> : <Share2 size={15} aria-hidden />}
                {copied ? 'Link copiado' : 'Compartilhar'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                aria-label="Limpar o palpite"
                title="Limpar o palpite"
                className="inline-flex items-center rounded-lg border border-gray-300 p-2 text-gray-600 transition-colors hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500 dark:border-gray-600 dark:text-gray-300 dark:hover:bg-gray-700"
              >
                <Trash2 size={16} aria-hidden />
              </button>
            </div>
          )}
        </div>
        <p className="mt-1 max-w-2xl text-sm text-gray-600 dark:text-gray-300">
          Dê o placar dos 48 jogos da fase de grupos, ou só a ordem de cada grupo, e escolha quem avança no mata-mata
          até a campeã. Fica salvo neste navegador.
        </p>
        <span className="sr-only" aria-live="polite">{copied ? 'Link do palpite copiado' : ''}</span>

        {fromLink && (
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm text-blue-900 dark:border-blue-800 dark:bg-blue-900/30 dark:text-blue-100">
            <span className="flex-1">
              Palpite aberto de um link. Se você editar, ele passa a ser o seu palpite salvo neste navegador.
            </span>
            <button type="button" onClick={showMine} className="font-semibold underline-offset-2 hover:underline">
              Ver o meu palpite
            </button>
          </div>
        )}

        {champion && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <p className="inline-flex items-center gap-2 rounded-xl bg-amber-100 px-3 py-2 text-base font-bold text-amber-900 dark:bg-amber-900/40 dark:text-amber-100">
              <Trophy size={18} aria-hidden /> {fromLink ? 'Campeã deste palpite' : 'Sua campeã'}:{' '}
              <Flag emoji={champion.flag} /> {champion.name}
            </p>
            <PalpiteImage bracket={bracket} tables={tables} fromLink={fromLink} />
          </div>
        )}

        {/* ── Etapas ── */}
        <div className="mt-4 flex gap-1 rounded-xl bg-gray-100 p-1 dark:bg-gray-800" role="group" aria-label="Etapa do simulador">
          <button
            type="button"
            aria-pressed={step === 'grupos'}
            onClick={() => goTo('grupos')}
            className={`${STEP_BTN} ${step === 'grupos' ? 'bg-white text-green-800 shadow-sm dark:bg-gray-700 dark:text-green-300' : 'text-gray-600 dark:text-gray-300'}`}
          >
            1. Grupos <span className="font-normal tabular-nums">· {decided}/{GROUP_IDS.length}</span>
          </button>
          <button
            type="button"
            aria-pressed={step === 'mata-mata'}
            onClick={() => goTo('mata-mata')}
            className={`${STEP_BTN} ${step === 'mata-mata' ? 'bg-white text-green-800 shadow-sm dark:bg-gray-700 dark:text-green-300' : 'text-gray-600 dark:text-gray-300'}`}
          >
            2. Mata-mata
          </button>
        </div>
      </div>

      {step === 'grupos' ? (
        <div className="mx-auto mt-4 max-w-6xl px-2 md:px-0">
          <div className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-gray-600 dark:text-gray-300">
            <span className="tabular-nums">
              {predicted} de {GROUP_MATCHES.length} jogos com placar
            </span>
            <nav aria-label="Ir para o grupo" className="flex flex-wrap gap-1">
              {tables.map((t) => (
                <a
                  key={t.group}
                  href={`#sim-grupo-${t.group}`}
                  onClick={(e) => {
                    e.preventDefault();
                    document.getElementById(`sim-grupo-${t.group}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }}
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500 ${
                    t.needsChoice
                      ? 'bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-100'
                      : isDecided(t)
                        ? 'bg-green-600 text-white'
                        : 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-200'
                  }`}
                  aria-label={`Grupo ${t.group}: ${t.needsChoice ? 'desempate pendente' : isDecided(t) ? 'definido' : `${t.played} de 6 jogos`}`}
                >
                  {t.group}
                </a>
              ))}
            </nav>
          </div>

          <details className="mb-4 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-700 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300">
            <summary className="cursor-pointer font-semibold text-gray-900 dark:text-gray-100">Como funciona o desempate</summary>
            <p className="mt-2">
              O regulamento da Copa de 2027 ainda não foi publicado. O simulador usa os critérios da Copa Feminina de
              2023, nesta ordem:
            </p>
            <ol className="mt-1 list-decimal space-y-0.5 pl-5">
              <li>pontos;</li>
              <li>saldo de gols;</li>
              <li>gols marcados;</li>
              <li>pontos nos jogos entre as empatadas;</li>
              <li>saldo nesses jogos;</li>
              <li>gols marcados nesses jogos.</li>
            </ol>
            <p className="mt-1">
              No torneio, depois vêm o fair play (cartões) e o sorteio. Aqui, se o empate persistir, quem decide é você.
              Avançam às oitavas o 1º e o 2º de cada grupo.
            </p>
          </details>

          <div className="grid gap-4 lg:grid-cols-2">
            {tables.map((t) => (
              <GroupSimCard
                key={t.group}
                table={t}
                scores={sim.scores}
                real={real}
                live={live}
                tieChosen={Boolean(sim.ties[t.group])}
                onScore={setScore}
                onOrderMode={(on) => setOrderMode(t.group, on)}
                onMove={(pos, dir) => move(t.group, pos, dir)}
                onTieFirst={(team) => setTie(t.group, putFirstInTie(t, team))}
                onTieReset={() => setTie(t.group, null)}
                onClear={() => clearGroup(t.group)}
              />
            ))}
          </div>

          <div className="mt-6 flex justify-center">
            <button
              type="button"
              onClick={() => goTo('mata-mata')}
              className="inline-flex items-center gap-2 rounded-xl bg-green-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-green-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500 focus-visible:ring-offset-2"
            >
              Ir para o mata-mata <ArrowRight size={16} aria-hidden />
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-4">
          <div className="mx-auto mb-4 flex max-w-6xl flex-wrap items-start justify-between gap-2 px-2 md:px-0">
            {r16Open > 0 ? (
              <div className="min-w-[12rem] flex-1 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-900/30 dark:text-amber-100">
                <p className="font-semibold">
                  Faltam {GROUP_IDS.length - decided} {GROUP_IDS.length - decided === 1 ? 'grupo' : 'grupos'} para
                  fechar as oitavas.
                </p>
                <p className="mt-0.5 text-xs text-amber-800 dark:text-amber-200">
                  Os confrontos já definidos podem receber palpite.{' '}
                  <button type="button" onClick={() => goTo('grupos')} className="inline-flex items-center gap-1 font-semibold underline-offset-2 hover:underline">
                    <ArrowLeft size={12} aria-hidden /> Voltar aos grupos
                  </button>
                </p>
              </div>
            ) : (
              <p className="min-w-[12rem] flex-1 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs text-gray-600 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300">
                Toque numa seleção para dizer quem avança. Resultados reais do mata-mata já vêm marcados; sua escolha
                prevalece.
              </p>
            )}
            <span className="hidden items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400 sm:flex">
              {liveCount > 0 ? (
                <span className="font-semibold text-red-600 dark:text-red-400">{liveCount} ao vivo</span>
              ) : available && lastUpdated ? (
                <>
                  <RefreshCw size={12} aria-hidden />
                  {`Atualizado ${lastUpdated.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`}
                </>
              ) : null}
            </span>
          </div>
          <BracketBoard
            rounds={rounds}
            renderMatch={(match, isFinal) => (
              <MatchCard
                match={match}
                winnerTeam={winners[match.id] ?? null}
                onSelectWinner={(team) => handleSelectWinner(match.id, team)}
                isFinal={isFinal}
              />
            )}
            finalExtra={
              third && (
                <div className="flex flex-col items-center gap-2">
                  <div className="flex flex-col items-center gap-0.5 text-center">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-orange-700 dark:text-orange-300">
                      Disputa do 3º lugar
                    </h3>
                    <p className="text-xs text-gray-500 dark:text-gray-400">Perdedoras das semifinais</p>
                  </div>
                  <MatchCard
                    match={third}
                    winnerTeam={winners['third-1'] ?? null}
                    onSelectWinner={(team) => handleSelectWinner('third-1', team)}
                    isThird
                  />
                </div>
              )
            }
          />
        </div>
      )}

      {confirmClear && (
        <ConfirmModal
          title="Limpar o palpite?"
          message="Apaga os placares, a ordem dos grupos e o mata-mata deste palpite. Os resultados reais continuam."
          confirmLabel="Limpar"
          onConfirm={() => {
            edit(() => EMPTY_SIM);
            setConfirmClear(false);
          }}
          onCancel={() => setConfirmClear(false)}
        />
      )}
    </section>
  );
}
