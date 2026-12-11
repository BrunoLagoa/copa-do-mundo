/**
 * Service worker mínimo da Copa Feminina 2027 — habilita instalação (PWA) e um shell
 * offline básico. Estratégia network-first só para mesmo-origem (os assets do
 * app); chamadas externas (ESPN) sempre vão direto à rede, nunca são cacheadas.
 */

// Nome novo a cada torneio ou correção do shell: o `activate` apaga os caches antigos.
// v2: o v1 guardava respostas de erro (404) e não tinha a página inicial para o modo offline.
const CACHE = 'copa2027f-shell-v2';
/** Página inicial (o mesmo app de toda rota): fallback das navegações sem rede. */
const SHELL = new URL('./', self.registration.scope).href;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.add(SHELL))
      .catch(() => {})
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // ESPN e demais externos: rede direta

  event.respondWith(
    fetch(req)
      .then((res) => {
        // Só guarda resposta boa: um 404 no cache viraria "página quebrada" offline.
        if (res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(async () => {
        const cached = await caches.match(req);
        if (cached) return cached;
        // Sem rede e sem cópia desta rota: abre o app pela página inicial (o roteador resolve a rota).
        if (req.mode === 'navigate') {
          const shell = await caches.match(SHELL);
          if (shell) return shell;
        }
        return Response.error();
      }),
  );
});
