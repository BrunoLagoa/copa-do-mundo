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
import { ArrowDown, ArrowUp, Calendar, ExternalLink, Flag, MapPin, Newspaper, Play, PlayCircle, Tv, Users } from 'lucide-react';
import { ShotMap } from './ShotMap';
import { MatchMomentum, type MomentumMarker } from './MatchMomentum';
import type { LiveScore, TeamStats } from '../hooks/useLiveScores';
import { TOURNAMENT } from '../data/tournament';
import {
  useMatchDetails,
  type CommentaryItem,
  type GameInfo,
  type GroupStandings,
  type MatchLeader,
  type NewsItem,
  type PastGame,
  type TeamLineup,
  type TeamStatRow,
  type TimelineEvent,
  type VideoItem,
} from '../hooks/useMatchDetails';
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

/** "45'+2'" → 45 (minuto inteiro p/ posicionar marcadores no momentum). */
function clockToMinute(clock: string): number {
  const m = /(\d+)/.exec(clock || '');
  return m ? parseInt(m[1], 10) : 0;
}

// ─── Linha do tempo de gols/cartões ──────────────────────────────────────────

const KIND_ICON: Record<TimelineEvent['kind'], string> = {
  goal: '⚽',
  'own-goal': '⚽',
  penalty: '🎯',
  yellow: '🟨',
  red: '🟥',
  sub: '🔁',
};

const GOAL_KINDS: TimelineEvent['kind'][] = ['goal', 'own-goal', 'penalty'];

/** Torneio: descarta confrontos históricos entre as mesmas seleções. */
const TOURNAMENT_NAME = TOURNAMENT.name;

/**
 * Monta a busca do replay do gol no YouTube. A ESPN não entrega o vídeo de cada
 * gol pela API, então abrimos uma busca já pronta em vez de um link direto —
 * cobre todo gol, sem custo nem backend.
 *
 * Precisão: além de "time x time autor", incluímos o minuto (desambigua vários
 * gols do mesmo jogador), o tipo (pênalti/contra) e o nome do torneio (descarta
 * jogos antigos entre as mesmas seleções).
 *
 * Nada de filtro `&sp=...` aqui: o token de "ordenar por data de upload"
 * (`CAI%3D`) é re-serializado pela SPA do YouTube ao abrir o link, virando o
 * token inválido `CAI%253D` (o `%` do `%3D` é encodado de novo). Resultado: a
 * página abre em "Nenhum resultado encontrado" e só volta ao normal ao reenviar
 * a busca na lupa. Além disso o YouTube descontinuou esse filtro em fev/2026.
 * A ordem por relevância já traz o clipe recém-postado no topo.
 */
function youtubeGoalSearch(
  ev: TimelineEvent,
  homeName: string,
  awayName: string,
): string {
  const minute = ev.clock.replace(/[^0-9+]/g, ''); // "90'+2'" → "90+2"
  const tipo = ev.kind === 'penalty' ? 'pênalti' : ev.kind === 'own-goal' ? 'gol contra' : 'gol';
  const q = [
    `${homeName} x ${awayName}`,
    ev.player ?? '',
    tipo,
    minute ? `${minute}'` : '',
    TOURNAMENT_NAME,
  ]
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;
}

function TimelineRow({ ev, homeName, awayName, clip }: { ev: TimelineEvent; homeName: string; awayName: string; clip: VideoItem | null }) {
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false); // clip da ESPN não tocou (ex.: região)
  const isHome = ev.side === 'home';
  const isAway = ev.side === 'away';
  const tag = ev.kind === 'own-goal' ? ' (contra)' : ev.kind === 'penalty' ? ' (pênalti)' : '';
  const isGoal = GOAL_KINDS.includes(ev.kind);
  // Tem o vídeo do gol da própria ESPN (mp4 público) → toca inline. Senão, cai
  // na busca pronta do YouTube (cobre todo gol, mesmo sem clip da ESPN).
  const hasEspn = Boolean(clip?.mp4) && !failed;

  const goalAction = isGoal && (
    hasEspn ? (
      <button
        type="button"
        title="Ver o gol (vídeo da ESPN)"
        onClick={(e) => { e.stopPropagation(); setOpen((o) => !o); }}
        className="inline-flex shrink-0 items-center gap-0.5 rounded bg-green-50 px-1 py-0.5 text-xs font-bold text-green-700 hover:bg-green-100 dark:bg-green-900/30 dark:text-green-400 dark:hover:bg-green-900/50"
      >
        <Play size={9} className="fill-current" />
        gol
      </button>
    ) : (
      <a
        href={youtubeGoalSearch(ev, homeName, awayName)}
        target="_blank"
        rel="noopener noreferrer"
        title="Procurar o replay deste gol no YouTube"
        onClick={(e) => e.stopPropagation()}
        className="inline-flex shrink-0 items-center gap-0.5 rounded bg-red-50 px-1 py-0.5 text-xs font-bold text-red-600 hover:bg-red-100 dark:bg-red-900/30 dark:text-red-400 dark:hover:bg-red-900/50"
      >
        <Play size={9} className="fill-current" />
        replay
      </a>
    )
  );

  const body = (
    <span className="inline-flex min-w-0 items-center gap-1 text-xs text-gray-700 dark:text-gray-200">
      <span>{KIND_ICON[ev.kind]}</span>
      <span className="font-semibold tabular-nums text-gray-500 dark:text-gray-400">{ev.clock}</span>
      <span className="truncate">{ev.player ?? ev.text}{tag}</span>
      {goalAction}
    </span>
  );

  return (
    <div className="space-y-1">
      <div className={`flex ${isHome ? 'justify-start' : isAway ? 'justify-end' : 'justify-center'}`}>
        {body}
      </div>
      {open && hasEspn && clip?.mp4 && (
        <div className="space-y-1">
          <video
            src={clip.mp4}
            poster={clip.thumbnail ?? undefined}
            controls
            autoPlay
            playsInline
            onError={() => { setOpen(false); setFailed(true); }}
            className="w-full rounded bg-black"
          />
          <p className="text-xs leading-snug text-gray-500 dark:text-gray-400">{clip.headline}</p>
        </div>
      )}
    </div>
  );
}

/**
 * Casa cada gol a um clip "Highlight" da ESPN, no máximo um por gol. O match é
 * pelo nome do autor (o displayName da timeline aparece na headline do clip,
 * ex.: "Lionel Messi nets screamer…"). Um clip já usado não reaparece em outro
 * gol — assim um hat-trick com 1 clip atribui o vídeo a um gol só, e os demais
 * caem no fallback do YouTube.
 */
function assignGoalClips(events: TimelineEvent[], videos: VideoItem[]): (VideoItem | null)[] {
  const highlights = videos.filter((v) => v.mp4 && v.coverageType === 'Highlight');
  const used = new Set<VideoItem>();
  return events.map((ev) => {
    if (!GOAL_KINDS.includes(ev.kind) || !ev.player) return null;
    const parts = ev.player.toLowerCase().split(/\s+/).filter((p) => p.length > 2);
    const clip = highlights.find(
      (v) => !used.has(v) && parts.some((p) => v.headline.toLowerCase().includes(p)),
    );
    if (clip) used.add(clip);
    return clip ?? null;
  });
}

function Timeline({ events, loading, homeName, awayName, videos }: { events: TimelineEvent[]; loading: boolean; homeName: string; awayName: string; videos: VideoItem[] }) {
  if (loading && events.length === 0) {
    return <p className="text-center text-xs text-gray-500 dark:text-gray-400">Carregando lances…</p>;
  }
  if (events.length === 0) return null;
  const clips = assignGoalClips(events, videos);
  return (
    <div className="space-y-1">
      {events.map((ev, i) => (
        <TimelineRow key={i} ev={ev} homeName={homeName} awayName={awayName} clip={clips[i]} />
      ))}
    </div>
  );
}

// ─── Escalações ───────────────────────────────────────────────────────────────

function PlayerRow({ jersey, name, position, marker }: { jersey: string; name: string; position: string | null; marker: 'in' | 'out' | null }) {
  return (
    <li className="flex items-center gap-1 text-xs text-gray-700 dark:text-gray-200">
      <span className="w-4 shrink-0 text-right font-bold tabular-nums text-gray-500 dark:text-gray-400">{jersey}</span>
      <span className="truncate" title={name}>{name}</span>
      {position && <span className="ml-auto shrink-0 text-xs font-semibold uppercase text-gray-500 dark:text-gray-400">{position}</span>}
      {marker === 'out' && <ArrowDown size={9} className="shrink-0 text-red-500" />}
      {marker === 'in' && <ArrowUp size={9} className="shrink-0 text-green-500" />}
    </li>
  );
}

function LineupColumn({ name, lineup }: { name: string; lineup: TeamLineup | null }) {
  if (!lineup || lineup.starters.length === 0) {
    return (
      <div className="min-w-0">
        <p className="truncate text-xs font-bold text-gray-700 dark:text-gray-200">{name}</p>
        <p className="text-xs text-gray-500 dark:text-gray-400">Escalação indisponível</p>
      </div>
    );
  }
  return (
    <div className="min-w-0">
      <div className="mb-1 flex items-center justify-between gap-1">
        <p className="truncate text-xs font-bold text-gray-700 dark:text-gray-200">{name}</p>
        {lineup.formation && (
          <span className="shrink-0 rounded bg-gray-200 px-1 text-xs font-bold tabular-nums text-gray-600 dark:bg-gray-700 dark:text-gray-300">
            {lineup.formation}
          </span>
        )}
      </div>
      <ul className="space-y-0.5">
        {lineup.starters.map((p, i) => (
          <PlayerRow key={i} jersey={p.jersey} name={p.name} position={p.position} marker={p.subbedOut ? 'out' : null} />
        ))}
      </ul>
      {lineup.bench.some((p) => p.subbedIn) && (
        <>
          <p className="mt-1.5 mb-0.5 text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400">Entraram</p>
          <ul className="space-y-0.5">
            {lineup.bench.filter((p) => p.subbedIn).map((p, i) => (
              <PlayerRow key={i} jersey={p.jersey} name={p.name} position={p.position} marker="in" />
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function Lineups({ home, away, homeName, awayName }: { home: TeamLineup | null; away: TeamLineup | null; homeName: string; awayName: string }) {
  if (!home && !away) return null;
  return (
    <div className="grid grid-cols-2 gap-3">
      <LineupColumn name={homeName} lineup={home} />
      <LineupColumn name={awayName} lineup={away} />
    </div>
  );
}

// ─── Narração minuto a minuto ─────────────────────────────────────────────────

function Commentary({ items }: { items: CommentaryItem[] }) {
  if (items.length === 0) return null;
  return (
    <ul className="space-y-2">
      {items.map((c, i) => (
        <li key={i} className="flex items-baseline gap-2.5 text-xs leading-snug text-gray-600 dark:text-gray-300">
          {c.clock && <span className="shrink-0 min-w-[3rem] text-right font-bold tabular-nums text-red-500">{c.clock}</span>}
          <span className="min-w-0 flex-1">{c.text}</span>
        </li>
      ))}
    </ul>
  );
}

// ─── Últimos jogos / confronto direto ─────────────────────────────────────────

function resultColor(r: PastGame['result']): string {
  return r === 'W' ? 'bg-green-500' : r === 'L' ? 'bg-red-500' : 'bg-gray-400 dark:bg-gray-500';
}

function PastGameRow({ g }: { g: PastGame }) {
  return (
    <div className="flex items-center gap-1.5 text-xs text-gray-600 dark:text-gray-300">
      <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white ${resultColor(g.result)}`}>
        {g.result ?? '–'}
      </span>
      <span className="text-gray-500 dark:text-gray-400">{g.atVs}</span>
      {g.opponentLogo && <img src={g.opponentLogo} alt="" className="h-3 w-3 shrink-0 object-contain" loading="lazy" />}
      <span className="truncate" title={g.opponent}>{g.opponent}</span>
      <span className="ml-auto shrink-0 font-semibold tabular-nums">{g.score}</span>
    </div>
  );
}

function LastFive({ home, away, homeName, awayName }: { home: PastGame[]; away: PastGame[]; homeName: string; awayName: string }) {
  if (home.length === 0 && away.length === 0) return null;
  return (
    <div className="grid grid-cols-2 gap-3">
      <div className="min-w-0 space-y-1">
        <p className="truncate text-xs font-bold text-gray-700 dark:text-gray-200">{homeName}</p>
        {home.map((g, i) => <PastGameRow key={i} g={g} />)}
      </div>
      <div className="min-w-0 space-y-1">
        <p className="truncate text-xs font-bold text-gray-700 dark:text-gray-200">{awayName}</p>
        {away.map((g, i) => <PastGameRow key={i} g={g} />)}
      </div>
    </div>
  );
}

function HeadToHead({ games }: { games: PastGame[] }) {
  if (games.length === 0) return null;
  return (
    <div className="space-y-1">
      {games.map((g, i) => <PastGameRow key={i} g={g} />)}
    </div>
  );
}

// ─── Destaques (vídeos) e notícias ────────────────────────────────────────────

function formatDuration(s: number | null): string | null {
  if (!s || s <= 0) return null;
  const m = Math.floor(s / 60);
  const sec = Math.round(s % 60);
  return `${m}:${String(sec).padStart(2, '0')}`;
}

function VideoRow({ v }: { v: VideoItem }) {
  const [open, setOpen] = useState(false);
  const dur = formatDuration(v.duration);

  // Tem .mp4 público → toca dentro do app (já aberto). Bom estado final.
  if (open && v.mp4) {
    return (
      <div className="space-y-1">
        <video
          src={v.mp4}
          poster={v.thumbnail ?? undefined}
          controls
          autoPlay
          playsInline
          className="w-full rounded bg-black"
        />
        <p className="text-xs leading-snug text-gray-600 dark:text-gray-300">{v.headline}</p>
      </div>
    );
  }

  const thumb = (
    <span className="relative flex h-9 w-16 shrink-0 items-center justify-center overflow-hidden rounded bg-gray-200 dark:bg-gray-700">
      {v.thumbnail ? (
        <img src={v.thumbnail} alt="" className="h-full w-full object-cover" loading="lazy" />
      ) : (
        <PlayCircle size={16} className="text-gray-500 dark:text-gray-400" />
      )}
      {v.mp4 && (
        <span className="absolute inset-0 flex items-center justify-center bg-black/25">
          <PlayCircle size={18} className="text-white drop-shadow" />
        </span>
      )}
      {dur && (
        <span className="absolute bottom-0 right-0 rounded-tl bg-black/70 px-1 text-[10px] font-bold tabular-nums text-white">
          {dur}
        </span>
      )}
    </span>
  );
  const label = (
    <span className="min-w-0 text-xs leading-snug text-gray-700 group-hover:text-blue-600 dark:text-gray-200 dark:group-hover:text-blue-400">
      {v.headline}
    </span>
  );

  // Com mp4 → botão que abre o player inline. Sem mp4 → link p/ a página da ESPN.
  if (v.mp4) {
    return (
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); setOpen(true); }}
        className="group flex w-full items-center gap-2 text-left"
      >
        {thumb}
        {label}
      </button>
    );
  }
  return (
    <a href={v.href} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="group flex items-center gap-2">
      {thumb}
      {label}
    </a>
  );
}

function Videos({ items }: { items: VideoItem[] }) {
  if (items.length === 0) return null;
  return (
    <div className="space-y-1.5">
      {items.map((v, i) => (
        <VideoRow key={i} v={v} />
      ))}
    </div>
  );
}

function News({ items }: { items: NewsItem[] }) {
  if (items.length === 0) return null;
  return (
    <ul className="space-y-1">
      {items.map((n, i) => (
        <li key={i}>
          <a href={n.href} target="_blank" rel="noopener noreferrer" className="flex items-start gap-1.5 text-xs leading-snug text-gray-700 hover:text-blue-600 dark:text-gray-200 dark:hover:text-blue-400">
            <Newspaper size={11} className="mt-0.5 shrink-0 text-gray-500 dark:text-gray-400" />
            <span className="min-w-0">{n.headline}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

// ─── Informações do jogo ──────────────────────────────────────────────────────

const MONTHS_PT = [
  'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro',
];

/** "2027-06-24" + "14:00" → "14:00, 24 de junho, 2027" (sem horário: "… · horário a definir"). */
function formatKickoff(date: string, time: string | null): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) return null;
  const [, y, mo, d] = m;
  const month = MONTHS_PT[Number(mo) - 1];
  if (!month) return null;
  const day = `${Number(d)} de ${month}, ${y}`;
  return time ? `${time}, ${day}` : `${day} · horário a definir`;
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
