/** Eventos da linha do tempo da ESPN: o que conta como gol e o minuto de cada um. */

import type { TimelineEvent } from '../hooks/useMatchDetails';

export const GOAL_KINDS: TimelineEvent['kind'][] = ['goal', 'own-goal', 'penalty'];

/** "45'+2'" → 45 (minuto inteiro p/ posicionar marcadores no momentum). */
export function clockToMinute(clock: string): number {
  const m = /(\d+)/.exec(clock || '');
  return m ? parseInt(m[1], 10) : 0;
}

