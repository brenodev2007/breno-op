import { MAN, RUA, LAB } from './mapas.js';

// Lanternas: iluminam o escuro e, se o mestre permitir, abrem a fumaça em volta. A fumaça não é apagada do mapa:
// fecha de novo atrás de quem anda. alcance: até onde a luz chega; abre: até onde ela vence a fumaça.
// token.lanterna = { tipo, ligada }
export const LANTERNAS = {
  tocha: { nome: 'Tocha', epoca: 'medieval', alcance: 5, abre: 2.6, cor: '#ff9a45', altura: 1.0, forca: 2.6 },
  lampiao: { nome: 'Lampião', epoca: 'medieval', alcance: 6, abre: 3, cor: '#ffc27a', altura: 0.5, forca: 2.4 },
  lanterna: { nome: 'Lanterna', epoca: 'contemporânea', alcance: 10, abre: 4.6, cone: Math.PI / 6, cor: '#eaf2ff', altura: 0.8, forca: 60 }
};
export const acesa = (t) => (t.lanterna && t.lanterna.ligada && LANTERNAS[t.lanterna.tipo]) || null;

// o que tampa a luz: paredes (móveis não)
export function opacos(tab) {
  const s = new Set(Object.keys(tab.muros || {}));
  if (tab.preset === 'mansao') MAN.paredes.forEach(([x, z]) => s.add(x + ',' + z));
  if (tab.preset === 'laboratorio') void LAB; // a divisória é de vidro: a luz passa
  if (tab.preset === 'rua') RUA.predios.forEach(([a, b]) => { for (let x = a; x <= b; x++) for (let z = 0; z <= 4; z++) s.add(x + ',' + z); });
  return s;
}
function ve(op, x0, z0, x1, z1) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0)) * 2;
  for (let i = 1; i < n; i++) {
    const x = Math.round(x0 + ((x1 - x0) * i) / n), z = Math.round(z0 + ((z1 - z0) * i) / n);
    if (x === x1 && z === z1) break;
    if (!(x === x0 && z === z0) && op.has(x + ',' + z)) return false;
  }
  return true;
}
// quanto cada casa está aberta (0 a 1) pela luz deste boneco
export function aberturas(tab, t, op = opacos(tab)) {
  const l = acesa(t), r = {}; if (!l) return r;
  const o = t.olhar || 0, n = Math.ceil(l.abre + 1);
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
    const x = t.x + i, z = t.z + j, d = Math.hypot(i, j); if (x < 0 || z < 0 || x >= tab.cols || z >= tab.rows) continue;
    let a = Math.max(0, Math.min(1, l.abre + 0.5 - d));
    if (l.cone && d > 1.5) { const g = Math.atan2(i, j) - o; a *= Math.max(0, Math.min(1, (l.cone + 0.22 - Math.abs(Math.atan2(Math.sin(g), Math.cos(g)))) / 0.22)); }
    if (a > 0 && ve(op, t.x, t.z, x, z)) r[x + ',' + z] = a;
  }
  return r;
}
// a fumaça deste instante: o que o mestre cobriu, menos o que as luzes estão abrindo agora.
// Guarda o último resultado: só refaz a conta se uma luz andou ou o mestre mexeu na fumaça.
const VAZIO = { abertas: {}, fechadas: new Set() };
const prontas = []; // a mesa e a cena perguntam com listas de bonecos diferentes
export function fumacaViva(tab) {
  const nevoa = tab.nevoa; if (!nevoa || !nevoa.length) return VAZIO;
  const luzes = tab.fogLanterna ? (tab.tokens || []).filter(acesa) : [], k = tab.cols + 'x' + tab.rows + (tab.preset || '') + luzes.map((t) => [t.x, t.z, (t.olhar || 0).toFixed(2), t.lanterna.tipo].join()).join(';');
  const ja = prontas.find((p) => p.nevoa === nevoa && p.muros === tab.muros && p.k === k); if (ja) return ja.v;
  const abertas = {}, op = luzes.length ? opacos(tab) : null;
  luzes.forEach((t) => Object.entries(aberturas(tab, t, op)).forEach(([c, a]) => { abertas[c] = Math.max(abertas[c] || 0, a); }));
  const v = { abertas, fechadas: new Set(nevoa.filter((c) => !(abertas[c] >= 0.5))) };
  prontas.unshift({ nevoa, muros: tab.muros, k, v }); prontas.length = Math.min(prontas.length, 4);
  return v;
}
