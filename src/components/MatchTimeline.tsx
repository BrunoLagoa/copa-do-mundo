/**
 * Linha do tempo de um jogo (gols, cartões e substituições), com o vídeo do
 * gol da ESPN quando houver ou uma busca pronta do replay no YouTube.
 */

import { useState } from 'react';
import { ArrowLeftRight, Play } from 'lucide-react';
import { TOURNAMENT } from '../data/tournament';
import type { TimelineEvent, VideoItem } from '../hooks/useMatchDetails';
import { GOAL_KINDS } from '../utils/matchEvents';

// ─── Linha do tempo de gols/cartões ──────────────────────────────────────────

const KIND_LABEL: Record<TimelineEvent['kind'], string> = {
  goal: 'Gol',
  'own-goal': 'Gol contra',
  penalty: 'Gol de pênalti',
  yellow: 'Cartão amarelo',
  red: 'Cartão vermelho',
  sub: 'Substituição',
};

/** Ícone do lance: bola nos gols, o próprio cartão (amarelo/vermelho) e setas na troca. */
function EventIcon({ kind }: { kind: TimelineEvent['kind'] }) {
  const label = <span className="sr-only">{KIND_LABEL[kind]}</span>;
  if (kind === 'yellow' || kind === 'red') {
    return (
      <span className="inline-flex w-3.5 shrink-0 justify-center">
        <span className={`h-3.5 w-2.5 rounded-[2px] ${kind === 'yellow' ? 'bg-yellow-400' : 'bg-red-600'}`} aria-hidden />
        {label}
      </span>
    );
  }
  if (kind === 'sub') {
    return (
      <span className="inline-flex w-3.5 shrink-0 justify-center text-green-600 dark:text-green-400">
        <ArrowLeftRight size={12} aria-hidden />
        {label}
      </span>
    );
  }
  return (
    <span className="inline-flex w-3.5 shrink-0 justify-center leading-none">
      <span aria-hidden>⚽</span>
      {label}
    </span>
  );
}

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
      <EventIcon kind={ev.kind} />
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

export function Timeline({ events, loading, homeName, awayName, videos }: { events: TimelineEvent[]; loading: boolean; homeName: string; awayName: string; videos: VideoItem[] }) {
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

