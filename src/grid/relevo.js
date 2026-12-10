import { AGUAS } from './construcao.js';

// Relevo: a altura do chão em qualquer ponto do mundo. Junta o que o mestre esculpiu (tab.relevo),
// o leito dos rios (tab.agua) e a paisagem em volta do mapa (tab.entorno).

export const ALT_MAX = 8, ALT_MIN = -3, DEGRAU = 1; // degrau: diferença que um boneco consegue subir
export const ENTORNOS = {
  plano: { nome: 'Plano', desc: 'Até o horizonte' },
  colinas: { nome: 'Colinas', desc: 'Ondulações suaves' },
  montanhas: { nome: 'Montanhas', desc: 'Picos ao redor' },
  vale: { nome: 'Vale', desc: 'Entre encostas' },
  precipicio: { nome: 'Precipício', desc: 'No alto de um platô' },
  ilha: { nome: 'Ilha', desc: 'Cercada de água' },
  pantano: { nome: 'Pântano', desc: 'Água parada e ilhotas até sumir na névoa' },
  abismo: { nome: 'Abismo', desc: 'Bordas que caem num vazio de névoa' },
  caverna: { nome: 'Caverna', desc: 'Fechado: nada além das bordas do mapa' }
};
const suave = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const h2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function vn(x, y) { const i = Math.floor(x), j = Math.floor(y), u = suave(0, 1, x - i), v = suave(0, 1, y - j); return (h2(i, j) * (1 - u) + h2(i + 1, j) * u) * (1 - v) + (h2(i, j + 1) * (1 - u) + h2(i + 1, j + 1) * u) * v; }
const fbm = (x, y, n = 4) => { let s = 0, a = 0.5; for (let i = 0; i < n; i++) { s += a * vn(x, y); x = x * 2.03 + 17; y = y * 2.03 + 9; a /= 2; } return s; };
const crista = (x, y) => { let s = 0, a = 0.5, p = 1; for (let i = 0; i < 4; i++) { const n = 1 - Math.abs(vn(x, y) * 2 - 1); s += a * n * n * p; p = n; x = x * 2.1 + 31; y = y * 2.1 + 7; a *= 0.52; } return s; };

function paisagem(tipo, amp, f, x, z) {
  if (f <= 0) return 0;
  switch (tipo) {
    case 'colinas': return suave(3, 34, f) * amp * (fbm(x * 0.035, z * 0.035) * 13 - 3 + fbm(x * 0.12, z * 0.12, 3) * 1.6);
    case 'montanhas': return amp * (suave(5, 42, f) * (2 + fbm(x * 0.05, z * 0.05) * 5) + suave(16, 95, f) * Math.min(0.95, crista(x * 0.015 + 4, z * 0.015 + 9)) * 54);
    case 'vale': return amp * (suave(2, 20, f) * (6 + fbm(x * 0.09, z * 0.09) * 4) + suave(14, 60, f) * (12 + crista(x * 0.03, z * 0.03) * 22));
    case 'precipicio': return amp * (-suave(1.5, 6, f + (fbm(x * 0.2, z * 0.2) - 0.45) * 4) * (16 + fbm(x * 0.09, z * 0.09) * 5) + suave(60, 150, f) * crista(x * 0.013, z * 0.013) * 46);
    case 'abismo': { // a terra despenca; ao longe, outras margens surgem da névoa
      const margem = suave(0.38, 0.62, fbm(x * 0.026 + 3, z * 0.026 + 8)) * suave(15, 30, f);
      return amp * (-suave(0.6, 4.5, f + (fbm(x * 0.22, z * 0.22) - 0.45) * 5) * 19 + margem * (18 + fbm(x * 0.07, z * 0.07) * 9) + suave(50, 130, f) * 10);
    }
    // a água de fora continua a do mapa: fundo raso, com ilhotas de lama que crescem com a distância
    case 'pantano': return -suave(3, 14, f) * 0.62 + suave(0.5, 0.66, fbm(x * 0.06 + 5, z * 0.06 + 2)) * suave(9, 24, f) * (0.85 + fbm(x * 0.2, z * 0.2, 3) * 0.9) * amp + suave(120, 260, f) * crista(x * 0.012, z * 0.012) * 20;
    case 'ilha': return -suave(1, 9, f + (fbm(x * 0.12, z * 0.12) - 0.45) * 7) * 3.2;
    default: return 0;
  }
}

// { em(x, z): altura, leito(x, z): 0–1 (quanto é fundo de água), topo: ponto mais alto do mapa }
export function criarAltura(tab) {
  const { cols, rows } = tab, W = cols * 2 + 1, D = rows * 2 + 1, rel = tab.relevo || {}, agua = tab.agua || {};
  const tipo = tab.entorno || 'plano', amp = tab.entAlt ?? 1;
  const casa = (o, f) => { const g = new Float32Array(cols * rows); Object.entries(o).forEach(([k, v]) => { const [x, z] = k.split(',').map(Number); if (x < cols && z < rows) g[z * cols + x] = f(v); }); return g; };
  // casas → pontos (dois por casa), com a média das casas vizinhas, e depois suaviza
  const pontos = (g, passes) => {
    let p = new Float32Array(W * D);
    for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) {
      const fx = i / 2 - 0.5, fz = j / 2 - 0.5, x0 = Math.floor(fx), z0 = Math.floor(fz), u = fx - x0, v = fz - z0, q = (a, b) => g[Math.max(0, Math.min(rows - 1, b)) * cols + Math.max(0, Math.min(cols - 1, a))];
      p[j * W + i] = (q(x0, z0) * (1 - u) + q(x0 + 1, z0) * u) * (1 - v) + (q(x0, z0 + 1) * (1 - u) + q(x0 + 1, z0 + 1) * u) * v;
    }
    for (let k = 0; k < passes; k++) { const n = new Float32Array(p.length); for (let j = 0; j < D; j++) for (let i = 0; i < W; i++) { const q = (a, b) => p[Math.max(0, Math.min(D - 1, b)) * W + Math.max(0, Math.min(W - 1, a))]; n[j * W + i] = (q(i, j) * 4 + (q(i - 1, j) + q(i + 1, j) + q(i, j - 1) + q(i, j + 1)) * 2 + q(i - 1, j - 1) + q(i + 1, j - 1) + q(i - 1, j + 1) + q(i + 1, j + 1)) / 16; } p = n; }
    return p;
  };
  const temR = Object.keys(rel).length, temA = Object.keys(agua).length;
  const R = temR ? pontos(casa(rel, (v) => +v || 0), 2) : null;
  const A = temA ? pontos(casa(agua, (v) => (AGUAS[v] || {}).fundo || 0), 1) : null;
  const L = temA ? pontos(casa(agua, (v) => (AGUAS[v] ? 1 : 0)), 1) : null;
  const ler = (g, x, z) => { if (!g) return 0; const fx = Math.max(0, Math.min(W - 1.001, (x + cols / 2) * 2)), fz = Math.max(0, Math.min(D - 1.001, (z + rows / 2) * 2)), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, a = j * W + i; return (g[a] * (1 - u) + g[a + 1] * u) * (1 - v) + (g[a + W] * (1 - u) + g[a + W + 1] * u) * v; };
  const fora = (x, z) => Math.hypot(Math.max(0, Math.abs(x) - cols / 2), Math.max(0, Math.abs(z) - rows / 2));
  // altura sem o leito da água (é onde fica a superfície dela)
  const solo = (x, z) => { const f = fora(x, z), s = f > 0 ? 1 - suave(0, 9, f) : 1; return (s ? ler(R, x, z) * s : 0) + paisagem(tipo, amp, f, x, z); };
  const corte = (x, z) => { const f = fora(x, z), s = f > 0 ? 1 - suave(6, 16, f) : 1; return s && A ? ler(A, x, z) * s : 0; };
  let topo = 0, base = 0; if (R) R.forEach((v) => { topo = Math.max(topo, v); base = Math.min(base, v); });
  return { em: (x, z) => solo(x, z) - corte(x, z), solo, leito: (x, z) => (L ? ler(L, x, z) * (1 - suave(6, 16, fora(x, z))) : 0), topo, base, fora, alagado: tipo === 'pantano', fechado: tipo === 'caverna', longe: tipo + amp + ':' + cols + 'x' + rows };
}
// um boneco não sobe um paredão: só degraus de até 1
export const sobe = (tab, ax, az, bx, bz) => { const r = tab.relevo; return !r || Math.abs((+r[ax + ',' + az] || 0) - (+r[bx + ',' + bz] || 0)) <= DEGRAU + 0.01; };
// ponto onde o raio encontra o chão
export function acertar(H, o, d, max = 900) {
  let a = 0, t = 0.2;
  while (t < max) {
    const y = o.y + d.y * t - H.em(o.x + d.x * t, o.z + d.z * t);
    if (y < 0) { for (let i = 0; i < 18; i++) { const m = (a + t) / 2; if (o.y + d.y * m - H.em(o.x + d.x * m, o.z + d.z * m) < 0) t = m; else a = m; } return t; }
    a = t; t += Math.max(0.12, Math.min(6, y * 0.45)); if (d.y >= 0 && o.y + d.y * t > 120) return null;
  }
  return null;
}
// corpo deitado no terreno: inclinação para a cabeça (a), para o lado (b) e a altura do meio do corpo
// que deixa tudo acima do chão. "y" é para onde os pés apontam.
export function poseDeitada(x, z, y, sup, alt) {
  const s = Math.sin(y), c = Math.cos(y), L = alt / 2, W = 0.24;
  const h = (u, v) => sup(x - s * u + c * v, z - c * u - s * v); // u: rumo à cabeça; v: para o lado
  const lim = (k) => Math.max(-1, Math.min(1, k)), a = lim((h(L, 0) - h(-L, 0)) / (2 * L)), b = lim((h(0, W) - h(0, -W)) / (2 * W));
  let base = -Infinity;
  for (let i = -4; i <= 4; i++) for (let j = -1; j <= 1; j++) { const u = (L * i) / 4, v = W * j; base = Math.max(base, h(u, v) - a * u - b * v); }
  return { a, b, base };
}
