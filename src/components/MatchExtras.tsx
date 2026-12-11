/**
 * Partes do painel do jogo que só leem dados da ESPN: escalações, narração,
 * últimos jogos e confronto direto, vídeos e notícias.
 */

import { useState } from 'react';
import { ArrowDown, ArrowUp, Newspaper, PlayCircle } from 'lucide-react';
import type { CommentaryItem, NewsItem, PastGame, TeamLineup, VideoItem } from '../hooks/useMatchDetails';
import { PastGameRow } from './PastGameRow';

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

export function Lineups({ home, away, homeName, awayName }: { home: TeamLineup | null; away: TeamLineup | null; homeName: string; awayName: string }) {
  if (!home && !away) return null;
  return (
    <div className="grid grid-cols-2 gap-3">
      <LineupColumn name={homeName} lineup={home} />
      <LineupColumn name={awayName} lineup={away} />
    </div>
  );
}

// ─── Narração minuto a minuto ─────────────────────────────────────────────────

export function Commentary({ items }: { items: CommentaryItem[] }) {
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

export function LastFive({ home, away, homeName, awayName }: { home: PastGame[]; away: PastGame[]; homeName: string; awayName: string }) {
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

export function HeadToHead({ games }: { games: PastGame[] }) {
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

export function Videos({ items }: { items: VideoItem[] }) {
  if (items.length === 0) return null;
  return (
    <div className="space-y-1.5">
      {items.map((v, i) => (
        <VideoRow key={i} v={v} />
      ))}
    </div>
  );
}

export function News({ items }: { items: NewsItem[] }) {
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

