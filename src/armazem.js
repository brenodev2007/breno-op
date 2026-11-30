// Onde os dados grandes ficam guardados neste aparelho: IndexedDB (centenas de MB), com uma cópia em memória
// para ler na hora. O localStorage só aguenta 5 MB; cheio, até o código da campanha deixava de ser salvo.
// As outras abas abertas recebem a mudança pelo mesmo evento "storage" de antes.

const PESADAS = /^(grimorio:v1$|rpgfichas:(copia-auto$|nuvem2?:|tabuleiro:|biblioteca$))/;
const MARCA = 'rpgfichas:armazem'; // os dados já estão no IndexedDB
const mem = new Map();
let banco = null, canal = null, reserva = false;
const promessa = (r) => new Promise((ok, erro) => { r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error); });
const abrir = () => new Promise((ok, erro) => {
  const r = indexedDB.open('rpgfichas-dados', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('d');
  r.onsuccess = () => { const b = r.result; b.onversionchange = () => b.close(); ok(b); }; r.onerror = () => erro(r.error);
  setTimeout(() => erro(new Error('demorou demais para abrir')), 8000);
});
const lerLS = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const chavesLS = () => { try { return Object.keys(localStorage).filter((k) => PESADAS.test(k)); } catch { return []; } };
const por = (pares) => new Promise((ok, erro) => { const t = banco.transaction('d', 'readwrite'), s = t.objectStore('d'); pares.forEach(([k, v]) => (v === null ? s.delete(k) : s.put(v, k))); t.oncomplete = () => ok(); t.onabort = t.onerror = () => erro(t.error || new Error('gravação cancelada')); });

// Chamado antes de desenhar o app. Na primeira vez, traz o que estava no localStorage e só depois libera o espaço de lá.
export async function iniciarArmazem() {
  const migrado = lerLS(MARCA) === '1';
  try {
    banco = await abrir();
    const s = banco.transaction('d').objectStore('d'), [ks, vs] = await Promise.all([promessa(s.getAllKeys()), promessa(s.getAll())]);
    ks.forEach((k, i) => mem.set(k, vs[i]));
    const antigas = chavesLS().map((k) => [k, lerLS(k)]).filter(([, v]) => v !== null);
    // já migrado: o que aparecer no localStorage veio de uma versão antiga do site ainda em cache. Não pode apagar os dados novos.
    const entram = antigas.filter(([k]) => !migrado || !mem.has(k)), sobras = antigas.filter(([k, v]) => migrado && mem.has(k) && mem.get(k) !== v && k === 'grimorio:v1').map(([, v]) => ['conflito:' + Date.now(), v]);
    if (entram.length || sobras.length) await por([...entram, ...sobras]);
    entram.forEach(([k, v]) => mem.set(k, v));
    antigas.forEach(([k]) => { try { localStorage.removeItem(k); } catch { /* ok */ } });
    try { localStorage.setItem(MARCA, '1'); } catch { /* ok */ }
    if (typeof BroadcastChannel !== 'undefined') {
      canal = new BroadcastChannel('rpgfichas-dados');
      canal.onmessage = ({ data: [k, v] }) => { if (v === null) mem.delete(k); else mem.set(k, v); window.dispatchEvent(new StorageEvent('storage', { key: k, newValue: v })); };
    }
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  } catch (e) {
    // os dados estão no IndexedDB e ele não abriu: melhor avisar do que abrir um app vazio por cima deles
    if (migrado) throw e;
    banco = null; reserva = true; chavesLS().forEach((k) => mem.set(k, lerLS(k)));
  }
}
export const lerDado = (k) => (mem.has(k) ? mem.get(k) : banco ? null : lerLS(k));
// lido e já convertido; o mesmo texto não é convertido duas vezes
const prontos = new Map();
export function lerObjeto(k) { const v = lerDado(k); if (!v) return null; const p = prontos.get(k); if (p && p.v === v) return p.o; try { const o = JSON.parse(v); prontos.set(k, { v, o }); return o; } catch { return null; } }

let avisou = 0;
const avisar = () => { if (Date.now() - avisou < 60000) return; avisou = Date.now(); window.dispatchEvent(new CustomEvent('rpg-erro', { detail: 'O navegador não deixou salvar neste aparelho. Confira se há espaço em disco e se a janela não é anônima. Para não perder nada, exporte um backup em Ajustes.' })); };
// gravações seguidas da mesma chave viram uma só: vale a última
const fila = new Map(); let gravando = false;
async function escoar() {
  if (gravando || !banco) return; gravando = true;
  let falhas = 0;
  while (fila.size) {
    const lote = [...fila]; fila.clear();
    try { await por(lote); falhas = 0; } catch {
      lote.forEach(([k, v]) => { if (!fila.has(k)) fila.set(k, v); });
      if (++falhas > 2) { avisar(); break; }
      try { banco = await abrir(); } catch { /* tenta de novo */ }
      await new Promise((r) => setTimeout(r, 400));
    }
  }
  gravando = false;
}
export function gravarDado(k, v) {
  if (mem.get(k) === v) return;
  mem.set(k, v);
  if (banco) { fila.set(k, v); escoar(); if (canal) canal.postMessage([k, v]); return; }
  try { localStorage.setItem(k, v); } catch { if (reserva) avisar(); }
}
export function apagarDado(k) {
  mem.delete(k); prontos.delete(k);
  if (banco) { fila.set(k, null); escoar(); if (canal) canal.postMessage([k, null]); return; }
  try { localStorage.removeItem(k); } catch { /* ok */ }
}
if (import.meta.env && import.meta.env.DEV && typeof window !== 'undefined') window.__dados = { ler: lerDado, gravar: gravarDado, chaves: () => [...mem.keys()] };
