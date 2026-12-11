/**
 * Elenco de uma seleção num formato só, venha da ESPN ou do elenco local, e
 * as conversões de dados de jogadora (peso, altura, nascimento). Lógica pura.
 */

import type { Player } from '../types';
import type { EspnPlayer, PosGroup } from '../hooks/useTeamProfile';
import type { LineupStarter } from '../hooks/useTeamLineup';
import { resolvePlayerPhoto } from '../data/playerPhoto';


/** Escurece um hex "#rrggbb" para o gradiente do hero. */
export function darken(hex: string, amt = 0.45): string {
  const h = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(h)) return hex;
  const n = parseInt(h, 16);
  const r = Math.round(((n >> 16) & 255) * (1 - amt));
  const g = Math.round(((n >> 8) & 255) * (1 - amt));
  const b = Math.round((n & 255) * (1 - amt));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

/**
 * Fotos "cutout" (thesportsdb / wikimedia) são recortes de meio-corpo: o rosto
 * fica no terço superior. Num crop circular centralizado, o rosto sai do quadro.
 * Detectamos a fonte pela URL p/ alinhar o crop ao topo (`object-top`).
 * Headshots oficiais da ESPN já vêm enquadrados 1:1 no rosto → crop centralizado.
 */
export function isCutoutPhoto(url: string | null): boolean {
  if (!url) return false;
  return /thesportsdb\.com|wikimedia\.org|wikipedia\.org/i.test(url);
}

/** Converte "183 lbs" → "83 kg". Mantém original se não reconhecer. */
export function weightToKg(w: string | null): string | null {
  if (!w) return null;
  const m = w.match(/([\d.]+)\s*lb/i);
  if (m) return `${Math.round(parseFloat(m[1]) * 0.453592)} kg`;
  return w;
}

/** Converte altura "6' 2"" (pés/pol) → "1,88 m". Mantém original se não reconhecer. */
export function heightToMeters(h: string | null): string | null {
  if (!h) return null;
  const m = h.match(/(\d+)'\s*(\d+)/);
  if (m) {
    const cm = (parseInt(m[1], 10) * 12 + parseInt(m[2], 10)) * 2.54;
    return `${(cm / 100).toFixed(2).replace('.', ',')} m`;
  }
  return h;
}

/** Data de nascimento ISO → "13 de dezembro de 1987". */
export function formatBirthDate(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
}

/* ── Modelo unificado de elenco (ESPN ou local) ──────────────────────────── */

export const POS_LABEL: Record<PosGroup, string> = {
  GK: 'Goleiras', DEF: 'Defensoras', MID: 'Meio-campistas', FWD: 'Atacantes',
};
export const POS_LABEL_SING: Record<PosGroup, string> = {
  GK: 'Goleira', DEF: 'Defensora', MID: 'Meio-campista', FWD: 'Atacante',
};
/** Nomes de posição detalhados vindos da ESPN (em inglês) → PT-BR. */
export const POS_NAME_PT: Record<string, string> = {
  Goalkeeper: 'Goleira',
  Defender: 'Defensora',
  Midfielder: 'Meio-campista',
  Forward: 'Atacante',
  'Center Back': 'Zagueira',
  'Full Back': 'Lateral',
  'Left Back': 'Lateral-esquerda',
  'Right Back': 'Lateral-direita',
  'Defensive Midfielder': 'Volante',
  'Central Midfielder': 'Meia-central',
  'Attacking Midfielder': 'Meia-atacante',
  'Left Midfielder': 'Meia-esquerda',
  'Right Midfielder': 'Meia-direita',
  'Left Winger': 'Ponta-esquerda',
  'Right Winger': 'Ponta-direita',
  'Center Forward': 'Centroavante',
  Striker: 'Atacante',
};
export const LOCAL_TO_GROUP: Record<Player['position'], PosGroup> = {
  Goleiro: 'GK', Defensor: 'DEF', 'Meio-campista': 'MID', Atacante: 'FWD',
};
export const GROUP_ORDER: PosGroup[] = ['GK', 'DEF', 'MID', 'FWD'];

export interface SquadVM {
  key: string;
  number: number | null;
  name: string;
  shortName: string;
  fullName: string | null;
  posGroup: PosGroup;
  posLabel: string;
  posName: string | null;
  photo: string | null;
  isCutout: boolean;
  age: number | null;
  dateOfBirth: string | null;
  height: string | null;
  weight: string | null;
  club: string | null;
  flag: string | null;
  birthCountry: string | null;
  birthCity: string | null;
  citizenship: string | null;
  injured: boolean;
  injuryDetail: string | null;
  source: 'espn' | 'local';
  localPlayer?: Player;
  espn?: EspnPlayer;
}

export function fromEspn(p: EspnPlayer): SquadVM {
  const photo = resolvePlayerPhoto({ id: p.id, name: p.name, espnPhoto: p.photo });
  return {
    key: p.id || `${p.number}-${p.name}`,
    number: p.number,
    name: p.name,
    shortName: p.shortName,
    fullName: p.fullName,
    posGroup: p.posGroup,
    posLabel: POS_LABEL_SING[p.posGroup],
    posName: p.posName || null,
    photo,
    isCutout: isCutoutPhoto(photo),
    age: p.age,
    dateOfBirth: p.dateOfBirth,
    height: p.height,
    weight: p.weight,
    club: null,
    flag: p.flag,
    birthCountry: p.birthCountry,
    birthCity: p.birthCity,
    citizenship: p.citizenship,
    injured: p.injured,
    injuryDetail: p.injuryDetail,
    source: 'espn',
    espn: p,
  };
}

export function fromLocal(p: Player): SquadVM {
  const group = LOCAL_TO_GROUP[p.position];
  const photo = resolvePlayerPhoto({ name: p.name });
  return {
    key: `${p.number}-${p.name}`,
    number: p.number,
    name: p.name,
    shortName: p.name,
    fullName: null,
    posGroup: group,
    posLabel: POS_LABEL_SING[group],
    posName: null,
    photo,
    isCutout: isCutoutPhoto(photo),
    age: null,
    dateOfBirth: null,
    height: null,
    weight: null,
    club: p.club,
    flag: null,
    birthCountry: null,
    birthCity: null,
    citizenship: null,
    injured: false,
    injuryDetail: null,
    source: 'local',
    localPlayer: p,
  };
}

export function fromStarter(s: LineupStarter): SquadVM {
  const photo = resolvePlayerPhoto({ id: s.id, name: s.name, espnPhoto: s.photo });
  return {
    key: s.id || `${s.number}-${s.name}`,
    number: s.number,
    name: s.name,
    shortName: s.shortName,
    fullName: null,
    posGroup: s.posGroup,
    posLabel: POS_LABEL_SING[s.posGroup],
    posName: null,
    photo,
    isCutout: isCutoutPhoto(photo),
    age: null,
    dateOfBirth: null,
    height: null,
    weight: null,
    club: null,
    flag: null,
    birthCountry: null,
    birthCity: null,
    citizenship: null,
    injured: false,
    injuryDetail: null,
    source: 'espn',
  };
}

