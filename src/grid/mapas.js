// Dados dos mapas prontos (sem 3D): tamanho, móveis, colisão, caminho e ajuste de mapas antigos.
// Fica separado dos modelos para a lista de mesas não precisar carregar o three.js.

import { BASES, bloqueiosConstrucao } from './construcao.js';
import { BASES_CRUACHAN, MAPAS_CRUACHAN } from './basesCruachan.js';
import { sobe } from './relevo.js';

export const VERSAO_MAPA = 2; // 2 = mapas grandes
export const MAX_CASAS = 120;

// sorteio estável (o mesmo mapa sempre igual para todos)
export function sorteio(semente) { let s = semente; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
const ret = (x0, z0, x1, z1) => { const l = []; for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) l.push([x, z]); return l; };

// ---- posições dos móveis (em casas), usadas pelo modelo 3D e pela colisão ----
export const TAV = {
  mesas: [[6, 6], [13, 7], [6, 14], [14, 14], [21, 14], [26, 18], [7, 20], [20, 20]],
  pilares: [[10, 10], [21, 10], [10, 17], [21, 17]],
  barris: [[1, 22], [2, 22], [1, 21], [30, 22], [29, 22], [30, 21]]
};
const rioX = (z) => Math.round(34 + Math.sin(z * 0.28) * 2.2);
export const FLO = (() => {
  const r = sorteio(41), cols = 44, rows = 34, arvores = [], pedras = [];
  const ruinas = [[10, 12], [10, 13], [11, 12], [13, 12], [14, 12], [14, 14], [14, 15]];
  const trilha = (x, z) => Math.abs(x - (20 + Math.sin(z * 0.2) * 3)) < 2.6 || (Math.abs(z - 17) < 2 && x > 18);
  for (let x = 0; x < cols; x++) for (let z = 0; z < rows; z++) {
    const centro = Math.hypot(x - 20, z - 17), rio = Math.abs(x - rioX(z)) <= 2;
    if (centro < 8 || rio || trilha(x, z) || ruinas.some(([a, b]) => a === x && b === z)) continue;
    const v = r();
    if (v < 0.1 + Math.min(0.1, centro * 0.004) && !arvores.some(([a, b]) => Math.abs(a - x) < 2 && Math.abs(b - z) < 2)) arvores.push([x, z]);
    else if (v > 0.985) pedras.push([x, z]);
  }
  const agua = [];
  for (let z = 0; z < rows; z++) if (z < 16 || z > 18) for (let d = -1; d <= 1; d++) agua.push([rioX(z) + d, z]);
  return { arvores, pedras, agua, rioX, fogueira: [20, 17], troncos: [[18, 18], [22, 16], [20, 20]], ruinas };
})();
export const RUA = {
  predios: [[0, 9], [11, 20], [22, 31], [34, 43]], // faixa em x; z de 0 a 4
  postes: [[5, 8], [16, 8], [27, 8], [38, 8], [10, 21], [32, 21]],
  carros: [[11, 10], [30, 17]],
  arvores: [[2, 25], [7, 27], [13, 25], [18, 28], [25, 25], [31, 28], [36, 25], [41, 27]],
  bancos: [[10, 24], [21, 24], [33, 24]],
  lixeiras: [[10, 3], [21, 2], [33, 3], [32, 2]]
};
export const MAN = {
  paredes: [
    ...ret(12, 0, 12, 25).filter(([, z]) => ![6, 7, 18, 19].includes(z)),
    ...ret(24, 0, 24, 25).filter(([, z]) => ![6, 7, 18, 19].includes(z)),
    ...ret(0, 12, 11, 12).filter(([x]) => ![5, 6].includes(x)),
    ...ret(25, 12, 35, 12).filter(([x]) => ![29, 30].includes(x))
  ],
  colunas: [[14, 9], [22, 9], [14, 17], [22, 17]],
  estantes: [[26, 0], [28, 0], [30, 0], [32, 0], [35, 3], [35, 5], [35, 7]]
};
export const LAB = {
  paredes: ret(0, 9, 35, 9).filter(([x]) => ![8, 9, 26, 27].includes(x)),
  bancadas: [[4, 4], [12, 4], [4, 14], [4, 18], [4, 22]],
  tanques: [[30, 14], [30, 17], [30, 20], [30, 23]],
  servidores: [[20, 1], [22, 1], [24, 1], [30, 1], [32, 1], [34, 1]],
  pilares: [[14, 13], [22, 13], [14, 21], [22, 21]],
  circulo: [18, 17]
};
const BLOQ = {
  taverna: [...TAV.mesas, ...TAV.pilares, ...TAV.barris, ...ret(19, 4, 29, 4), [19, 3], [19, 2], ...ret(0, 10, 1, 14), ...ret(28, 8, 30, 12)],
  floresta: [...FLO.arvores, ...FLO.pedras, ...FLO.agua, FLO.fogueira, ...FLO.troncos, ...FLO.ruinas],
  rua: [...RUA.predios.flatMap(([a, b]) => ret(a, 0, b, 4)), ...RUA.postes, ...RUA.carros.flatMap(([x, z]) => ret(x, z, x + 3, z + 1)), ...RUA.arvores, ...RUA.bancos, ...RUA.lixeiras],
  mansao: [...MAN.paredes, ...MAN.colunas, ...MAN.estantes, ...ret(16, 1, 20, 5), ...ret(3, 4, 5, 5), ...ret(8, 1, 10, 2), ...ret(3, 17, 5, 20), [9, 23], ...ret(28, 18, 32, 19), ...ret(29, 6, 30, 7)],
  laboratorio: [...LAB.paredes, ...LAB.bancadas.flatMap(([x, z]) => ret(x - 1, z, x + 1, z)), ...LAB.tanques, ...LAB.servidores, ...LAB.pilares]
};
const cacheBloq = {};
export const bloqueiosDe = (preset) => (cacheBloq[preset] = cacheBloq[preset] || new Set((BLOQ[preset] || []).map(([x, z]) => x + ',' + z)));

// tudo o que impede a passagem num tabuleiro: cenário pronto + o que o mestre construiu
let ultB = null;
export function bloqueios(tab) {
  const c = [tab.preset, tab.muros, tab.agua, tab.pecas, tab.aguaAndar];
  if (!ultB || ultB.c.some((v, i) => v !== c[i]) || ultB.n !== (tab.pecas || []).length + Object.keys(tab.agua || {}).length + Object.keys(tab.muros || {}).length) ultB = { c, n: (tab.pecas || []).length + Object.keys(tab.agua || {}).length + Object.keys(tab.muros || {}).length, b: calcularBloqueios(tab) };
  return ultB.b;
}
const calcularBloqueios = (tab) => (tab.muros || tab.agua || (tab.pecas || []).length ? new Set([...bloqueiosDe(tab.preset), ...bloqueiosConstrucao(tab)]) : bloqueiosDe(tab.preset));

const npc = (nome, cor, x, z, extra = {}) => ({ nome, cor, x, z, pele: (nome.length * 3) % 5, ...extra });
export const MAPAS = {
  afogados: { nome: 'Pântano dos Afogados', desc: 'Uma ilha podre cercada de pântano, com a pira acesa no centro', editavel: true, cols: 76, rows: 62, ambiente: 'pantano', brilho: 1.25, som: 'pantano', entrada: [38, 53], npcs: [] },
  brejo: { nome: 'Brejo Sem Fundo', desc: 'Só água parada, troncos velhos e névoa', editavel: true, cols: 84, rows: 66, ambiente: 'pantano', brilho: 0.95, som: 'pantano', entrada: [42, 60], npcs: [] },
  vila: { nome: 'Vila medieval', desc: 'Vilarejo de palha entre montanhas: praça, roças, cemitério, rio e mata', editavel: true, cols: 92, rows: 72, ambiente: 'entardecer', brilho: 1.1, som: 'vila', entrada: [46, 66], npcs: [npc('Aldeão', '#7a5233', 46, 37, { porte: 1.15 }), npc('Vigia', '#4a4a52', 47, 31), npc('Ferreiro', '#3c3a38', 60, 42)] },
  arquivo: { nome: 'Arquivo da investigação', desc: 'Escritório, sala, enfermaria e garagem', editavel: true, cols: 38, rows: 26, ambiente: 'noite', brilho: 1.6, som: 'zumbido', entrada: [18, 23], npcs: [npc('Arquivista', '#5a5a5a', 7, 8)] },
  taverna: { nome: 'Taverna', desc: 'Salão amplo com balcão, lareira e escada', cols: 32, rows: 24, ambiente: 'interior', som: 'taverna', entrada: [15, 22],
    npcs: [npc('Taverneiro', '#7a5233', 24, 2, { cabelo: '#8e8e8e', porte: 1.2 }), npc('Bardo', '#6b4f8a', 4, 16, { olhar: 2.3, cabelo: '#c9a15a' }), npc('Mercenário', '#5a5a5a', 24, 20, { olhar: -2.4, cabelo: '#141414', porte: 1.15 })] },
  floresta: { nome: 'Floresta', desc: 'Clareira, mata fechada, rio com ponte e ruínas', cols: 44, rows: 34, ambiente: 'entardecer', som: 'floresta', entrada: [20, 31],
    npcs: [npc('Caçador', '#3f6b51', 23, 19, { olhar: 2.5 })] },
  rua: { nome: 'Rua à noite', desc: 'Quarteirão com prédios, becos e praça', cols: 44, rows: 30, ambiente: 'noite', som: 'chuva', brilho: 1.5, entrada: [8, 19],
    npcs: [npc('Policial', '#2f5d7c', 24, 7, { olhar: Math.PI }), npc('Figura suspeita', '#141414', 33, 6, { olhar: -1.2, cabelo: '#141414' })] },
  mansao: { nome: 'Mansão abandonada', desc: 'Salão, sala, quarto, biblioteca e jantar', cols: 36, rows: 26, ambiente: 'noite', som: 'vento', brilho: 1.7, entrada: [18, 23],
    npcs: [npc('Mordomo', '#1f1f1f', 18, 8, { altura: 1.1, cabelo: '#8e8e8e' })] },
  laboratorio: { nome: 'Laboratório', desc: 'Pesquisa, servidores, tanques e contenção', cols: 36, rows: 26, ambiente: 'interior', som: 'zumbido', entrada: [18, 24],
    npcs: [npc('Pesquisadora', '#e8e2d0', 4, 6, { cabelo: '#c9a15a' }), npc('Agente', '#2a2a30', 25, 22)] },
  ...MAPAS_CRUACHAN
};
export const BASE_DE = (k) => BASES[k] || BASES_CRUACHAN[k];
export const TAMANHOS = [['Médio', 32, 24], ['Grande', 48, 36], ['Enorme', 72, 54]];

const dentro = (t, x, z) => x >= 0 && z >= 0 && x < t.cols && z < t.rows;
// casa livre mais próxima de "c0" (ou do centro), sem bonecos nem cenário bloqueando
export function casaLivre(n, c0, ignorar) {
  const bloq = bloqueios(n);
  const livre = (x, z) => dentro(n, x, z) && !bloq.has(x + ',' + z) && !n.tokens.some((t) => t.id !== ignorar && t.x === x && t.z === z);
  const o = c0 || { x: Math.floor(n.cols / 2), z: Math.floor(n.rows / 2) };
  for (let r = 0; r < Math.max(n.cols, n.rows); r++) for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dz)) === r && livre(o.x + dx, o.z + dz)) return { x: o.x + dx, z: o.z + dz };
  }
  return null;
}

// Casas que o boneco alcança andando até "passos" casas (mesma regra do caminho, sem passar por outros bonecos)
export function alcance(mapa, de, passos = 6) {
  const { cols, rows } = mapa, bloq = bloqueios(mapa), k = (x, z) => z * cols + x;
  const ocup = new Set((mapa.tokens || []).filter((t) => t.id !== de.id).map((t) => k(t.x, t.z)));
  const ok = (x, z) => dentro({ cols, rows }, x, z) && !bloq.has(x + ',' + z) && !ocup.has(k(x, z));
  const dist = new Map([[k(de.x, de.z), 0]]), fila = [k(de.x, de.z)], fora = [];
  for (let i = 0; i < fila.length; i++) {
    const x = fila[i] % cols, z = Math.floor(fila[i] / cols), d = dist.get(fila[i]);
    if (d >= passos) continue;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const c = k(x + dx, z + dz);
      if (dist.has(c) || !ok(x + dx, z + dz) || !sobe(mapa, x, z, x + dx, z + dz)) continue;
      if (dx && dz && (!ok(x + dx, z) || !ok(x, z + dz))) continue;
      dist.set(c, d + 1); fila.push(c); fora.push({ x: x + dx, z: z + dz });
    }
  }
  return fora;
}

// Caminho que contorna paredes e móveis (busca em largura, 8 direções). null = não dá para chegar.
export function caminho(mapa, de, para) {
  const { cols, rows } = mapa, bloq = bloqueios(mapa), k = (x, z) => z * cols + x;
  const ok = (x, z) => dentro({ cols, rows }, x, z) && !bloq.has(x + ',' + z);
  if (!ok(para.x, para.z)) return null;
  const veio = new Map([[k(de.x, de.z), -1]]), fila = [k(de.x, de.z)], fim = k(para.x, para.z);
  for (let i = 0; i < fila.length && !veio.has(fim); i++) {
    const x = fila[i] % cols, z = Math.floor(fila[i] / cols);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      if (!ok(x + dx, z + dz) || !sobe(mapa, x, z, x + dx, z + dz) || veio.has(k(x + dx, z + dz))) continue;
      if (dx && dz && (!ok(x + dx, z) || !ok(x, z + dz))) continue; // não corta quina
      veio.set(k(x + dx, z + dz), fila[i]); fila.push(k(x + dx, z + dz));
    }
  }
  if (!veio.has(fim)) return null;
  const l = []; for (let c = fim; c !== -1; c = veio.get(c)) l.unshift({ x: c % cols, z: Math.floor(c / cols) });
  return l.slice(1);
}

// Monta um mapa pronto no tabuleiro (a cena nova já deve estar ativa)
export function aplicarPreset(t, k) {
  const pr = MAPAS[k];
  ['piso', 'pisos', 'agua', 'aguaAndar', 'relevo', 'muros', 'pecas', 'muroAlt', 'fogLanterna', 'luzNaNevoa', 'entorno', 'entAlt', 'mataDens', 'mataTipo', 'vegeta', 'clima', 'panorama', 'panoGiro', 'lugares', 'tom'].forEach((c) => { delete t[c]; });
  const base = BASE_DE(k);
  if (base) Object.assign(t, base());
  Object.assign(t, { preset: base ? null : k, cols: pr.cols, rows: pr.rows, ambiente: pr.ambiente, brilho: pr.brilho || 1, grade: true, mapa: null, mapa3d: null, som: pr.som, somVol: 0.5, entrada: pr.entrada, nevoa: [], marcas: [], luzes: [], vMapa: VERSAO_MAPA });
  const pjs = t.tokens.filter((x) => x.tipo === 'pj');
  t.tokens = []; // mapa novo: só os PJs, sem bonecos de exemplo (a não ser os da própria aventura)
  if (pr.missao) (pr.npcs || []).forEach((n, i) => t.tokens.push({ id: 'n' + k + i + Date.now().toString(36), tipo: 'npc', ...n }));
  pjs.forEach((p) => { const c = casaLivre(t, { x: pr.entrada[0], z: pr.entrada[1] }); t.tokens.push({ ...p, ...c }); });
  return t;
}

// Mapas salvos antes da versão 2 eram pequenos: cresce em volta, mantendo tudo no lugar.
// Mapas com imagem ou .glb enviados não mudam (a imagem ficaria esticada).
function crescer(m, tokens) {
  if (m.vMapa >= VERSAO_MAPA) return;
  m.vMapa = VERSAO_MAPA;
  const pronto = MAPAS[m.preset];
  const alvo = pronto || (!m.mapa && !m.mapa3d ? { cols: 40, rows: 28 } : null);
  const cols = m.cols || 20, rows = m.rows || 14;
  if (!alvo || (cols >= alvo.cols && rows >= alvo.rows)) return;
  const nc = pronto ? alvo.cols : Math.max(cols, alvo.cols), nr = pronto ? alvo.rows : Math.max(rows, alvo.rows);
  const dx = Math.floor((nc - cols) / 2), dz = Math.floor((nr - rows) / 2);
  m.cols = nc; m.rows = nr;
  [...tokens, ...(m.marcas || []), ...(m.luzes || [])].forEach((o) => { o.x += dx; o.z += dz; if (o.x2 !== undefined) { o.x2 += dx; o.z2 += dz; } });
  m.nevoa = (m.nevoa || []).map((s) => { const [x, z] = s.split(',').map(Number); return (x + dx) + ',' + (z + dz); });
  const postos = []; // ninguém nasce dentro de uma parede nova
  tokens.forEach((t) => { const c = casaLivre({ ...m, tokens: postos }, t); if (c) { t.x = c.x; t.z = c.z; } postos.push(t); });
}
export function ajustarMapa(tab) {
  if (tab.vMapa >= VERSAO_MAPA && (tab.cenas || []).every((c) => c.vMapa >= VERSAO_MAPA)) return tab;
  const n = JSON.parse(JSON.stringify(tab));
  crescer(n, n.tokens || (n.tokens = []));
  (n.cenas || []).forEach((c) => crescer(c, c.npcs || (c.npcs = [])));
  return n;
}
