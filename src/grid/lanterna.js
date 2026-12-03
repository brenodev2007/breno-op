import { MAN, RUA, LAB } from './mapas.js';
import { CLIMAS } from './clima.js';

// Lanternas: iluminam o escuro e, se o mestre não desligar, deixam ver um pedaço da fumaça em volta (abre: o raio,
// em casas, que se enxerga na hora; a lanterna elétrica só no cone para onde aponta). Esse pedaço fecha de novo
// atrás de quem anda. Chama aberta também esquenta (calor): a névoa em volta evapora aos poucos e, evaporada,
// não volta. A tocha esquenta mais; o lampião, com a chama no vidro, menos; a lanterna elétrica não esquenta.
// token.lanterna = { tipo, ligada }
export const LANTERNAS = {
  tocha: { nome: 'Tocha', epoca: 'medieval', alcance: 5, abre: 2.2, calor: 1.25, cor: '#ff9a45', altura: 1.0, forca: 2.6 },
  lampiao: { nome: 'Lampião', epoca: 'medieval', alcance: 6, abre: 2.4, calor: 0.8, cor: '#ffc27a', altura: 0.5, forca: 2.4 },
  lanterna: { nome: 'Lanterna', epoca: 'contemporânea', alcance: 10, abre: 3.8, cone: Math.PI / 6, cor: '#eaf2ff', altura: 0.8, forca: 60 }
};
export const acesa = (t) => (t.lanterna && t.lanterna.ligada && LANTERNAS[t.lanterna.tipo]) || null;
// a luz abre a névoa a menos que o mestre tenha desligado (vem ligado: mapa novo não tem o campo)
export const tochaNaNevoa = (tab) => tab.luzNaNevoa !== false; // (o antigo fogLanterna vinha desligado e ficou gravado em mapas velhos: não vale mais)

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
  const l = acesa(t), r = {}; if (!l || !l.abre) return r;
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
  const luzes = tochaNaNevoa(tab) ? (tab.tokens || []).filter((t) => (acesa(t) || {}).abre) : [], k = tab.cols + 'x' + tab.rows + (tab.preset || '') + luzes.map((t) => [t.x, t.z, (t.olhar || 0).toFixed(2), t.lanterna.tipo].join()).join(';');
  const ja = prontas.find((p) => p.nevoa === nevoa && p.muros === tab.muros && p.k === k); if (ja) return ja.v;
  const abertas = {}, op = luzes.length ? opacos(tab) : null;
  luzes.forEach((t) => Object.entries(aberturas(tab, t, op)).forEach(([c, a]) => { abertas[c] = Math.max(abertas[c] || 0, a); }));
  const v = { abertas, fechadas: new Set(nevoa.filter((c) => !(abertas[c] >= 0.5))) };
  prontas.unshift({ nevoa, muros: tab.muros, k, v }); prontas.length = Math.min(prontas.length, 4);
  return v;
}

// Calor da chama sobre a névoa (física simplificada, por casa):
//  - o calor que chega cai com o quadrado da distância, q = P / (1 + d²), e parede o barra;
//  - o ar úmido recondensa a névoa num ritmo c (mais rápido com chuva e chão molhado, mais lento no calor);
//  - evaporação: dE/dt = q − c. Onde q < c (longe da chama) nada muda: por isso só um pouco em volta se abre,
//    e quanto mais longe, mais devagar;
//  - sem chama por perto, o que não chegou a evaporar volta a condensar devagar;
//  - E chega a 1: a névoa daquela casa evaporou de vez.
// Cada aparelho simula o mesmo e vê a névoa ralear; quem leva a tocha (ou o mestre, pelos NPCs) grava o que evaporou.
export const CALOR = { m: new Map(), v: 0 };
export const RAIO_CALOR = 2.8; // além disso (em casas) a tocha não vence a umidade
export const umidade = (tab) => 0.8 + 0.7 * ((CLIMAS[tab.clima] || CLIMAS.limpo).molhado || 0) - (tab.clima === 'quente' ? 0.15 : 0);
// avança dt segundos; devolve { idDoBoneco: [casas que acabaram de evaporar] }
export function aquecer(tab, dt, mapa = CALOR) {
  const m = mapa.m, nevoa = tab.nevoa || [], prontas = {};
  if (!tochaNaNevoa(tab) || !nevoa.length) { if (m.size) { m.clear(); mapa.v++; } return prontas; }
  const tem = new Set(nevoa), u = umidade(tab), fontes = (tab.tokens || []).filter((t) => (acesa(t) || {}).calor);
  const quente = new Map(); // casa -> [fluxo líquido, de quem é o fogo mais forte]
  if (fontes.length) {
    const op = opacos(tab), c = (P) => (P / (1 + RAIO_CALOR * RAIO_CALOR)) * u, n = Math.ceil(RAIO_CALOR);
    fontes.forEach((t) => {
      const P = acesa(t).calor;
      for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
        const k = (t.x + i) + ',' + (t.z + j); if (!tem.has(k)) continue;
        const q = P / (1 + i * i + j * j) - c(P); if (q <= 0 || !ve(op, t.x, t.z, t.x + i, t.z + j)) continue;
        const a = quente.get(k); quente.set(k, a ? [a[0] + q, a[1]] : [q, t.id]); // duas chamas somam
      }
    });
  }
  let mudou = false;
  quente.forEach(([q, id], k) => { const e = Math.min(1, (m.get(k) || 0) + q * dt); m.set(k, e); mudou = true; if (e >= 1) (prontas[id] = prontas[id] || []).push(k); });
  m.forEach((e, k) => {
    if (!tem.has(k)) { m.delete(k); mudou = true; return; }
    if (quente.has(k) || e >= 1) return;
    const r = e - 0.09 * u * dt; if (r <= 0) m.delete(k); else m.set(k, r); mudou = true;
  });
  if (mudou) mapa.v++;
  return prontas;
}
