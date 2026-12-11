/**
 * Seleção favorita — escolhida pela pessoa, guardada no navegador.
 *
 * Store de módulo (`useSyncExternalStore`), como a preferência de alertas: o
 * Início, as abas, a página da seleção, os grupos e os jogos leem o mesmo
 * valor, e outra aba aberta acompanha a troca (evento `storage`).
 *
 * Sem escolha, `slug` é null — as telas sugerem a seleção da casa
 * (`SUGGESTED_FAVORITE`), mas não a tratam como escolhida.
 */

import { useSyncExternalStore } from 'react';
import { DEFINED_TEAMS, type TeamRef } from '../data/groups';
import { TOURNAMENT } from '../data/tournament';
import { toSlug } from '../utils/slug';

const STORAGE_KEY = `${TOURNAMENT.storagePrefix}:favorite:v1`;
const BY_SLUG = new Map(DEFINED_TEAMS.map((t) => [t.slug, t]));

/** Sugestão quando ainda não há escolha: a seleção do país-sede. */
export const SUGGESTED_FAVORITE: TeamRef = BY_SLUG.get(toSlug(TOURNAMENT.host.name)) ?? DEFINED_TEAMS[0];

function read(): string | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const value: unknown = JSON.parse(raw);
    return typeof value === 'string' && BY_SLUG.has(value) ? value : null;
  } catch {
    return null;
  }
}

let current: string | null = typeof window === 'undefined' ? null : read();
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

function onStorage(e: StorageEvent) {
  if (e.key !== STORAGE_KEY) return;
  current = read();
  emit();
}

function subscribe(l: () => void) {
  listeners.add(l);
  if (listeners.size === 1) window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(l);
    if (listeners.size === 0) window.removeEventListener('storage', onStorage);
  };
}

const getSnapshot = () => current;
const getServerSnapshot = () => null;

/** Define (ou limpa, com null) a favorita. Slugs desconhecidos são ignorados. */
export function setFavoriteTeam(slug: string | null): void {
  current = slug && BY_SLUG.has(slug) ? slug : null;
  try {
    if (current) localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* incognito / quota — vale só nesta sessão */
  }
  emit();
}

export interface FavoriteTeamState {
  /** Slug escolhido, ou null se a pessoa ainda não escolheu. */
  slug: string | null;
  team: TeamRef | null;
  /** A escolhida ou, sem escolha, a sugerida (para links e abas). */
  teamOrSuggested: TeamRef;
  setFavorite: (slug: string | null) => void;
}

export function useFavoriteTeam(): FavoriteTeamState {
  const slug = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const team = slug ? BY_SLUG.get(slug) ?? null : null;
  return { slug, team, teamOrSuggested: team ?? SUGGESTED_FAVORITE, setFavorite: setFavoriteTeam };
}
