import { CATALOGO } from './catalogo.js';

// Mapas montados pelo mestre: piso, paredes e peças guardados no próprio tabuleiro.
// tab.piso (material) · tab.pisos { "x,z": material } · tab.muros { "x,z": material }
// tab.pecas [{ id, k (catálogo | 'img' | 'glb'), x, z, r (radianos), s, y, url }]

export const ESCALA_M = 0.74; // metros → casas (uma pessoa tem 1,3 casa)
export const MATERIAIS = { tabuas: 'Assoalho', madeira: 'Madeira velha', pedra: 'Paralelepípedo', tijolo: 'Tijolo', rocha: 'Rocha', reboco: 'Reboco', concreto: 'Concreto', folhas: 'Terra', terra: 'Musgo', grama: 'Grama', mata: 'Folhas secas', lama: 'Lama', cascalho: 'Cascalho', neve: 'Neve', penedo: 'Penedo', palha: 'Palha', ladrilho: 'Mármore xadrez', azulejo: 'Azulejo', marmore: 'Mármore', asfalto: 'Asfalto', carpete: 'Carpete', tecido: 'Tecido', metal: 'Metal', telha: 'Telha' };

// fundo: quanto escava o terreno · raso/cor: cor na beira e no fundo · vel: correnteza · espuma
export const AGUAS = {
  rio: { nome: 'Rio', cor: '#0d2f33', raso: '#4f6b5c', rug: 0.05, onda: 1.15, vel: 0.55, opaca: 0.8, espuma: 0.85, fundo: 0.95, bloqueia: true },
  raso: { nome: 'Água rasa', cor: '#2b5f5c', raso: '#8fa58c', rug: 0.05, onda: 0.55, vel: 0.12, opaca: 0.5, espuma: 0.2, fundo: 0.38 },
  pantano: { nome: 'Pântano', cor: '#1a2412', raso: '#4d4e2c', rug: 0.26, onda: 0.16, vel: 0.04, opaca: 2.2, espuma: 0.08, fundo: 0.42 },
  mistica: { nome: 'Água mística', cor: '#0b4a44', raso: '#3fe0c0', rug: 0.08, onda: 0.4, vel: 0.22, opaca: 0.55, espuma: 0.15, fundo: 0.3 },
  sangue: { nome: 'Sangue', cor: '#2a0202', raso: '#5a0808', rug: 0.1, onda: 0.25, vel: 0.05, opaca: 4, espuma: 0, fundo: 0.3 }
};

// o que está escrito numa placa (no pântano, a placa nasce com o nome do lugar)
export const textoDaPlaca = (p, tab) => (p.texto !== undefined && p.texto !== null ? p.texto : tab.entorno === 'pantano' ? 'Pântano de Väinö' : '');
// casas ocupadas por uma peça
export function casasDaPeca(p) {
  const c = CATALOGO[p.k];
  if (p.k === 'img' || (c && (c.solto || c.alto || c.ponte)) || (p.y || 0) > 1.2) return [];
  if (!c) return [[p.x, p.z]];
  return c.oco ? partesDaCasa(p, c).fechado : area(p, c);
}
function area(p, c) {
  const q = Math.round((p.r || 0) / (Math.PI / 2)) % 2, s = ESCALA_M * (p.s || 1);
  const w = Math.max(1, Math.round((q ? c.d : c.w) * s)), d = Math.max(1, Math.round((q ? c.w : c.d) * s)), l = [];
  for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) l.push([p.x + i - Math.floor((w - 1) / 2), p.z + j - Math.floor((d - 1) / 2)]);
  return l;
}
// casa em que se entra: a beirada bloqueia (parede e móveis encostados), menos a porta; o miolo é livre
function partesDaCasa(p, c) {
  const l = area(p, c), cx = l.reduce((s, q) => s + q[0], 0) / l.length, cz = l.reduce((s, q) => s + q[1], 0) / l.length, r = p.r || 0, co = Math.round(Math.cos(r)), se = Math.round(Math.sin(r));
  const X = Math.max(...l.map(([x, z]) => Math.abs((x - cx) * co - (z - cz) * se))), Z = Math.max(...l.map(([x, z]) => Math.abs((x - cx) * se + (z - cz) * co))), fechado = [], livre = [];
  l.forEach(([x, z]) => {
    const a = (x - cx) * co - (z - cz) * se, b = (x - cx) * se + (z - cz) * co, borda = Math.abs(a) > X - 0.1 || Math.abs(b) > Z - 0.1, porta = b > Z - 0.1 && Math.abs(a - c.oco.porta) < 0.4;
    ((borda && !porta) || c.oco.dentro.some(([u, v]) => Math.abs(u - a) < 0.3 && Math.abs(v - b) < 0.3) ? fechado : livre).push([x, z]);
  });
  return { fechado, livre };
}
// "x,z" → a casa (peça) que ocupa aquela casa do mapa, por dentro
let ultI = null;
export function casasInternas(tab) {
  if (ultI && ultI.p === tab.pecas) return ultI.m;
  const m = new Map(); (tab.pecas || []).forEach((p) => { const c = CATALOGO[p.k]; if (c && c.oco) area(p, c).forEach(([x, z]) => m.set(x + ',' + z, p)); });
  ultI = { p: tab.pecas, m }; return m;
}
// pinta o mapa inteiro com um tipo de água, como se fosse um piso
export function encherDeAgua(tab, tipo) {
  const a = {}; for (let x = 0; x < tab.cols; x++) for (let z = 0; z < tab.rows; z++) a[x + ',' + z] = tipo;
  tab.agua = a; if (AGUAS[tipo].bloqueia) tab.aguaAndar = true; // senão ninguém sairia do lugar
  return tab;
}
// troca o tipo de toda a água que já existe, sem mudar o desenho
export function trocarAgua(tab, tipo) { Object.keys(tab.agua || {}).forEach((k) => { tab.agua[k] = tipo; }); return tab; }
// onde tem água seca, e onde está seco enche
export function inverterAgua(tab, tipo) {
  const a = {}; for (let x = 0; x < tab.cols; x++) for (let z = 0; z < tab.rows; z++) { const k = x + ',' + z; if (!(tab.agua || {})[k]) a[k] = tipo; }
  tab.agua = a; if (AGUAS[tipo].bloqueia && Object.keys(a).length > tab.cols * tab.rows * 0.6) tab.aguaAndar = true;
  return tab;
}
// casas de ponte (dá para andar por cima)
export function casasDePonte(tab) { const s = new Set(); (tab.pecas || []).forEach((p) => { const c = CATALOGO[p.k]; if (c && c.ponte) area(p, c).forEach(([x, z]) => s.add(x + ',' + z)); }); return s; }
// deslocamento do centro quando a peça ocupa um número par de casas
export function centroDaPeca(p) {
  const c = CATALOGO[p.k], l = c && (c.ponte || c.oco) ? area(p, c) : casasDaPeca(p); if (!l.length) return [p.x, p.z];
  return [l.reduce((s, c) => s + c[0], 0) / l.length, l.reduce((s, c) => s + c[1], 0) / l.length];
}
export function bloqueiosConstrucao(tab) {
  const b = new Set(Object.keys(tab.muros || {}));
  // rio fundo só se atravessa por ponte; água rasa e pântano dá para andar
  Object.entries(tab.agua || {}).forEach(([k, t]) => { if ((AGUAS[t] || {}).bloqueia && !tab.aguaAndar) b.add(k); });
  (tab.pecas || []).forEach((p) => { const c = CATALOGO[p.k]; if (c && c.ponte) area(p, c).forEach(([x, z]) => b.delete(x + ',' + z)); });
  (tab.pecas || []).forEach((p) => casasDaPeca(p).forEach(([x, z]) => b.add(x + ',' + z)));
  return b;
}

// ---- mapas-base: prontos para usar e para o mestre modificar ----
export function obra() {
  const t = { pecas: [], muros: {}, pisos: {}, agua: {}, relevo: {} }; let n = 0;
  const ret = (o, m, x0, z0, x1, z1) => { for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) o[x + ',' + z] = m; };
  return {
    t,
    relevo: (h, x0, z0, x1, z1) => ret(t.relevo, h, x0, z0, x1, z1),
    agua: (m, ...r) => ret(t.agua, m, ...r),
    piso: (m, ...r) => ret(t.pisos, m, ...r),
    parede: (m, ...r) => ret(t.muros, m, ...r),
    vao: (...l) => l.forEach(([x, z]) => delete t.muros[x + ',' + z]),
    sala(m, x0, z0, x1, z1) { this.parede(m, x0, z0, x1, z0); this.parede(m, x0, z1, x1, z1); this.parede(m, x0, z0, x0, z1); this.parede(m, x1, z0, x1, z1); },
    por: (k, x, z, g = 0, e = {}) => t.pecas.push({ id: 'b' + (n++), k, x, z, r: (g * Math.PI) / 180, s: 1, ...e })
  };
}
export const BASES = {
  // só água e árvores: canais tortos entre a mata alagada e um lago no meio, com a árvore mais velha
  brejo: () => {
    const o = obra(), W = 84, D = 66, por = o.por; Object.assign(o.t, { piso: 'lama', entorno: 'pantano', entAlt: 0.4, mataDens: 2.6, mataTipo: 'retorcida', vegeta: 0, clima: 'mofo', tom: 'musgo' });
    o.agua('pantano', 0, 0, W - 1, D - 1);
    let sm = 4421; const rnd = () => { sm = (sm * 16807) % 2147483647; return (sm - 1) / 2147483646; };
    // por onde se anda: o canal da chegada, o lago e os braços que saem dele
    const vias = [[42, 64, 40, 52, 3], [40, 52, 45, 44, 2.6], [45, 44, 42, 33, 3], [42, 33, 24, 37, 2.2], [24, 37, 12, 49, 2.2], [42, 33, 60, 27, 2.2], [60, 27, 73, 14, 2.4], [42, 33, 33, 18, 2.1], [33, 18, 14, 13, 2.2], [60, 27, 68, 47, 2.1], [33, 18, 50, 8, 1.9], [68, 47, 55, 57, 1.9]];
    const clareiras = [[42, 31, 8.5, 6.5], [12, 50, 5, 4.5], [73, 13, 5, 4.5], [14, 12, 5, 4], [69, 48, 4.6, 4.2], [50, 7, 3.6, 3], [42, 60, 4, 3.4]];
    const livre = (x, z) => { const X = x + Math.sin(z * 0.33) * 1.2, Z = z + Math.cos(x * 0.29) * 1.1; return Math.max(...vias.map(([a, b, c, d, l]) => { const q = Math.max(0, Math.min(1, ((X - a) * (c - a) + (Z - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2))); return l - Math.hypot(X - a - (c - a) * q, Z - b - (d - b) * q); }), ...clareiras.map(([a, b, rx, rz]) => (1 - Math.hypot((x - a) / rx, (z - b) / rz)) * rx)); };
    const ocup = [], cabe = (x, z, d) => ocup.every(([a, b, q]) => Math.hypot(a - x, b - z) >= (d + q) / 2), ok = (x, z) => x > 2 && z > 2 && x < W - 3 && z < D - 3;
    const marco = (k, x, z, g, e, d = 3) => { por(k, x, z, g, e); ocup.push([x, z, d]); };
    // as árvores mais velhas: a maior no meio do lago, as outras no fim de cada braço
    marco('arvore_gigante', 42, 28, 0, { s: 2.1 }, 8); marco('arvore_figueira', 10, 52, 135, { s: 1.5 }, 5); marco('arvore_gigante', 76, 11, -55, { s: 1.45 }, 5); marco('arvore_figueira', 11, 10, 50, { s: 1.5 }, 5); marco('arvore_gigante', 72, 50, -115, { s: 1.3 }, 5); marco('arvore_figueira', 50, 4, 0, { s: 1.2 }, 4); marco('arvore_gigante', 37, 46, 95, { s: 1.1 }, 4); marco('arvore_figueira', 50, 38, -100, { s: 1.15 }, 4);
    [[35, 25, 20], [51, 26, 200], [16, 46, 90], [69, 17, 30], [18, 16, 250], [64, 45, 140], [47, 52, 310]].forEach(([x, z, g], i) => marco('arvore_cipos', x, z, g, { s: 1.05 + (i % 3) * 0.15 }, 4));
    // a mata alagada: beira dos canais mais rala, o resto fechado
    const KS = ['cipreste', 'mangue', 'cipreste_torto', 'arvore_contorcida', 'cipreste', 'arvore_garra', 'mangue', 'arvore_espiral', 'cipreste', 'arvore_partida'];
    for (let t = 0, n = 0; t < 6000 && n < 300; t++) { const x = 3 + Math.floor(rnd() * (W - 6)), z = 3 + Math.floor(rnd() * (D - 6)), l = livre(x, z), d = l > -2.5 ? 2.6 : 3.1; if (l > -1.2 || !ok(x, z) || !cabe(x, z, d)) continue; const k = KS[n % KS.length], gr = l < -4; marco(k, x, z, rnd() * 360, { s: /cipreste/.test(k) ? (gr ? 1.05 : 0.8) + rnd() * 0.45 : 0.8 + rnd() * 0.5 }, d); n++; }
    // raízes que furam a água e troncos caídos: não fecham a passagem
    for (let t = 0, n = 0; t < 4000 && n < 80; t++) { const x = 3 + Math.floor(rnd() * (W - 6)), z = 3 + Math.floor(rnd() * (D - 6)), l = livre(x, z); if (l > 0.4 || l < -4 || !cabe(x, z, 1.4)) continue; ocup.push([x, z, 1]); por(['joelhos_raiz', 'joelhos_raiz', 'raiz_arco', 'joelhos_raiz', 'tronco_fino'][n % 5], x, z, rnd() * 360, { s: 0.8 + rnd() * 0.7, ...(n % 5 === 4 ? { y: 0.28 } : {}) }); n++; }
    for (let t = 0, n = 0; t < 3000 && n < 34; t++) { const x = 3 + Math.floor(rnd() * (W - 6)), z = 3 + Math.floor(rnd() * (D - 6)), l = livre(x, z); if (l > 0 || l < -3 || !cabe(x, z, 1.6)) continue; ocup.push([x, z, 1]); por('vinhas_negras', x, z, rnd() * 360, { s: 0.9 + rnd() * 0.5, y: 0.3 }); n++; }
    // o que se mexe: mãos, corpos, bolhas, brilhos frios e névoa
    [[39, 35], [46, 34], [36, 30], [44, 44], [27, 37], [14, 48], [66, 21], [34, 20], [18, 13], [67, 44], [41, 55]].forEach(([x, z], i) => { por('maos_afogadas', x, z, i * 67, { y: 0.3 }); if (i % 2) por('bolhas', x + 1, z + 1, 0, { y: 0.3 }); });
    [[47, 31, 40], [30, 36, 200], [70, 16, 100], [12, 47, 300]].forEach(([x, z, g]) => por('afogado', x, z, g, { y: 0.33 })); [[38, 27, 30], [16, 14, 60], [66, 47, 250]].forEach(([x, z, g]) => por('afogado_erguido', x, z, g, { y: 0.25 }));
    [[35, 35], [49, 30], [43, 50], [43, 33], [13, 49], [74, 14], [20, 40], [66, 22], [26, 16], [70, 44], [12, 46]].forEach(([x, z]) => por('fogo_fatuo', x, z, 0, { y: 0.35 }));
    [[36, 34], [48, 28], [42, 57], [16, 45], [70, 18], [24, 16], [64, 40], [28, 36], [54, 12]].forEach(([x, z], i) => por('bruma', x, z, i * 50, { s: 1.25, y: 0.35 })); [[22, 24], [60, 18], [58, 48], [26, 52], [78, 34]].forEach(([x, z], i) => por('nuvem_grande', x, z, i * 70, { y: 0.4 })); [[40, 38], [14, 50], [72, 16]].forEach(([x, z]) => por('esporos', x, z, 0, { y: 0.4 })); [[37, 52], [52, 33], [30, 22], [62, 24]].forEach(([x, z], i) => por('corvo', x, z, i * 80, { y: 0.1, s: 1.15 }));
    return o.t;
  },
  afogados: () => {
    const o = obra(); Object.assign(o.t, { piso: 'terra', entorno: 'pantano', entAlt: 1, mataDens: 2, mataTipo: 'retorcida', vegeta: 1, clima: 'mofo' });
    const W = 76, D = 62, CX = 38, CZ = 30, cx = 24, ang = (x, z) => Math.atan2(z - CZ, x - CX), por = o.por;
    // o desenho da ilha foi feito em 48×40; aqui ele é ampliado e centrado no mapa maior
    o.por = (k, x, z, g, e) => por(k, Math.round(CX + (x - 24) * 1.22), Math.round(CZ + (z - 19) * 1.22), g, e);
    // contorno irregular: enseadas e pontas. d < 1 é a ilha
    const raio = (a) => 1 + Math.sin(a * 3 + 1) * 0.07 + Math.sin(a * 5 + 2.3) * 0.06 + Math.sin(a * 9) * 0.035 + Math.sin(a * 14 + 1) * 0.018;
    const dist = (x, z) => Math.hypot((x - CX) / 28.5, (z - CZ) / 23.5) / raio(ang(x, z));
    const pocas = [[23, 36, 5, 3.4], [53, 40, 5.6, 3.4], [51, 18, 4.4, 2.8], [33, 44, 3.2, 2], [18, 26, 3, 2.8], [44, 47, 2.8, 1.8], [60, 28, 2.4, 3]];
    const agua = (x, z) => dist(x, z) > 1 || pocas.some(([a, b, rx, rz], i) => Math.hypot((x - a) / rx, (z - b) / rz) + Math.sin(x * 1.3 + z + i) * 0.13 < 1);
    // a trilha de chegada sai da margem sul e sobe até a pira
    const trilha = (x, z) => z > 33 && z < 57 && Math.abs(x - (38 + Math.sin(z * 0.35) * 1.4)) < 1.7;
    for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) if (agua(x, z) && !trilha(x, z)) o.t.agua[x + ',' + z] = 'pantano';
    // quanto mais longe da água, mais alto o chão: a margem é rasa e a água fica sempre nivelada
    const seco = new Map(); let onda = Object.keys(o.t.agua); onda.forEach((k) => seco.set(k, 0));
    for (let n = 1; onda.length && n < 14; n++) { const prox = []; onda.forEach((k) => { const [x, z] = k.split(',').map(Number); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = (x + a) + ',' + (z + b); if (x + a < 0 || z + b < 0 || x + a >= W || z + b >= D || seco.has(q)) continue; seco.set(q, n); prox.push(q); } }); onda = prox; }
    for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) {
      const k = x + ',' + z, n = seco.has(k) ? seco.get(k) : 14; if (o.t.agua[k]) continue;
      const alto = Math.max(0, n - 1.6) * 0.14, monte = Math.max(0, Math.sin(x * 0.42 + 1) * Math.cos(z * 0.37 + x * 0.08)) * 0.5 * Math.min(1, n / 5), pira = Math.max(0, 1 - Math.hypot(x - CX, z - 26) / 13) * 0.55;
      const h = Math.round(Math.min(1.5, alto * 0.75 + monte + pira) * 8) / 8; if (h > 0.1 && !trilha(x, z)) o.t.relevo[k] = h; else if (trilha(x, z) && n > 2) o.t.relevo[k] = Math.round(Math.min(0.6, alto * 0.6) * 8) / 8;
      const m = Math.sin(x * 0.37 + 2) * Math.cos(z * 0.41 + x * 0.13);
      if (trilha(x, z)) o.piso(Math.sin(z * 1.1) > 0.2 ? 'lama' : 'folhas', x, z, x, z); else if (n <= 2 || m > 0.5) o.piso('lama', x, z, x, z); else if (m < -0.5) o.piso('mata', x, z, x, z);
      if (Math.hypot(x - CX, (z - 27) * 1.1) < 8.6 + Math.sin(ang(x, z) * 6) * 0.6) o.piso('cascalho', x, z, x, z);
    }
    // a pira no alto do monte de pedras, cercada de lajes
    o.por('pira_pedras', cx, 16); o.por('brasas', cx, 16, 0, { y: 6.5, s: 1.5 });
    [[18, 14, 'laje_b', 20], [18, 18, 'laje_a', 70], [20, 21, 'laje_b', 150], [24, 22, 'laje_a', 10], [28, 21, 'laje_b', 220], [30, 17, 'laje_a', 300], [30, 13, 'laje_b', 100], [27, 10, 'laje_a', 40], [21, 10, 'laje_b', 250], [24, 9, 'laje_c', 130], [22, 24, 'laje_c', 60], [27, 24, 'laje_a', 190], [16, 16, 'laje_c', 310], [32, 15, 'laje_c', 15]].forEach(([x, z, k, g]) => o.por(k, x, z, g, { s: 1.15 }));
    o.por('esqueleto_espada', 22, 20, 160, { s: 1.15 }); o.por('pedras_soltas', 26, 20); o.por('pedras_soltas', 19, 12, 80); o.por('espada_cravada', 29, 23, 40);
    // a grande árvore contorcida, entre pedregulhos
    o.por('arvore_contorcida', 11, 10, 20, { s: 1.75 }); o.por('pedra_musgo', 14, 12, 30); o.por('pedregulho', 8, 8, 200, { s: 1.2 }); o.por('pedra_inclinada', 8, 12, 60); o.por('pedras_soltas', 12, 13); o.por('arbusto_claro', 13, 10); o.por('arbusto_claro', 10, 12, 90); o.por('hera', 13, 14); o.por('raiz_arco', 15, 8, 40); o.por('corvo', 16, 10, 200);
    // a carroça tombada
    o.por('carroca_tombada', 39, 18, -25, { s: 1.2 }); o.por('tronco_fino', 36, 21, 25); o.por('tronco_fino', 41, 22, 100); o.por('roda_quebrada', 42, 16, 60); o.por('wooden_crate_01', 37, 16, 40); o.por('Barrel_01', 41, 20, 0); o.por('afogado', 36, 27, 60); o.por('placa', 34, 23, -20);
    // a mata fechada do sudoeste
    o.por('arbusto_mata', 9, 29, 0, { s: 1.15 }); o.por('arbusto_mata', 13, 31, 130); o.por('arbusto_denso', 6, 26, 40); o.por('arbusto_podre', 16, 28, 200); o.por('arbusto_denso', 11, 34, 70); o.por('tronco_oco', 15, 25, 20); o.por('cogumelo_gigante', 18, 27); o.por('totem_ossos', 17, 32, 20); o.por('cipos', 8, 24, 60);
    // ruínas
    o.por('lajes_quebradas', 6, 19, 30, { s: 1.2 }); o.por('muro_ruina', 10, 17, 75); o.por('coluna_quebrada', 35, 13, 20); o.por('lajes_quebradas', 37, 12, 200, { s: 1.2 }); o.por('arco_pedra', 24, 28, 0, { s: 1.7 }); o.por('lajes_quebradas', 41, 11, 80); o.por('sino', 31, 6, 15); o.por('forca', 18, 5, -15); o.por('pedra_pontuda', 15, 21, 100); o.por('pedra_pontuda', 34, 20, 10, { s: 0.8 });
    // afogados
    [[12, 24], [10, 23], [35, 26], [38, 28], [35, 9], [20, 30], [8, 16]].forEach(([x, z], i) => { o.por('maos_afogadas', x, z, i * 70, { y: 0.15 }); if (i % 2 === 0) o.por('bolhas', x + 1, z, 0, { y: 0.2 }); }); o.por('afogado', 14, 25, 200, { y: 0.2 }); o.por('naufragio', 38, 27, 60, { s: 0.85 }); o.por('tentaculos', 34, 8, 30, { s: 0.8 }); [[9, 25], [15, 23], [33, 28], [39, 25], [32, 9], [37, 8], [18, 31], [22, 30], [7, 18]].forEach(([x, z], i) => o.por('juncos', x, z, i * 50, { s: 1.2 })); o.por('vitoria_regia', 11, 25); o.por('vitoria_regia', 37, 26);
    // árvores e moitas horripilantes em volta
    [[7, 5, 'arvore_garra'], [13, 4, 'arvore_espiral'], [24, 3, 'arvore_garra'], [35, 4, 'arvore_contorcida'], [41, 8, 'arvore_garra'], [44, 14, 'arvore_espiral'], [45, 22, 'arvore_garra'], [42, 29, 'arvore_contorcida'], [35, 33, 'arvore_garra'], [13, 36, 'arvore_garra'], [5, 22, 'arvore_espiral'], [4, 14, 'arvore_garra'], [31, 29, 'arvore_garra'], [18, 23, 'arvore_garra']].forEach(([x, z, k], i) => o.por(k, x, z, i * 67, { s: 0.85 + (i % 4) * 0.2 }));
    [[10, 4], [16, 3], [20, 4], [28, 4], [38, 6], [43, 11], [45, 18], [43, 25], [39, 32], [32, 34], [20, 35], [6, 30], [3, 18], [5, 11], [30, 26], [33, 17], [27, 30]].forEach(([x, z], i) => o.por(['arbusto_denso', 'arbusto_podre', 'espinheiro', 'arbusto_mata', 'arbusto_denso'][i % 5], x, z, i * 55, { s: 0.8 + (i % 3) * 0.2 }));
    [[17, 8], [33, 11], [12, 20], [27, 27], [38, 23], [22, 33], [9, 21], [40, 14], [30, 31], [19, 25]].forEach(([x, z], i) => o.por(['hera', 'arbusto_claro', 'fern_02', 'capim_alto', 'urtiga'][i % 5], x, z, i * 40));
    [[3, 8], [44, 8], [46, 28], [4, 34], [28, 37], [21, 2]].forEach(([x, z], i) => o.por(i % 2 ? 'pedregulho' : 'pedra_musgo', x, z, i * 60, { s: 1.1 }));
    [[28, 6], [13, 16], [38, 31], [26, 31], [6, 27]].forEach(([x, z], i) => o.por('poca', x, z, i * 60, { s: 1 + (i % 3) * 0.25 }));
    // névoa, luzes e presenças
    [[15, 14], [34, 22], [13, 28], [28, 8], [20, 28], [40, 12]].forEach(([x, z], i) => o.por('nuvem', x, z, i * 40)); [[12, 24], [36, 27], [24, 31], [35, 9], [8, 17], [20, 7], [40, 19]].forEach(([x, z]) => o.por('bruma', x, z, 0, { s: 1.2 }));
    o.por('lanterna_galho', 23, 32, 160); o.por('lanterna_galho', 31, 21, 20); o.por('lanterna_galho', 14, 18, 200); o.por('fogo_fatuo', 36, 25); o.por('fogo_fatuo', 11, 26); o.por('vagalumes', 14, 30); o.por('vagalumes', 40, 21); o.por('esporos', 18, 28); o.por('esporos', 9, 11); o.por('olhos', 8, 31, 40); o.por('olhos', 43, 27, -60); o.por('olhos', 6, 6, 60); o.por('raios_luz', 33, 7, 0); o.por('raios_luz', 12, 9, 40); o.por('raios_luz', 40, 15, 0);
    // ---- daqui em diante as posições já são as do mapa grande ----
    o.por = por;
    const seguro = (x, z, r = 0) => { for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (o.t.agua[(x + a) + ',' + (z + b)] || x + a < 0 || z + b < 0 || x + a >= W || z + b >= D) return false; return true; };
    const molhado = (x, z) => !!o.t.agua[x + ',' + z] && dist(x, z) > 1.02;
    const ocup = new Set(); o.t.pecas.forEach((p) => casasDaPeca(p).forEach(([x, z]) => ocup.add(x + ',' + z)));
    let sm = 97; const rnd = () => { sm = (sm * 16807) % 2147483647; return (sm - 1) / 2147483646; };
    const espalhar = (ks, n, onde, e) => { for (let t = 0, f = 0; t < n * 30 && f < n; t++) { const x = 2 + Math.floor(rnd() * (W - 4)), z = 2 + Math.floor(rnd() * (D - 4)); if (!onde(x, z) || trilha(x, z) || trilha(x + 1, z) || trilha(x - 1, z)) continue; const p = { k: ks[f % ks.length], x, z, r: rnd() * 6.28, ...e(f) }, cs = casasDaPeca(p); if (ocup.has(x + ',' + z) || cs.some(([a, b]) => a < 0 || b < 0 || a >= W || b >= D || ocup.has(a + ',' + b) || trilha(a, b))) continue; cs.forEach(([a, b]) => ocup.add(a + ',' + b)); ocup.add(x + ',' + z); por(p.k, x, z, 0, { ...e(f), r: p.r }); f++; } };
    const margem = (x, z) => seguro(x, z) && !seguro(x, z, 2), miolo = (x, z) => seguro(x, z, 2) && Math.hypot(x - CX, z - 27) > 11, raso = (x, z) => molhado(x, z) && !molhadoLonge(x, z), molhadoLonge = (x, z) => dist(x, z) > 1.2;
    // margem: juncos, raízes expostas, troncos caídos e pedras com musgo
    espalhar(['juncos'], 46, (x, z) => (margem(x, z) || raso(x, z)), (i) => ({ s: 1 + (i % 4) * 0.2 }));
    espalhar(['root_cluster_02', 'pine_roots', 'single_root'], 18, margem, (i) => ({ s: 1.1 + (i % 3) * 0.35 }));
    espalhar(['dead_tree_trunk_02', 'dead_tree_trunk', 'tronco_fino'], 9, (x, z) => margem(x, z) || raso(x, z), (i) => ({ s: 0.9 + (i % 3) * 0.2 }));
    espalhar(['rock_07', 'stone_01'], 34, (x, z) => seguro(x, z), (i) => ({ s: 1.4 + (i % 4) * 0.8 }));
    espalhar(['boulder_01', 'matacao2'], 8, margem, (i) => ({ s: 0.7 + (i % 3) * 0.2 }));
    // miolo: tocos, galhos secos, samambaias e mato de verdade (modelos escaneados)
    espalhar(['tree_stump_01', 'tree_stump_02'], 8, miolo, (i) => ({ s: 0.8 + (i % 3) * 0.2 }));
    espalhar(['dry_branches_medium_01'], 14, miolo, (i) => ({ s: 0.9 + (i % 3) * 0.3 }));
    espalhar(['fern_02', 'urtiga', 'mato', 'arbusto_seco', 'hera', 'cascas'], 62, (x, z) => seguro(x, z, 1) && Math.hypot(x - CX, z - 27) > 9, (i) => ({ s: 0.9 + (i % 4) * 0.22 }));
    espalhar(['arvore_garra', 'arvore_espiral', 'arvore_garra', 'arvore_contorcida'], 20, miolo, (i) => ({ s: 0.95 + (i % 5) * 0.17 }));
    espalhar(['arbusto_denso', 'arbusto_podre', 'espinheiro'], 16, miolo, (i) => ({ s: 0.75 + (i % 3) * 0.2 }));
    espalhar(['poca'], 8, miolo, (i) => ({ s: 1 + (i % 3) * 0.3 }));
    // dentro da água: árvores afogadas, mãos, restos e névoa rasteira
    espalhar(['arvore_garra', 'arvore_morta', 'arvore_garra', 'arvore_torta'], 30, (x, z) => molhado(x, z), (i) => ({ s: 0.8 + (i % 5) * 0.18 }));
    espalhar(['maos_afogadas'], 9, raso, () => ({ y: 0.15 })); espalhar(['afogado'], 5, raso, () => ({ y: 0.28 }));
    espalhar(['vitoria_regia'], 20, (x, z) => molhado(x, z), (i) => ({ s: 0.8 + (i % 4) * 0.25 }));
    espalhar(['estaca'], 9, raso, (i) => ({ s: 0.9 + (i % 3) * 0.15 })); espalhar(['lajes_quebradas'], 3, raso, () => ({ s: 1.1 }));
    espalhar(['bolhas'], 7, raso, () => ({ y: 0.2 })); espalhar(['fogo_fatuo'], 6, (x, z) => molhado(x, z), () => ({}));
    espalhar(['bruma'], 18, (x, z) => molhado(x, z), (i) => ({ s: 1.3 + (i % 3) * 0.3 }));
    espalhar(['nuvem_grande'], 9, (x, z) => dist(x, z) > 1.28, (i) => ({ s: 0.8 + (i % 3) * 0.2, y: -0.2 }));
    // a chegada: um trapiche podre, o barco e uma luz fraca
    por('doca', 38, 56); por('doca', 38, 58); por('barco', 42, 57, 12, { s: 0.9 }); por('lanterna_galho', 36, 53, 200); por('placa', 41, 52, -14, { s: 1.2, texto: 'Pântano de Väinö' }); por('estaca', 36, 58); por('estaca', 40, 59);
    por('naufragio', 13, 47, 120, { s: 0.8 }); por('naufragio', 64, 12, 40, { s: 0.8 }); por('forca', 66, 44, 60); por('sino', 10, 18, 40);
    // vestígios: gente que se perdeu aqui, e quem tentou guiá-la
    espalhar(['trapos_galho'], 9, (x, z) => seguro(x, z) && Math.hypot(x - CX, z - 27) > 8, (i) => ({ s: 0.9 + (i % 3) * 0.15 }));
    espalhar(['pertences'], 7, (x, z) => seguro(x, z), () => ({ s: 1.05 })); espalhar(['cova_rasa'], 6, miolo, (i) => ({ s: 0.9 + (i % 2) * 0.15 }));
    espalhar(['oferendas'], 3, (x, z) => seguro(x, z, 1) && Math.hypot(x - CX, z - 27) > 10, () => ({})); espalhar(['pedra_entalhada'], 3, miolo, () => ({ s: 1.1 }));
    espalhar(['pote_barro'], 4, (x, z) => seguro(x, z), () => ({})); const reto = (x, z) => seguro(x, z, 1) && [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]].every(([a, b]) => Math.abs((o.t.relevo[(x + a) + ',' + (z + b)] || 0) - (o.t.relevo[x + ',' + z] || 0)) < 0.13); espalhar(['lodo_negro'], 8, reto, (i) => ({ s: 0.45 + (i % 3) * 0.12, y: -0.02 }));
    espalhar(['vinhas_negras'], 11, (x, z) => seguro(x, z), (i) => ({ s: 0.8 + (i % 4) * 0.3, y: -0.16 + (i % 3) * 0.05 })); espalhar(['mosteiro_ermo'], 1, miolo, () => ({}));
    espalhar(['afogado_erguido'], 8, raso, () => ({ y: 0.3 })); espalhar(['cranios'], 2, margem, () => ({})); espalhar(['esqueleto'], 3, margem, () => ({ s: 1.1 }));
    espalhar(['bruma'], 10, (x, z) => seguro(x, z), (i) => ({ s: 1.2 + (i % 3) * 0.2 }));
    // só fica na água o que é da água; nada encosta na chegada
    const DA_AGUA = new Set(['maos_afogadas', 'afogado_erguido', 'bolhas', 'afogado', 'naufragio', 'tentaculos', 'juncos', 'vitoria_regia', 'bruma', 'fogo_fatuo', 'nuvem', 'nuvem_grande', 'arvore_garra', 'arvore_morta', 'arvore_torta', 'estaca', 'lajes_quebradas', 'doca', 'barco', 'dead_tree_trunk', 'dead_tree_trunk_02', 'tronco_fino', 'forca', 'sino', 'vagalumes', 'esporos', 'olhos', 'raios_luz', 'raiz_arco', 'corvo', 'pine_roots', 'root_cluster_02', 'single_root']);
    o.t.pecas = o.t.pecas.filter((p) => (DA_AGUA.has(p.k) || !o.t.agua[p.x + ',' + p.z]) && (['doca', 'bruma', 'laje_a', 'laje_b', 'laje_c'].includes(p.k) || !casasDaPeca(p).concat([[p.x, p.z]]).some(([x, z]) => Math.abs(x - 38) < 3 && z > 49 && z < 60 && Math.abs(x - 38) < (z > 52 && z < 55 ? 2 : 3)) || ['barco', 'lanterna_galho', 'placa', 'estaca', 'arco_pedra'].includes(p.k)));
    o.t.pecas = o.t.pecas.filter((p) => !(p.k !== 'placa' && Math.abs(p.x - 41) < 3 && p.z > 51 && p.z < 60 && ['juncos', 'arvore_garra', 'arvore_morta', 'arvore_torta', 'trapos_galho', 'estaca', 'lajes_quebradas'].includes(p.k))); // a placa fica à vista de quem chega
    // a ampliação pode empurrar a ponta de um elemento para fora do mapa
    o.t.pecas = o.t.pecas.filter((p) => casasDaPeca(p).every(([x, z]) => x >= 0 && z >= 0 && x < W && z < D));
    return o.t;
  },
  vila: () => {
    const o = obra(); Object.assign(o.t, { piso: 'terra', entorno: 'montanhas', entAlt: 0.75, mataDens: 1.6, vegeta: 1.5, clima: 'limpo' });
    const W = 92, D = 72, CX = 46, CZ = 40;
    let semente = 77; const r = () => { semente = (semente * 16807) % 2147483647; return (semente - 1) / 2147483646; }, um = (l) => l[Math.floor(r() * l.length)], K = (x, z) => x + ',' + z;
    const cada = (x0, z0, x1, z1, f) => { for (let x = Math.max(0, x0); x <= Math.min(W - 1, x1); x++) for (let z = Math.max(0, z0); z <= Math.min(D - 1, z1); z++) f(x, z); };
    // ---- caminhos: a estrada do sul, a rua de cima, a do leste, a da ponte e os becos
    const estradas = [
      [[46, 71], [47, 64], [44, 57], [45, 50], [46, 44]], [[46, 37], [47, 31], [45, 25], [46, 18]], [[50, 41], [58, 43], [66, 40], [75, 42], [84, 39], [91, 41]],
      [[42, 40], [34, 41], [26, 39], [20, 40], [12, 40], [6, 37], [0, 38]], [[58, 43], [62, 49], [61, 56], [66, 62]], [[34, 41], [31, 48], [32, 55]], [[47, 31], [55, 28], [64, 29], [70, 24]], [[46, 30], [38, 29], [31, 26], [29, 19]]
    ];
    const larg = [1.55, 1.5, 1.45, 1.35, 0.95, 0.9, 0.95, 0.95];
    const distSeg = (x, z, [a, b], [c, d]) => { const u = c - a, v = d - b, t = Math.max(0, Math.min(1, ((x - a) * u + (z - b) * v) / (u * u + v * v))); return Math.hypot(x - a - u * t, z - b - v * t); };
    const daVia = (x, z) => { let m = 99; estradas.forEach((l, i) => { for (let j = 1; j < l.length; j++) m = Math.min(m, distSeg(x, z, l[j - 1], l[j]) - larg[i]); }); return m; };
    const praca = (x, z) => Math.hypot((x - CX) / 1.15, z - CZ) - 6.6 - Math.sin(Math.atan2(z - CZ, x - CX) * 5) * 0.55;
    // ---- rio a oeste, com margem rasa, e o brejo onde ele se alarga
    const rio = (z) => 16 + Math.sin(z * 0.11 + 0.6) * 2.6 + Math.sin(z * 0.29) * 0.7;
    for (let z = 0; z < D; z++) { const c = Math.round(rio(z)); for (let d = -1; d <= 1; d++) o.t.agua[K(c + d, z)] = 'rio'; }
    cada(3, 54, 15, 70, (x, z) => { if (Math.hypot((x - 9) / 1.15, z - 62) + Math.sin(x * 1.3 + z) * 0.35 < 5.2 && !o.t.agua[K(x, z)]) o.t.agua[K(x, z)] = 'pantano'; });
    // ---- relevo: terreno ondulado, encosta ao norte e a leste, colina da casa comunal
    const alto = (x, z) => { const n = Math.max(0, 15 - z), l = Math.max(0, x - 80), a = Math.max(0, Math.abs(x - rio(z)) - 3); let h = 0.22 * (Math.sin(x * 0.16 + 1) * Math.cos(z * 0.14) + 1) + Math.sin(x * 0.31 + z * 0.22) * 0.12 + n * 0.3 + l * 0.34 + (n || l ? (Math.sin(x * 0.45) + Math.cos(z * 0.5 + x * 0.2)) * 0.28 : 0); h += 1.1 * Math.max(0, 1 - Math.hypot((x - 46) / 13, (z - 17) / 10)); return Math.max(0, h * Math.min(1, a / 5) * Math.min(1, Math.max(0, praca(x, z) + 1) / 5)); };
    cada(0, 0, W, D, (x, z) => { const k = K(x, z); if (o.t.agua[k]) return; const v = daVia(x, z), h = Math.round(Math.min(5, alto(x, z) * (v < 1.5 ? 0.9 : 1)) * 8) / 8; if (h > 0.1) o.t.relevo[k] = h; });
    // ---- chão: terra batida nas ruas, lama onde passam as carroças, pedra na praça, musgo e folhas na beira da mata
    cada(0, 0, W, D, (x, z) => {
      const k = K(x, z); if (o.t.agua[k]) return; const v = daVia(x, z), p = praca(x, z), b = Math.min(x, z + 2, W - 1 - x, D - 1 - z), m = Math.sin(x * 0.33 + 2) * Math.cos(z * 0.37 + x * 0.11);
      if (p < -3.6) o.t.pisos[k] = 'pedra'; else if (p < -0.4) o.t.pisos[k] = r() < 0.16 ? 'lama' : 'cascalho'; else if (p < 0.5) o.t.pisos[k] = 'lama';
      else if (v < 0) o.t.pisos[k] = Math.sin(x * 0.7) * Math.cos(z * 0.6) > 0.55 ? 'folhas' : 'lama'; else if (Math.abs(x - rio(z)) < 3.2) o.t.pisos[k] = m > 0 ? 'lama' : 'cascalho'; else if (b + m * 3 < 7) o.t.pisos[k] = 'mata'; else if (m > -0.38) o.t.pisos[k] = 'grama';
    });
    const bordo = new Set(), tapado = new Set();
    // ---- construções. O terreno em volta fica plano, na altura do meio
    const ocupa = (p, folga) => { const l = area(p, CATALOGO[p.k]), X = l.map((c) => c[0]), Z = l.map((c) => c[1]), q = [Math.min(...X), Math.min(...Z), Math.max(...X), Math.max(...Z)]; cada(q[0] - folga, q[1] - folga, q[2] + folga, q[3] + folga, (x, z) => bordo.add(K(x, z))); return q; };
    const casa = (k, x, z, g = 0) => {
      o.por(k, x, z, g); const p = o.t.pecas[o.t.pecas.length - 1], q = ocupa(p, 1), h = Math.round(alto(Math.round((q[0] + q[2]) / 2), Math.round((q[1] + q[3]) / 2)) * 4) / 4;
      cada(q[0] - 3, q[1] - 3, q[2] + 3, q[3] + 3, (a, b) => { const kk = K(a, b); if (o.t.agua[kk]) return; const d = Math.max(q[0] - a, a - q[2], q[1] - b, b - q[3], 0), w = d <= 1 ? 1 : d === 2 ? 0.67 : 0.33, v = Math.round(((o.t.relevo[kk] || 0) * (1 - w) + h * w) * 8) / 8; if (v > 0.05) o.t.relevo[kk] = v; else delete o.t.relevo[kk]; if (d <= 1 && o.t.pisos[kk] !== 'cascalho' && (d === 0 || r() < 0.75)) o.t.pisos[kk] = 'lama'; });
      // trilha da porta até a rua
      const dx = Math.round(Math.sin((g * Math.PI) / 180)), dz = Math.round(Math.cos((g * Math.PI) / 180)); let cx = Math.round((q[0] + q[2]) / 2), cz = Math.round((q[1] + q[3]) / 2); for (let i = 0; i < 16; i++) { cx += dx; cz += dz; if (cx < 0 || cz < 0 || cx >= W || cz >= D || o.t.agua[K(cx, cz)] || (daVia(cx, cz) < 0 && i > 4)) break; if (i > 2) { o.t.pisos[K(cx, cz)] = 'lama'; tapado.add(K(cx, cz)); } }
      return { q, g };
    };
    const C = [
      casa('casarao_int', 46, 14), // casa comunal, no alto da rua
      casa('casa_int', 56, 35, 180), casa('casa_int', 35, 36, 90), casa('casa_int', 55, 48, -90), casa('cabana_int', 37, 47, 90), casa('casa_palha', 64, 35), casa('casa_grande', 75, 36), casa('cabana_int', 69, 46, 180), casa('cabana', 79, 47, 180), casa('casa_palha', 25, 33), casa('cabana_int', 27, 45, 180),
      casa('cabana', 38, 54, 90), casa('cabana_int', 52, 57, -90), casa('casa_palha', 38, 62, 90), casa('cabana', 54, 65, -90), casa('celeiro', 69, 56), casa('cabana_int', 39, 22, 90), casa('cabana', 54, 22, -90), casa('casa_palha', 63, 24), casa('cabana', 26, 22, 90), casa('cabana_int', 9, 31), casa('celeiro', 8, 45, 180), casa('cabana', 73, 20, -90), casa('torre', 60, 13), casa('cabana', 26, 55, 90)
    ];
    o.por('ponte', Math.round(rio(40)), 40); ocupa(o.t.pecas[o.t.pecas.length - 1], 2);
    const livre = (x, z, f = 0) => { for (let a = -f; a <= f; a++) for (let b = -f; b <= f; b++) { const k = K(x + a, z + b); if (x + a < 0 || z + b < 0 || x + a >= W || z + b >= D || bordo.has(k) || tapado.has(k) || o.t.agua[k]) return false; } return true; };
    // põe só se couber; "via" deixa pôr na rua ou na praça
    const poe = (k, x, z, g = 0, e = {}, via = false) => {
      const c = CATALOGO[k], p = { k, x, z, r: (g * Math.PI) / 180, s: e.s || 1 }, l = casasDaPeca(p); if (!livre(x, z) || l.some(([a, b]) => !livre(a, b))) return false;
      if (!via && (daVia(x, z) < (c.solto ? 0.15 : 0.7) || l.some(([a, b]) => daVia(a, b) < 0.2 || praca(a, b) < 0.3))) return false;
      o.por(k, x, z, g, e); if (!c.solto) l.concat([[x, z]]).forEach(([a, b]) => tapado.add(K(a, b))); return true;
    };
    // ---- praça: poço no meio, feira em volta, forja na saída leste
    const P = (k, x, z, g, e) => poe(k, x, z, g, e, true);
    P('poco', CX, CZ); P('barraca', 41, 37, 60); P('barraca', 41, 43, 110); P('barraca', 51, 44, -120); P('carroca', 51, 37, 35); P('wooden_table_02', 43, 36, 15); P('painted_wooden_bench', 47, 44, 180); P('painted_wooden_bench', 43, 41, 90);
    [['wine_barrel_01', 40, 39], ['wine_barrel_01', 42, 44], ['wooden_crate_01', 40, 41, 20], ['wooden_crate_02', 50, 46, 70], ['wooden_crate_01', 52, 39, 40], ['wicker_basket_01', 42, 38, 0, { s: 1.4 }], ['wicker_basket_01', 43, 44, 60, { s: 1.4 }], ['wooden_bucket_02', 48, 41], ['ceramic_pot', 50, 43, 30], ['pote_barro', 42, 42], ['feno', 53, 41, 20], ['corda', 47, 42]].forEach((a) => P(...a));
    P('forja', 62, 39, 200); P('lenha', 60, 37, 10); P('sledgehammer_01', 63, 40, 40); P('wine_barrel_01', 64, 40); P('wooden_axe', 61, 38, 0, { y: 0.3 }); P('roda_quebrada', 65, 39, 30); P('carroca', 70, 43, 100);
    // ---- luz: postes nas ruas, braseiros na praça e na casa comunal, tochas nos becos
    [[42, 34], [50, 35], [49, 47], [42, 47], [48, 60], [43, 54], [49, 27], [44, 22], [59, 40], [67, 43], [77, 39], [86, 42], [31, 43], [23, 37], [12, 43], [63, 52], [57, 30]].forEach(([x, z], i) => { for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0]]) if (P('poste_medieval', x + a, z + b, i * 70)) break; });
    P('braseiro', 44, 37); P('braseiro', 49, 38); P('braseiro', 43, 20); P('braseiro', 50, 20); [[21, 42], [19, 38], [34, 52], [66, 30], [33, 30]].forEach(([x, z]) => poe('tocha_chao', x, z, 0, {}, true)); P('stone_fire_pit', 66, 52); P('wooden_stool_01', 65, 54); P('tree_stump_01', 68, 52);
    // ---- cercas: pastos e quintais
    const cercado = (k, x0, z0, x1, z1, vao) => { for (let x = x0 + 1; x <= x1; x += 2) { if (x !== vao) poe(k, x, z0); poe(k, x, z1); } for (let z = z0 + 1; z <= z1; z += 2) { poe(k, x0, z, 90); poe(k, x1 + 1, z, 90); } };
    cercado('cerca', 71, 49, 85, 61, 76); cercado('cerca_vime', 28, 58, 35, 66, 30); cercado('cerca_vime', 3, 47, 12, 52, 6); cercado('cerca_vime', 66, 18, 70, 22, 67);
    // ---- roças: canteiros em fileiras, com a terra revolvida
    const roca = (x0, z0, x1, z1, plantas, passo = 2) => { cada(x0, z0, x1, z1, (x, z) => { const k = K(x, z); if (!livre(x, z) || daVia(x, z) < 0.6) return; bordo.add(k); o.t.pisos[k] = (z - z0) % passo ? 'folhas' : 'mata'; if ((z - z0) % passo === 0 && r() < 0.86) o.por(um(plantas), x, z, r() * 360, { s: 0.85 + r() * 0.4 }); }); };
    poe('espantalho', 79, 56, 30); poe('espantalho', 31, 62, 200); roca(73, 51, 84, 59, ['urtiga', 'capim', 'celandina']); roca(29, 59, 34, 65, ['arbusto2', 'urtiga', 'vinca']); roca(4, 48, 11, 51, ['capim_alto', 'capim']); roca(22, 60, 26, 66, ['dente_leao', 'celandina', 'urtiga']); poe('carroca', 87, 55, 60); [[70, 60], [72, 63], [66, 59], [6, 42], [12, 46]].forEach(([x, z], i) => poe('feno', x, z, i * 50)); poe('wooden_ladder', 73, 57, 90); poe('rusted_spade_01', 72, 52);
    // ---- cemitério na subida, com a cruz velha
    for (let i = 0; i < 14; i++) poe(i % 4 === 3 ? 'cruz' : 'lapide', 28 + (i % 5) * 2 + Math.round(r()), 10 + Math.floor(i / 5) * 2, r() * 24 - 12); poe('arvore_seca', 27, 13); poe('arvore_seca', 38, 9, 80); poe('cova_rasa', 36, 15, 10); poe('velas', 31, 12); for (let x = 26; x < 40; x += 2) poe('cerca', x, 17); poe('monolito', 24, 14); poe('corvo', 30, 15, 60);
    // ---- margem do rio e brejo
    for (let z = 1; z < D; z += 2) for (const s of [-1, 1]) { const x = Math.round(rio(z)) + s * (2 + Math.floor(r() * 2)); if (Math.abs(z - 40) < 4) continue; const q = r(); if (q < 0.3) poe('capim_alto', x, z, r() * 360); else if (q < 0.5) o.por('juncos', x - s, z, r() * 360, { s: 0.9 + r() * 0.5 }); else if (q < 0.62) poe('matacao2', x, z, r() * 360, { s: 0.6 + r() * 0.4 }); else if (q < 0.7) poe('boulder_01', x, z, r() * 360, { s: 0.6 }); else if (q < 0.82) poe('fern_02', x, z, r() * 360); }
    [[6, 59], [12, 60], [7, 65], [12, 65], [9, 58], [10, 67], [5, 62]].forEach(([x, z], i) => o.por('juncos', x, z, i * 70, { s: 1.3 })); o.por('vitoria_regia', 8, 62); o.por('vitoria_regia', 10, 64, 80); o.por('nevoa_baixa', 9, 62); o.por('fogo_fatuo', 8, 60); o.por('fogo_fatuo', 11, 64); poe('arvore_musgo', 3, 58); poe('arvore_musgo', 4, 67, 90); poe('arvore_torta', 15, 57, 40); poe('barco', 20, 50, 15); poe('estaca', 14, 54);
    // ---- o que se junta em volta das casas: lenha, barris, baldes, flores e mato nas paredes
    C.forEach(({ q, g }, i) => {
      const frente = Math.round(((g % 360) + 360) % 360 / 90) % 4, volta = []; for (let x = q[0] - 2; x <= q[2] + 2; x++) { volta.push([x, q[1] - 2, 2], [x, q[3] + 2, 0]); } for (let z = q[1] - 2; z <= q[3] + 2; z++) { volta.push([q[0] - 2, z, 3], [q[2] + 2, z, 1]); }
      volta.forEach(([x, z, lado]) => { const v = r(); if (lado === frente) { if (v < 0.1) poe('flores', x, z, r() * 360); return; } if (v < 0.055) poe('lenha', x, z, lado % 2 ? 90 : 0); else if (v < 0.11) poe(um(['wine_barrel_01', 'wine_barrel_01', 'wooden_bucket_02', 'wooden_crate_01', 'ceramic_pot']), x, z, r() * 360); else if (v < 0.4) poe(um(['arbusto2', 'fern_02', 'urtiga', 'mato', 'flores', 'vinca']), x, z, r() * 360, { s: 0.8 + r() * 0.5 }); else if (v < 0.45) poe(um(['feno', 'arbusto_claro', 'moita_grande']), x, z, r() * 360); });
      if (i % 4 === 1) poe('spinning_wheel_01', q[0] - 2, q[1] + 1, 40);
    });
    // ---- mata: fecha nas bordas e rareia perto das casas. Coníferas no alto, frondosas na baixada
    for (let i = 0; i < 1500; i++) {
      const x = Math.floor(r() * W), z = Math.floor(r() * D), b = Math.min(x, z, W - 1 - x, D - 1 - z), mancha = Math.sin(x * 0.21 + 3) * Math.cos(z * 0.24 + 1); if (daVia(x, z) < 2 || praca(x, z) < 4 || !livre(x, z, 1)) continue;
      const dens = b < 5 ? 0.6 : b < 11 ? 0.3 : mancha > 0.55 ? 0.2 : 0.035; if (r() > dens) continue;
      if (z < 22 || x > 82 || r() < 0.4) poe(um(['conifera', 'conifera_esguia', 'conifera_alta', 'conifera', 'conifera_jovem']), x, z, r() * 360, { s: 0.75 + r() * 0.6 }); else poe(um(['conifera', 'conifera_alta', 'conifera_jovem', 'moita_grande', 'arbusto2']), x, z, r() * 360, { s: 0.8 + r() * 0.5 });
    }
    for (let i = 0; i < 560; i++) { const x = Math.floor(r() * W), z = Math.floor(r() * D), b = Math.min(x, z, W - 1 - x, D - 1 - z); if (b > 13 && r() < 0.55) continue; const v = r(); if (v < 0.07) poe(um(['boulder_01', 'matacao2', 'matacao']), x, z, r() * 360, { s: 0.6 + r() * 0.5 }); else if (v < 0.1) poe(um(['tree_stump_01', 'dead_tree_trunk', 'root_cluster_01']), x, z, r() * 360); else if (v < 0.17) poe(um(['moita_grande', 'arbusto_seco', 'arbusto4']), x, z, r() * 360); else poe(um(['fern_02', 'mato', 'flores', 'arbusto2', 'dente_leao', 'capim_alto']), x, z, r() * 360, { s: 0.75 + r() * 0.5 }); }
    [[4, 3], [20, 2], [66, 3], [84, 6], [88, 18], [89, 64]].forEach(([x, z], i) => poe(i % 2 ? 'rock_face_01' : 'penhasco', x, z, i * 80, { s: 0.7 }));
    poe('placa', 43, 68, 20, { texto: 'Vila' }); poe('barco', 11, 56, 100);
    // ---- as casas com interior: chão plano, porta desimpedida e nada atravessando as paredes
    const dentro = new Set(), porta = new Set(); casasInternas(o.t).forEach((p, k) => { dentro.add(k); delete o.t.agua[k]; o.t.pisos[k] = 'folhas'; });
    dentro.forEach((k) => { const [x, z] = k.split(',').map(Number); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const q = K(x + a, z + b); if (!dentro.has(q)) porta.add(q); } });
    o.t.pecas = o.t.pecas.filter((p) => { const c = CATALOGO[p.k], l = [[p.x, p.z], ...casasDaPeca(p)]; return l.every(([x, z]) => x >= 0 && z >= 0 && x < W && z < D) && (c.oco || !l.some(([x, z]) => dentro.has(K(x, z)) || (porta.has(K(x, z)) && c.tipo !== 'casas' && !c.ponte))); });
    Object.keys(o.t.relevo).forEach((k) => { if (o.t.agua[k]) delete o.t.relevo[k]; });
    return o.t;
  },
  arquivo: () => {
    const o = obra(); o.t.piso = 'concreto';
    o.sala('reboco', 0, 0, 37, 25); o.vao([18, 25], [19, 25]);
    o.piso('carpete', 1, 1, 13, 11); o.parede('reboco', 14, 0, 14, 12); o.parede('reboco', 0, 12, 14, 12); o.vao([14, 8], [14, 9], [8, 12]);
    o.piso('tabuas', 1, 13, 13, 24); o.parede('reboco', 14, 12, 14, 25); o.vao([14, 18], [14, 19]);
    o.piso('azulejo', 24, 1, 36, 11); o.parede('reboco', 23, 0, 23, 12); o.parede('reboco', 23, 12, 37, 12); o.vao([23, 6], [23, 7]);
    o.parede('tijolo', 23, 12, 23, 25); o.vao([23, 17], [23, 18], [23, 19]); o.piso('asfalto', 24, 13, 36, 24);
    // sala de investigação
    o.por('metal_office_desk', 4, 4); o.por('SchoolChair_01', 4, 6, 180); o.por('classic_laptop', 4, 4, 0, { y: 0.58 }); o.por('desk_lamp_arm_01', 5, 4, 0, { y: 0.65 }); o.por('metal_office_desk', 10, 4); o.por('SchoolChair_01', 10, 6, 180); o.por('vintage_radio_transceiver', 10, 4, 0, { y: 0.58 }); o.por('drawer_cabinet', 2, 1); o.por('drawer_cabinet', 5, 1); o.por('standing_chalkboard_01', 8, 2); o.por('projector_screen', 12, 9, -90); o.por('cardboard_box_01', 2, 10); o.por('cardboard_box_01', 3, 10, 30); o.por('vintage_suitcase', 12, 1);
    o.por('metal_office_desk', 4, 9); o.por('SchoolChair_01', 4, 11, 180); o.por('desk_lamp_arm_01', 5, 9, 0, { y: 0.65 }); o.por('metal_office_desk', 9, 9); o.por('SchoolChair_01', 9, 8); o.por('drawer_cabinet', 1, 5, 90); o.por('wooden_bookshelf_worn', 1, 8, 90); o.por('metal_trash_can', 12, 6, 90, { s: 0.6 }); o.por('cardboard_box_01', 9, 9, 10, { y: 0.58 }); o.por('medical_box', 10, 9, 20, { y: 0.58 }); o.por('hanging_picture_frame_01', 10, 0, 0, { y: 1.4 }); o.por('hanging_picture_frame_01', 12, 0, 0, { y: 1.3, s: 1.3 }); o.por('potted_plant_04', 13, 5, 0, { s: 2.6 });
    // sala de estar
    o.piso('tecido', 3, 16, 8, 21);
    o.por('Sofa_01', 5, 20, 180); o.por('CoffeeTable_01', 5, 18); o.por('Television_01', 5, 15, 0, { y: 0.4 }); o.por('WoodenTable_01', 5, 15); o.por('modern_arm_chair_01', 9, 18, -90); o.por('vintage_grandfather_clock_01', 1, 14, 90); o.por('vintage_cabinet_01', 10, 13); o.por('potted_plant_04', 12, 23, 0, { s: 2.4 }); o.por('vintage_oil_lamp', 5, 18, 0, { y: 0.4, s: 0.6 }); o.por('wooden_bookshelf_worn', 1, 20, 90);
    // enfermaria
    o.por('old_bed_frame', 26, 3); o.por('old_bed_frame', 29, 3); o.por('old_bed_frame', 32, 3); o.por('wheelchair_01', 34, 8, 40); o.por('worn_metal_rack', 35, 2); o.por('medical_box', 26, 8, 0, { y: 0.4 }); o.por('WoodenTable_01', 26, 8); o.por('Lantern_01', 27, 8, 0, { y: 0.42, s: 1.5 });
    o.por('old_bed_frame', 26, 10, 180); o.por('worn_metal_rack', 35, 5, -90); o.por('drawer_cabinet', 29, 10, 180); o.por('metal_office_desk', 33, 10); o.por('medical_box', 33, 10, 0, { y: 0.58 }); o.por('vintage_oil_lamp', 34, 10, 0, { y: 0.58, s: 0.6 }); o.por('WoodenTable_01', 30, 6, 90); o.por('wooden_stool_01', 31, 6); o.por('wooden_bucket_01', 25, 2); o.por('wheelchair_01', 27, 6, -30);
    // garagem
    o.por('worn_metal_rack', 36, 17, -90); o.por('utility_box_01', 24, 21, 90); o.por('cardboard_box_01', 33, 20, 30); o.por('cardboard_box_01', 34, 21, 70); o.por('cardboard_box_01', 33, 20, 10, { y: 0.26 }); o.por('concrete_road_barrier_02', 31, 23); o.por('wooden_crate_02', 25, 16); o.por('Barrel_01', 25, 23); o.por('Barrel_01', 26, 24, 50); o.por('fire_hydrant', 36, 23); o.por('wooden_crate_01', 27, 14); o.por('street_lamp_01', 25, 19, 90, { s: 0.75 });
    o.por('covered_car', 29, 18, 0); o.por('worn_metal_rack', 35, 14); o.por('utility_box_01', 24, 14); o.por('metal_trash_can', 34, 23); o.por('concrete_road_barrier_02', 27, 23); o.por('street_lamp_01', 33, 15, 0, { s: 0.75 }); o.por('cardboard_box_01', 35, 20);
    o.por('vintage_cabinet_01', 5, 13); o.por('Sofa_01', 9, 21, -120); o.por('modern_arm_chair_01', 2, 18, 90); o.por('fancy_picture_frame_01', 7, 12, 0, { y: 1.4, s: 1.6 }); o.por('hanging_picture_frame_01', 12, 12, 0, { y: 1.3 }); o.por('vintage_suitcase', 11, 23, 180); o.por('round_wooden_table_01', 11, 19); o.por('brass_goblets', 11, 19, 0, { y: 0.75 }); o.por('drawer_cabinet', 1, 23, 90);
    // corredor
    o.piso('carpete', 18, 1, 19, 24); o.por('wooden_bookshelf_worn', 15, 4, 90); o.por('drawer_cabinet', 15, 10, 90); o.por('potted_plant_04', 16, 23, 0, { s: 2.8 }); o.por('potted_plant_04', 22, 23, 0, { s: 2.8 }); o.por('painted_wooden_bench', 22, 10, -90); o.por('painted_wooden_bench', 22, 14, -90); o.por('cardboard_box_01', 16, 16, 20); o.por('cardboard_box_01', 15, 21, 60); o.por('vintage_grandfather_clock_01', 20, 1); o.por('hanging_picture_frame_01', 17, 0, 0, { y: 1.4 }); o.por('metal_office_desk', 17, 20, 90); o.por('classic_laptop', 17, 20, 90, { y: 0.58 }); o.por('SchoolChair_01', 16, 20, 90);
    o.por('metal_trash_can', 16, 1); o.por('vintage_telephone_wall_clock', 15, 14, 90, { y: 1.3 }); o.por('SchoolChair_01', 21, 4, -90); o.por('SchoolChair_01', 21, 6, -70); o.por('lantern_chandelier_01', 19, 8, 0, { y: 2.6 }); o.por('lantern_chandelier_01', 19, 19, 0, { y: 2.6 });
    return o.t;
  }
};
