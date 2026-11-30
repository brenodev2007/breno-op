import { useMemo } from 'react';
import * as THREE from 'three';
import { sorteio } from './mapas.js';
import { Bloco, Cil, Copias, Esfera, Fogo, Torno, amassada, brilho, foto, liso, mat } from './Kit.jsx';
import { Empena, Telhado, barro, escura, ferro, pau, pedra } from './Aldeia.jsx';
import { CATALOGO } from './catalogo.js';
import { ESCALA_M } from './construcao.js';

// Casas em que se entra. Cada uma tem duas partes: a base (piso, paredes até a cintura e móveis)
// e o topo (paredes de cima, empenas e telhado), que some quando alguém está dentro.

const CORTE = 0.95, E = 0.2; // altura do corte e espessura da parede
const cal = () => mat('cal', 0.8, 0.8, { color: '#93826a' });

// parede reta entre dois pontos, com vãos: [centro, largura, peitoril, altura]
function Parede({ a, b, h, y0, y1, vaos = [], m }) {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz), r = -Math.atan2(dz, dx), caixas = [];
  const pedaco = (u0, u1, v0, v1) => { const A = Math.max(v0, y0), B = Math.min(v1, y1); if (u1 - u0 > 0.02 && B - A > 0.02) caixas.push([(u0 + u1) / 2, (A + B) / 2, u1 - u0, B - A]); };
  let u = 0; [...vaos].sort((p, q) => p[0] - q[0]).forEach(([c, w, p, t]) => { const k = c + L / 2; pedaco(u, k - w / 2, 0, h); pedaco(k - w / 2, k + w / 2, 0, p); pedaco(k - w / 2, k + w / 2, t, h); u = k + w / 2; }); pedaco(u, L, 0, h);
  return <group position={[(a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2]} rotation={[0, r, 0]}>{caixas.map(([x, y, w, t], i) => <Bloco key={i} p={[x - L / 2, y, 0]} s={[w, t, E]} m={m} b={0.015} />)}</group>;
}
const JW = 0.62, JP = 1.0, JT = 1.6;
const Moldura = ({ p, r = 0, w = JW, y0 = JP, y1 = JT, folha }) => <group position={[p[0], 0, p[1]]} rotation={[0, r, 0]}>{[-1, 1].map((s) => <Bloco key={s} p={[s * (w / 2 + 0.04), (y0 + y1) / 2, 0]} s={[0.1, y1 - y0 + 0.16, E + 0.1]} m={escura()} />)}<Bloco p={[0, y1 + 0.05, 0]} s={[w + 0.3, 0.11, E + 0.12]} m={escura()} />{y0 > 0 && <><Bloco p={[0, y0 - 0.03, 0.02]} s={[w + 0.26, 0.07, E + 0.16]} m={escura()} /><Bloco p={[0, (y0 + y1) / 2, 0]} s={[0.04, y1 - y0, 0.04]} m={escura()} /><Bloco p={[0, (y0 + y1) / 2, 0]} s={[w, 0.04, 0.04]} m={escura()} /></>}{folha && <group position={[-w / 2 - 0.04, 0, E / 2 + 0.06]} rotation={[0, y0 > 0 ? -0.35 : -1.75, 0]}>{[0, 1, 2, 3].map((i) => <Bloco key={i} p={[(y0 > 0 ? -1 : 1) * (0.08 + (i * w) / 4), (y0 + y1) / 2, 0]} s={[w / 4 - 0.012, y1 - y0, 0.045]} m={pau()} />)}{[0.2, 0.8].map((t) => <Bloco key={t} p={[(y0 > 0 ? -1 : 1) * w * 0.46, y0 + (y1 - y0) * t, 0.04]} s={[w * 0.92, 0.07, 0.025]} m={escura()} />)}</group>}</group>;

function medidas(k) { const c = CATALOGO[k], w = Math.round(c.w * ESCALA_M), d = Math.round(c.d * ESCALA_M); return { w, d, X: w / 2 - 0.36, Z: d / 2 - 0.36, porta: c.oco.porta, h: c.oco.h, th: c.oco.th }; }
function vaosDe(k) {
  const { w, d, porta } = medidas(k), jan = (n, off = 0) => Array.from({ length: n }, (_, i) => [((i + 1) / (n + 1) - 0.5) * (n > 1 ? 1.35 : 1) * (off || w - 1), JW, JP, JT]);
  const frente = [[porta, 0.96, 0, 1.75], ...(w >= 7 ? [[porta > 0 ? -w * 0.27 : w * 0.27, JW, JP, JT]] : []), ...(w >= 9 ? [[porta > 0 ? w * 0.42 : -w * 0.36, JW, JP, JT]] : [])];
  return { frente, fundo: w >= 9 ? [[-w * 0.36, JW, JP, JT], [w * 0.36, JW, JP, JT]] : [[w * 0.28, JW, JP, JT]], lado: jan(1, d - 1) };
}
function Casca({ k, topo }) {
  const { X, Z, h } = medidas(k), v = vaosDe(k), y = topo ? [CORTE, h] : [-0.15, CORTE], m = k === 'cabana_int' ? pau() : topo ? barro() : cal(), c = [[-X, -Z], [X, -Z], [X, Z], [-X, Z]];
  const p = (a, b, vs) => <Parede a={a} b={b} h={h} y0={y[0]} y1={y[1]} vaos={vs} m={m} />;
  return <>{p([-X, Z], [X, Z], v.frente)}{p([-X, -Z], [X, -Z], v.fundo)}{p([-X, -Z], [-X, Z], v.lado)}{p([X, -Z], [X, Z], v.lado)}
    {c.map(([a, b], i) => <Bloco key={i} p={[a, (y[0] + y[1]) / 2, b]} s={[0.26, y[1] - y[0], 0.26]} m={escura()} b={0.02} />)}</>;
}

// ---------- acabamento do interior ----------
// assoalho tábua por tábua: cada uma com seu veio, tom e emenda
const soalhos = {};
function geoSoalho(W, D) {
  const k = W + '/' + D; if (soalhos[k]) return soalhos[k];
  const r = sorteio(Math.round(W * 91 + D * 17)), V = [], U = [], C = [], N = [], I = [], L = 0.225, G = 0.008;
  for (let z = -D / 2; z < D / 2 - 0.02; z += L) { let x = -W / 2 - r() * 1.2; while (x < W / 2) { const l = 1.3 + r() * 1.5, a = Math.max(-W / 2, x + G), b = Math.min(W / 2, x + l - G), z0 = z + G, z1 = Math.min(D / 2, z + L - G); x += l; if (b - a < 0.04) continue;
    const i = V.length / 3, u = r() * 8, v = Math.floor(r() * 16) / 16 + 0.004, t = 0.62 + r() * 0.42, q = r() * 0.06, nx = (r() - 0.5) * 0.06, y = r() * 0.006;
    [[a, z0], [b, z0], [b, z1], [a, z1]].forEach(([X, Z], j) => { V.push(X, y, Z); U.push(v + (j > 1 ? 0.054 : 0), u + (j === 1 || j === 2 ? (b - a) / 2.6 : 0)); C.push(t, t * (0.95 - q), t * (0.88 - q)); N.push(nx, 1, 0); }); I.push(i, i + 2, i + 1, i, i + 3, i + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return (soalhos[k] = g);
}
let mSoalho; const matSoalho = () => (mSoalho = mSoalho || Object.assign(mat('soalho', 1, 1, { color: '#c9b49a' }).clone(), { vertexColors: true }));
// sombra suave onde a parede encontra o chão e embaixo dos móveis
const degrade = {};
function texSombra(tipo) {
  if (degrade[tipo]) return degrade[tipo]; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  if (tipo === 'parede') { const q = g.createLinearGradient(0, 0, 0, 128); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(0.55, 'rgba(0,0,0,.18)'); q.addColorStop(1, 'rgba(0,0,0,.78)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); } else { g.filter = 'blur(13px)'; g.fillStyle = 'rgba(0,0,0,.85)'; g.fillRect(27, 27, 74, 74); }
  return (degrade[tipo] = new THREE.CanvasTexture(c));
}
const mSombra = {}; const matSombra = (t) => (mSombra[t] = mSombra[t] || new THREE.MeshBasicMaterial({ map: texSombra(t), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, color: '#000' }));
const chapa = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const Sombra = ({ p, s, r = 0, t = 'movel' }) => <mesh geometry={chapa} material={matSombra(t)} position={p} rotation={[0, r, 0]} scale={[s[0], 1, s[1]]} />;
// tapete tecido: desenho próprio, com franja
const tapetes = {};
function matTapete(cor) {
  if (tapetes[cor]) return tapetes[cor];
  const c = document.createElement('canvas'); c.width = 512; c.height = 768; const g = c.getContext('2d'), r = sorteio(cor.charCodeAt(1) * 7 + 5), ocre = '#a98a52', creme = '#c3b08a', esc = '#2a1c16';
  g.fillStyle = cor; g.fillRect(0, 0, 512, 768); [[esc, 10, 14], [ocre, 30, 8], [esc, 48, 30], [creme, 92, 5], [ocre, 106, 3]].forEach(([k, m, w]) => { g.strokeStyle = k; g.lineWidth = w; g.strokeRect(m + w / 2, m + w / 2, 512 - 2 * m - w, 768 - 2 * m - w); });
  const los = (x, y, a, k) => { g.fillStyle = k; g.beginPath(); g.moveTo(x, y - a); g.lineTo(x + a * 0.7, y); g.lineTo(x, y + a); g.lineTo(x - a * 0.7, y); g.fill(); };
  for (let i = 0; i < 10; i++) { const y = 92 + i * 65; [63, 449].forEach((x) => { los(x, y, 13, ocre); los(x, y, 6, cor); }); } for (let i = 0; i < 6; i++) { const x = 110 + i * 58; [63, 705].forEach((y) => { los(x, y, 13, ocre); los(x, y, 6, cor); }); }
  [[256, 384, 190], [256, 205, 70], [256, 563, 70]].forEach(([x, y, a]) => { los(x, y, a, esc); los(x, y, a * 0.86, ocre); los(x, y, a * 0.78, cor); los(x, y, a * 0.5, creme); los(x, y, a * 0.42, esc); los(x, y, a * 0.24, ocre); });
  for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${r() > 0.5 ? '0,0,0' : '190,170,130'},${r() * 0.13})`; g.fillRect(r() * 512, r() * 768, 1 + r() * 2, 2 + r() * 5); } for (let i = 0; i < 26; i++) { const x = r() * 512, y = r() * 768, q = 20 + r() * 70, k = g.createRadialGradient(x, y, 0, x, y, q); k.addColorStop(0, 'rgba(40,26,14,.22)'); k.addColorStop(1, 'rgba(40,26,14,0)'); g.fillStyle = k; g.fillRect(x - q, y - q, q * 2, q * 2); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return (tapetes[cor] = new THREE.MeshStandardMaterial({ map: t, normalMap: foto('tapete', 'n', 3, 4.5), roughness: 1 }));
}
const geoTapete = (() => { const g = new THREE.PlaneGeometry(1, 1, 18, 26).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, Math.sin(p.getX(i) * 13 + p.getZ(i) * 7) * 0.003 + Math.abs(Math.sin(p.getZ(i) * 21)) * 0.004); g.computeVertexNormals(); return g; })();
const fio = new THREE.BoxGeometry(0.009, 0.004, 0.09);
const Tapete = ({ p, s, cor = '#6b2f2a', r = 0.04 }) => { const l = useMemo(() => Array.from({ length: Math.round(s[0] * 70) }, (_, i) => [-1, 1].map((k) => ({ p: [-s[0] / 2 + i / 70, 0.004, k * (s[1] / 2 + 0.03)], r: [0, Math.sin(i * 7.3 + k) * 0.28, 0], s: 1 }))).flat(), [s[0], s[1]]); return <group position={[p[0], 0.012, p[1]]} rotation={[0, r, 0]}><mesh geometry={geoTapete} material={matTapete(cor)} scale={[s[0], 1, s[1]]} receiveShadow /><Copias geo={fio} m={liso('#b7a57e', { roughness: 1 })} itens={l} sombra={false} /></group>; };
// lareira de pedra irregular, com viga, grelha e caldeirão pendurado
const seixo = (sem) => { const g = amassada(0.5, 3, 0.05, sem); return g; };
const SEIXOS = [1, 4, 9].map(seixo);
const PEDRAS = (() => { const r = sorteio(33), o = []; for (let f = 0; f < 6; f++) for (let x = -0.72; x < 0.74; ) { const w = 0.15 + r() * 0.17, m = x + w / 2, boca = Math.abs(m) < 0.4 && f < 4; if (!boca) o.push({ g: Math.floor(r() * 3), p: [m, 0.18 + f * 0.135, 0.12 + (r() - 0.5) * 0.04], s: [w * 1.12, 0.155, 0.3], r: [0, r() * 6.3 > 3 ? Math.PI : 0, (r() - 0.5) * 0.12], cor: ['#8f8778', '#766f64', '#a0937c', '#69655f'][Math.floor(r() * 4)] }); x += w; } for (let f = 0; f < 4; f++) for (const l of [-1, 1]) o.push({ g: f % 3, p: [l * 0.44, 0.18 + f * 0.135, 0], s: [0.16, 0.15, 0.56], r: [0, 0, 0], cor: '#4e4841' }); for (let i = 0; i < 12; i++) o.push({ g: i % 3, p: [-0.66 + (i % 6) * 0.265, 0.05, 0.28 + Math.floor(i / 6) * 0.24], s: [0.3, 0.13, 0.27], r: [0, (i * 37) % 6, 0], cor: i % 2 ? '#7d766a' : '#8d8371' }); return o; })();
const Lareira = ({ p, r = 0 }) => <group position={[p[0], 0, p[1]]} rotation={[0, r, 0]}>{SEIXOS.map((g, i) => <Copias key={i} geo={g} m={mat('rocha', 1, 1, { color: '#d6d0c4' })} itens={PEDRAS.filter((x) => x.g === i)} />)}
  <Bloco p={[0, 0.42, -0.2]} s={[0.9, 0.8, 0.1]} m={liso('#0f0c0a', { roughness: 1 })} /><Bloco p={[0, 0.42, 0]} s={[1.5, 0.86, 0.12]} m={liso('#1a1613', { roughness: 1 })} b={0.01} />{[-0.62, 0.62].map((x) => <Bloco key={x} p={[x, 0.45, 0]} s={[0.3, 0.86, 0.3]} m={liso('#2c2722', { roughness: 1 })} />)}<Bloco p={[0, 0.8, 0.02]} s={[1.4, 0.2, 0.3]} m={liso('#2c2722', { roughness: 1 })} />
  <Cil p={[0, 0.985, 0.2]} rot={[0, 0, Math.PI / 2]} a={[0.085, 0.09, 1.72, 12]} m={mat('casca', 1.5, 0.6, { color: '#8a6d52' })} /><Bloco p={[0, 1.07, 0.16]} s={[1.74, 0.05, 0.36]} m={escura()} />
  <group position={[0, 0, 0.3]}>{[[-0.16, 0.2, 0.3], [0.15, 0.2, -0.35], [0.0, 0.27, 1.1], [-0.02, 0.2, 0.02]].map(([x, y, a], i) => <Cil key={i} p={[x, y, 0]} rot={[Math.PI / 2, 0, a]} a={[0.04, 0.05, 0.46, 9]} m={mat('casca', 1, 1, { color: i % 2 ? '#3a2c22' : '#54402f' })} />)}{Array.from({ length: 22 }, (_, i) => <Esfera key={i} p={[Math.sin(i * 2.4) * 0.26 * ((i % 5) / 5 + 0.2), 0.13 + (i % 3) * 0.012, Math.cos(i * 2.4) * 0.13]} r={0.03 + (i % 3) * 0.008} m={i % 3 ? brilho('#ff4a0c', 1.5) : liso('#16110e', { roughness: 1 })} />)}<Fogo p={[0, 0.5, 0.02]} s={0.62} /><Fogo p={[0.13, 0.4, 0.06]} s={0.4} /><Fogo p={[-0.14, 0.42, 0.05]} s={0.45} /></group></group>;
const Ervas = ({ p, n = 5 }) => <group position={[p[0], 0, p[1]]}><Cil p={[0, 1.5, 0]} rot={[0, 0, Math.PI / 2]} a={[0.015, 0.015, n * 0.22, 5]} m={escura()} />{Array.from({ length: n }, (_, i) => <mesh key={i} position={[(i - (n - 1) / 2) * 0.2, 1.3, 0]} rotation={[Math.PI, 0, 0]} material={liso(['#5c6a35', '#6d5a30', '#6a4a52'][i % 3], { roughness: 1 })} castShadow><coneGeometry args={[0.06, 0.34, 7]} /></mesh>)}</group>;
const LanternaTeto = ({ p, y = 1.75 }) => <group position={[p[0], y, p[1]]}><Cil p={[0, 0.2, 0]} a={[0.008, 0.008, 0.4, 5]} m={ferro()} /><mesh material={brilho('#ffb04a', 1.8)}><cylinderGeometry args={[0.07, 0.06, 0.16, 8]} /></mesh><Torno p={[0, 0.07, 0]} perfil={[[0.1, 0], [0.03, 0.06], [0, 0.08]]} m={ferro()} /></group>;
// cortinado e roupa de cama moldados (pano com dobras)
const panos = {};
function geoManta(w, d) { const k = w + '/' + d; if (panos[k]) return panos[k]; const g = new THREE.PlaneGeometry(w, d, 30, 40).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), b = Math.max(0, Math.abs(x) - w / 2 + 0.13) / 0.13; p.setY(i, Math.sin(x * 9 + z * 4) * 0.008 + Math.sin(z * 17 + x * 5) * 0.006 - b * b * 0.16); p.setX(i, x - Math.sign(x) * b * 0.045); } g.computeVertexNormals(); return (panos[k] = g); }
const manta = (cor) => mat('cobertor', 2, 3, { color: cor, side: THREE.DoubleSide });
const PecaCama = ({ p, r = 0, s = 1, cor }) => <group position={[p[0], 0, p[1]]} rotation={[0, r, 0]} scale={s}><mesh geometry={geoManta(1.06, 0.98)} material={manta(cor)} position={[0, 0.465, 0.22]} castShadow receiveShadow /></group>;

// ---------- móveis: modelos escaneados (public/pecas) ----------
// [modelo, x, z, y acima do piso, giro em graus, tamanho]
const mesaPosta = (x, z, y, q = 0) => [['carved_wooden_plate', x - 0.3, z + 0.12, y, 20 + q], ['wooden_bowl_01', x + 0.34, z - 0.1, y, 0, 0.9], ['jug_01', x + 0.02, z - 0.02, y, 70 + q], ['food_apple_01', x + 0.34, z - 0.1, y + 0.03, q], ['brass_goblets', x - 0.05, z + 0.2, y, 10 + q, 0.6]];
export const INTERIOR = {
  cabana_int: [['GothicBed_01', -1.5, -1.25, 0, 0, 0.82], ['ClassicNightstand_01', -1.85, -0.28, 0, 90, 0.85], ['vintage_oil_lamp', -1.85, -0.28, 0.44, 0, 0.45], ['treasure_chest', -1.8, 1.6, 0, 90, 0.95], ['wooden_display_shelves_01', 1.66, -1.9, 0, 90, 0.95], ['brass_pot_02', 1.6, -1.92, 0.55, 30, 0.8], ['ceramic_vase_01', 1.8, -1.92, 0.94, 0, 0.8], ['wooden_table_02', 1.72, 0.6, 0, 90, 0.95], ['wooden_cutting_board', 1.72, 0.48, 0.56, 80], ['sweet_potato', 1.7, 0.42, 0.59, 30], ['food_apple_01', 1.8, 0.76, 0.56], ['pot_enamel_01', 1.7, 0.86, 0.56, 120, 0.9], ['wooden_stool_01', 1.72, -0.55, 0, 20], ['wicker_basket_02', 1.65, 1.85, 0, 25, 1.1], ['wooden_bucket_01', 1.3, 1.9, 0, 60, 0.9], ['wooden_crate_01', -0.95, 1.86, 0, 4, 0.9], ['jug_01', -0.85, 1.86, 0.24, 200], ['wooden_axe_02', 1.15, -1.95, 0.5, 90], ['rusted_spade_01', -1.98, 0.85, 0.1, 90, 0.8], ['wooden_broom', 1.98, 1.35, 0.1, 90, 0.8], ['wicker_basket_01', -0.45, -1.8, 0, 15, 1.1]],
  casa_int: [['WoodenTable_03', 0.5, 0, 0, 0, 1.15], ...mesaPosta(0.5, 0, 0.72), ['WoodenChair_01', 0.2, 0.62, 0, 180, 0.62], ['WoodenChair_01', 0.85, 0.6, 0, 168, 0.62], ['WoodenChair_01', 0.2, -0.64, 0, 6, 0.62], ['WoodenChair_01', 0.85, -0.62, 0, -8, 0.62], ['GothicBed_01', -2.5, -1.75, 0, 0, 0.8], ['GothicBed_01', -2.5, 1.25, 0, 0, 0.8], ['ClassicNightstand_01', -2.9, -0.55, 0, 90, 0.8], ['vintage_oil_lamp', -2.9, -0.55, 0.42, 0, 0.45], ['treasure_chest', -1.5, -2.3, 0, 0, 0.9], ['GothicCabinet_01', 2.1, -2.28, 0, 0, 0.82], ['GothicCommode_01', 2.82, -0.5, 0, -90, 0.92], ['antique_ceramic_vase_01', 2.8, -0.75, 0.83, 0, 0.9], ['brass_candleholders', 2.82, -0.25, 0.83, 90, 0.42], ['wine_barrel_01', 2.65, 2.2, 0, 0, 0.95], ['wine_barrel_01', 2.75, 1.5, 0, 90, 0.9], ['wicker_basket_02', 2.0, 2.35, 0, 10, 1.2], ['sweet_potato', 2.0, 2.35, 0.12, 40], ['food_apple_01', 2.06, 2.3, 0.13], ['wooden_bucket_01', 1.4, 2.35, 0, 0, 0.9], ['brass_pot_01', 0.95, -2.25, 0, 30], ['wooden_broom', 2.98, 0.6, 0.1, 90, 0.8], ['spinning_wheel_01', -1.85, 2.15, 0, 60, 0.85], ['wooden_axe_02', -0.95, -2.4, 0.4, 90], ['bull_head', 0, -2.42, 1.2, 0, 0.1]].filter((x) => x[5] !== 0.1),
  casarao_int: [...[-2.4, -1.5, -0.6, 1.6, 2.5, 3.4].map((x) => ['wooden_table_02', x, 0.5, 0, 0, 1.06]), ...[-2.2, -1.25, 1.8, 2.75].flatMap((x, i) => [['painted_wooden_bench', x + 0.2, 1.14, 0, 180, 0.8], ['painted_wooden_bench', x + 0.2, -0.16, 0, 0, 0.8]]), ...mesaPosta(-1.9, 0.5, 0.63), ...mesaPosta(-0.9, 0.5, 0.63, 60), ...mesaPosta(2.0, 0.5, 0.63, 30), ...mesaPosta(3.1, 0.5, 0.63, 110), ['brass_candleholders', -1.4, 0.5, 0.63, 0, 0.5], ['brass_candleholders', 2.55, 0.5, 0.63, 0, 0.5],
    ['GothicBed_01', -4.0, -2.2, 0, 0, 0.8], ['GothicBed_01', -4.0, 0.0, 0, 0, 0.8], ['ClassicNightstand_01', -4.4, -1.1, 0, 90, 0.8], ['vintage_oil_lamp', -4.4, -1.1, 0.42, 0, 0.45], ['treasure_chest', -4.3, 1.35, 0, 90], ['wooden_crate_02', -4.25, 2.3, 0, 8, 0.9], ['wooden_crate_01', -3.4, 2.75, 0, 4], ['wicker_basket_02', -2.6, 2.8, 0, 30, 1.2], ['WoodenChair_01', -0.85, -2.65, 0, 0, 0.8], ['GothicCabinet_01', -2.4, -2.72, 0, 0, 0.85], ['GothicCommode_01', 3.0, -2.82, 0, 0, 0.9], ['antique_ceramic_vase_01', 2.75, -2.82, 0.81, 0, 0.9], ['brass_vase_x', 0, 0, 0], ['wooden_bookshelf_worn', 4.36, -1.5, 0, 90, 0.92], ['wooden_display_shelves_01', 4.42, -0.35, 0, 0, 0.95], ['ceramic_vase_01', 4.45, -0.2, 0.6, 0, 0.8], ['brass_pot_02', 4.45, -0.5, 0.95, 0, 0.8], ['vintage_wooden_drawer_01', 4.25, 1.0, 0, -90, 0.68], ['CheeseBox_01', 4.2, 1.2, 0.56, 40], ['wooden_bowl_02', 4.2, 0.85, 0.56], ['wooden_cutting_board', 4.22, 0.6, 0.56, 85], ['wine_barrel_01', 4.25, 2.65, 0, 0], ['wine_barrel_01', 3.55, 2.75, 0, 70, 0.95], ['wine_barrel_01', 4.3, 1.95, 0, 20, 0.85], ['brass_pot_01', 1.65, -2.75, 0, 20, 1.1], ['wooden_bucket_02', 2.2, -2.75, 0, 0, 0.8], ['kite_shield', -0.85, -3.0, 1.55, 0, 0.01], ['wooden_broom', -1.6, -2.98, 0.1, 0, 0.8], ['wooden_axe_02', 4.6, 2.2, 0.5, 0]].filter((x) => CATALOGO[x[0]] && x[5] !== 0.01)
};
// roupa de cama e tapetes, que os modelos não trazem
const PANOS = {
  cabana_int: () => <><Tapete p={[0.1, 0.35]} s={[1.5, 1.05]} cor="#5b4a3c" /><PecaCama p={[-1.5, -1.25]} s={0.82} cor="#8c9a78" /></>,
  casa_int: () => <><Tapete p={[0.5, 0]} s={[2.1, 1.75]} cor="#6b2f2a" /><PecaCama p={[-2.5, -1.75]} s={0.8} cor="#a5624f" /><PecaCama p={[-2.5, 1.25]} s={0.8} cor="#66799c" /></>,
  casarao_int: () => <><Tapete p={[0.5, 0.35]} s={[1.5, 3]} cor="#6b2f2a" r={0} /><PecaCama p={[-4, -2.2]} s={0.8} cor="#a5624f" /><PecaCama p={[-4, 0]} s={0.8} cor="#66799c" />{[-2.5, 2.5].map((x) => <Cil key={x} p={[x, 0.45, -1.6]} a={[0.1, 0.12, 0.9, 10]} m={escura()} />)}</>
};
const FOGO_EM = { cabana_int: [0.5, -1.78], casa_int: [0, -2.28], casarao_int: [0.5, -2.78] };
// as peças de dentro de uma casa, já na posição do mapa
export function moveisDe(p, [X, Y, Z]) {
  const l = INTERIOR[p.k]; if (!l) return []; const r = p.r || 0, s = p.s || 1, c = Math.cos(r), n = Math.sin(r);
  return l.map(([k, x, z, y = 0, g = 0, e = 1], i) => ({ id: p.id + ':' + i, k, r: r + (g * Math.PI) / 180, s: s * e, _p: [X + (x * c + z * n) * s, Y + (0.085 + y) * s, Z + (-x * n + z * c) * s] }));
}
export function fogosDe(p, [X, Y, Z]) { const f = FOGO_EM[p.k]; if (!f) return []; const r = p.r || 0, s = p.s || 1, c = Math.cos(r), n = Math.sin(r), em = (x, y, z) => [X + (x * c + z * n) * s, Y + y * s, Z + (-x * n + z * c) * s]; return [{ p: em(f[0], 0.55, f[1] + 0.75), cor: '#ff7a2c', raio: 6.5, forca: 1.9, fogo: 1 }, { p: em(0, 1.65, 0.3), cor: '#ffbb78', raio: 7.5, forca: 1.25, fogo: 0 }]; }
function Base({ k }) {
  const { w, d, X, Z, porta } = medidas(k), { frente } = vaosDe(k);
  return (
    <group>
      <Bloco p={[0, -0.16, 0]} s={[w - 0.45, 0.46, d - 0.45]} m={pedra()} b={0.05} />
      <Bloco p={[0, 0.04, 0]} s={[2 * X, 0.07, 2 * Z]} m={liso('#120d09', { roughness: 1 })} b={0.01} />
      <mesh geometry={geoSoalho(2 * X, 2 * Z)} material={matSoalho()} position={[0, 0.079, 0]} receiveShadow />
      {[[0, -Z + 0.33, 2 * X, 0, 0], [0, Z - 0.33, 2 * X, Math.PI, 0], [-X + 0.33, 0, 2 * Z, Math.PI / 2, 1], [X - 0.33, 0, 2 * Z, -Math.PI / 2, 1]].map(([x, z, l, r], i) => <Sombra key={i} t="parede" p={[x, 0.092, z]} s={[l, 0.55]} r={r + Math.PI} />)}
      {INTERIOR[k].filter(([m, , , y]) => !y && CATALOGO[m] && CATALOGO[m].w).map(([m, x, z, , g = 0, e = 1], i) => <Sombra key={'m' + i} p={[x, 0.09, z]} s={[CATALOGO[m].w * ESCALA_M * e * 1.75 + 0.08, CATALOGO[m].d * ESCALA_M * e * 1.75 + 0.08]} r={(g * Math.PI) / 180} />)}
      {[-1, 1].map((q) => <group key={'r' + q}><Bloco p={[q * (X - E / 2 - 0.02), 0.2, 0]} s={[0.04, 0.22, 2 * Z - E]} m={escura()} b={0.01} />{Array.from({ length: Math.round(d / 1.5) - 1 }, (_, i) => -Z + ((i + 1) * 2 * Z) / Math.round(d / 1.5)).map((z) => <Bloco key={z} p={[q * (X - E / 2), 0.55, z]} s={[0.1, 0.92, 0.13]} m={escura()} />)}</group>)}
      <Bloco p={[0, 0.2, -Z + E / 2 + 0.02]} s={[2 * X - E, 0.22, 0.04]} m={escura()} b={0.01} />{Array.from({ length: Math.round(w / 1.5) - 1 }, (_, i) => -X + ((i + 1) * 2 * X) / Math.round(w / 1.5)).filter((x) => Math.abs(x - FOGO_EM[k][0]) > 0.8).map((x) => <Bloco key={x} p={[x, 0.55, -Z + E / 2]} s={[0.13, 0.92, 0.1]} m={escura()} />)}
      <group position={[0, 0.085, 0]}><Lareira p={FOGO_EM[k]} /></group>
      {[-1, 1].map((s) => <group key={s}><Bloco p={[0, 0.16, s * (Z + E / 2 + 0.01)]} s={[s > 0 ? 0.01 : 2 * X, 0.3, 0.09]} m={pedra()} b={0.03} /><Bloco p={[s * (X + E / 2 + 0.01), 0.16, 0]} s={[0.09, 0.3, 2 * Z]} m={pedra()} b={0.03} /></group>)}
      {frente[0] && [[-X, porta - 0.55], [porta + 0.55, X]].map(([a, b], i) => <Bloco key={i} p={[(a + b) / 2, 0.16, Z + E / 2 + 0.01]} s={[b - a, 0.3, 0.09]} m={pedra()} b={0.03} />)}
      <Bloco p={[porta, 0.0, Z + 0.5]} s={[1.2, 0.13, 0.55]} m={pedra()} b={0.05} />
      <group position={[0, 0.06, 0]}><Casca k={k} /></group>
      <group position={[0, 0.09, 0]}>{PANOS[k]()}</group>
      <group position={[porta, 0.06, Z]}><group position={[-0.48, 0, E / 2 + 0.04]} rotation={[0, -1.85, 0]}>{[0, 1, 2, 3].map((i) => <Bloco key={i} p={[0.12 + i * 0.235, 0.47, 0]} s={[0.22, 0.92, 0.05]} m={pau()} />)}<Bloco p={[0.48, 0.3, 0.04]} s={[0.86, 0.08, 0.03]} m={escura()} /></group></group>
    </group>
  );
}
function Topo({ k }) {
  const { w, d, X, Z, h, th, porta } = medidas(k), { frente, fundo, lado } = vaosDe(k), chamine = { cabana_int: [0.5, -1.72], casa_int: [0, -2.2], casarao_int: [0.5, -2.7] }[k], vigas = useMemo(() => Array.from({ length: Math.round(w / 1.6) + 1 }, (_, i) => -X + (i * 2 * X) / Math.round(w / 1.6)), [w, X]);
  return (
    <group position={[0, 0.06, 0]}>
      <Casca k={k} topo />
      <Moldura p={[porta, Z]} w={0.96} y0={0} y1={1.75} />
      <group position={[porta, 0, Z]}><group position={[-0.48, 0, E / 2 + 0.04]} rotation={[0, -1.85, 0]}>{[0, 1, 2, 3].map((i) => <Bloco key={i} p={[0.12 + i * 0.235, 1.33, 0]} s={[0.22, 0.8, 0.05]} m={pau()} />)}<Bloco p={[0.48, 1.4, 0.04]} s={[0.86, 0.08, 0.03]} m={escura()} /></group></group>
      {frente.slice(1).map(([x], i) => <Moldura key={'f' + i} p={[x, Z]} folha />)}{fundo.map(([x], i) => <Moldura key={'t' + i} p={[x, -Z]} r={Math.PI} folha />)}{lado.map(([z], i) => [-1, 1].map((s) => <Moldura key={s + '' + i} p={[s * X, z]} r={s * Math.PI / 2} folha />))}
      {[-1, 1].map((s) => <group key={s}><Bloco p={[0, h, s * Z]} s={[2 * X + 0.3, 0.16, 0.26]} m={escura()} /><Bloco p={[s * X, h, 0]} s={[0.26, 0.16, 2 * Z]} m={escura()} />{vigas.map((x) => <Bloco key={x} p={[x, (CORTE + h) / 2, s * (Z + 0.03)]} s={[0.12, h - CORTE, E + 0.06]} m={escura()} />).filter((_, i) => s < 0 || Math.abs(vigas[i] - porta) > 0.7)}<group position={[s * X, h + 0.06, 0]}><Empena d={2 * Z} h={th * 0.97} m={k === 'cabana_int' ? pau() : barro()} /></group></group>)}
      {vigas.slice(1, -1).filter((_, i) => i % 2 === 0).map((x) => <Bloco key={'v' + x} p={[x, h + 0.02, 0]} s={[0.14, 0.14, 2 * Z]} m={escura()} />)}
      <Ervas p={{ cabana_int: [-0.9, 1.9], casa_int: [2, -2.3], casarao_int: [3, -2.8] }[k]} n={k === 'cabana_int' ? 3 : 5} />
      <LanternaTeto p={[0.5, 0.2]} y={h - 0.35} />
      <Telhado w={2 * X + 0.1} d={2 * Z + 0.2} h={th} y={h + 0.06} beiral={0.45} />
      <Bloco p={[chamine[0], (h + th + 0.5 + CORTE) / 2, chamine[1]]} s={[0.85, h + th + 0.5 - CORTE, 0.6]} m={pedra()} b={0.05} />
      <Bloco p={[chamine[0], h + th + 0.55, chamine[1]]} s={[1, 0.14, 0.74]} m={pedra()} b={0.04} />
    </group>
  );
}
export const CASAS = Object.fromEntries(['cabana_int', 'casa_int', 'casarao_int'].flatMap((k) => [[k, () => <Base k={k} />], [k + '_topo', () => <Topo k={k} />]]));
