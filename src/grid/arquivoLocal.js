import { useEffect, useState } from 'react';

// Sem conta, os arquivos .glb ficam no IndexedDB deste navegador (link "idb:<id>") e sobrevivem ao recarregar.
const abrir = () => new Promise((ok, erro) => { const r = indexedDB.open('rpgfichas', 1); r.onupgradeneeded = () => r.result.createObjectStore('arquivos'); r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error); });
const tx = async (modo, f) => { const db = await abrir(); return new Promise((ok, erro) => { const r = f(db.transaction('arquivos', modo).objectStore('arquivos')); r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error); }); };
export async function guardarLocal(blob) { const id = crypto.randomUUID(); await tx('readwrite', (s) => s.put(blob, id)); return 'idb:' + id; }
const cache = {};
// devolve um link que o navegador abre (ou null enquanto carrega)
export function useArquivo(url) {
  const local = typeof url === 'string' && url.startsWith('idb:');
  const [pronto, setPronto] = useState(() => (local ? cache[url] || null : url));
  useEffect(() => {
    if (!local) { setPronto(url); return undefined; }
    if (cache[url]) { setPronto(cache[url]); return undefined; }
    let vivo = true; setPronto(null);
    tx('readonly', (s) => s.get(url.slice(4))).then((b) => { if (b) cache[url] = cache[url] || URL.createObjectURL(b); if (vivo) setPronto(cache[url] || null); }).catch(() => {});
    return () => { vivo = false; };
  }, [url, local]);
  return pronto;
}
