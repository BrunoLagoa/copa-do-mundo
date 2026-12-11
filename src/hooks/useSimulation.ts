/**
 * Junta o palpite do simulador com o que já aconteceu de verdade: resultados
 * reais travados na fase de grupos, placares ao vivo (só como dica), tabelas
 * de cada grupo e o quadro do mata-mata (oitavas vindas dos grupos + seleções
 * reais da ESPN + palpites).
 *
 * Só deriva dos stores existentes: nenhuma requisição nova.
 */

import { useMemo } from 'react';
import { FIXTURES } from '../data/matches';
import { ROUNDS } from '../data/bracket';
import { overlayTeams, resolveBracket, type ResolvedBracket } from '../utils/bracketUtils';
import {
  GROUP_MATCHES,
  allTables,
  isDecided,
  seedKnockout,
  type GroupTable,
  type Result,
  type SimState,
} from '../utils/simulator';
import { useKnockoutBracket } from './useKnockoutBracket';
import { useResolvedFixtures } from './useResolvedFixtures';

const FIXTURE_BY_ID = new Map(FIXTURES.map((f) => [f.id, f]));

export interface LiveHint {
  score: Result;
  clock: string | null;
}

export interface Simulation {
  /** Placar final real dos jogos de grupo já encerrados (travados no palpite). */
  real: Record<string, Result>;
  /** Jogos de grupo ao vivo agora. */
  live: Record<string, LiveHint>;
  tables: GroupTable[];
  /** Grupos com 1º e 2º definidos. */
  decided: number;
  bracket: ResolvedBracket;
}

export function useSimulation(sim: SimState): Simulation {
  const { resolve } = useResolvedFixtures();
  const { byMatchId } = useKnockoutBracket();

  const { real, live } = useMemo(() => {
    const realOut: Record<string, Result> = {};
    const liveOut: Record<string, LiveHint> = {};
    for (const m of GROUP_MATCHES) {
      const f = FIXTURE_BY_ID.get(m.id);
      if (!f) continue;
      const r = resolve(f);
      if (r.home == null || r.away == null) continue;
      if (r.state === 'post') realOut[m.id] = [r.home, r.away];
      else if (r.state === 'in') liveOut[m.id] = { score: [r.home, r.away], clock: r.clock };
    }
    return { real: realOut, live: liveOut };
  }, [resolve]);

  const tables = useMemo(() => allTables(sim, real), [sim, real]);
  const bracket = useMemo(
    () => resolveBracket(overlayTeams(seedKnockout(ROUNDS, tables), byMatchId), byMatchId, sim.picks),
    [tables, byMatchId, sim.picks],
  );

  return { real, live, tables, decided: tables.filter(isDecided).length, bracket };
}
