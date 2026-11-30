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
  pantano: { nome: 'Pântano', cor: '#12180a', raso: '#39391f', rug: 0.16, onda: 0.2, vel: 0.04, opaca: 2.2, espuma: 0.08, fundo: 0.42 },
  sangue: { nome: 'Sangue', cor: '#2a0202', raso: '#5a0808', rug: 0.1, onda: 0.25, vel: 0.05, opaca: 4, espuma: 0, fundo: 0.3 }
};

// casas ocupadas por uma peça
export function casasDaPeca(p) {
  const c = CATALOGO[p.k];
  if (p.k === 'img' || (c && (c.solto || c.alto || c.ponte)) || (p.y || 0) > 1.2) return [];
  if (!c) return [[p.x, p.z]];
  return area(p, c);
}
function area(p, c) {
  const q = Math.round((p.r || 0) / (Math.PI / 2)) % 2, s = ESCALA_M * (p.s || 1);
  const w = Math.max(1, Math.round((q ? c.d : c.w) * s)), d = Math.max(1, Math.round((q ? c.w : c.d) * s)), l = [];
  for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) l.push([p.x + i - Math.floor((w - 1) / 2), p.z + j - Math.floor((d - 1) / 2)]);
  return l;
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
  const c = CATALOGO[p.k], l = c && c.ponte ? area(p, c) : casasDaPeca(p); if (!l.length) return [p.x, p.z];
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
function obra() {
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
  afogados: () => {
    const o = obra(); Object.assign(o.t, { piso: 'terra', entorno: 'abismo', entAlt: 1, mataDens: 1.7, mataTipo: 'retorcida', vegeta: 0.9, clima: 'mofo' });
    const W = 48, D = 40, cx = 24, cz = 19, ang = (x, z) => Math.atan2(z - cz, x - cx);
    // contorno irregular da ilha: fora dele o chão despenca
    const raio = (a) => 1 + Math.sin(a * 3 + 1) * 0.05 + Math.sin(a * 5 + 2.3) * 0.045 + Math.sin(a * 9) * 0.025;
    for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) {
      const d = Math.hypot((x - cx) / 22.5, (z - cz) / 18.5) / raio(ang(x, z));
      if (d > 1) o.t.relevo[x + ',' + z] = -3; else if (d > 0.95) o.t.relevo[x + ',' + z] = -1.5;
      else if (d > 0.8) { const h = Math.max(0, Math.sin(x * 0.7) * Math.cos(z * 0.6)) * 0.75; if (h > 0.2) o.t.relevo[x + ',' + z] = Math.round(h * 8) / 8; }
      const m = Math.sin(x * 0.45 + 2) * Math.cos(z * 0.5 + x * 0.16); if (d < 0.95 && m > 0.45) o.piso('lama', x, z, x, z); else if (d < 0.95 && m < -0.6) o.piso('mata', x, z, x, z);
      if (Math.hypot(x - cx, (z - 17) * 1.1) < 7.2) o.piso('cascalho', x, z, x, z);
    }
    // charcos onde os afogados esperam
    [[12, 24, 4.2, 2.6], [36, 27, 4.6, 2.8], [35, 9, 3.6, 2.2], [20, 30, 2.6, 1.6], [8, 16, 2.4, 2.2], [29, 33, 2.2, 1.4]].forEach(([x0, z0, rx, rz], i) => { for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) if (Math.hypot((x - x0) / rx, (z - z0) / rz) + Math.sin(x * 1.7 + z + i) * 0.14 < 1 && !o.t.relevo[x + ',' + z]) { o.t.agua[x + ',' + z] = 'pantano'; delete o.t.pisos[x + ',' + z]; } });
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
    o.por('lajes_quebradas', 6, 19, 30, { s: 1.2 }); o.por('muro_ruina', 10, 17, 75); o.por('coluna_quebrada', 35, 13, 20); o.por('lajes_quebradas', 37, 12, 200, { s: 1.2 }); o.por('arco_pedra', 24, 28, 0); o.por('lajes_quebradas', 41, 11, 80); o.por('sino', 31, 6, 15); o.por('forca', 18, 5, -15); o.por('pedra_pontuda', 15, 21, 100); o.por('pedra_pontuda', 34, 20, 10, { s: 0.8 });
    // afogados
    [[12, 24], [10, 23], [35, 26], [38, 28], [35, 9], [20, 30], [8, 16]].forEach(([x, z], i) => { o.por('maos_afogadas', x, z, i * 70, { y: 0.15 }); if (i % 2 === 0) o.por('bolhas', x + 1, z, 0, { y: 0.2 }); }); o.por('afogado', 14, 25, 200, { y: 0.2 }); o.por('naufragio', 38, 27, 60, { s: 0.85 }); o.por('tentaculos', 34, 8, 30, { s: 0.8 }); [[9, 25], [15, 23], [33, 28], [39, 25], [32, 9], [37, 8], [18, 31], [22, 30], [7, 18]].forEach(([x, z], i) => o.por('juncos', x, z, i * 50, { s: 1.2 })); o.por('vitoria_regia', 11, 25); o.por('vitoria_regia', 37, 26);
    // árvores e moitas horripilantes em volta
    [[7, 5, 'arvore_garra'], [13, 4, 'arvore_espiral'], [24, 3, 'arvore_garra'], [35, 4, 'arvore_contorcida'], [41, 8, 'arvore_garra'], [44, 14, 'arvore_espiral'], [45, 22, 'arvore_garra'], [42, 29, 'arvore_contorcida'], [35, 33, 'arvore_garra'], [13, 36, 'arvore_garra'], [5, 22, 'arvore_espiral'], [4, 14, 'arvore_garra'], [31, 29, 'arvore_garra'], [18, 23, 'arvore_garra']].forEach(([x, z, k], i) => o.por(k, x, z, i * 67, { s: 0.85 + (i % 4) * 0.2 }));
    [[10, 4], [16, 3], [20, 4], [28, 4], [38, 6], [43, 11], [45, 18], [43, 25], [39, 32], [32, 34], [20, 35], [6, 30], [3, 18], [5, 11], [30, 26], [33, 17], [27, 30]].forEach(([x, z], i) => o.por(['arbusto_denso', 'arbusto_podre', 'espinheiro', 'arbusto_mata', 'arbusto_denso'][i % 5], x, z, i * 55, { s: 0.8 + (i % 3) * 0.2 }));
    [[17, 8], [33, 11], [12, 20], [27, 27], [38, 23], [22, 33], [9, 21], [40, 14], [30, 31], [19, 25]].forEach(([x, z], i) => o.por(['hera', 'arbusto_claro', 'fern_02', 'capim_alto', 'urtiga'][i % 5], x, z, i * 40));
    [[3, 8], [44, 8], [46, 28], [4, 34], [28, 37], [21, 2]].forEach(([x, z], i) => o.por(i % 2 ? 'pedregulho' : 'pedra_musgo', x, z, i * 60, { s: 1.1 }));
    [[28, 6], [13, 16], [38, 31], [26, 31], [6, 27]].forEach(([x, z], i) => o.por('poca', x, z, i * 60, { s: 1 + (i % 3) * 0.25 }));
    // névoa, luzes e presenças
    [[5, 9], [4, 30], [10, 36], [22, 38], [36, 37], [45, 31], [46, 20], [44, 7], [33, 2], [17, 1], [2, 20], [42, 24], [26, 2]].forEach(([x, z], i) => o.por('nuvem_grande', x, z, i * 50, { s: 0.85 + (i % 3) * 0.2 })); [[15, 14], [34, 22], [13, 28], [28, 8], [20, 28], [40, 12]].forEach(([x, z], i) => o.por('nuvem', x, z, i * 40)); [[12, 24], [36, 27], [24, 31], [35, 9], [8, 17], [20, 7], [40, 19]].forEach(([x, z]) => o.por('bruma', x, z, 0, { s: 1.2 }));
    o.por('lanterna_galho', 23, 32, 160); o.por('lanterna_galho', 31, 21, 20); o.por('lanterna_galho', 14, 18, 200); o.por('fogo_fatuo', 36, 25); o.por('fogo_fatuo', 11, 26); o.por('vagalumes', 14, 30); o.por('vagalumes', 40, 21); o.por('esporos', 18, 28); o.por('esporos', 9, 11); o.por('olhos', 8, 31, 40); o.por('olhos', 43, 27, -60); o.por('olhos', 6, 6, 60); o.por('raios_luz', 33, 7, 0); o.por('raios_luz', 12, 9, 40); o.por('raios_luz', 40, 15, 0);
    // nada fica dentro do vazio e a chegada dos jogadores fica livre
    o.t.pecas = o.t.pecas.filter((p) => !(Math.abs(p.x - 24) < 3 && p.z > 32 && p.z < 37) || p.k === 'bruma');
    return o.t;
  },
  vila: () => {
    const o = obra(); Object.assign(o.t, { piso: 'mata', entorno: 'montanhas', entAlt: 0.75, mataDens: 1.5, vegeta: 1.3, clima: 'neblina' });
    const W = 48, D = 38;
    // encostas ao norte e a leste, com a trilha subindo
    for (let x = 0; x < W; x++) for (let z = 0; z < D; z++) {
      const n = Math.max(0, 8 - z), l = Math.max(0, x - 41), s = Math.sin(x * 0.5) * 0.6 + Math.cos(z * 0.6 + x * 0.2) * 0.5;
      const h = Math.max(0, n * 0.42 + l * 0.5 + (n || l ? s * 0.5 : 0)); if (h > 0.2) o.t.relevo[x + ',' + z] = Math.round(h * 4) / 4;
    }
    for (let z = 0; z < 8; z++) for (let x = 21; x <= 25; x++) o.t.relevo[x + ',' + z] = Math.round((8 - z) * 0.42 * 4) / 4;
    // trilha de terra, praça e caminhos
    for (let z = 0; z < D; z++) { const c = Math.round(23 + Math.sin(z * 0.23) * 1.6); o.piso('folhas', c - 1, z, c + 1, z); }
    for (let x = 6; x < 42; x++) { const c = Math.round(19 + Math.sin(x * 0.3) * 1.1); o.piso('folhas', x, c - 1, x, c + 1); }
    o.piso('lama', 19, 16, 28, 22); o.piso('cascalho', 21, 17, 26, 21);
    // riacho no oeste, com brejo onde se alarga
    for (let z = 0; z < D; z++) { const c = Math.round(7 + Math.sin(z * 0.21 + 1) * 2.2); for (let d = -1; d <= 1; d++) { o.t.agua[(c + d) + ',' + z] = 'rio'; delete o.t.pisos[(c + d) + ',' + z]; delete o.t.relevo[(c + d) + ',' + z]; } }
    for (let x = 1; x < 8; x++) for (let z = 27; z < 36; z++) if (Math.hypot(x - 4, z - 31) < 4 && !o.t.agua[x + ',' + z]) o.t.agua[x + ',' + z] = 'pantano';
    o.por('ponte', 9, 19);
    // casas
    o.por('casa_grande', 34, 12); o.por('casa_palha', 15, 12, 0); o.por('casa_palha', 34, 27, 180); o.por('cabana', 16, 26, 90); o.por('cabana', 31, 20, -90); o.por('celeiro', 15, 33, 0); o.por('cabana', 38, 33, 0); o.por('torre', 30, 6);
    // praça: poço, feira, forja
    o.por('poco', 24, 24); o.por('barraca', 20, 22, 90); o.por('barraca', 28, 23, -90); o.por('forja', 37, 18); o.por('carroca', 20, 15, 30); o.por('feno', 11, 29); o.por('feno', 19, 34); o.por('lenha', 37, 15); o.por('lenha', 12, 15, 90); o.por('monolito', 27, 15); o.por('degraus', 23, 5); o.por('degraus', 23, 1);
    o.por('wine_barrel_01', 18, 15); o.por('wine_barrel_01', 29, 14); o.por('Barrel_01', 35, 21); o.por('wooden_crate_01', 20, 24, 20); o.por('wooden_crate_02', 29, 24, 70); o.por('wooden_bucket_01', 25, 23); o.por('wicker_basket_01', 27, 24, 0, { s: 1.5 }); o.por('spinning_wheel_01', 19, 28, 40); o.por('painted_wooden_bench', 27, 20, -90); o.por('wooden_axe', 36, 15, 0, { y: 0.3 }); o.por('wooden_ladder', 12, 12, 90);
    // luzes
    [[20, 18], [27, 18], [22, 10], [24, 30], [11, 18], [32, 17]].forEach(([x, z], i) => o.por('poste_medieval', x, z, i * 70)); o.por('braseiro', 26, 22); o.por('braseiro', 21, 25); o.por('tocha_chao', 28, 10); o.por('tocha_chao', 20, 10); o.por('stone_fire_pit', 29, 33); o.por('fogo_fatuo', 4, 31); o.por('fogo_fatuo', 3, 34);
    // cercas
    for (let i = 0; i < 4; i++) o.por('cerca', 11 + i * 2, 9); for (let i = 0; i < 3; i++) o.por('cerca_vime', 32 + i * 2, 24); for (let i = 0; i < 3; i++) o.por('cerca', 40, 24 + i * 2, 90);
    // brejo
    [[2, 29], [6, 29], [2, 33], [6, 34], [4, 28]].forEach(([x, z], i) => o.por('juncos', x, z, i * 70, { s: 1.3 })); o.por('vitoria_regia', 4, 30); o.por('arvore_musgo', 1, 31); o.por('arvore_torta', 8, 34, 40); o.por('root_cluster_01', 2, 26); o.por('nevoa_baixa', 4, 31); o.por('barco', 5, 33, 30); o.por('estaca', 8, 28);
    // árvores, pedras e mato
    [[1, 1], [3, 5], [1, 10], [2, 15], [1, 21], [3, 24], [12, 3], [16, 5], [18, 1], [28, 2], [33, 3], [37, 5], [41, 2], [45, 4], [43, 9], [46, 13], [42, 14], [45, 19], [43, 23], [46, 28], [42, 30], [45, 34], [41, 36], [33, 36], [27, 36], [21, 37], [10, 36], [1, 36], [12, 23], [40, 20]].forEach(([x, z], i) => o.por(['conifera', 'conifera_esguia', 'conifera_alta', 'arvore_frondosa', 'conifera_jovem'][i % 5], x, z, i * 47, { s: 0.85 + (i % 4) * 0.15 }));
    [[14, 1], [35, 1], [44, 7], [39, 8]].forEach(([x, z], i) => o.por('rock_face_01', x, z, i * 80, { s: 0.8 })); o.por('penhasco', 8, 1, 20, { s: 0.6 }); [[11, 6], [26, 8], [40, 12], [10, 33], [30, 30]].forEach(([x, z], i) => o.por(i % 2 ? 'matacao2' : 'boulder_01', x, z, i * 65)); o.por('rock_moss_set_01', 10, 24, 0, { s: 0.35 }); o.por('rock_moss_set_02', 11, 14, 90, { s: 0.3 });
    [[13, 18], [18, 22], [29, 26], [30, 35], [25, 13], [33, 22], [39, 16], [13, 24], [22, 34], [36, 24], [28, 29], [17, 18], [41, 18], [11, 21], [26, 33]].forEach(([x, z], i) => o.por(['arbusto2', 'fern_02', 'mato', 'arbusto4', 'urtiga', 'flores', 'arbusto_seco'][i % 7], x, z, i * 53)); o.por('tree_stump_01', 30, 31); o.por('dead_tree_trunk', 32, 34, 50); o.por('moita_grande', 13, 37 - 1); o.por('moita_seca', 40, 28);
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
