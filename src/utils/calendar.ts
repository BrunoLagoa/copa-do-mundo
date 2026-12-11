/**
 * Jogos em formato iCalendar (.ics), para a agenda.
 *
 * Dois usos, o mesmo gerador:
 *   - agendas ASSINÁVEIS, geradas no build (`vite.config.ts` → `agenda/*.ics`):
 *     o app de calendário relê o arquivo de tempos em tempos, então os jogos se
 *     ajustam sozinhos quando a FIFA divulgar os horários (mesmos UIDs);
 *   - download avulso no navegador (`CalendarSubscribe`), com o mata-mata já
 *     resolvido pela ESPN.
 *
 * Horários convertidos de BRT (UTC-3) para UTC. Jogo sem horário divulgado vira
 * evento de dia inteiro, sem lembrete; com horário, lembrete 30 min antes.
 * Este módulo também roda no Node (build): nada de DOM aqui.
 */

import { TOURNAMENT } from '../data/tournament';
import { FIXTURES } from '../data/matches';
import { DEFINED_TEAMS } from '../data/groups';
import type { Fixture, MatchPhase } from '../types';

export interface CalendarEvent {
  uid: string;
  start: Date;          // instante absoluto (ou 00:00 UTC do dia, se allDay)
  allDay: boolean;      // horário ainda não divulgado → evento de dia inteiro
  durationMin: number;
  title: string;
  location?: string;
  description?: string;
}

/** Lembrete antes de cada jogo com horário. */
const ALARM_MINUTES = 30;
/** Sugestão de intervalo de releitura para quem assina a agenda. */
const REFRESH = 'PT12H';

const PHASE_LABEL: Record<MatchPhase, string> = {
  group: 'Fase de Grupos',
  'round-of-16': 'Oitavas de final',
  quarter: 'Quartas de final',
  semi: 'Semifinal',
  third: 'Disputa de 3º lugar',
  final: 'Final',
};

/** "2027-06-24" + "13:00" (BRT) → instante absoluto (UTC = BRT + 3h); sem horário → 00:00 UTC do dia. */
function fixtureStart(f: Fixture): Date {
  const [y, m, d] = f.date.split('-').map(Number);
  if (!f.time) return new Date(Date.UTC(y, m - 1, d));
  const [hh, mm] = f.time.split(':').map(Number);
  return new Date(Date.UTC(y, m - 1, d, hh + 3, mm));
}

/** Date → "YYYYMMDDTHHMMSSZ" (UTC, formato iCalendar). */
function toIcsUtc(d: Date): string {
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

/** Date → "YYYYMMDD" (data pura, para eventos de dia inteiro). */
function toIcsDate(d: Date): string {
  return d.toISOString().slice(0, 10).replace(/-/g, '');
}

/** Escapa texto conforme RFC 5545 (vírgula, ponto-e-vírgula, barra, quebra). */
function esc(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

/**
 * Dobra uma linha em 75 octetos (RFC 5545 §3.1): continuações começam com um
 * espaço. Corta entre code points, nunca no meio de um caractere UTF-8.
 */
function fold(line: string): string {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  const parts: string[] = [];
  let cur = '';
  let size = 0;
  let limit = 75;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    if (size + n > limit) {
      parts.push(cur);
      cur = '';
      size = 0;
      limit = 74; // o espaço inicial da continuação conta
    }
    cur += ch;
    size += n;
  }
  parts.push(cur);
  return parts.join('\r\n ');
}

/** Converte um fixture oficial num evento de calendário. */
export function fixtureToEvent(f: Fixture): CalendarEvent {
  const round =
    f.phase === 'group' && f.matchday
      ? `Grupo ${f.group} · Rodada ${f.matchday}`
      : PHASE_LABEL[f.phase];
  // Vaga ainda sem seleção ("1º do Grupo A", "Repescagem 1"): sem bandeira.
  const home = f.homeSlug === 'tbd' ? f.homeTeam : `${f.homeFlag} ${f.homeTeam}`;
  const away = f.awaySlug === 'tbd' ? f.awayTeam : `${f.awayTeam} ${f.awayFlag}`;
  return {
    uid: `${f.id}@${TOURNAMENT.storagePrefix}`,
    start: fixtureStart(f),
    allDay: !f.time,
    durationMin: 120,
    title: f.phase === 'group' ? `${home} x ${away}` : `${PHASE_LABEL[f.phase]}: ${home} x ${away}`,
    location: `${f.venue}, ${f.city} (${TOURNAMENT.host.name})`,
    description: `${round} — ${TOURNAMENT.name}${f.time ? '' : ' (horário a definir)'}`,
  };
}

/** Monta o texto .ics de uma lista de eventos. */
export function buildIcs(events: CalendarEvent[], calName: string): string {
  const stamp = toIcsUtc(new Date());
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:-//${TOURNAMENT.name}//PT-BR//`,
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${esc(calName)}`,
    'X-WR-TIMEZONE:America/Sao_Paulo',
    `REFRESH-INTERVAL;VALUE=DURATION:${REFRESH}`,
    `X-PUBLISHED-TTL:${REFRESH}`,
  ];
  for (const e of events) {
    const dates = e.allDay
      ? [
          `DTSTART;VALUE=DATE:${toIcsDate(e.start)}`,
          `DTEND;VALUE=DATE:${toIcsDate(new Date(e.start.getTime() + 86_400_000))}`,
        ]
      : [
          `DTSTART:${toIcsUtc(e.start)}`,
          `DTEND:${toIcsUtc(new Date(e.start.getTime() + e.durationMin * 60_000))}`,
        ];
    lines.push(
      'BEGIN:VEVENT',
      `UID:${e.uid}`,
      `DTSTAMP:${stamp}`,
      ...dates,
      `SUMMARY:${esc(e.title)}`,
    );
    if (e.location) lines.push(`LOCATION:${esc(e.location)}`);
    if (e.description) lines.push(`DESCRIPTION:${esc(e.description)}`);
    if (!e.allDay) {
      lines.push(
        'BEGIN:VALARM',
        'ACTION:DISPLAY',
        `DESCRIPTION:${esc(e.title)}`,
        `TRIGGER:-PT${ALARM_MINUTES}M`,
        'END:VALARM',
      );
    }
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}

// ─── Agendas assináveis (geradas no build) ──────────────────────────────────

/** Caminho da agenda assinável, relativo ao base path: a Copa inteira ou uma seleção. */
export function agendaPath(slug: string | null): string {
  return `agenda/${slug ?? 'copa'}.ics`;
}

/**
 * Todas as agendas assináveis: `agenda/copa.ics` (64 jogos) e uma por seleção
 * definida (jogos da fase de grupos — o mata-mata depende da classificação).
 */
export function agendaFeeds(): Record<string, string> {
  const feeds: Record<string, string> = {
    [agendaPath(null)]: buildIcs(FIXTURES.map(fixtureToEvent), TOURNAMENT.name),
  };
  for (const t of DEFINED_TEAMS) {
    const games = FIXTURES.filter((f) => f.homeSlug === t.slug || f.awaySlug === t.slug);
    feeds[agendaPath(t.slug)] = buildIcs(games.map(fixtureToEvent), `${t.name} · ${TOURNAMENT.shortName}`);
  }
  return feeds;
}
