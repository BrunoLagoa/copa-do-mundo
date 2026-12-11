/**
 * Elenco na página da seleção: avatar com fallback, card de jogadora, caixas
 * de número e o modal com os dados da ESPN.
 */

import { useState, useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, MapPin, Trophy, Ruler, Cake, Activity, Shirt, X, Weight, Globe, ShieldAlert } from 'lucide-react';
import { initialsFor } from '../data/playerPhoto';
import { translateCountry } from '../utils/translateCommentary';
import { darken, weightToKg, heightToMeters, formatBirthDate, POS_NAME_PT, type SquadVM } from '../utils/squad';
import { Flag } from './Flag';

/* ── Avatar com fallback (foto → número/iniciais) ────────────────────────── */

export function Avatar({ src, name, color, className, cutout }: { src: string | null; name?: string; color?: string | null; className?: string; cutout?: boolean }) {
  const [err, setErr] = useState(false);
  if (!src || err) {
    const base = color && /^#[0-9a-fA-F]{6}$/.test(color) ? color : '#64748b';
    return (
      <div
        className="flex h-full w-full items-center justify-center text-xs font-bold uppercase tracking-tight text-white/95"
        style={{ background: `linear-gradient(135deg, ${base} 0%, ${darken(base, 0.4)} 100%)` }}
      >
        {name ? initialsFor(name) : '—'}
      </div>
    );
  }
  // Cutouts (meio-corpo): alinha o crop ao topo p/ manter o rosto visível.
  const fit = className ?? `h-full w-full object-cover ${cutout ? 'object-top' : 'object-center'}`;
  return <img src={src} alt={name ?? ''} loading="lazy" onError={() => setErr(true)} className={fit} />;
}

/* ── Stat box (recorde no torneio) ───────────────────────────────────────── */

export function Stat({ label, value, accent }: { label: string; value: ReactNode; accent?: string }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white px-2 py-2 text-center shadow-sm dark:border-gray-700 dark:bg-gray-800">
      <div className={`text-lg font-extrabold tabular-nums leading-none ${accent ?? 'text-gray-900 dark:text-gray-100'}`}>{value}</div>
      <div className="mt-1 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">{label}</div>
    </div>
  );
}

/* ── Estatísticas (agregadas da ESPN) ────────────────────────────────────── */

export function AvgCard({ label, value, suffix, color }: { label: string; value: string; suffix?: string; color?: string }) {
  return (
    <div className="rounded-xl border border-gray-200 bg-white px-2 py-3 text-center shadow-sm dark:border-gray-700 dark:bg-gray-800">
      <div className="text-2xl font-extrabold leading-none tabular-nums" style={color ? { color } : undefined}>
        {value}<span className="text-sm font-bold">{suffix}</span>
      </div>
      <div className="mt-1 text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">{label}</div>
    </div>
  );
}

export function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-gray-200 bg-white px-2 py-2 text-center dark:border-gray-700 dark:bg-gray-800">
      <div className="text-base font-extrabold tabular-nums text-gray-900 dark:text-gray-100">{value}</div>
      <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">{label}</div>
    </div>
  );
}

/* ── Card de jogador no elenco ───────────────────────────────────────────── */

export function SquadCard({ p, color, onClick }: { p: SquadVM; color: string | null; onClick: () => void }) {
  const sub = [p.age != null ? `${p.age} anos` : null, p.club].filter(Boolean).join(' · ');
  return (
    <button
      onClick={onClick}
      className="group flex items-center gap-3 rounded-xl border border-gray-200 bg-white p-2.5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md dark:border-gray-700 dark:bg-gray-800"
    >
      <div className="relative h-12 w-12 shrink-0">
        <div className="h-full w-full overflow-hidden rounded-full bg-gray-100 ring-2 ring-gray-100 dark:bg-gray-700 dark:ring-gray-700">
          <Avatar src={p.photo} name={p.name} color={color} cutout={p.isCutout} />
        </div>
        {p.number != null && (
          <span
            className="absolute -bottom-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-xs font-bold text-white shadow ring-2 ring-white dark:ring-gray-800"
            style={{ backgroundColor: color ?? '#16a34a' }}
          >
            {p.number}
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-gray-900 group-hover:text-green-600 dark:text-gray-100 dark:group-hover:text-green-400">
          {p.name}
        </p>
        {sub && <p className="truncate text-xs text-gray-500 dark:text-gray-400">{sub}</p>}
      </div>
      {p.injured && (
        <span title="Lesão / dúvida" className="shrink-0 rounded-full bg-amber-100 px-1.5 py-0.5 text-xs font-bold text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
          <Activity size={11} className="inline" />
        </span>
      )}
    </button>
  );
}

/* ── Modal de jogador (dados reais da ESPN) ──────────────────────────────── */

export function EspnPlayerModal({ p, teamFlag, color, onClose }: {
  p: SquadVM;
  teamFlag: string;
  color: string | null;
  onClose: () => void;
}) {
  // ESC + scroll lock (portal p/ escapar de qualquer overflow do pai)
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  const accent = color && /^#[0-9a-fA-F]{6}$/.test(color) ? color : '#16a34a';
  const header = `linear-gradient(150deg, ${accent} 0%, ${darken(accent, 0.55)} 100%)`;

  // Atributos primários (sempre 3: Camisa, Posição, Idade)
  const primary = [
    p.number != null && { icon: <Shirt size={15} strokeWidth={2.5} />, label: 'Camisa', value: `${p.number}` },
    { icon: <Trophy size={15} strokeWidth={2.5} />, label: 'Posição', value: p.posLabel },
    p.age != null && { icon: <Cake size={15} strokeWidth={2.5} />, label: 'Idade', value: `${p.age}` },
  ].filter(Boolean) as { icon: React.ReactNode; label: string; value: string }[];

  // Atributos secundários (linha compacta de metadados físicos)
  const secondary = [
    p.height && { icon: <Ruler size={14} strokeWidth={2.5} />, value: heightToMeters(p.height) ?? p.height },
    p.weight && { icon: <Weight size={14} strokeWidth={2.5} />, value: weightToKg(p.weight) ?? p.weight },
  ].filter(Boolean) as { icon: React.ReactNode; value: string }[];

  // "Sobre" — linhas descritivas (países sempre em PT-BR)
  const birthDate = formatBirthDate(p.dateOfBirth);
  const birthPlace = [p.birthCity, translateCountry(p.birthCountry)].filter(Boolean).join(', ') || null;
  const citizenshipPt = translateCountry(p.citizenship);
  // Oculta Nacionalidade quando coincide com o país de nascimento (caso comum).
  const showCitizenship = citizenshipPt && citizenshipPt !== translateCountry(p.birthCountry);
  const facts = [
    birthDate && { icon: <Calendar size={14} />, label: 'Nascimento', value: birthDate },
    birthPlace && { icon: <MapPin size={14} />, label: 'Naturalidade', value: birthPlace },
    showCitizenship && { icon: <Globe size={14} />, label: 'Nacionalidade', value: citizenshipPt },
  ].filter(Boolean) as { icon: React.ReactNode; label: string; value: string }[];

  // Posição detalhada (PT-BR) com fallback para a genérica
  const posNamePt = (p.posName && POS_NAME_PT[p.posName]) || p.posLabel;

  const content = (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(8,10,14,0.72)', backdropFilter: 'blur(6px)' }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <style>{`
        @keyframes ppIn { from { opacity:0; transform: translateY(20px) scale(.94); } to { opacity:1; transform:none; } }
        @keyframes ppFloat { from { opacity:0; transform: translateY(14px) scale(.9); } to { opacity:1; transform:none; } }
        .pp-card { animation: ppIn .26s cubic-bezier(.16,1,.3,1) both; }
        .pp-avatar { animation: ppFloat .42s cubic-bezier(.16,1,.3,1) .08s both; }
      `}</style>

      <div className="pp-card w-full max-w-sm overflow-hidden rounded-[20px] bg-white shadow-2xl ring-1 ring-black/5 dark:bg-gray-900 dark:ring-white/10">

        {/* ── Hero ── */}
        <div className="relative overflow-hidden px-5 pb-16 pt-5" style={{ background: header }}>
          {/* número gigante como marca d'água */}
          {p.number != null && (
            <span
              className="pointer-events-none absolute -right-3 -top-6 select-none font-black leading-none text-white/10"
              style={{ fontSize: '9rem' }}
            >
              {p.number}
            </span>
          )}
          {/* brilho radial sutil */}
          <div className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(120% 90% at 15% 0%, rgba(255,255,255,.18), transparent 60%)' }} />

          <button
            onClick={onClose}
            className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full text-white/70 transition hover:bg-white/15 hover:text-white"
            aria-label="Fechar"
          >
            <X size={18} />
          </button>

          <div className="relative">
            <span className="inline-block rounded-full bg-white/15 px-2.5 py-1 text-xs font-bold uppercase tracking-[0.15em] text-white shadow-sm backdrop-blur-sm">
              {posNamePt}
            </span>
            <div className="mt-2.5 flex items-end justify-between gap-2">
              <div className="min-w-0">
                <h2 className="text-[1.7rem] font-black leading-[1.05] tracking-tight text-white drop-shadow-sm">
                  {p.name}
                </h2>
                {p.fullName && p.fullName.trim().toLowerCase() !== p.name.trim().toLowerCase() && (
                  <p className="mt-1 truncate text-xs font-medium text-white/65">{p.fullName.trim()}</p>
                )}
              </div>
              {/* bandeira oficial da ESPN > emoji */}
              {p.flag ? (
                <img src={p.flag} alt="" className="h-7 w-10 shrink-0 rounded-[3px] object-cover shadow-md ring-1 ring-white/30" />
              ) : (
                <Flag emoji={teamFlag} className="shrink-0 text-3xl drop-shadow" />
              )}
            </div>
          </div>
        </div>

        {/* ── Avatar sobreposto ── */}
        <div className="-mt-12 mb-4 flex justify-center">
          <div className="pp-avatar relative">
            <div
              className="h-24 w-24 overflow-hidden rounded-full border-[5px] border-white bg-gray-100 shadow-xl dark:border-gray-900 dark:bg-gray-800"
              style={{ boxShadow: `0 8px 28px -6px ${accent}66` }}
            >
              <Avatar src={p.photo} name={p.name} color={color} cutout={p.isCutout} />
            </div>
            {/* badge de número sobre o avatar */}
            {p.number != null && (
              <span
                className="absolute -bottom-1 -right-1 flex h-7 min-w-7 items-center justify-center rounded-full px-1.5 text-xs font-black text-white shadow-lg ring-[3px] ring-white dark:ring-gray-900"
                style={{ backgroundColor: accent }}
              >
                {p.number}
              </span>
            )}
          </div>
        </div>

        {/* ── Atributos primários (sempre 3 cards) ── */}
        <div className="px-5">
          <div className="grid grid-cols-3 gap-2">
            {primary.map((a) => (
              <div
                key={a.label}
                className="rounded-xl bg-gray-50 px-2 py-2.5 text-center ring-1 ring-gray-100 transition dark:bg-gray-800/70 dark:ring-gray-700/60"
              >
                <span className="mx-auto mb-1 flex h-6 w-6 items-center justify-center" style={{ color: accent }}>
                  {a.icon}
                </span>
                <p className="text-sm font-extrabold leading-none text-gray-900 dark:text-gray-50">{a.value}</p>
                <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">{a.label}</p>
              </div>
            ))}
          </div>
        </div>

        {/* ── Atributos secundários (altura/peso, inline) ── */}
        {secondary.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 px-5 text-xs text-gray-500 dark:text-gray-400">
            {secondary.map((s, i) => (
              <span key={i} className="inline-flex items-center gap-1">
                <span className="text-gray-500 dark:text-gray-400">{s.icon}</span>
                <span className="font-semibold tabular-nums text-gray-700 dark:text-gray-300">{s.value}</span>
              </span>
            ))}
          </div>
        )}

        {/* ── Status de lesão ── */}
        {p.injured && (
          <div className="mx-5 mt-3 flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 ring-1 ring-amber-200 dark:bg-amber-950/40 dark:ring-amber-900/50">
            <ShieldAlert size={16} className="shrink-0 text-amber-500" />
            <span className="text-xs font-semibold text-amber-700 dark:text-amber-300">
              {p.injuryDetail || 'Lesão / dúvida para a próxima partida'}
            </span>
          </div>
        )}

        {/* ── Sobre ── */}
        {facts.length > 0 && (
          <div className="mt-4 border-t border-gray-100 px-5 py-4 dark:border-gray-800">
            <p className="mb-2.5 text-xs font-bold uppercase tracking-[0.15em] text-gray-500 dark:text-gray-400">Sobre</p>
            <dl className="space-y-2">
              {facts.map((f) => (
                <div key={f.label} className="flex items-center gap-2.5 text-xs">
                  <span className="shrink-0 text-gray-500 dark:text-gray-400">{f.icon}</span>
                  <dt className="shrink-0 font-medium text-gray-500 dark:text-gray-400">{f.label}</dt>
                  <dd className="ml-auto truncate text-right font-semibold text-gray-800 dark:text-gray-200">{f.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}

        {facts.length === 0 && <div className="pb-5" />}
      </div>
    </div>
  );

  return createPortal(content, document.body);
}

