import * as THREE from 'three';

// Luz da cena que pode mudar aos poucos, quando o mestre pede. Quem desenha (sol, céu, reflexo, névoa, água)
// lê LUZ a cada quadro, então a passagem do dia para a noite não redesenha a mesa nem dá corte seco.
const TINTA = { dia: '#ffffff', interior: '#1a1410', entardecer: '#ffb080', noite: '#263450', masmorra: '#050505', sobrenatural: '#5a3a86', pantano: '#3f8f8c' };
const NEBC = { dia: '#b3bcc1', interior: '#1a140f', entardecer: '#a89a90', noite: '#161e27', masmorra: '#060606', sobrenatural: '#271838', pantano: '#3d8f8d' };
// tratamento de cor de cada ambiente: [sombras, claros, contraste, saturação, brilho que transborda]
const COR = {
  dia: [[0.96, 0.99, 1.05], [1.03, 1.01, 0.97], 1.04, 1.05, 0.09], interior: [[0.96, 0.96, 1.03], [1.06, 1, 0.92], 1.05, 1.02, 0.13],
  entardecer: [[0.98, 0.98, 1.02], [1.05, 1, 0.94], 1.05, 1.03, 0.12], noite: [[0.9, 0.98, 1.14], [1.02, 1, 0.98], 1.04, 0.95, 0.15],
  masmorra: [[0.94, 0.99, 1.06], [1.05, 1, 0.93], 1.05, 0.97, 0.15], sobrenatural: [[1, 0.92, 1.14], [1.02, 0.98, 1.05], 1.05, 1.04, 0.17],
  pantano: [[0.9, 1.04, 1.06], [1.02, 1.02, 0.95], 1.03, 1.02, 0.12]
};
// fotos HDRI que entram no reflexo; os outros ambientes usam só o céu calculado
export const HDRIS = ['dia', 'entardecer', 'noite', 'interior'];
export const TEMPOS_LUZ = [[5, '5 segundos'], [15, '15 segundos'], [30, '30 segundos'], [60, '1 minuto'], [180, '3 minutos']];

const CORES = ['sol', 'hemi', 'hemiBaixo', 'fundo', 'topo', 'tinta', 'neb', 'base', 'gSom', 'gCla'];
const NUMS = ['forca', 'ceu', 'ganho', 'reflexo', 'brilho', 'escuro', 'dentro', 'con', 'satG', 'bri', ...HDRIS.map((k) => 'h_' + k)];
const novo = () => ({ ...Object.fromEntries(CORES.map((k) => [k, new THREE.Color()])), ...Object.fromEntries(NUMS.map((k) => [k, 0])), solPos: new THREE.Vector3(0, 1, 0) });

function alvoLuz(amb, nome, brilho, d) {
  const c = { sol: amb.sol, hemi: amb.hemi || '#d8d2c2', hemiBaixo: amb.hemiBaixo || '#3a3128', fundo: amb.fundo, topo: amb.topo, tinta: TINTA[nome] || '#ffffff', neb: NEBC[nome] || NEBC.dia, base: amb.hemiBaixo || amb.chao };
  Object.keys(c).forEach((k) => d[k].set(c[k]));
  const g = COR[nome] || COR.dia; d.gSom.setRGB(...g[0]); d.gCla.setRGB(...g[1]); [d.con, d.satG, d.bri] = g.slice(2);
  HDRIS.forEach((k) => { d['h_' + k] = k === nome ? 1 : 0; });
  d.forca = amb.forca; d.ceu = amb.ceu; d.ganho = amb.ganho || 1; d.reflexo = amb.reflexo; d.brilho = brilho;
  d.escuro = amb.forca < 0.6 ? 1 : 0; d.dentro = nome === 'interior' || nome === 'masmorra' ? 1 : 0;
  d.solPos.set(...amb.solPos);
}
// nascer e pôr do sol: sol baixo e alaranjado no meio do caminho entre o dia e a noite
const CREPUSCULO = { sol: '#ff9a55', forca: 2.4, ceu: 0.34, ganho: 0.8, hemi: '#8ea6d8', hemiBaixo: '#4a4038', fundo: '#d0906a', topo: '#3f4d78', chao: '#7a6748', reflexo: 0.34, solPos: [0.75, 0.22, -0.45] };
const peloSol = (a, b) => (a === 'dia' && b === 'noite') || (a === 'noite' && b === 'dia');

// mistura suave de "a" até "b" (k de 0 a 1), curvando por "m" quando houver
function misturar(d, a, b, m, k) {
  const wa = m ? (1 - k) * (1 - k) : 1 - k, wm = m ? 2 * k * (1 - k) : 0, wb = m ? k * k : k;
  const f = (x, y, z) => x * wa + y * wb + (m ? z * wm : 0);
  CORES.forEach((c) => ['r', 'g', 'b'].forEach((x) => { d[c][x] = f(a[c][x], b[c][x], m && m[c][x]); }));
  NUMS.forEach((c) => { d[c] = f(a[c], b[c], m && m[c]); });
  ['x', 'y', 'z'].forEach((x) => { d.solPos[x] = f(a.solPos[x], b.solPos[x], m && m.solPos[x]); });
}

export const LUZ = { ...novo(), k: 1, vez: 0 }; // k: andamento (1 = parada) · vez: muda a cada troca
const de = novo(), ate = novo(), meio = novo();
let nomeAtual = null, chaveAtual = null, usaMeio = false, inicio = 0, dur = 0, visto = 0;

// ao abrir a mesa ou trocar de mapa a luz já começa no lugar
export function abrirLuz(nome, chave) { if (nomeAtual !== nome || chaveAtual !== chave) nomeAtual = null; }
// passagem: { id, para, seg }, criada só pelo botão do mestre. Qualquer outra troca de luz é na hora.
export function andarLuz(amb, nome, brilho, chave, passagem, agora) {
  alvoLuz(amb, nome, brilho, ate);
  const mudou = nome !== nomeAtual || chave !== chaveAtual;
  const pedida = passagem && passagem.id > visto && passagem.para === nome && nomeAtual !== null && chave === chaveAtual;
  if (mudou) {
    if (pedida) {
      misturar(de, LUZ, LUZ, null, 0); // parte de onde a luz está agora, mesmo no meio de outra passagem
      usaMeio = peloSol(nomeAtual, nome); if (usaMeio) alvoLuz(CREPUSCULO, 'entardecer', brilho, meio);
      inicio = agora; dur = passagem.seg * 1000;
    } else dur = 0;
    LUZ.vez++; nomeAtual = nome; chaveAtual = chave;
  }
  if (passagem && passagem.id > visto) visto = passagem.id;
  const t = dur ? Math.min(1, Math.max(0, (agora - inicio) / dur)) : 1;
  if (t >= 1) dur = 0;
  LUZ.k = t;
  misturar(LUZ, t < 1 ? de : ate, ate, t < 1 && usaMeio ? meio : null, t * t * (3 - 2 * t));
  return LUZ;
}
