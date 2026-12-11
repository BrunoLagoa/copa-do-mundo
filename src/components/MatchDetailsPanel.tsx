/**
 * Painel de detalhes de um jogo (ao vivo ou encerrado).
 *
 * Junta o que a ESPN entrega de graça:
 *   - linha do tempo de gols/cartões (endpoint summary, via useMatchDetails);
 *   - estatísticas comparativas (posse, finalizações, escanteios, faltas);
 *   - forma recente dos dois times;
 *   - estádio/cidade e emissoras;
 *   - link "Ver no ESPN".
 *
 * Só é montado quando o usuário expande o card, então o fetch extra (summary)
 * acontece sob demanda — nunca em massa.
 */

import { useState, type ReactNode } from 'react';
import { Calendar, ExternalLink, Flag, MapPin, Tv, Users } from 'lucide-react';
import type { LiveScore, TeamStats } from '../hooks/useLiveScores';
import {
  useMatchDetails,
  type GameInfo,
  type GroupStandings,
  type MatchLeader,
  type TeamStatRow,
} from '../hooks/useMatchDetails';
import { longDate } from '../utils/dates';
import { clockToMinute, GOAL_KINDS } from '../utils/matchEvents';
import { ShotMap } from './ShotMap';
import { MatchMomentum, type MomentumMarker } from './MatchMomentum';
import { Timeline } from './MatchTimeline';
import { Commentary, HeadToHead, LastFive, Lineups, News, Videos } from './MatchExtras';
import { Flag as TeamFlag } from './Flag';

/** Local e horário vindos do nosso fixture (pt-BR), p/ "Informações do jogo". */
export interface MatchInfoData {
  venue: string;
  city: string;
  country: string;
  date: string; // "2027-06-24"
  time: string | null; // "14:00" (BRT) — null enquanto a FIFA não divulgar
}

// ─── Forma recente: "DWDDW" → bolinhas coloridas ─────────────────────────────

function FormDots({ form }: { form: string | null }) {
  if (!form) return null;
  const color = (c: string) =>
    c === 'W' ? 'bg-green-500' : c === 'L' ? 'bg-red-500' : 'bg-gray-400 dark:bg-gray-500';
  const label = (c: string) => (c === 'W' ? 'Vitória' : c === 'L' ? 'Derrota' : 'Empate');
  // A ESPN manda W/D/L; o leitor de tela recebe os resultados por extenso.
  return (
    <div className="flex items-center gap-0.5" role="img" aria-label={`Forma recente: ${form.split('').map(label).join(', ').toLowerCase()}`}>
      {form.split('').map((c, i) => (
        <span key={i} className={`h-1.5 w-1.5 rounded-full ${color(c)}`} title={label(c)} />
      ))}
    </div>
  );
}

// ─── Barra comparativa de uma estatística ────────────────────────────────────

function StatBar({ label, home, away, suffix = '' }: { label: string; home: number | null; away: number | null; suffix?: string }) {
  if (home === null && away === null) return null;
  const h = home ?? 0;
  const a = away ?? 0;
  const total = h + a;
  const homePct = total > 0 ? (h / total) * 100 : 50;
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs font-semibold tabular-nums text-gray-700 dark:text-gray-200">
        <span>{home ?? '–'}{suffix}</span>
        <span className="text-xs font-medium uppercase tracking-wider text-gray-500 dark:text-gray-400">{label}</span>
        <span>{away ?? '–'}{suffix}</span>
      </div>
      <div className="flex h-1.5 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-700">
        <div className="bg-green-500" style={{ width: `${homePct}%` }} />
        <div className="bg-blue-500" style={{ width: `${100 - homePct}%` }} />
      </div>
    </div>
  );
}

function StatsBlock({ home, away }: { home: TeamStats; away: TeamStats }) {
  const hasAny =
    [home, away].some((s) => s.possession ?? s.shots ?? s.shotsOnTarget ?? s.corners ?? s.fouls);
  if (!hasAny) return null;
  return (
    <div className="space-y-2">
      <StatBar label="Posse" home={home.possession} away={away.possession} suffix="%" />
      <StatBar label="Finalizações" home={home.shots} away={away.shots} />
      <StatBar label="No gol" home={home.shotsOnTarget} away={away.shotsOnTarget} />
      <StatBar label="Escanteios" home={home.corners} away={away.corners} />
      <StatBar label="Faltas" home={home.fouls} away={away.fouls} />
    </div>
  );
}

/** Estatísticas completas do boxscore (12 itens), com "ver mais". */
function DetailedStats({ rows }: { rows: TeamStatRow[] }) {
  const [expanded, setExpanded] = useState(false);
  const COLLAPSED = 6;
  const shown = expanded ? rows : rows.slice(0, COLLAPSED);
  return (
    <div className="space-y-2">
      {shown.map((r) => (
        <StatBar key={r.label} label={r.label} home={r.home} away={r.away} suffix={r.suffix} />
      ))}
      {rows.length > COLLAPSED && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="w-full text-center text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
        >
          {expanded ? 'Ver menos' : `Ver todas (${rows.length})`}
        </button>
      )}
    </div>
  );
}

// ─── Destaques individuais da partida ────────────────────────────────────────

function MatchLeaders({ leaders }: { leaders: MatchLeader[] }) {
  if (leaders.length === 0) return null;
  const valueColor = (side: MatchLeader['side']) =>
    side === 'home'
      ? 'text-green-600 dark:text-green-400'
      : side === 'away'
        ? 'text-blue-600 dark:text-blue-400'
        : 'text-gray-700 dark:text-gray-200';
  return (
    <div className="grid grid-cols-2 gap-1.5">
      {leaders.map((l, i) => (
        <div
          key={i}
          className="rounded-lg border border-gray-100 bg-white px-2.5 py-1.5 dark:border-gray-700 dark:bg-gray-800"
        >
          <p className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">{l.category}</p>
          <div className="mt-0.5 flex items-baseline justify-between gap-1">
            <span className="truncate text-xs font-semibold text-gray-800 dark:text-gray-100">{l.player}</span>
            <span className={`shrink-0 text-sm font-bold tabular-nums ${valueColor(l.side)}`}>{l.value}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

// ─── Informações do jogo ──────────────────────────────────────────────────────

/** "2027-06-24" + "14:00" → "14:00 · 24 de junho de 2027" (sem horário: "… · horário a definir"). */
function formatKickoff(date: string, time: string | null): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const day = longDate(date);
  return time ? `${time} · ${day}` : `${day} · horário a definir`;
}

function InfoRow({ icon, title, sub }: { icon: ReactNode; title: string; sub?: string | null }) {
  return (
    <div className="flex items-start gap-2">
      <span className="mt-0.5 shrink-0 text-gray-500 dark:text-gray-400">{icon}</span>
      <div className="min-w-0">
        <p className="text-xs font-semibold text-gray-800 dark:text-gray-100">{title}</p>
        {sub && <p className="truncate text-xs text-gray-500 dark:text-gray-400">{sub}</p>}
      </div>
    </div>
  );
}

function MatchInfo({ info, venue, gameInfo }: { info?: MatchInfoData; venue: LiveScore['venue']; gameInfo: GameInfo }) {
  const kickoff = info ? formatKickoff(info.date, info.time) : null;
  const stadium = info?.venue || venue?.name || null;
  const place = (info ? [info.city, info.country] : [venue?.city, venue?.country]).filter(Boolean).join(', ');
  if (!kickoff && !stadium && gameInfo.attendance == null && !gameInfo.referee) return null;
  return (
    <div className="space-y-2.5">
      {kickoff && <InfoRow icon={<Calendar size={13} />} title={kickoff} />}
      {stadium && <InfoRow icon={<MapPin size={13} />} title={stadium} sub={place || null} />}
      {gameInfo.attendance != null && (
        <InfoRow icon={<Users size={13} />} title={`Público: ${gameInfo.attendance.toLocaleString('pt-BR')}`} />
      )}
      {gameInfo.referee && <InfoRow icon={<Flag size={13} />} title="Arbitragem" sub={`Árbitro: ${gameInfo.referee}`} />}
    </div>
  );
}

// ─── Classificação do grupo ────────────────────────────────────────────────────

function GroupStandingsTable({ standings }: { standings: GroupStandings }) {
  const gd = (v: number) => (v > 0 ? `+${v}` : String(v));
  const th = 'px-0.5 text-center font-semibold';
  const td = 'px-0.5 text-center tabular-nums';
  return (
    <div className="space-y-1.5">
      <table className="w-full text-xs">
        <thead>
          <tr className="text-gray-500 dark:text-gray-400">
            <th className="py-0.5 text-left font-semibold">TIME</th>
            <th className={th}>J</th>
            <th className={th}>V</th>
            <th className={th}>E</th>
            <th className={th}>D</th>
            <th className={th}>SG</th>
            <th className={th}>PTS</th>
          </tr>
        </thead>
        <tbody>
          {standings.rows.map((r, i) => (
            <tr
              key={i}
              className={`border-t border-gray-100 dark:border-gray-700 ${
                r.current ? 'font-bold text-gray-900 dark:text-gray-50' : 'text-gray-600 dark:text-gray-300'
              }`}
            >
              <td className="py-1 pr-1">
                <span className="flex items-center gap-1">
                  {r.flag && <TeamFlag emoji={r.flag} className="shrink-0" />}
                  <span className="truncate" title={r.name}>{r.name}</span>
                </span>
              </td>
              <td className={td}>{r.played}</td>
              <td className={td}>{r.wins}</td>
              <td className={td}>{r.draws}</td>
              <td className={td}>{r.losses}</td>
              <td className={td}>{gd(r.goalDiff)}</td>
              <td className={`${td} font-bold`}>{r.points}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {standings.fullViewLink && (
        <a
          href={standings.fullViewLink}
          target="_blank"
          rel="noopener noreferrer"
          className="block text-center text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
        >
          Tabela Completa
        </a>
      )}
    </div>
  );
}

// ─── Painel ──────────────────────────────────────────────────────────────────

function Divider({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">{label}</span>
      <span className="h-px flex-1 bg-gray-200 dark:bg-gray-700" />
    </div>
  );
}

export function MatchDetailsPanel({ live, homeName, awayName, info }: { live: LiveScore; homeName: string; awayName: string; info?: MatchInfoData }) {
  const details = useMatchDetails(
    live.espnEventId,
    live.homeBrand?.id ?? null,
    live.awayBrand?.id ?? null,
    { enabled: true, live: live.isLive },
  );

  const hasForm = Boolean(live.homeForm || live.awayForm);
  const espnUrl = live.espnEventId
    ? `https://www.espn.com/soccer/match/_/gameId/${live.espnEventId}`
    : null;

  // Gols e substituições posicionados na linha do tempo do momentum.
  const momentumMarkers: MomentumMarker[] = details.timeline
    .filter((e) => GOAL_KINDS.includes(e.kind) || e.kind === 'sub')
    .map((e) => ({
      minute: clockToMinute(e.clock),
      side: e.side,
      kind: GOAL_KINDS.includes(e.kind) ? ('goal' as const) : ('sub' as const),
    }))
    .filter((m) => m.minute > 0);

  return (
    <div className="space-y-3 border-t border-gray-100 dark:border-gray-700 bg-gray-50 px-4 py-3 dark:bg-gray-800/60">
      {/* Forma recente */}
      {hasForm && (
        <div className="flex items-center justify-between">
          <FormDots form={live.homeForm} />
          <span className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">Forma</span>
          <FormDots form={live.awayForm} />
        </div>
      )}

      {/* Informações do jogo */}
      {(info || live.venue?.name || details.gameInfo.attendance != null || details.gameInfo.referee) && (
        <>
          <Divider label="Informações do jogo" />
          <MatchInfo info={info} venue={live.venue} gameInfo={details.gameInfo} />
        </>
      )}

      {/* Linha do tempo */}
      {(details.timeline.length > 0 || details.loading) && (
        <>
          <Divider label="Lances" />
          <Timeline events={details.timeline} loading={details.loading} homeName={homeName} awayName={awayName} videos={details.videos} />
        </>
      )}

      {/* Cronologia e dinâmica (momentum) */}
      {details.momentum.bars.length > 0 && (
        <>
          <Divider label="Cronologia e dinâmica do jogo" />
          <MatchMomentum
            bars={details.momentum.bars}
            maxMinute={details.momentum.maxMinute}
            halftime={details.momentum.halftime}
            markers={momentumMarkers}
            homeName={homeName}
            awayName={awayName}
            homeColor={live.homeBrand?.color ?? null}
            awayColor={live.awayBrand?.color ?? null}
          />
        </>
      )}

      {/* Destaques individuais da partida */}
      {details.leaders.length > 0 && (
        <>
          <Divider label="Destaques da partida" />
          <MatchLeaders leaders={details.leaders} />
        </>
      )}

      {/* Mapa de chutes */}
      {details.shots.length > 0 && (
        <>
          <Divider label="Mapa de chutes" />
          <ShotMap
            shots={details.shots}
            homeName={homeName}
            awayName={awayName}
            homeColor={live.homeBrand?.color ?? null}
            awayColor={live.awayBrand?.color ?? null}
            homeAltColor={live.homeBrand?.altColor ?? null}
            awayAltColor={live.awayBrand?.altColor ?? null}
          />
        </>
      )}

      {/* Narração minuto a minuto */}
      {details.commentary.length > 0 && (
        <>
          <Divider label="Narração" />
          <Commentary items={details.commentary} />
        </>
      )}

      {/* Estatísticas — detalhadas (boxscore) quando disponíveis, senão o resumo ao vivo */}
      {details.boxStats.length > 0 ? (
        <>
          <Divider label="Estatísticas" />
          <DetailedStats rows={details.boxStats} />
        </>
      ) : live.stats && [live.stats.home, live.stats.away].some((t) => Object.values(t).some((v) => v != null)) ? (
        // Antes do jogo a ESPN manda as estatísticas vazias: sem números, sem seção.
        <>
          <Divider label="Estatísticas" />
          <StatsBlock home={live.stats.home} away={live.stats.away} />
        </>
      ) : null}

      {/* Classificação do grupo */}
      {details.standings && details.standings.rows.length > 0 && (
        <>
          <Divider label="Classificação do grupo" />
          <GroupStandingsTable standings={details.standings} />
        </>
      )}

      {/* Escalações */}
      {(details.lineups.home || details.lineups.away) && (
        <>
          <Divider label="Escalações" />
          <Lineups
            home={details.lineups.home}
            away={details.lineups.away}
            homeName={homeName}
            awayName={awayName}
          />
        </>
      )}

      {/* Últimos 5 jogos */}
      {(details.lastFive.home.length > 0 || details.lastFive.away.length > 0) && (
        <>
          <Divider label="Últimos 5 jogos" />
          <LastFive
            home={details.lastFive.home}
            away={details.lastFive.away}
            homeName={homeName}
            awayName={awayName}
          />
        </>
      )}

      {/* Confronto direto */}
      {details.headToHead.length > 0 && (
        <>
          <Divider label="Confronto direto" />
          <HeadToHead games={details.headToHead} />
        </>
      )}

      {/* Destaques (vídeos) */}
      {details.videos.length > 0 && (
        <>
          <Divider label="Destaques" />
          <Videos items={details.videos} />
        </>
      )}

      {/* Notícias */}
      {details.news.length > 0 && (
        <>
          <Divider label="Notícias" />
          <News items={details.news} />
        </>
      )}

      {/* Emissoras + link */}
      <div className="space-y-1 pt-1">
        {live.broadcasts.length > 0 && (
          <p className="flex items-center gap-1.5 text-xs text-gray-500 dark:text-gray-400">
            <Tv size={10} className="shrink-0" />
            <span className="truncate">{live.broadcasts.join(' · ')}</span>
          </p>
        )}
        {espnUrl && (
          <a
            href={espnUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline dark:text-blue-400"
          >
            <ExternalLink size={10} />
            Ver no ESPN
          </a>
        )}
      </div>
    </div>
  );
}
