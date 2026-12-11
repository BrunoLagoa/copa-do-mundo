import {
  AR, AT, AU, BR, CA, CM, CN, CO, DE, DK, DZ, ES, FR, GB_ENG, GH, HT, IE, IS, IT, JM, JP,
  KP, KR, MA, MW, MX, NG, NL, NO, NZ, PH, SE, SV, US, VE, ZA,
} from 'country-flag-icons/react/3x2';
import type { ComponentType, SVGAttributes } from 'react';
import { flagCode } from '../utils/flagCode';

/**
 * Bandeira em SVG a partir do emoji guardado nos dados (🇧🇷, 🏴󠁧󠁢󠁥󠁮󠁧󠁿…).
 *
 * Por quê: o Windows não desenha bandeiras emoji (mostra as letras "BR"), e a
 * da Inglaterra (sequência de subdivisão) falha em mais plataformas ainda. Os
 * dados continuam em emoji — cada tela só troca `{flag}` por `<Flag emoji={flag} />`.
 *
 * SVGs do pacote `country-flag-icons` (MIT), importados um a um: só as
 * seleções da Copa e as candidatas da repescagem entram no bundle. Emoji sem
 * SVG mapeado cai no próprio emoji; a bandeira branca (vaga a definir) vira um
 * retângulo neutro.
 *
 * O tamanho segue o `font-size` do elemento (unidades em `em`), como o emoji.
 */

type FlagSvg = ComponentType<SVGAttributes<SVGElement> & { title?: string }>;

const FLAGS: Record<string, FlagSvg> = {
  AR, AT, AU, BR, CA, CM, CN, CO, DE, DK, DZ, ES, FR, 'GB-ENG': GB_ENG, GH, HT, IE, IS, IT, JM, JP,
  KP, KR, MA, MW, MX, NG, NL, NO, NZ, PH, SE, SV, US, VE, ZA,
};

const WHITE_FLAG = '🏳️';


const SHAPE =
  'inline-block h-[0.75em] w-[1.125em] shrink-0 rounded-[2px] align-[-0.1em] shadow-[0_0_0_1px_rgba(0,0,0,0.12)] dark:shadow-[0_0_0_1px_rgba(255,255,255,0.15)]';

interface FlagProps {
  /** Emoji da bandeira, como está nos dados. */
  emoji: string | null | undefined;
  /** Classes do invólucro: use `text-*` para o tamanho, como faria com o emoji. */
  className?: string;
  /** Nome para leitor de tela. Sem ele, a bandeira é decorativa (o nome já aparece ao lado). */
  label?: string;
}

export function Flag({ emoji, className = '', label }: FlagProps) {
  const a11y = label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true };
  const value = emoji ?? WHITE_FLAG;

  if (value === WHITE_FLAG) {
    return (
      <span className={`inline-flex items-center leading-none ${className}`} {...a11y}>
        <span className={`${SHAPE} border border-dashed border-gray-300 bg-gray-100 shadow-none dark:border-gray-600 dark:bg-gray-700`} />
      </span>
    );
  }

  const code = flagCode(value);
  const Svg = code ? FLAGS[code] : undefined;
  if (!Svg) {
    return (
      <span className={`leading-none ${className}`} {...a11y}>
        {value}
      </span>
    );
  }
  return (
    <span className={`inline-flex items-center leading-none ${className}`} {...a11y}>
      <Svg className={SHAPE} />
    </span>
  );
}

/**
 * Bandeira dentro de um `<svg>` maior (imagem compartilhável): posição e
 * tamanho em unidades do SVG, sem classes. Vaga sem seleção vira um retângulo.
 */
export function FlagInSvg({ emoji, x, y, width }: { emoji: string | null | undefined; x: number; y: number; width: number }) {
  const height = (width * 2) / 3;
  const code = emoji ? flagCode(emoji) : null;
  const Svg = code ? FLAGS[code] : undefined;
  return (
    <g>
      {Svg ? (
        <Svg x={x} y={y} width={width} height={height} preserveAspectRatio="none" />
      ) : (
        <rect x={x} y={y} width={width} height={height} fill="#e5e7eb" />
      )}
      <rect x={x} y={y} width={width} height={height} fill="none" stroke="rgba(0,0,0,0.25)" strokeWidth={Math.max(1, width / 120)} />
    </g>
  );
}
