/**
 * Exportação de jogos para a agenda (formato iCalendar / .ics).
 *
 * 100% client-side: gera o texto .ics e dispara o download de um arquivo que o
 * Google/Apple/Outlook Calendar importam. Horários são convertidos de BRT
 * (UTC-3) para UTC, como o padrão iCalendar espera. Jogo sem horário divulgado
 * vira evento de dia inteiro — a pessoa reserva o dia e reimporta depois.
 */

import { TOURNAMENT } from '../data/tournament';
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

/** Converte um fixture oficial num evento de calendário. */
export function fixtureToEvent(f: Fixture): CalendarEvent {
  const round =
    f.phase === 'group' && f.matchday
      ? `Grupo ${f.group} · Rodada ${f.matchday}`
      : PHASE_LABEL[f.phase];
  return {
    uid: `${f.id}@${TOURNAMENT.storagePrefix}`,
    start: fixtureStart(f),
    allDay: !f.time,
    durationMin: 120,
    title: `${f.homeFlag} ${f.homeTeam} x ${f.awayTeam} ${f.awayFlag}`.trim(),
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
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

/** Dispara o download de um arquivo .ics no browser. */
export function downloadIcs(filename: string, ics: string): void {
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.ics') ? filename : `${filename}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Libera o objeto URL no próximo tick (após o clique iniciar o download).
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

/**
 * Atalho: exporta uma lista de fixtures como .ics. Ignora só os jogos sem
 * NENHUMA seleção definida (mata-mata ainda em aberto); "Brasil x Repescagem 1"
 * entra normalmente.
 */
export function exportFixtures(fixtures: Fixture[], calName: string, filename: string): void {
  const events = fixtures
    .filter((f) => f.homeSlug !== 'tbd' || f.awaySlug !== 'tbd')
    .map(fixtureToEvent);
  if (events.length === 0) return;
  downloadIcs(filename, buildIcs(events, calName));
}
