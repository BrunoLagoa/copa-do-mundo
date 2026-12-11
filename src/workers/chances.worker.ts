/** Roda as Copas simuladas fora da thread da interface (ver `utils/chances.ts`). */

import { simulateChances, type ChancesInput } from '../utils/chances';

self.onmessage = (e: MessageEvent<{ key: string; input: ChancesInput }>) => {
  const { key, input } = e.data;
  self.postMessage({ key, result: simulateChances(input) });
};
