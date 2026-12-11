import { useEffect, useState } from 'react';
import { CalendarClock, Trophy } from 'lucide-react';
import type { Fixture } from '../types';
import {
  formatShortDate,
  getFinalFixture,
  getOpeningFixture,
  parseFixtureDateTime,
} from '../utils/matchDate';
import { Flag } from './Flag';

/**
 * Contagem regressiva do cabeçalho: até o jogo de abertura e, depois que a bola
 * rola, até a grande final. Some quando a final começa — daí em diante quem
 * sinaliza o jogo é o selo "ao vivo".
 *
 * Os alvos vêm dos fixtures M1 e M64 (nada hardcoded), então acompanham qualquer
 * ajuste em `data/matches.ts`. Sem horário divulgado, conta até o início do dia
 * do jogo (00:00 de Brasília) e avisa "horário a definir".
 */

interface Milestone {
  title: string;
  srLabel: string;
  icon: typeof Trophy;
  fixture: Fixture;
  target: Date;
}

const MILESTONES: Milestone[] = [
  { title: 'Jogo de abertura', srLabel: 'o jogo de abertura', icon: CalendarClock, fixture: getOpeningFixture() },
  { title: 'Grande Final', srLabel: 'a grande final', icon: Trophy, fixture: getFinalFixture() },
]
  .filter((m): m is Omit<Milestone, 'target'> => m.fixture !== null)
  .map((m) => ({ ...m, target: parseFixtureDateTime(m.fixture) }));

interface Remaining {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
}

/** Tempo até `target` a partir de `now`, ou null se já passou. */
function remainingUntil(target: Date, now: number): Remaining | null {
  const ms = target.getTime() - now;
  if (ms <= 0) return null;
  const total = Math.floor(ms / 1000);
  return {
    days: Math.floor(total / 86_400),
    hours: Math.floor(total / 3_600) % 24,
    minutes: Math.floor(total / 60) % 60,
    seconds: total % 60,
  };
}

/** Próximo marco ainda por vir (abertura → final), ou null se ambos passaram. */
function nextMilestone(now: number): Milestone | null {
  return MILESTONES.find((m) => m.target.getTime() > now) ?? null;
}

const UNITS: { key: keyof Remaining; label: string }[] = [
  { key: 'days', label: 'dias' },
  { key: 'hours', label: 'horas' },
  { key: 'minutes', label: 'min' },
  { key: 'seconds', label: 'seg' },
];

const pad = (n: number) => String(n).padStart(2, '0');

export function TournamentCountdown() {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!nextMilestone(Date.now())) return;
    const id = setInterval(() => {
      const t = Date.now();
      setNow(t);
      if (!nextMilestone(t)) clearInterval(id); // final começou: para de tickar
    }, 1_000);
    return () => clearInterval(id);
  }, []);

  const milestone = nextMilestone(now);
  const left = milestone ? remainingUntil(milestone.target, now) : null;
  if (!milestone || !left) return null;

  const { fixture: f, icon: Icon } = milestone;
  const teamsKnown = f.homeSlug !== 'tbd' && f.awaySlug !== 'tbd';
  const when = f.time ? `${f.time} (Brasília)` : 'horário a definir';

  return (
    <div className="mt-4 flex flex-col items-center sm:mt-6">
      <div className="flex items-center gap-1.5 text-amber-300">
        <Icon size={12} aria-hidden />
        <span className="text-xs font-bold uppercase tracking-[0.22em]">
          {milestone.title}
        </span>
      </div>

      {/* role="timer" não anuncia sozinho (aria-live padrão = off); os números
          ficam aria-hidden e o texto abaixo dá a versão legível por leitor de
          tela — sem isso, seria uma tagarelice de uma atualização por segundo. */}
      <div role="timer" className="mt-2.5 flex items-center gap-1.5 sm:gap-2">
        <span className="sr-only">
          Faltam {left.days} {left.days === 1 ? 'dia' : 'dias'}, {left.hours}{' '}
          {left.hours === 1 ? 'hora' : 'horas'} e {left.minutes}{' '}
          {left.minutes === 1 ? 'minuto' : 'minutos'} para {milestone.srLabel}.
        </span>
        {UNITS.map(({ key, label }) => (
          <div
            key={key}
            aria-hidden
            className="min-w-[3.5rem] rounded-xl bg-white/10 px-2 py-1.5 ring-1 ring-white/15 backdrop-blur sm:min-w-[4rem]"
          >
            <div className="text-xl font-black tabular-nums leading-tight sm:text-2xl">
              {pad(left[key])}
            </div>
            <div className="text-[10px] font-semibold uppercase tracking-wider text-green-100/70">
              {label}
            </div>
          </div>
        ))}
      </div>

      {teamsKnown && (
        <p className="mt-2.5 text-xs font-semibold text-white/90">
          <Flag emoji={f.homeFlag} /> {f.homeTeam} × {f.awayTeam} <Flag emoji={f.awayFlag} />
        </p>
      )}
      <p className={`${teamsKnown ? 'mt-1' : 'mt-2.5'} text-xs font-medium text-green-100/70`}>
        {formatShortDate(f.date)} · {when} · {f.venue}
      </p>
    </div>
  );
}
