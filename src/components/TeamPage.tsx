/**
 * Página da seleção (/team/:slug): hero, campanha, jogo em destaque, análise
 * do confronto, estatísticas, elenco ou escalação, jogos e caminho até a final.
 * Os blocos maiores ficam em TeamSquad (elenco), TeamMatches (jogos) e
 * utils/squad (modelo do elenco).
 */

import { useMemo, useState, useEffect } from 'react';
import { useLocation, useParams, Link } from 'react-router-dom';
import { ArrowLeft, RefreshCw, Trophy, Star, ClipboardList } from 'lucide-react';
import { getTeamDetail } from '../data/teams';
import type { Fixture, Formation, GroupId, Player } from '../types';
import { ALL_FORMATIONS } from '../types';
import { getNextTeamMatch, getTeamMatches, parseFixtureDateTime } from '../utils/matchDate';
import { TOURNAMENT, todayBRT } from '../data/tournament';
import { useTeamProfile } from '../hooks/useTeamProfile';
import { useTeamLineup, type LineupStarter } from '../hooks/useTeamLineup';
import { useTeamStats } from '../hooks/useTeamStats';
import { useLiveScores } from '../hooks/useLiveScores';
import { useKnockoutBracket } from '../hooks/useKnockoutBracket';
import { useFavoriteTeam } from '../hooks/useFavoriteTeam';
import { resolvePlayerPhoto } from '../data/playerPhoto';
import { FIXTURES } from '../data/matches';
import { FIXTURE_TO_BRACKET_ID } from '../data/bracket';
import { GROUP_STAGE_END } from '../utils/pathToFinal';
import { darken, GROUP_ORDER, POS_LABEL, fromEspn, fromLocal, fromStarter, type SquadVM } from '../utils/squad';
import FootballPitch, { type PitchPlayer, type StartingEleven } from './FootballPitch';
import PlayerModal from './PlayerModal';
import { MatchupComparison } from './MatchupComparison';
import { CalendarSubscribe } from './CalendarSubscribe';
import { PathToFinal } from './PathToFinal';
import { TeamChances } from './TeamChances';
import { Flag } from './Flag';
import { AvgCard, EspnPlayerModal, MiniStat, SquadCard, Stat } from './TeamSquad';
import { LiveMatchCallout, NextMatchCallout, TeamMatchRow } from './TeamMatches';

/* ── Página ──────────────────────────────────────────────────────────────── */

export function TeamPage() {
  const { slug } = useParams<{ slug: string }>();
  const team = getTeamDetail(slug);
  const matches = slug ? getTeamMatches(slug) : [];
  const nextMatch = slug ? getNextTeamMatch(slug) : null;

  const { info, players, available, loading, lastUpdated } = useTeamProfile(slug);
  const { lineup } = useTeamLineup(slug);
  const { stats, loading: statsLoading } = useTeamStats(slug);
  const { getLive, getEntry } = useLiveScores();
  const { byMatchId: bracketByMatchId } = useKnockoutBracket();
  const { slug: favoriteSlug, setFavorite } = useFavoriteTeam();
  const isFavorite = Boolean(slug) && favoriteSlug === slug;

  // Link com âncora (ex.: "#caminho", vindo do Início): rola até a seção.
  const { hash } = useLocation();
  useEffect(() => {
    if (!hash) return;
    const id = requestAnimationFrame(() => document.getElementById(hash.slice(1))?.scrollIntoView({ block: 'start' }));
    return () => cancelAnimationFrame(id);
  }, [hash, slug]);

  const [selectedLocal, setSelectedLocal] = useState<Player | null>(null);
  const [selectedEspn, setSelectedEspn] = useState<SquadVM | null>(null);
  const [selectedFormation, setSelectedFormation] = useState<Formation>(team?.formation ?? '4-3-3');
  const [matchupOpen, setMatchupOpen] = useState(false);

  // Jogos do mata-mata resolvidos para este time via bracket ESPN.
  const koMatches = useMemo((): Fixture[] => {
    if (!slug) return [];
    const out: Fixture[] = [];
    for (const f of FIXTURES) {
      if (f.phase === 'group') continue;
      const bd = bracketByMatchId[FIXTURE_TO_BRACKET_ID[f.id] ?? ''];
      if (!bd || (bd.slugA !== slug && bd.slugB !== slug)) continue;
      out.push({
        ...f,
        homeSlug: bd.slugA ?? 'tbd',
        homeTeam: bd.teamA?.name ?? f.homeTeam,
        homeFlag: bd.teamA?.flag ?? f.homeFlag,
        awaySlug: bd.slugB ?? 'tbd',
        awayTeam: bd.teamB?.name ?? f.awayTeam,
        awayFlag: bd.teamB?.flag ?? f.awayFlag,
      });
    }
    return out.sort((a, b) => parseFixtureDateTime(a).getTime() - parseFixtureDateTime(b).getTime());
  }, [slug, bracketByMatchId]);

  // Próximo jogo do mata-mata (hoje ou futuro).
  const today = todayBRT();
  const nextKoMatch = koMatches.find((f) => f.date >= today) ?? null;

  const liveMatch = matches.find((m) => getLive(m.id)?.isLive) ?? null;
  // Jogo de mata-mata ao vivo: o useLiveScores não enxerga fixtures com slug
  // placeholder, então o estado ao vivo vem do bracket ESPN.
  const liveKoMatch =
    koMatches.find((f) => bracketByMatchId[FIXTURE_TO_BRACKET_ID[f.id] ?? '']?.isLive) ?? null;
  const featuredMatch = liveMatch ?? liveKoMatch ?? nextMatch ?? nextKoMatch;
  // Para grupos, placar/entrada vêm do scoreboard; para mata-mata, do bracket
  // (mesmo endpoint da ESPN, já no formato LiveScore via `live`).
  const featuredKo = featuredMatch
    ? bracketByMatchId[FIXTURE_TO_BRACKET_ID[featuredMatch.id] ?? '']
    : undefined;
  const featuredLive = (featuredMatch ? getLive(featuredMatch.id) : null) ?? featuredKo?.live ?? null;
  const featuredEntry = (featuredMatch ? getEntry(featuredMatch.id) : null) ?? featuredKo?.live ?? null;

  // Quando a escalação real chega, adota a formação do último jogo (se conhecida).
  const [autoFormation, setAutoFormation] = useState<string | null>(null);
  if (lineup?.formation && autoFormation !== lineup.formation) {
    setAutoFormation(lineup.formation);
    if ((ALL_FORMATIONS as string[]).includes(lineup.formation)) {
      setSelectedFormation(lineup.formation as Formation);
    }
  }

  const usingEspn = available && players.length > 0;
  // Recorde só depois do 1º jogo (antes disso a ESPN devolve tudo zerado).
  const rec = info?.record && info.record.played > 0 ? info.record : null;

  // Elenco unificado (ESPN quando disponível; senão, projetado local).
  const squad = useMemo<SquadVM[]>(() => {
    if (usingEspn) return players.map(fromEspn);
    return (team?.players ?? []).map(fromLocal);
  }, [usingEspn, players, team]);

  // Jogadores do campo + lookup por número (sintético quando sem camisa).
  const { pitchPlayers, byNumber } = useMemo(() => {
    const byNumber = new Map<number, SquadVM>();
    const pitchPlayers: PitchPlayer[] = squad.map((s, i) => {
      const number = s.number ?? 900 + i;
      byNumber.set(number, s);
      return { number, name: s.shortName || s.name, posGroup: s.posGroup, photo: s.photo };
    });
    return { pitchPlayers, byNumber };
  }, [squad]);

  // Escalação REAL (XI do último jogo) montada para a formação selecionada:
  // jogadores ordenados por linha (vertical) e lado (horizontal). null → heurística.
  const realLineup = useMemo<{ eleven: StartingEleven; byNumber: Map<number, SquadVM> } | null>(() => {
    if (!lineup) return null;
    const gk = lineup.starters.find((s) => s.posGroup === 'GK');
    const outfield = lineup.starters
      .filter((s) => s.posGroup !== 'GK')
      .slice()
      .sort((a, b) => a.vertical - b.vertical || a.horizontal - b.horizontal);
    const counts = selectedFormation.split('-').map(Number);
    const sum = counts.reduce((a, b) => a + b, 0);
    if (!gk || outfield.length !== sum) return null;

    const byNumber = new Map<number, SquadVM>();
    const squadById = new Map(squad.map((s) => [s.espn?.id, s] as const));
    let synthetic = 900;
    const toPP = (s: LineupStarter): PitchPlayer => {
      const number = s.number ?? synthetic++;
      byNumber.set(number, (s.id && squadById.get(s.id)) || fromStarter(s));
      return { number, name: s.shortName || s.name, posGroup: s.posGroup, photo: resolvePlayerPhoto({ id: s.id, name: s.name, espnPhoto: s.photo }) };
    };

    const goalkeeper = toPP(gk);
    const lines: PitchPlayer[][] = [];
    let idx = 0;
    for (const c of counts) {
      const lineStarters = outfield.slice(idx, idx + c).slice().sort((a, b) => a.horizontal - b.horizontal);
      lines.push(lineStarters.map(toPP));
      idx += c;
    }
    return { eleven: { goalkeeper, lines }, byNumber };
  }, [lineup, selectedFormation, squad]);

  const grouped = useMemo(
    () => GROUP_ORDER.map((g) => ({ g, label: POS_LABEL[g], items: squad.filter((s) => s.posGroup === g) }))
      .filter((x) => x.items.length > 0),
    [squad],
  );

  if (!team) {
    return (
      <div className="p-8 text-center">
        <p className="text-lg text-gray-500">Seleção não encontrada.</p>
        <Link to="/grupos" className="mt-4 inline-block text-sm font-medium text-green-600 hover:underline">
          ← Voltar para os grupos
        </Link>
      </div>
    );
  }

  const colorHex = info?.color ? `#${info.color}` : null;
  const heroBg = colorHex
    ? `linear-gradient(135deg, ${colorHex} 0%, ${darken(colorHex, 0.5)} 100%)`
    : 'linear-gradient(135deg, #15803d 0%, #14532d 100%)';

  function openPlayer(vm: SquadVM) {
    if (vm.source === 'local' && vm.localPlayer) setSelectedLocal(vm.localPlayer);
    else setSelectedEspn(vm);
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
      {/* back */}
      <Link to="/grupos" className="mb-3 inline-flex items-center gap-1 text-sm text-green-600 hover:underline">
        <ArrowLeft size={15} /> Voltar para os grupos
      </Link>

      {/* ── HERO ── */}
      <header className="relative overflow-hidden rounded-2xl p-5 text-white shadow-lg sm:p-6" style={{ background: heroBg }}>
        {info?.logo && (
          <img src={info.logo} alt="" className="pointer-events-none absolute -right-6 -top-6 h-40 w-40 opacity-10" />
        )}
        <div className="relative flex items-start gap-4">
          <Flag emoji={team.team.flag} className="text-5xl drop-shadow sm:text-6xl" />
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-black leading-tight sm:text-3xl">{team.team.name}</h1>
            <p className="mt-1 text-sm text-white/80">
              {[`Grupo ${team.groupId}`, team.confederation, team.coach && `Téc. ${team.coach}`]
                .filter(Boolean)
                .join(' · ')}
            </p>
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setFavorite(isFavorite ? null : slug!)}
                aria-pressed={isFavorite}
                title={isFavorite ? 'Deixar de ser sua seleção' : 'Escolher como sua seleção: aparece primeiro no Início e em destaque nos grupos e jogos'}
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                  isFavorite ? 'bg-amber-300 text-amber-950 hover:bg-amber-200' : 'bg-white/20 text-white ring-1 ring-white/40 hover:bg-white/30'
                }`}
              >
                <Star size={12} className={isFavorite ? 'fill-amber-950' : ''} aria-hidden />
                {isFavorite ? 'Sua seleção' : 'Favoritar'}
              </button>
              {info?.standingSummary && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-xs font-semibold backdrop-blur">
                  <Trophy size={12} /> {info.standingSummary}
                </span>
              )}
              {team.team.isHost && (
                <span className="rounded-full bg-yellow-300/90 px-2.5 py-1 text-xs font-bold text-yellow-900">
                  País-sede
                </span>
              )}
              {lastUpdated && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-black/20 px-2.5 py-1 text-xs font-medium">
                  <RefreshCw size={11} aria-hidden />
                  Dados das {lastUpdated.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                </span>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* ── RECORDE NO TORNEIO ── */}
      {rec ? (
        <div className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-8">
          <Stat label="J" value={rec.played} />
          <Stat label="V" value={rec.wins} accent="text-green-600 dark:text-green-400" />
          <Stat label="E" value={rec.draws} />
          <Stat label="D" value={rec.losses} accent="text-red-600 dark:text-red-400" />
          <Stat label="GP" value={rec.goalsFor} />
          <Stat label="GC" value={rec.goalsAgainst} />
          <Stat label="SG" value={rec.goalDiff > 0 ? `+${rec.goalDiff}` : rec.goalDiff} accent={rec.goalDiff >= 0 ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'} />
          <Stat label="Pts" value={rec.points} accent="text-gray-900 dark:text-gray-100" />
        </div>
      ) : loading && !info ? (
        <div className="mt-4 grid grid-cols-4 gap-2 sm:grid-cols-8">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-[58px] animate-pulse rounded-xl bg-gray-100 dark:bg-gray-800" />
          ))}
        </div>
      ) : null}

      {/* ── JOGO EM DESTAQUE (ao vivo ou próximo) ── */}
      {featuredMatch && (
        <div className="mt-4">
          {featuredLive?.isLive ? (
            <LiveMatchCallout
              fixture={featuredMatch}
              teamSlug={slug!}
              teamFlag={team.team.flag}
              live={featuredLive}
            />
          ) : (
            <NextMatchCallout fixture={featuredMatch} teamSlug={slug!} teamFlag={team.team.flag} />
          )}
          {featuredMatch.homeSlug !== 'tbd' && featuredMatch.awaySlug !== 'tbd' && (
            <MatchupComparison
              fixture={featuredMatch}
              teamSlug={slug!}
              teamName={team.team.name}
              teamFlag={team.team.flag}
              teamColor={info?.color ?? null}
              ourRecord={rec}
              ourStats={stats}
              liveEntry={featuredEntry}
              isLive={Boolean(featuredLive?.isLive)}
              expanded={matchupOpen}
              onToggle={() => setMatchupOpen((v) => !v)}
            />
          )}
        </div>
      )}

      {/* ── CONVOCAÇÃO PENDENTE (sem elenco local nem da ESPN para este torneio) ── */}
      {squad.length === 0 && !realLineup && (
        <section className="mt-6 rounded-2xl border border-dashed border-gray-300 bg-white p-6 text-center dark:border-gray-600 dark:bg-gray-800">
          <ClipboardList size={28} className="mx-auto text-gray-400 dark:text-gray-500" aria-hidden />
          <h2 className="mt-2 text-base font-bold text-gray-800 dark:text-gray-200">Convocação ainda não divulgada</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-gray-500 dark:text-gray-400">
            O elenco e a escalação de {team.team.name} aparecem aqui quando a lista para a
            {' '}{TOURNAMENT.name} for anunciada, perto do torneio.
          </p>
        </section>
      )}

      {/* ── FORMAÇÃO ── */}
      {(squad.length > 0 || realLineup) && (
      <section className="mt-6 rounded-2xl bg-gray-50 p-4 dark:bg-[#121728] sm:p-6">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <label htmlFor="formation-select" className="text-sm font-semibold text-gray-700 dark:text-gray-300">
              {realLineup ? 'Escalação titular' : 'Escalação projetada'}
            </label>
            {realLineup && (
              <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-green-100 px-2 py-0.5 text-xs font-bold text-green-700 dark:bg-green-900/40 dark:text-green-300">
                do último jogo
              </span>
            )}
          </div>
          <select
            id="formation-select"
            value={selectedFormation}
            onChange={(e) => setSelectedFormation(e.target.value as Formation)}
            className="rounded-lg border border-gray-300 bg-white px-2 py-1 text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-green-500 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-100"
          >
            {ALL_FORMATIONS.map((f) => (
              <option key={f} value={f}>
                {f}{f === lineup?.formation ? ' • real' : f === team.formation ? ' ✦' : ''}
              </option>
            ))}
          </select>
        </div>
        <FootballPitch
          players={realLineup ? undefined : pitchPlayers}
          lineup={realLineup?.eleven ?? null}
          formation={selectedFormation}
          teamName={team.team.name}
          teamColor={info?.color}
          teamAltColor={info?.altColor}
          onPlayerClick={(pp) => {
            const map = realLineup?.byNumber ?? byNumber;
            const vm = map.get(pp.number);
            if (vm) openPlayer(vm);
          }}
        />
        <p className="mt-2 text-center text-xs text-gray-500 dark:text-zinc-500">
          {realLineup
            ? `Titulares do último jogo${lineup?.opponentCode ? ` · vs ${lineup.opponentCode}` : ''} · arraste para reposicionar`
            : 'Toque numa jogadora para ver detalhes · arraste para reposicionar'}
        </p>
      </section>
      )}

      {/* ── ESTATÍSTICAS ── */}
      {stats ? (
        <section className="mt-8">
          <h2 className="mb-3 flex items-center gap-2 text-lg font-bold text-gray-800 dark:text-gray-200">
            Estatísticas no torneio
            <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-semibold text-gray-500 dark:bg-gray-700 dark:text-gray-400">
              {stats.games} {stats.games === 1 ? 'jogo' : 'jogos'}
            </span>
            <span className="text-xs font-normal text-gray-500 dark:text-gray-400">· médias por jogo</span>
          </h2>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <AvgCard label="Posse de bola" value={stats.possession.toFixed(1)} suffix="%" color={colorHex ?? undefined} />
            <AvgCard label="Finalizações" value={stats.shots.toFixed(1)} color={colorHex ?? undefined} />
            <AvgCard label="Precisão de passe" value={stats.passAccuracy.toFixed(0)} suffix="%" color={colorHex ?? undefined} />
            <AvgCard label="Desarmes" value={stats.tacklesPerGame.toFixed(1)} color={colorHex ?? undefined} />
          </div>

          {/* extras / disciplina */}
          <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
            <MiniStat label="Passes/jogo" value={Math.round(stats.passesPerGame).toString()} />
            <MiniStat label="Interceptações" value={stats.interceptionsPerGame.toFixed(1)} />
            <MiniStat label="Defesas" value={stats.savesPerGame.toFixed(1)} />
            <MiniStat label="Impedimentos" value={stats.offsidesPerGame.toFixed(1)} />
            <MiniStat label="Amarelos" value={stats.yellow.toString()} />
            <MiniStat label="Vermelhos" value={stats.red.toString()} />
          </div>
        </section>
      ) : statsLoading ? (
        <section className="mt-8">
          <div className="h-5 w-32 animate-pulse rounded bg-gray-100 dark:bg-gray-800" />
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-[68px] animate-pulse rounded-xl bg-gray-100 dark:bg-gray-800" />
            ))}
          </div>
        </section>
      ) : null}

      {/* ── ELENCO ── */}
      {squad.length > 0 && (
      <section className="mt-8">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-bold text-gray-800 dark:text-gray-200">
            Elenco
            <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-semibold text-gray-500 dark:bg-gray-700 dark:text-gray-400">
              {squad.length}
            </span>
          </h2>
          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
            usingEspn
              ? 'bg-green-50 text-green-700 dark:bg-green-900/20 dark:text-green-400'
              : 'bg-amber-50 text-amber-700 dark:bg-amber-900/20 dark:text-amber-400'
          }`}>
            {usingEspn ? 'Fonte: ESPN' : 'Lista da convocação'}
          </span>
        </div>

        <div className="space-y-5">
          {grouped.map(({ g, label, items }) => (
            <div key={g}>
              <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-gray-500 dark:text-gray-400">
                {label} <span className="text-gray-300 dark:text-gray-600">· {items.length}</span>
              </h3>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((p) => (
                  <SquadCard key={p.key} p={p} color={colorHex} onClick={() => openPlayer(p)} />
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
      )}

      {/* ── JOGOS ── */}
      <section className="mt-8 space-y-6">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-gray-800 dark:text-gray-200">Jogos</h2>
          <CalendarSubscribe slug={slug!} teamName={team.team.name} fixtures={[...matches, ...koMatches]} />
        </div>

        {/* Eliminatórias */}
        {koMatches.length > 0 && (
          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
              Eliminatórias
            </h3>
            <div className="space-y-2">
              {koMatches.map((g) => {
                const bd = bracketByMatchId[FIXTURE_TO_BRACKET_ID[g.id] ?? ''];
                const isHome = g.homeSlug === slug;
                const started = bd?.state === 'post' || bd?.state === 'in';
                return (
                  <TeamMatchRow
                    key={g.id}
                    g={g}
                    teamSlug={slug!}
                    myScore={started ? (isHome ? bd?.scoreA : bd?.scoreB) ?? null : null}
                    oppScore={started ? (isHome ? bd?.scoreB : bd?.scoreA) ?? null : null}
                    clock={bd?.state === 'in' ? bd.clock : null}
                  />
                );
              })}
            </div>
          </div>
        )}

        {/* Fase de Grupos */}
        {matches.length > 0 && (
          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
              Fase de Grupos
            </h3>
            <div className="space-y-2">
              {matches.map((g) => {
                const live = getLive(g.id);
                const isHome = g.homeSlug === slug;
                const hs = live?.home ?? g.homeScore ?? null;
                const as = live?.away ?? g.awayScore ?? null;
                return (
                  <TeamMatchRow
                    key={g.id}
                    g={g}
                    teamSlug={slug!}
                    myScore={isHome ? hs : as}
                    oppScore={isHome ? as : hs}
                    clock={live?.isLive ? live.clock ?? 'ao vivo' : null}
                  />
                );
              })}
            </div>
          </div>
        )}
      </section>

      <TeamChances name={team.team.name} />

      {/* ── CAMINHO ATÉ A FINAL (até o fim da fase de grupos) ── */}
      {koMatches.length === 0 && today <= GROUP_STAGE_END && (
        <section className="mt-8" aria-labelledby="caminho">
          <h2 id="caminho" className="scroll-mt-20 text-lg font-bold text-gray-800 dark:text-gray-200">Caminho até a final</h2>
          <p className="mb-3 mt-1 text-sm text-gray-500 dark:text-gray-400">
            Datas e sedes do mata-mata pelo chaveamento oficial, conforme a posição no grupo.
          </p>
          <PathToFinal group={team.groupId as GroupId} />
        </section>
      )}

      {/* nota */}
      <p className="mt-6 text-center text-xs text-gray-500 dark:text-gray-400">
        {usingEspn
          ? `Elenco e estatísticas ao vivo via ESPN · escalação no campo é ${realLineup ? 'a titular do último jogo' : 'projetada por elenco'} · jogos: calendário oficial FIFA.`
          : 'Jogos: calendário oficial FIFA, em horário de Brasília · elenco e estatísticas via ESPN quando disponíveis.'}
      </p>

      {/* modais */}
      {selectedLocal && (
        <PlayerModal
          player={selectedLocal}
          teamSlug={team.slug}
          teamFlag={team.team.flag}
          onClose={() => setSelectedLocal(null)}
        />
      )}
      {selectedEspn && (
        <EspnPlayerModal
          p={selectedEspn}
          teamFlag={team.team.flag}
          color={colorHex}
          onClose={() => setSelectedEspn(null)}
        />
      )}
    </div>
  );
}
