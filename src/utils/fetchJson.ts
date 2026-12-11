/**
 * `fetch` de JSON com deduplicação e cache curto em memória (por URL).
 *
 * Várias telas pedem o mesmo recurso ao mesmo tempo (ex.: `useTeamStats` e
 * `useTeamLineup` buscam o mesmo `/schedule` e os mesmos `/summary`). Aqui:
 *   - pedidos simultâneos da mesma URL compartilham UMA requisição;
 *   - com `maxAgeMs`, uma resposta recente é reaproveitada sem ir à rede
 *     (navegar de volta para uma tela não refaz a busca).
 *
 * O `signal` de quem chama só cancela a ESPERA dele: a requisição compartilhada
 * continua para os demais interessados (e alimenta o cache).
 */

interface Entry {
  at: number;
  data: unknown;
}

const cache = new Map<string, Entry>();
const inflight = new Map<string, Promise<unknown>>();

function abortError(): DOMException {
  return new DOMException('Aborted', 'AbortError');
}

/** Faz a promessa rejeitar com AbortError quando `signal` abortar. */
function withSignal<T>(p: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return p;
  if (signal.aborted) return Promise.reject(abortError());
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(abortError());
    signal.addEventListener('abort', onAbort, { once: true });
    p.then(
      (v) => {
        signal.removeEventListener('abort', onAbort);
        resolve(v);
      },
      (e) => {
        signal.removeEventListener('abort', onAbort);
        reject(e);
      },
    );
  });
}

export async function fetchJson<T = unknown>(
  url: string,
  { maxAgeMs = 0, signal }: { maxAgeMs?: number; signal?: AbortSignal } = {},
): Promise<T> {
  const hit = cache.get(url);
  if (hit && maxAgeMs > 0 && Date.now() - hit.at < maxAgeMs) return hit.data as T;

  let p = inflight.get(url);
  if (!p) {
    p = fetch(url, { cache: 'no-store' })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<unknown>;
      })
      .then((data) => {
        cache.set(url, { at: Date.now(), data });
        return data;
      })
      .finally(() => inflight.delete(url));
    inflight.set(url, p);
  }
  return withSignal(p, signal) as Promise<T>;
}
