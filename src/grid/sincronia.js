// Diferenças do tabuleiro: em vez de mandar tudo, manda só o que mudou.
// Formato (o mesmo que aplicar_mudancas, no supabase/010, entende):
// { s: { campo: valor }, d: [campos apagados],
//   l: { lista: { s: { id: campos }, a: [itens novos, na ordem], d: [ids] } },   bonecos, elementos, tochas, marcas
//   m: { mapa: { s: { chave: valor }, d: [chaves] } }, paredes, pisos, água
//   n: { a: [casas], d: [casas] } }                   fumaça
const LISTAS = ['tokens', 'pecas', 'luzes', 'marcas'];
const MAPAS = ['muros', 'pisos', 'agua', 'relevo'];
const igual = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);
const comId = (l) => Array.isArray(l) && l.every((x) => x && x.id);
const obj = (o) => o && typeof o === 'object' && !Array.isArray(o);
const vazio = (o) => !Object.keys(o).length;

function difItem(a, b) {
  const r = {};
  Object.keys(b).forEach((k) => { if (!igual(a[k], b[k])) r[k] = b[k]; });
  Object.keys(a).forEach((k) => { if (b[k] === undefined && a[k] !== undefined && a[k] !== null) r[k] = null; });
  return r;
}
// o que muda de "a" para "b" (null = nada)
export function diferenca(a, b) {
  const p = {};
  new Set([...Object.keys(a), ...Object.keys(b)]).forEach((k) => {
    if (k === 'seq' || igual(a[k], b[k])) return;
    if (b[k] === undefined) (p.d = p.d || []).push(k);
    else if (k === 'nevoa' && Array.isArray(a[k]) && Array.isArray(b[k])) {
      const A = new Set(a[k]), B = new Set(b[k]), n = { a: b[k].filter((c) => !A.has(c)), d: a[k].filter((c) => !B.has(c)) };
      if (n.a.length || n.d.length) p.n = n;
    } else if (LISTAS.includes(k) && comId(a[k]) && comId(b[k])) {
      const A = new Map(a[k].map((x) => [x.id, x])), B = new Set(b[k].map((x) => x.id)), s = {}, novos = [];
      b[k].forEach((x) => { if (!A.has(x.id)) { novos.push(x); return; } const v = difItem(A.get(x.id), x); if (!vazio(v)) s[x.id] = v; });
      const d = a[k].filter((x) => !B.has(x.id)).map((x) => x.id);
      if (!vazio(s) || d.length || novos.length) (p.l = p.l || {})[k] = { s, a: novos, d };
    } else if (MAPAS.includes(k) && obj(a[k]) && obj(b[k])) (p.m = p.m || {})[k] = { s: Object.fromEntries(Object.entries(b[k]).filter(([c, v]) => a[k][c] !== v)), d: Object.keys(a[k]).filter((c) => b[k][c] === undefined) };
    else (p.s = p.s || {})[k] = b[k];
  });
  return vazio(p) ? null : p;
}
// aplica uma diferença, sem mexer no original
export function aplicar(t, p) {
  const n = { ...t, ...(p.s || {}) };
  (p.d || []).forEach((k) => { delete n[k]; });
  Object.entries(p.l || {}).forEach(([k, { s, a, d }]) => {
    const fora = new Set(d), l = (n[k] || []).filter((x) => !fora.has(x.id)).map((x) => (s[x.id] ? { ...x, ...s[x.id] } : x)), tem = new Set(l.map((x) => x.id));
    n[k] = [...l, ...a.filter((x) => !tem.has(x.id))];
  });
  Object.entries(p.m || {}).forEach(([k, { s, d }]) => { const o = { ...(n[k] || {}), ...s }; d.forEach((c) => { delete o[c]; }); n[k] = o; });
  if (p.n) { const d = new Set(p.n.d), l = (n.nevoa || []).filter((c) => !d.has(c)), tem = new Set(l); n.nevoa = [...l, ...p.n.a.filter((c) => !tem.has(c))]; }
  return n;
}
// estado do servidor + mudanças que ele ainda não tem
export const reaplicar = (servidor, fila) => fila.reduce((t, f) => aplicar(t, f.p), servidor);
