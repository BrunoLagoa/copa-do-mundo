/**
 * Imagem do palpite (1080×1350, formato de post): campeã, pódio e 1º lugar de
 * cada grupo, para mandar no WhatsApp ou postar. É um SVG desenhado aqui,
 * convertido em PNG no navegador. Diz "palpite" em destaque: nada ali é
 * resultado oficial.
 *
 * Os dados ficam em colunas fixas (rótulo | bandeira | nome), alinhadas linha
 * a linha.
 */

import { useId, useMemo, useRef, useState, type RefObject } from 'react';
import { Check, Copy, Download, ImageDown, Share2, X } from 'lucide-react';
import type { BracketTeam, GroupId, Team } from '../types';
import type { ResolvedBracket } from '../utils/bracketUtils';
import { isDecided, teamAt, type GroupTable } from '../utils/simulator';
import { svgToPng } from '../utils/svgImage';
import { downloadBlob } from '../utils/download';
import { shareFile } from '../utils/share';
import { TOURNAMENT } from '../data/tournament';
import { FlagInSvg } from './Flag';

const W = 1080;
const H = 1350;
const FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif";
const FILENAME = 'palpite-copa-feminina-2027.png';

const CAN_SHARE_FILES =
  typeof navigator !== 'undefined' &&
  typeof navigator.canShare === 'function' &&
  window.matchMedia('(pointer: coarse)').matches &&
  navigator.canShare({ files: [new File([''], FILENAME, { type: 'image/png' })] });
const CAN_COPY_IMAGE =
  typeof window !== 'undefined' && typeof window.ClipboardItem === 'function' && typeof navigator.clipboard?.write === 'function';

interface CardData {
  champion: BracketTeam;
  podium: [string, BracketTeam][];
  leaders: { group: GroupId; team: Team }[];
}

function cardData(b: ResolvedBracket, tables: GroupTable[]): CardData | null {
  const champion = b.winners['final-1'];
  const final = b.matchIndex['final-1'];
  if (!champion || !final) return null;
  const other = (m: { teamA: BracketTeam | null; teamB: BracketTeam | null }, t: BracketTeam) =>
    m.teamA?.name === t.name ? m.teamB : m.teamA;
  const vice = other(final, champion);
  const third = b.winners['third-1'];

  let podium: [string, BracketTeam | null][];
  if (third && b.third) {
    podium = [['Vice', vice], ['3º lugar', third], ['4º lugar', other(b.third, third)]];
  } else {
    const semis = ['semi-1', 'semi-2']
      .flatMap((id) => [b.matchIndex[id]?.teamA, b.matchIndex[id]?.teamB])
      .filter((t): t is BracketTeam => Boolean(t) && t!.name !== champion.name && t!.name !== vice?.name);
    podium = [['Vice', vice], ...semis.map((t): [string, BracketTeam] => ['Semifinal', t])];
  }

  const leaders = tables.filter(isDecided).map((t) => ({ group: t.group, team: teamAt(t.group, t.rows[0].team) }));
  // Só entra quem o palpite já definiu: a imagem não mostra "A definir".
  const filled = podium.filter((row): row is [string, BracketTeam] => row[1] != null);
  return { champion, podium: filled, leaders };
}

/** Corta o nome para caber na coluna (a imagem não tem reticências automáticas). */
const fit = (name: string, max: number) => (name.length > max ? `${name.slice(0, max - 1)}…` : name);

function PalpiteCard({ data, mine, site, svgRef }: { data: CardData; mine: boolean; site: string; svgRef: RefObject<SVGSVGElement | null> }) {
  const gid = useId().replace(/:/g, '');
  const name = data.champion.name;
  const champSize = name.length > 13 ? 68 : 84;
  const text = { fontFamily: FONT } as const;

  return (
    <svg
      ref={svgRef}
      xmlns="http://www.w3.org/2000/svg"
      viewBox={`0 0 ${W} ${H}`}
      width={W}
      height={H}
      className="block h-auto w-full"
      role="img"
      aria-label={`Imagem do palpite: ${name} campeã`}
    >
      <defs>
        <linearGradient id={`bg${gid}`} x1="0" y1="0" x2="0.35" y2="1">
          <stop offset="0" stopColor="#047857" />
          <stop offset="1" stopColor="#14532d" />
        </linearGradient>
        <radialGradient id={`glow${gid}`}>
          <stop offset="0" stopColor="#fcd34d" stopOpacity="0.35" />
          <stop offset="1" stopColor="#fcd34d" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width={W} height={H} fill={`url(#bg${gid})`} />

      {/* Cabeçalho */}
      <text x={W / 2} y={104} textAnchor="middle" fill="#fcd34d" fontSize={30} fontWeight={800} letterSpacing={8} {...text}>
        {mine ? 'MEU PALPITE' : 'PALPITE'}
      </text>
      <text x={W / 2} y={160} textAnchor="middle" fill="#ffffff" fontSize={44} fontWeight={800} {...text}>
        {TOURNAMENT.name}
      </text>

      {/* Campeã */}
      <circle cx={W / 2} cy={390} r={250} fill={`url(#glow${gid})`} />
      <text x={W / 2} y={262} textAnchor="middle" fill="#fde68a" fontSize={28} fontWeight={700} letterSpacing={6} {...text}>
        CAMPEÃ
      </text>
      <FlagInSvg emoji={data.champion.flag} x={W / 2 - 150} y={292} width={300} />
      <text x={W / 2} y={578} textAnchor="middle" fill="#ffffff" fontSize={champSize} fontWeight={900} {...text}>
        {name}
      </text>

      {/* Pódio: rótulo | bandeira | nome */}
      {data.podium.map(([label, team], i) => {
        const y = 680 + i * 64;
        return (
          <g key={`${label}-${i}`}>
            <text x={400} y={y} textAnchor="end" fill="#a7f3d0" fontSize={28} fontWeight={600} {...text}>
              {label}
            </text>
            <FlagInSvg emoji={team.flag} x={428} y={y - 31} width={54} />
            <text x={500} y={y} fill="#ffffff" fontSize={34} fontWeight={700} {...text}>
              {fit(team.name, 18)}
            </text>
          </g>
        );
      })}

      {/* 1º lugar de cada grupo: duas colunas de quatro */}
      {data.leaders.length > 0 && (
        <>
          <line x1={120} x2={W - 120} y1={900} y2={900} stroke="#ffffff" strokeOpacity={0.2} strokeWidth={2} />
          <text x={W / 2} y={960} textAnchor="middle" fill="#fcd34d" fontSize={26} fontWeight={700} letterSpacing={4} {...text}>
            1º LUGAR DE CADA GRUPO
          </text>
          {data.leaders.map(({ group, team }, i) => {
            const x = i < 4 ? 140 : 580;
            const y = 1030 + (i % 4) * 66;
            return (
              <g key={group}>
                <rect x={x} y={y - 36} width={46} height={46} rx={10} fill="#ffffff" fillOpacity={0.14} />
                <text x={x + 23} y={y - 3} textAnchor="middle" fill="#ffffff" fontSize={28} fontWeight={800} {...text}>
                  {group}
                </text>
                <FlagInSvg emoji={team.flag} x={x + 64} y={y - 30} width={48} />
                <text x={x + 128} y={y} fill="#ffffff" fontSize={30} fontWeight={600} {...text}>
                  {fit(team.name, 16)}
                </text>
              </g>
            );
          })}
        </>
      )}

      {/* Rodapé */}
      <text x={W / 2} y={H - 48} textAnchor="middle" fill="#ffffff" fillOpacity={0.75} fontSize={26} {...text}>
        Faça o seu palpite em {site}
      </text>
    </svg>
  );
}

const ACTION =
  'inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500 disabled:opacity-60';
const PRIMARY = `${ACTION} bg-green-600 text-white hover:bg-green-700`;
const SECONDARY = `${ACTION} border border-gray-300 text-gray-700 hover:bg-gray-100 dark:border-gray-600 dark:text-gray-200 dark:hover:bg-gray-700`;

interface PalpiteImageProps {
  bracket: ResolvedBracket;
  tables: GroupTable[];
  /** Palpite aberto de um link (de outra pessoa): "Palpite", não "Meu palpite". */
  fromLink: boolean;
}

export function PalpiteImage({ bracket, tables, fromLink }: PalpiteImageProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<'idle' | 'working' | 'copied' | 'error'>('idle');
  const data = useMemo(() => cardData(bracket, tables), [bracket, tables]);

  if (!data) return null;

  const site = `${window.location.host}${import.meta.env.BASE_URL}bracket`;
  const shareText = `Meu palpite para a ${TOURNAMENT.name}: ${data.champion.name} campeã.`;

  function show() {
    setStatus('idle');
    setOpen(true);
    // O SVG só existe com o diálogo aberto: abre depois do render.
    requestAnimationFrame(() => dialogRef.current?.showModal());
  }

  function close() {
    dialogRef.current?.close();
  }

  async function run(action: (png: () => Promise<Blob>) => Promise<void>) {
    const svg = svgRef.current;
    if (!svg) return;
    setStatus('working');
    try {
      await action(() => svgToPng(svg, W, H));
    } catch {
      setStatus('error');
    }
  }

  const share = () =>
    run(async (png) => {
      const blob = await png();
      const result = await shareFile(new File([blob], FILENAME, { type: 'image/png' }), { title: 'Meu palpite', text: shareText });
      if (result === 'failed') downloadBlob(blob, FILENAME);
      setStatus('idle');
    });
  const download = () =>
    run(async (png) => {
      downloadBlob(await png(), FILENAME);
      setStatus('idle');
    });
  const copy = () =>
    run(async (png) => {
      // A promessa vai direto para o ClipboardItem: o Safari exige isso dentro do clique.
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': png() })]);
      setStatus('copied');
      setTimeout(() => setStatus('idle'), 2000);
    });

  return (
    <>
      <button
        type="button"
        onClick={show}
        aria-haspopup="dialog"
        className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 py-2 text-sm font-semibold text-amber-900 transition-colors hover:bg-amber-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 dark:border-amber-700 dark:bg-gray-800 dark:text-amber-200 dark:hover:bg-gray-700"
      >
        <ImageDown size={16} aria-hidden /> Imagem do palpite
      </button>

      {open && (
        <dialog
          ref={dialogRef}
          aria-labelledby="palpite-imagem"
          onClose={() => setOpen(false)}
          onClick={(e) => {
            if (e.target === e.currentTarget) close();
          }}
          className="m-0 mt-auto max-h-[100dvh] w-full max-w-none overflow-y-auto rounded-t-2xl bg-white p-0 text-gray-900 shadow-2xl backdrop:bg-black/50 dark:bg-gray-800 dark:text-gray-100 sm:m-auto sm:max-w-md sm:rounded-2xl"
        >
          <div className="px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-4 sm:pb-5">
            <div className="flex items-start justify-between gap-3">
              <h2 id="palpite-imagem" className="text-base font-bold">
                Imagem do palpite
              </h2>
              <button
                type="button"
                onClick={close}
                aria-label="Fechar"
                className="-mr-2 -mt-1 rounded-full p-2 text-gray-500 hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-green-500 dark:text-gray-400 dark:hover:bg-gray-700"
              >
                <X size={20} aria-hidden />
              </button>
            </div>

            <div className="mx-auto mt-3 w-full max-w-[19rem] overflow-hidden rounded-xl shadow-md ring-1 ring-black/10">
              <PalpiteCard data={data} mine={!fromLink} site={site} svgRef={svgRef} />
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {CAN_SHARE_FILES && (
                <button type="button" onClick={share} disabled={status === 'working'} className={PRIMARY}>
                  <Share2 size={16} aria-hidden /> Compartilhar
                </button>
              )}
              <button type="button" onClick={download} disabled={status === 'working'} className={CAN_SHARE_FILES ? SECONDARY : PRIMARY}>
                <Download size={16} aria-hidden /> Baixar imagem
              </button>
              {CAN_COPY_IMAGE && !CAN_SHARE_FILES && (
                <button type="button" onClick={copy} disabled={status === 'working'} className={SECONDARY}>
                  {status === 'copied' ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}
                  {status === 'copied' ? 'Copiada' : 'Copiar imagem'}
                </button>
              )}
            </div>
            <p className="mt-2 min-h-[1rem] text-xs text-gray-500 dark:text-gray-400" aria-live="polite">
              {status === 'working' && 'Gerando a imagem…'}
              {status === 'copied' && 'Imagem copiada. Cole na conversa ou no post.'}
              {status === 'error' && 'Não foi possível gerar a imagem neste navegador. Tente baixar.'}
            </p>
          </div>
        </dialog>
      )}
    </>
  );
}
