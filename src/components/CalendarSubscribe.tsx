/**
 * "Receber na agenda": assina a agenda .ics gerada no build (Copa inteira ou
 * uma seleção) ou baixa uma cópia avulsa.
 *
 * Assinar é melhor que baixar: o app de calendário relê o arquivo de tempos em
 * tempos, então os jogos se ajustam quando a FIFA divulgar os horários. Os
 * links usados:
 *   - Apple (iPhone, iPad, Mac): `webcal://…`, que abre a assinatura no app;
 *   - Google Agenda: `calendar/render?cid=webcal://…` — não documentado pelo
 *     Google, mas amplamente usado; exige o arquivo público em HTTPS;
 *   - Outlook e outros: não há link direto documentado → copiar o endereço e
 *     usar "Assinar da web" no app.
 */

import { useRef, useState } from 'react';
import { CalendarPlus, Check, Copy, Download, X } from 'lucide-react';
import type { Fixture } from '../types';
import { TOURNAMENT } from '../data/tournament';
import { agendaPath, buildIcs, fixtureToEvent } from '../utils/calendar';

interface CalendarSubscribeProps {
  /** Seleção (slug) ou null para a Copa inteira. */
  slug: string | null;
  /** Nome exibido ("Brasil"); sem ele, "Copa inteira". */
  teamName?: string;
  /** Jogos da cópia avulsa (.ics baixado) — pode incluir o mata-mata já resolvido. */
  fixtures: Fixture[];
  label?: string;
  className?: string;
}

/** Baixa um .ics gerado na hora (cópia única, não se atualiza). */
function download(fixtures: Fixture[], calName: string, filename: string) {
  const ics = buildIcs(fixtures.map(fixtureToEvent), calName);
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filename}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

const OPTION =
  'flex w-full items-center gap-3 rounded-xl border border-gray-200 px-3 py-3 text-left text-sm font-semibold text-gray-900 transition-colors hover:bg-gray-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500 dark:border-gray-700 dark:text-gray-100 dark:hover:bg-gray-700/60';
const HINT = 'block text-xs font-normal text-gray-500 dark:text-gray-400';

export function CalendarSubscribe({ slug, teamName, fixtures, label = 'Receber na agenda', className = '' }: CalendarSubscribeProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [copied, setCopied] = useState(false);

  const calName = teamName ? `${teamName} · ${TOURNAMENT.shortName}` : TOURNAMENT.name;
  const feedUrl = new URL(`${import.meta.env.BASE_URL}${agendaPath(slug)}`, window.location.origin).href;
  const webcalUrl = feedUrl.replace(/^https?:/, 'webcal:');
  const googleUrl = `https://calendar.google.com/calendar/render?cid=${webcalUrl}`;
  const scope = teamName
    ? `${teamName}: os ${fixtures.filter((f) => f.phase === 'group').length} jogos da fase de grupos`
    : `Copa inteira: os ${fixtures.length} jogos`;

  function close() {
    dialogRef.current?.close();
    setCopied(false);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(feedUrl);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => dialogRef.current?.showModal()}
        aria-haspopup="dialog"
        className={`inline-flex items-center gap-1.5 rounded-lg border border-green-300 bg-green-50 px-2.5 py-1 text-xs font-semibold text-green-700 transition-colors hover:bg-green-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500 dark:border-green-700 dark:bg-green-900/30 dark:text-green-300 dark:hover:bg-green-900/50 ${className}`}
      >
        <CalendarPlus size={13} className="shrink-0" aria-hidden />
        {label}
      </button>

      <dialog
        ref={dialogRef}
        aria-labelledby={`agenda-${slug ?? 'copa'}`}
        onClose={() => setCopied(false)}
        onClick={(e) => {
          if (e.target === e.currentTarget) close(); // toque fora fecha
        }}
        className="m-0 mt-auto w-full max-w-none rounded-t-2xl bg-white p-0 text-gray-900 shadow-2xl backdrop:bg-black/40 dark:bg-gray-800 dark:text-gray-100 sm:m-auto sm:max-w-md sm:rounded-2xl"
      >
        <div className="px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-4 sm:pb-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 id={`agenda-${slug ?? 'copa'}`} className="text-base font-bold">
                Receber os jogos na agenda
              </h2>
              <p className="mt-0.5 text-sm text-gray-600 dark:text-gray-300">{scope}</p>
            </div>
            <button
              type="button"
              onClick={close}
              aria-label="Fechar"
              className="-mr-2 -mt-1 rounded-full p-2 text-gray-500 hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500 dark:text-gray-400 dark:hover:bg-gray-700"
            >
              <X size={20} />
            </button>
          </div>

          <p className="mt-3 text-sm text-gray-600 dark:text-gray-300">
            Ao assinar, os jogos entram no seu calendário e se ajustam sozinhos quando a FIFA divulgar os
            horários. O app confere a agenda de tempos em tempos, então a mudança pode levar algumas horas.
          </p>

          <div className="mt-4 space-y-2">
            <a href={googleUrl} target="_blank" rel="noopener noreferrer" className={OPTION}>
              <CalendarPlus size={18} className="shrink-0 text-green-600 dark:text-green-400" aria-hidden />
              <span>
                Google Agenda
                <span className={HINT}>Abre o Google Agenda para confirmar a assinatura</span>
              </span>
            </a>
            <a href={webcalUrl} className={OPTION}>
              <CalendarPlus size={18} className="shrink-0 text-green-600 dark:text-green-400" aria-hidden />
              <span>
                iPhone, iPad ou Mac
                <span className={HINT}>Abre o app Calendário para assinar</span>
              </span>
            </a>
            <button type="button" onClick={copy} className={OPTION}>
              {copied ? (
                <Check size={18} className="shrink-0 text-green-600 dark:text-green-400" aria-hidden />
              ) : (
                <Copy size={18} className="shrink-0 text-green-600 dark:text-green-400" aria-hidden />
              )}
              <span>
                {copied ? 'Link copiado' : 'Copiar o link da agenda'}
                <span className={HINT}>No Outlook e em outros apps, cole em "Assinar da web"</span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => download(fixtures, calName, `${TOURNAMENT.storagePrefix}-${slug ?? 'jogos'}`)}
              className={OPTION}
            >
              <Download size={18} className="shrink-0 text-gray-500 dark:text-gray-400" aria-hidden />
              <span>
                Baixar arquivo .ics
                <span className={HINT}>Cópia única: não se atualiza com os horários</span>
              </span>
            </button>
          </div>

          <span className="sr-only" aria-live="polite">{copied ? 'Link da agenda copiado' : ''}</span>
          <p className="mt-3 text-xs text-gray-500 dark:text-gray-400">
            Sem horário divulgado, o jogo aparece como evento de dia inteiro. Com horário, cada jogo traz um
            lembrete 30 minutos antes, se o seu app aceitar lembretes de agendas assinadas.
          </p>
        </div>
      </dialog>
    </>
  );
}
