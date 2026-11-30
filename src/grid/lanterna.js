import { MAN, RUA, LAB } from './mapas.js';

// Lanternas: iluminam o escuro e, se o mestre permitir, dissipam a fumaça aos poucos.
// token.lanterna = { tipo, ligada }
export const LANTERNAS = {
  tocha: { nome: 'Tocha', epoca: 'medieval', alcance: 5, cor: '#ff9a45', altura: 1.0, forca: 2.6 },
  lampiao: { nome: 'Lampião', epoca: 'medieval', alcance: 6, cor: '#ffc27a', altura: 0.5, forca: 2.4 },
  lanterna: { nome: 'Lanterna', epoca: 'contemporânea', alcance: 10, cone: Math.PI / 6, cor: '#eaf2ff', altura: 0.8, forca: 60 }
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
// casas com fumaça que a lanterna alcança, das mais próximas para as mais distantes
export function revelaveis(tab, t) {
  const l = acesa(t); if (!l || !(tab.nevoa || []).length) return [];
  const op = opacos(tab), o = t.olhar || 0, r = [];
  tab.nevoa.forEach((k) => {
    const [x, z] = k.split(',').map(Number), dx = x - t.x, dz = z - t.z, d = Math.hypot(dx, dz);
    if (d > l.alcance) return;
    if (l.cone && d > 1.5) { const a = Math.atan2(dx, dz) - o; if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) > l.cone) return; }
    if (ve(op, t.x, t.z, x, z)) r.push([d, k]);
  });
  return r.sort((a, b) => a[0] - b[0]).map((x) => x[1]);
}
