import { useEffect, useState } from 'react';

// Estado compartilhado do app instalável
const estado = { prompt: null, instalado: false, atualizacao: null, persistente: null };
const ouvintes = new Set();
const avisar = () => ouvintes.forEach((f) => f({ ...estado }));

const standalone = () => typeof window !== 'undefined' &&
  (matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true);
export const ehIOS = () => typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream;

export function iniciarPWA() {
  estado.instalado = standalone();
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); estado.prompt = e; avisar(); });
  window.addEventListener('appinstalled', () => { estado.prompt = null; estado.instalado = true; avisar(); });

  // Pede ao navegador para não apagar os dados sozinho (quando faltar espaço)
  navigator.storage?.persisted?.().then((p) => {
    if (p) { estado.persistente = true; avisar(); return; }
    navigator.storage.persist?.().then((ok) => { estado.persistente = ok; avisar(); });
  }).catch(() => {});

  // Service worker só no build (no "npm run dev" atrapalharia o recarregamento)
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').then((reg) => {
      const nova = (w) => { if (w && navigator.serviceWorker.controller) { estado.atualizacao = w; avisar(); } };
      if (reg.waiting) nova(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const w = reg.installing;
        w?.addEventListener('statechange', () => { if (w.state === 'installed') nova(w); });
      });
      setInterval(() => reg.update().catch(() => {}), 60 * 60 * 1000);
    }).catch(() => {});
    let recarregou = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (!recarregou && estado.atualizando) { recarregou = true; location.reload(); } });
  });
}

export async function instalar() {
  if (!estado.prompt) return false;
  estado.prompt.prompt();
  const { outcome } = await estado.prompt.userChoice;
  estado.prompt = null; avisar();
  return outcome === 'accepted';
}
export function atualizar() {
  if (!estado.atualizacao) { location.reload(); return; }
  estado.atualizando = true;
  estado.atualizacao.postMessage('atualizar');
}

export function usePWA() {
  const [s, setS] = useState({ ...estado });
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  useEffect(() => {
    ouvintes.add(setS);
    const on = () => setOnline(true), off = () => setOnline(false);
    window.addEventListener('online', on); window.addEventListener('offline', off);
    return () => { ouvintes.delete(setS); window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);
  return { ...s, podeInstalar: !!s.prompt, online };
}
