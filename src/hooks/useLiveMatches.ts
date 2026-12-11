/**
 * Jogos em andamento agora (grupos e mata-mata), com a seleção favorita
 * primeiro. Deriva só do store do scoreboard (via useResolvedFixtures):
 * nenhuma requisição nova. Fora dos dias de jogo, a lista é vazia.
 */

import { useMemo } from 'react';
import { FIXTURES } from '../data/matches';
import { useResolvedFixtures, type ResolvedFixture } from './useResolvedFixtures';
import { useFavoriteTeam } from './useFavoriteTeam';

export interface LiveMatch extends ResolvedFixture {
  /** Jogo da seleção favorita. */
  favorite: boolean;
}

export function useLiveMatches(): LiveMatch[] {
  const { resolve } = useResolvedFixtures();
  const { slug } = useFavoriteTeam();
  return useMemo(() => {
    const live = FIXTURES.map(resolve)
      .filter((r) => r.state === 'in')
      .map((r) => ({ ...r, favorite: slug !== null && (r.fixture.homeSlug === slug || r.fixture.awaySlug === slug) }));
    return live.sort((a, b) => Number(b.favorite) - Number(a.favorite));
  }, [resolve, slug]);
}
