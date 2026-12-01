// Service worker do RPG Fichas: deixa o app funcionar offline.
// - Página (navegação): rede primeiro, cópia em cache se estiver offline.
// - Arquivos do app (js/css/ícones) e fontes do Google: cache primeiro.
const VERSAO = 'rpg-fichas-v3';
const MIDIA = 'rpg-fichas-midia-v2'; // modelos, texturas e fotos: mude o número se trocar um arquivo mantendo o nome
const BASE = new URL('./', self.location).href;
const ESSENCIAIS = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSAO).then((c) => c.addAll(ESSENCIAIS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSAO && k !== MIDIA).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener('message', (e) => { if (e.data === 'atualizar') self.skipWaiting(); });

const guardar = (req, res) => {
  if (res && (res.ok || res.type === 'opaque')) { const copia = res.clone(); caches.open(VERSAO).then((c) => c.put(req, copia)); }
  return res;
};

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Navegação: tenta a rede (para pegar versões novas); offline usa o index guardado
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req).then((res) => guardar(BASE + 'index.html', res))
        .catch(() => caches.match(BASE + 'index.html').then((r) => r || caches.match(BASE)))
    );
    return;
  }

  const fonte = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  const doApp = url.href.startsWith(BASE);
  if (!fonte && !doApp) return;

  // Arquivos pesados: uma vez baixados, vêm sempre do cache
  if (doApp && /\/(pecas|texturas|panoramas|sons)\//.test(url.pathname)) {
    e.respondWith(caches.open(MIDIA).then((c) => c.match(req).then((r) => r || fetch(req).then((res) => { if (res.ok) c.put(req, res.clone()); return res; }))));
    return;
  }

  // Arquivos com hash no nome nunca mudam: cache primeiro
  e.respondWith(
    caches.match(req).then((cache) => {
      const rede = fetch(req).then((res) => guardar(req, res)).catch(() => cache);
      return cache || rede;
    })
  );
});
