import { useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { comVento } from './vento.js';
import { Bloco, Cil, Fogo, Torno, brilho, foto, liso, mat } from './Kit.jsx';
import { sorteio } from './mapas.js';
import { Nuvem, Pedra, blocoR, matPedra, rocha, texFolhas, tubo } from './Pantano.jsx';
import { caps, corta, elip, esculpir, mistura, ruido } from './Ossos.jsx';

// Missão de Cruachan (Ordem Paranormal II, playtest): a gruta sagrada dos druidas, o caminho pela mata e o Ellén Trechend.
// Medidas em casas (uma pessoa tem 1,3). Frente = +z.

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const memo = {};
const uma = (k, f) => (memo[k] = memo[k] || f());
const madeira = (cor = '#6b4a30') => mat('madeira', 0.6, 1.4, { color: cor });
const pedraClara = () => matPedra('#d9d0bd', 0.25);
const pedraEscura = () => matPedra('#7a7568', 0.55);
// bloco de pedra talhada e gasta: caixa com as quinas comidas e a face irregular (sem virar um ovo)
const talhada = (k, w, h, d, afina = 0) => uma('tl' + k, () => { const g = new THREE.BoxGeometry(w, h, d, 6, 12, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), t = y / h + 0.5, a = 1 - afina * t, n = Math.sin(x * 9 + y * 3) * Math.sin(z * 7 + y * 5) * 0.025 + Math.sin(y * 13 + x * 4) * 0.012, q = 1 - 0.12 * Math.pow(Math.max(Math.abs(x) / (w / 2), Math.abs(z) / (d / 2)), 6) * (t > 0.93 ? 1.6 : 1); p.setXYZ(i, x * a * q + n, y + n * 0.5, z * a * q + n); } g.computeVertexNormals(); const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * Math.max(w, d) * 0.8, u.getY(i) * h * 0.8); return g.translate(0, h / 2, 0); }); // a base fica no zero (o material escurece o pé da pedra)
const Talhada = ({ k, w, h, d, afina, p, rot, m }) => <mesh geometry={talhada(k, w, h, d, afina)} position={p} rotation={rot} material={m || pedraClara()} castShadow receiveShadow />;
// lasca de rocha: pedaço alto e facetado, com o pé enterrado no zero
const lasca = (sem, sx, sy, sz) => uma(`ls${sem}/${sx}/${sy}/${sz}`, () => rocha(sem, sx, sy, sz, 16).clone().translate(0, sy * 0.72, 0));
const Lasca = ({ sem, s, p, rot, m }) => <mesh geometry={lasca(sem, ...s)} position={p} rotation={rot} material={m} castShadow receiveShadow />;
const rochaGruta = () => matPedra('#c4b9a6', 0.25);
const rochaEscura = () => matPedra('#8c8477', 0.35);
const lajeClara = () => matPedra('#d8ccb2', 0.12, 0);
const lajeOcre = () => matPedra('#bfae90', 0.22, 0);
// placa irregular (laje), opcionalmente com um furo no meio; a base fica no zero
const placa = (sem, rx, rz, h, furo = 0) => uma(`pl${sem}/${rx}/${rz}/${h}/${furo}`, () => {
  const r = sorteio(sem * 13 + 5), n = 30, s = new THREE.Shape(), q0 = Array.from({ length: n }, () => 1 + (r() - 0.5) * 0.1);
  for (let i = 0; i < n; i++) { const a = (i / n) * 6.283, q = q0[i] + Math.sin(a * 3 + sem) * 0.045, x = Math.cos(a) * rx * q, y = Math.sin(a) * rz * q; if (i) s.lineTo(x, y); else s.moveTo(x, y); }
  s.closePath();
  if (furo) { const b = new THREE.Path(); for (let i = 0; i < n; i++) { const a = -(i / n) * 6.283, q = furo * (1 + Math.sin(a * 4 + sem) * 0.06), x = Math.cos(a) * rx * q, y = Math.sin(a) * rz * q; if (i) b.lineTo(x, y); else b.moveTo(x, y); } b.closePath(); s.holes.push(b); }
  const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelSize: Math.min(0.09, h * 0.3), bevelThickness: Math.min(0.06, h * 0.25), bevelSegments: 2, curveSegments: 4 }).rotateX(-Math.PI / 2);
  g.computeVertexNormals(); return g;
});

// ---------- desenhos a giz, tinta e entalhe (sobre a pedra) ----------
function quadro(k, w, h, f) {
  return uma('q' + k, () => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.lineCap = 'round'; g.lineJoin = 'round'; f(g, w, h, sorteio(k.length * 17));
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  });
}
const decal = (t, op = 0.92) => uma('d' + t.uuid + op, () => new THREE.MeshStandardMaterial({ map: t, transparent: true, opacity: op, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, roughness: 0.95 }));
const Decal = ({ t, w, h, p, rot = [0, 0, 0], op }) => <mesh position={p} rotation={rot} material={decal(t, op)} raycast={() => null}><planeGeometry args={[w, h]} /></mesh>;

// as seis runas da gruta (pág. 62)
export const RUNAS = { terra: 'Terra', rio: 'Rio', arvore: 'Árvore', montanha: 'Montanha', nuvem: 'Nuvem', sol: 'Sol' };
function runa(g, tipo, cx, cy, s) {
  g.beginPath();
  if (tipo === 'terra') { g.moveTo(cx - s * 0.62, cy - s * 0.52); g.lineTo(cx + s * 0.58, cy - s * 0.6); g.lineTo(cx + s * 0.66, cy + s * 0.55); g.lineTo(cx - s * 0.55, cy + s * 0.6); g.closePath(); g.moveTo(cx - s * 0.45, cy); g.lineTo(cx + s * 0.48, cy + s * 0.02); }
  if (tipo === 'rio') { g.moveTo(cx - s * 0.75, cy); for (let i = 1; i <= 24; i++) { const t = i / 24; g.lineTo(cx - s * 0.75 + t * s * 1.5, cy + Math.sin(t * Math.PI * 4) * s * 0.18); } }
  if (tipo === 'arvore') { g.moveTo(cx, cy + s * 0.75); g.lineTo(cx, cy - s * 0.75); [[-0.45, -0.15], [0.45, -0.15]].forEach(([dx]) => { g.moveTo(cx, cy - s * 0.3); g.lineTo(cx + dx * s, cy - s * 0.72); g.moveTo(cx, cy); g.lineTo(cx + dx * s * 1.05, cy - s * 0.4); g.moveTo(cx, cy + s * 0.3); g.lineTo(cx + dx * s * 1.1, cy - s * 0.08); }); }
  if (tipo === 'montanha') { g.moveTo(cx - s * 0.72, cy + s * 0.55); g.lineTo(cx - s * 0.1, cy - s * 0.55); g.moveTo(cx + s * 0.06, cy - s * 0.62); g.lineTo(cx + s * 0.72, cy + s * 0.55); g.lineTo(cx - s * 0.72, cy + s * 0.55); }
  if (tipo === 'nuvem') { g.moveTo(cx - s * 0.7, cy + s * 0.3); g.bezierCurveTo(cx - s * 0.9, cy - s * 0.2, cx - s * 0.45, cy - s * 0.55, cx - s * 0.15, cy - s * 0.3); g.bezierCurveTo(cx, cy - s * 0.75, cx + s * 0.55, cy - s * 0.6, cx + s * 0.45, cy - s * 0.15); g.bezierCurveTo(cx + s * 0.95, cy - s * 0.1, cx + s * 0.85, cy + s * 0.4, cx + s * 0.5, cy + s * 0.35); g.bezierCurveTo(cx + s * 0.2, cy + s * 0.5, cx - s * 0.3, cy + s * 0.45, cx - s * 0.7, cy + s * 0.3); }
  if (tipo === 'sol') { g.arc(cx, cy, s * 0.35, 0, Math.PI * 2); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; g.moveTo(cx + Math.cos(a) * s * 0.48, cy + Math.sin(a) * s * 0.48); g.lineTo(cx + Math.cos(a) * s * 0.7, cy + Math.sin(a) * s * 0.7); } }
  g.stroke();
}
// letras ogâmicas e rúnicas inventadas, em fila
function letras(g, x0, y0, w, h, r, n) {
  const passo = w / n;
  for (let i = 0; i < n; i++) {
    const x = x0 + i * passo + passo * 0.5, k = Math.floor(r() * 6); g.beginPath(); g.moveTo(x, y0); g.lineTo(x + (r() - 0.5) * passo * 0.3, y0 + h);
    if (k < 2) { g.moveTo(x - passo * 0.3, y0 + h * 0.3); g.lineTo(x + passo * 0.3, y0 + h * 0.15); }
    if (k === 2) { g.moveTo(x, y0 + h * 0.2); g.lineTo(x + passo * 0.35, y0 + h * 0.5); g.lineTo(x, y0 + h * 0.75); }
    if (k === 3) { g.moveTo(x - passo * 0.32, y0); g.lineTo(x + passo * 0.32, y0 + h * 0.6); }
    if (k === 4) { g.moveTo(x - passo * 0.3, y0 + h); g.lineTo(x, y0 + h * 0.4); g.lineTo(x + passo * 0.3, y0 + h); }
    if (k === 5) { g.moveTo(x, y0 + h * 0.5); g.lineTo(x + passo * 0.3, y0 + h * 0.2); g.moveTo(x, y0 + h * 0.5); g.lineTo(x - passo * 0.3, y0 + h * 0.2); }
    g.stroke();
  }
}

// ---------- pedras rúnicas: do tamanho de um punho, com a runa entalhada numa face ----------
const texRuna = (tipo) => quadro('runa' + tipo, 128, 128, (g) => { g.strokeStyle = 'rgba(30,18,22,.95)'; g.lineWidth = 9; runa(g, tipo, 64, 64, 52); g.strokeStyle = 'rgba(255,230,210,.25)'; g.lineWidth = 2; g.translate(2, 2); runa(g, tipo, 64, 64, 52); });
const PedraRunica = ({ tipo }) => <group><Pedra sem={40 + tipo.length * 3} s={[0.26, 0.2, 0.22]} p={[0, 0.16, 0]} m={matPedra('#9a8a96', 0.1)} /><Decal t={texRuna(tipo)} w={0.26} h={0.26} p={[0, 0.17, 0.215]} rot={[-0.1, 0, 0]} /></group>;

// ---------- crânio de Muc Druídech: porco pesado, órbitas triangulares e pontudas, presas ----------
const porco = (x0, y, z) => {
  const x = Math.abs(x0);
  let d = elip(x, y, z, [0, 0.13, -0.11], [0.105, 0.105, 0.13]);
  d = mistura(d, caps(x, y, z, [0, 0.13, -0.03], [0, 0.075, 0.3], 0.085, 0.042), 0.05);
  d = mistura(d, elip(x, y, z, [0, 0.215, -0.2], [0.07, 0.06, 0.045]), 0.03); // crista da nuca
  d = mistura(d, caps(x, y, z, [0.095, 0.1, -0.05], [0.1, 0.1, -0.16], 0.025, 0.02), 0.03); // arco zigomático
  d = mistura(d, caps(x, y, z, [0.065, 0.035, -0.14], [0.03, 0.03, 0.27], 0.03, 0.022), 0.03); // mandíbula
  d = mistura(d, elip(x, y, z, [0, 0.07, 0.34], [0.045, 0.04, 0.022]), 0.02); // disco do focinho
  d = corta(d, elip(x, y, z, [0.09, 0.155, -0.01], [0.034, 0.032, 0.05]), 0.01); // órbita
  d = corta(d, caps(x, y, z, [0.085, 0.16, 0.0], [0.072, 0.21, -0.03], 0.014, 0.004), 0.006); // a ponta deformada da órbita
  d = corta(d, caps(x, y, z, [0.07, 0.135, 0.03], [0.1, 0.13, 0.03], 0.012, 0.004), 0.006);
  d = corta(d, caps(x, y, z, [0.014, 0.075, 0.33], [0.012, 0.07, 0.37], 0.013, 0.01), 0.004); // narinas
  d = corta(d, elip(x, y, z, [0.12, 0.085, -0.08], [0.03, 0.04, 0.06]), 0.02);
  d = Math.min(d, caps(x, y, z, [0.055, 0.045, 0.16], [0.08, 0.1, 0.2], 0.017, 0.011), caps(x, y, z, [0.08, 0.1, 0.2], [0.072, 0.155, 0.15], 0.011, 0.004)); // presas
  for (let i = 0; i < 5; i++) d = Math.min(d, caps(x, y, z, [0.038, 0.055, 0.02 + i * 0.045], [0.038, 0.035, 0.02 + i * 0.045], 0.011, 0.008));
  return d + ruido(x0, y, z, 52) * 0.0025 + ruido(x0, y, z, 120) * 0.0012;
};
const geoPorco = () => uma('porco', () => esculpir(porco, [-0.15, -0.005, -0.27], [0.15, 0.27, 0.39], 54, { suja: '#25140c', limpa: '#f2dcc0', alcance: 0.035, tinta: (c, x, y, z, ny, man) => { if (Math.abs(x) > 0.05 && y > 0.04 && z > 0.12 && Math.hypot(Math.abs(x) - 0.072, y - 0.11, z - 0.18) < 0.07) { c.set('#efe3c6'); return; } c.lerp(new THREE.Color('#8c6444'), 0.3 + man * 0.25); } }));
const matPorco = () => uma('mporco', () => new THREE.MeshStandardMaterial({ color: '#e0cdb0', roughness: 0.75, vertexColors: true }));
const texEntalhes = () => quadro('crRunas', 128, 64, (g, w, h, r) => { g.strokeStyle = 'rgba(40,14,6,.9)'; g.lineWidth = 3; letras(g, 8, 10, 112, 40, r, 6); });
export const CranioPorco = ({ e = 1, aceso }) => <group scale={e}><mesh geometry={geoPorco()} material={matPorco()} castShadow receiveShadow /><Decal t={texEntalhes()} w={0.16} h={0.08} p={[0, 0.235, -0.06]} rot={[-1.35, 0, 0]} op={0.8} />{aceso && <><Fogo p={[0, 0.32, -0.04]} s={0.55} /><Fogo p={[0.06, 0.26, 0.06]} s={0.3} /><mesh position={[0.09, 0.155, 0]} material={brilho('#ffc94a', 4)}><sphereGeometry args={[0.02, 8, 6]} /></mesh><mesh position={[-0.09, 0.155, 0]} material={brilho('#ffc94a', 4)}><sphereGeometry args={[0.02, 8, 6]} /></mesh></>}</group>;

// ---------- folhagem e raízes que cobrem as pedras ----------
const matFolhas = () => uma('mfo', () => comVento(new THREE.MeshStandardMaterial({ map: texFolhas(false), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.9, color: '#9ab07e' }), { alt: 1.5, amp: 0.02 }));
function folhagem(k, n, f) { return uma('fg' + k, () => { const r = sorteio(k.length * 13 + n), gs = []; for (let i = 0; i < n; i++) { const [x, y, z, s] = f(r, i); gs.push(new THREE.PlaneGeometry(s, s).rotateX(-Math.PI / 2 + (r() - 0.5) * 1.1).rotateY(r() * 6.28).translate(x, y, z)); } const m = mergeGeometries(gs), q = m.attributes.normal; for (let i = 0; i < q.count; i++) q.setXYZ(i, q.getX(i) * 0.4, 0.9, q.getZ(i) * 0.4); return m; }); }
const raizes = (k, n, f) => uma('rz' + k, () => { const r = sorteio(k.length * 7 + n), gs = []; for (let i = 0; i < n; i++) { const [pts, e] = f(r, i); gs.push(tubo(pts, e, e * 0.25, 14, 6, 0.12)); } return mergeGeometries(gs); });

// ---------- 1. altar das vinhas ----------
const Altar = () => {
  const fol = folhagem('altar', 46, (r) => { const a = r() * 6.28, q = Math.sqrt(r()); return [Math.cos(a) * q * 0.95, 0.92 + r() * 0.1 - q * q * 0.25, Math.sin(a) * q * 0.6, 0.3 + r() * 0.25]; });
  const rz = raizes('altar', 9, (r, i) => { const a = (i / 7) * 6.28 + r() * 0.4, c = Math.cos(a), s = Math.sin(a); return [[V(c * 0.55, 0.98, s * 0.38), V(c * 0.95, 0.72, s * 0.64), V(c * 1.0, 0.4, s * 0.7)], 0.05 + r() * 0.03]; });
  return <group>
    <Pedra sem={91} s={[1.15, 0.62, 0.75]} p={[0, 0.48, 0]} m={matPedra('#b8b2a2', 0.55)} />
    {blocoR('al1', [0.55, 0.3, 0.42], [0.5, 0.42, 0.4], [0.1, 0.3, -0.06])}{blocoR('al2', [-0.62, 0.2, -0.35], [0.4, 0.34, 0.38], [0, -0.4, 0.1])}
    <mesh geometry={fol} material={matFolhas()} castShadow /><mesh geometry={rz} material={mat('casca', 1, 1, { color: '#4b3324' })} scale={[0.92, 1, 0.92]} castShadow receiveShadow />
    <group position={[0.05, 1.04, 0.02]} rotation={[0.05, -0.5, 0]}><CranioPorco e={0.85} /></group>
  </group>;
};

// rachaduras finas que saem do buraco
const texRachas = () => quadro('rachas', 512, 384, (g, w, h, r) => { g.strokeStyle = 'rgba(40,34,28,.8)'; for (let i = 0; i < 9; i++) { let x = w / 2, y = h / 2, a = (i / 9) * 6.283 + r() * 0.5; g.lineWidth = 2.6; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 9; k++) { a += (r() - 0.5) * 0.9; x += Math.cos(a) * (12 + r() * 16); y += Math.sin(a) * (10 + r() * 12); g.lineTo(x, y); g.lineWidth *= 0.9; } g.stroke(); } });
// ---------- 2. buraco das raízes e os cinco objetos ----------
const Buraco = () => {
  const rz = raizes('buraco', 6, (r, i) => { const a = (i / 6) * 6.28 + r(); return [[V(0, -0.1, 0), V(Math.cos(a) * 0.15, 0.06, Math.sin(a) * 0.15), V(Math.cos(a) * 0.45, 0.04 + r() * 0.06, Math.sin(a) * 0.45), V(Math.cos(a) * (0.7 + r() * 0.4), 0.02, Math.sin(a) * (0.7 + r() * 0.4))], 0.035]; });
  return <group>
    {/* a laje grande e rachada, com o buraco escuro no meio */}
    <mesh geometry={placa(33, 1.45, 1.05, 0.06, 0.1)} position={[0, 0.02, 0]} material={matPedra('#e3dccd', 0.04, 0)} castShadow receiveShadow />
    <mesh position={[0, 0.06, 0]} material={uma('mburaco', () => new THREE.MeshStandardMaterial({ color: '#0a0806', roughness: 1, side: THREE.BackSide }))}><cylinderGeometry args={[0.15, 0.1, 0.5, 14, 1, true]} /></mesh>
    <mesh position={[0, -0.15, 0]} rotation={[-Math.PI / 2, 0, 0]} material={liso('#030202', { roughness: 1 })}><circleGeometry args={[0.15, 14]} /></mesh>
    <mesh geometry={rz} material={mat('casca', 1, 1, { color: '#4a2f1e' })} position={[0, 0.08, 0]} castShadow />
    <Decal t={texRachas()} w={2.8} h={2.1} p={[0, 0.115, 0]} rot={[-Math.PI / 2, 0, 0]} op={0.85} />
    {/* besouro, galho seco, musgo, casca de ovo e pedra rachada */}
    <group position={[-0.32, 0.12, 0.32]} rotation={[0, 0.7, 0]}><mesh scale={[0.045, 0.025, 0.07]} material={liso('#111014', { roughness: 0.3, metalness: 0.3 })}><sphereGeometry args={[1, 10, 8]} /></mesh>{[-1, 1].flatMap((s) => [-0.03, 0, 0.03].map((z) => <mesh key={s + '' + z} position={[s * 0.05, -0.012, z]} rotation={[0, 0, s * 0.9]} material={liso('#111014')}><boxGeometry args={[0.05, 0.004, 0.004]} /></mesh>))}</group>
    <mesh geometry={uma('galhoSeco', () => tubo([V(-0.18, 0, 0), V(0, 0.015, 0.02), V(0.2, 0.01, -0.02)], 0.014, 0.006, 6, 5))} position={[0.18, 0.125, 0.42]} material={madeira('#5e4a36')} castShadow />
    <mesh position={[-0.05, 0.13, 0.48]} scale={[0.09, 0.035, 0.07]} material={liso('#5f8a2a', { roughness: 1 })}><icosahedronGeometry args={[1, 1]} /></mesh>
    {[0, 1].map((i) => <mesh key={i} position={[0.05 + i * 0.09, 0.14, 0.36]} rotation={[i ? 2.6 : 0.5, i, 0.3]} material={liso('#f1ece0', { side: THREE.DoubleSide, roughness: 0.5 })}><sphereGeometry args={[0.04, 10, 6, 0, 6.28, 0, 1.5]} /></mesh>)}
    <group position={[0.4, 0.13, 0.26]}><Pedra sem={77} s={[0.09, 0.07, 0.08]} p={[0, 0, 0]} m={matPedra('#8b867b', 0)} /><mesh position={[0, 0.03, 0.06]} rotation={[0, 0, 0.7]} material={liso('#141210')}><boxGeometry args={[0.005, 0.12, 0.03]} /></mesh></group>
  </group>;
};

// ---------- 3. pilha de cinzas, o X entalhado e a inscrição em ocre ----------
const texX = () => quadro('xcin', 256, 256, (g) => { g.strokeStyle = 'rgba(25,18,12,.9)'; g.lineWidth = 7; g.beginPath(); g.moveTo(40, 40); g.lineTo(216, 216); g.moveTo(216, 40); g.lineTo(40, 216); g.stroke(); g.fillStyle = 'rgba(25,18,12,.9)'; [[34, 34], [222, 34], [34, 222], [222, 222]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 13, 0, 6.28); g.fill(); }); });
const texOcre = () => quadro('ocre', 256, 128, (g, w, h, r) => { g.strokeStyle = 'rgba(214,84,26,.85)'; g.lineWidth = 9; g.beginPath(); g.moveTo(40, 80); g.bezierCurveTo(60, 20, 110, 40, 100, 90); g.moveTo(130, 30); g.lineTo(150, 100); g.moveTo(120, 70); g.lineTo(175, 60); g.moveTo(190, 40); g.bezierCurveTo(230, 50, 200, 110, 230, 100); g.stroke(); letras(g, 20, 100, 200, 18, r, 8); });
const Cinzas = () => <group>
  {Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * 6.28; return <Pedra key={i} sem={60 + i} s={[0.16, 0.12, 0.13]} p={[Math.cos(a) * 0.48, 0.06, Math.sin(a) * 0.48]} rot={[0, a, 0]} m={matPedra(i % 2 ? '#7d7466' : '#958b7a', 0.1)} />; })}
  {[0, 1, 2, 3, 4].map((i) => <mesh key={i} position={[Math.cos(i * 1.26) * 0.12, 0.2, Math.sin(i * 1.26) * 0.12]} rotation={[Math.sin(i * 1.26) * 0.5, 0, -Math.cos(i * 1.26) * 0.5]} material={madeira('#2b211b')} castShadow><cylinderGeometry args={[0.02, 0.028, 0.5, 6]} /></mesh>)}
  <mesh position={[0, 0.04, 0]} material={liso('#2a2623', { roughness: 1 })}><cylinderGeometry args={[0.28, 0.36, 0.06, 14]} /></mesh>
  <mesh position={[0.95, 0.12, 0.35]} scale={[1, 0.8, 1]} material={liso('#8a857d', { roughness: 1 })} castShadow receiveShadow><coneGeometry args={[0.32, 0.3, 14]} /></mesh>
  <Decal t={texX()} w={1.5} h={1.5} p={[0.1, 0.012, 1.05]} rot={[-Math.PI / 2, 0, 0.1]} op={0.85} /><Decal t={texOcre()} w={1} h={0.5} p={[-0.8, 0.013, 0.9]} rot={[-Math.PI / 2, 0, 0.3]} op={0.8} />
</group>;

// ---------- 4.2 nicho da névoa: fenda alta de onde sopra um vapor congelante ----------
const Nicho = () => <group>
  <Talhada k="n1" w={0.7} h={3.2} d={0.6} afina={0.2} p={[-0.78, 0, 0]} m={pedraEscura()} /><Talhada k="n1" w={0.7} h={3.2} d={0.6} afina={0.2} p={[0.78, 0, 0]} rot={[0, 3.1, 0]} m={pedraEscura()} /><Talhada k="n2" w={2.3} h={0.6} d={0.7} p={[0, 3.0, 0]} m={pedraEscura()} />
  <mesh position={[0, 1.3, -0.2]} material={liso('#0a1418', { roughness: 1 })}><boxGeometry args={[0.85, 2.6, 0.3]} /></mesh>
  <mesh position={[0, 1.3, 0.02]} material={brilho('#5fb9ff', 0.6)}><planeGeometry args={[0.6, 2.2]} /></mesh>
  <group position={[0, 0.1, 0.35]}><Nuvem n={18} d={[1.1, 1.8, 0.6]} tam={0.9} cor="#cfefff" op={0.42} sem={8} deriva={0.15} /></group>
</group>;

// ---------- 4/estalactites e estalagmites ----------
const pontas = (k, n, f) => uma('pt' + k, () => { const r = sorteio(k.length * 29 + n), gs = []; for (let i = 0; i < n; i++) { const [x, z, h, e, baixo] = f(r, i), g = new THREE.ConeGeometry(e, h, 7, 3), p = g.attributes.position; for (let j = 0; j < p.count; j++) { const y = p.getY(j), a = Math.sin(y * 9 + i) * 0.12 * e; p.setXYZ(j, p.getX(j) + a, y, p.getZ(j) - a); } g.computeVertexNormals(); if (baixo) g.rotateX(Math.PI); gs.push(g.translate(x, baixo ? -h / 2 : h / 2, z)); } return mergeGeometries(gs); });
// espetos de calcário: caneluras, pé alargado e uma leve curva (o que pinga do teto vira coluna)
// espetos de calcário: rocha facetada afinada até a ponta (o mesmo jeito dos paredões, que desenha limpo na cena)
const espetos = (k, n, f) => uma('ep2' + k, () => {
  const r = sorteio(k.length * 41 + n), gs = [], v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const [x, z, h, e, baixo] = f(r, i), g = rocha(900 + ((k.length * 7 + i) % 40), e, h / 2, e, 9).clone(), p = g.attributes.position; g.computeBoundingBox();
    const y0 = g.boundingBox.min.y, y1 = g.boundingBox.max.y, bx = (r() - 0.5) * 0.2 * h, bz = (r() - 0.5) * 0.2 * h;
    for (let j = 0; j < p.count; j++) { const t = (p.getY(j) - y0) / (y1 - y0), q = Math.pow(1 - t, 0.9) * (1 + Math.pow(1 - t, 6) * 0.25) + 0.04; p.setXYZ(j, p.getX(j) * q + bx * t * t, (t * h), p.getZ(j) * q + bz * t * t); }
    // normais suaves por posição (quinas gastas), como em rocha()
    g.computeVertexNormals(); const nn = g.attributes.normal, soma = new Map(), kk = (j) => p.getX(j).toFixed(3) + ',' + p.getY(j).toFixed(3) + ',' + p.getZ(j).toFixed(3);
    for (let j = 0; j < p.count; j++) { const q = kk(j); if (!soma.has(q)) soma.set(q, new THREE.Vector3()); soma.get(q).add(v.fromBufferAttribute(nn, j)); }
    for (let j = 0; j < p.count; j++) { v.copy(soma.get(kk(j))).normalize(); nn.setXYZ(j, v.x, v.y, v.z); }
    if (baixo) g.rotateX(Math.PI); gs.push(g.translate(x, 0, z));
  }
  return mergeGeometries(gs);
});
const tufoEsp = (k, n, esc) => espetos(k, n, (r, i) => { const a = i * 2.4 + r(), q = Math.sqrt((i + 0.5) / n) * 0.9 * esc; return [Math.cos(a) * q, Math.sin(a) * q, (i ? 0.6 + r() * r() * 2.2 : 2.4 + r()) * esc, (0.22 + r() * 0.18) * esc]; });
const Estalagmites = () => <group><mesh geometry={tufoEsp('estm', 7, 1)} material={matPedra('#a39c8e', 0.12)} castShadow userData={{ semSombra: 1 }} /><Pedra sem={47} s={[0.7, 0.18, 0.6]} p={[0, 0.02, 0]} m={rochaEscura()} /></group>;
const EstalagmitesEscuras = () => <group><mesh geometry={tufoEsp('estE', 9, 1.25)} material={matPedra('#7a7369', 0.08)} castShadow userData={{ semSombra: 1 }} /><Pedra sem={48} s={[0.9, 0.2, 0.8]} p={[0, 0.02, 0]} m={rochaEscura()} /></group>;

// ---------- paredão da gruta: lascas altas e quebradas, em fila (o contorno recortado da caverna) ----------
const Paredao = ({ sem = 1 }) => {
  const r = sorteio(sem * 91 + 7), l = [];
  for (let i = 0; i < 5; i++) { const sy = 3.6 + r() * 3.4 * (i % 2 ? 1 : 0.75); l.push(<Lasca key={i} sem={sem * 10 + i} s={[0.95 + r() * 0.55, sy, 0.95 + r() * 0.5]} p={[-2.3 + i * 1.15 + (r() - 0.5) * 0.4, -0.3, (r() - 0.5) * 0.9]} rot={[(r() - 0.5) * 0.1, r() * 6.28, (r() - 0.5) * 0.12]} m={i % 3 ? rochaGruta() : rochaEscura()} />); }
  return <group>{l}<Lasca sem={sem * 10 + 7} s={[2.4, 1.1, 1.4]} p={[0.2, -0.2, 0.7]} rot={[0, r() * 6, 0]} m={rochaEscura()} /></group>;
};

// ---------- 4. plataforma de 4 m: paredes de rocha em volta, beirada saliente e estalactites por baixo ----------
const aba = (k, R, furo, sem) => uma('ab' + k, () => placa(sem, R, R, 0.38, furo));
const Plataforma = ({ R = 5.3, A = 2.75 }) => {
  const l = useMemo(() => { const r = sorteio(77), o = []; for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.283 + (r() - 0.5) * 0.12, q = R - 0.55 + (r() - 0.5) * 0.3; o.push([a, q + 0.75, A * 0.66 + r() * 0.22, 1.25 + r() * 0.4, i]); } return o; }, [R, A]);
  return <group>
    {l.map(([a, q, sy, sx, i]) => <Lasca key={i} sem={300 + i} s={[sx, sy, 0.85]} p={[Math.cos(a) * q, -0.15, Math.sin(a) * q]} rot={[0, -a, 0]} m={i % 4 ? rochaGruta() : rochaEscura()} />)}
    <mesh geometry={aba('plat' + R, R + 0.9, (R - 0.9) / (R + 0.9), 9)} position={[0, A - 0.36, 0]} material={matPedra('#b9b09e', 0.2, 0)} castShadow receiveShadow />
    <mesh geometry={espetos('platE' + R, 40, (r, i) => { const a = (i / 40) * 6.283 + r() * 0.1, q = R + 0.55 + r() * 0.3; return [Math.cos(a) * q, Math.sin(a) * q, 0.25 + r() * r() * 1.5, 0.06 + r() * 0.1, 1]; })} position={[0, A - 0.3, 0]} material={matPedra('#8f887b', 0.05)} castShadow />
  </group>;
};
// patamar de lajes empilhadas (a alcova da escadaria): camadas de pedra clara, cada uma um pouco desalinhada
const Patamar = ({ rx = 6.9, rz = 5.9, A = 2 }) => {
  const n = Math.round(A / 0.4);
  return <group>{Array.from({ length: n }, (_, k) => { const e = 1 + Math.sin(k * 2.3) * 0.035 - k * 0.012; return <mesh key={k} geometry={placa(60 + k, rx * e, rz * e, 0.34, 0.62)} position={[Math.sin(k * 1.7) * 0.12, k * (A / n) - 0.02, Math.cos(k * 2.1) * 0.1]} rotation={[0, Math.sin(k) * 0.05, 0]} material={k % 2 ? lajeClara() : lajeOcre()} castShadow receiveShadow />; })}</group>;
};
// escada natural: lajes grossas que sobem para trás (−z)
const EscadaLajes = () => <group>{[0, 1, 2, 3].map((k) => <group key={k}><mesh geometry={placa(80 + k, 1.25 - k * 0.04, 0.85, 0.42)} position={[(k % 2) * 0.18 - 0.09, k * 0.5, -k * 0.95]} rotation={[0, (k % 2 ? 0.12 : -0.08), 0]} material={k % 2 ? lajeClara() : lajeOcre()} castShadow receiveShadow />{k > 0 && <mesh geometry={placa(90 + k, 1.1, 0.7, k * 0.5)} position={[0, 0, -k * 0.95]} material={rochaEscura()} receiveShadow />}</group>)}</group>;

// ---------- feixe de sol que cai de uma fenda no teto, com poeira dourada ----------
const FeixeSol = () => {
  const geo = useMemo(() => new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), []);
  const m = useMemo(() => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec2 u; varying float f; void main(){ u = uv; f = position.x*7.+modelMatrix[3].z; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; varying float f; uniform float t; void main(){ float a = smoothstep(0.,.5,u.x)*smoothstep(1.,.5,u.x)*smoothstep(0.,.3,u.y)*smoothstep(1.,.75,u.y); gl_FragColor = vec4(vec3(1.,.78,.42)*a*(.16+.05*sin(t*.5+f)), 1.); }' }), []);
  useFrame((s, dt) => { m.uniforms.t.value += dt; });
  return <group rotation={[0.18, 0, 0.12]}>{[[-0.9, 0.2, 1.1], [-0.2, -0.3, 1.6], [0.5, 0.25, 0.9], [1.1, -0.1, 1.3]].flatMap(([x, z, w], i) => [0, 1.57].map((g) => <mesh key={i + '' + g} geometry={geo} material={m} position={[x, -0.1, z]} rotation={[0, g + i * 0.4, 0]} scale={[w, 13, 1]} raycast={() => null} renderOrder={5} />))}</group>;
};
const Estalactites = () => <group position={[0, 3.6, 0]}><Pedra sem={46} s={[1.4, 0.35, 1.1]} p={[0, 0.2, 0]} m={pedraEscura()} /><mesh geometry={pontas('esta', 14, (r, i) => { const a = i * 2.4, q = Math.sqrt(i / 14) * 1.1; return [Math.cos(a) * q, Math.sin(a) * q * 0.8, 0.4 + r() * 1.3, 0.08 + r() * 0.1, 1]; })} material={matPedra('#7d7a74', 0.1)} castShadow /></group>;
// cristais que brilham junto do riacho
const Cristais = () => <mesh geometry={uma('cri', () => { const r = sorteio(5), gs = []; for (let i = 0; i < 8; i++) { const h = 0.4 + r() * 1.1, g = new THREE.CylinderGeometry(0, 0.09 + r() * 0.06, h, 5).translate(0, h / 2, 0).rotateX((r() - 0.5) * 0.8).rotateZ((r() - 0.5) * 0.8).translate((r() - 0.5) * 0.8, 0, (r() - 0.5) * 0.8); gs.push(g.toNonIndexed()); } return mergeGeometries(gs); })} material={uma('mcri', () => new THREE.MeshStandardMaterial({ color: '#9ff5e2', emissive: '#2fd3b3', emissiveIntensity: 1.4, roughness: 0.15, transparent: true, opacity: 0.85 }))} castShadow />;
// cogumelos ruivos, em tufos
const Ruivos = () => <group>{[[0, 0, 1.3], [0.2, 0.12, 0.9], [-0.18, 0.1, 1.05], [0.05, -0.2, 0.7], [-0.25, -0.12, 0.55], [0.28, -0.1, 0.6]].map(([x, z, s], i) => <group key={i} position={[x, 0, z]} scale={s} rotation={[0.08 * (i - 2), 0, 0.07 * i]}><Cil p={[0, 0.1, 0]} a={[0.022, 0.03, 0.2, 8]} m={liso('#e9e1d2', { roughness: 0.8 })} /><Torno p={[0, 0.19, 0]} perfil={[[0, 0], [0.09, 0.005], [0.105, 0.03], [0.08, 0.07], [0, 0.085]]} m={liso(i % 2 ? '#a5492b' : '#b8622f', { roughness: 0.65 })} seg={12} /></group>)}</group>;

// ---------- 5.2 potes de argila: brancos, faixa azul, tampados ----------
const Pote = ({ p, e = 1 }) => <group position={p} scale={e}><Torno p={[0, 0, 0]} perfil={[[0, 0], [0.18, 0.01], [0.24, 0.16], [0.24, 0.36], [0.19, 0.5], [0.17, 0.56], [0.18, 0.6], [0, 0.6]]} m={liso('#d9c7ad', { roughness: 0.7 })} /><Torno p={[0, 0.4, 0]} perfil={[[0.226, 0], [0.235, 0.05], [0.2, 0.12], [0.185, 0.16]]} m={liso('#4f74b8', { roughness: 0.6 })} /><Torno p={[0, 0.6, 0]} perfil={[[0, 0.12], [0.07, 0.11], [0.19, 0.02], [0.19, 0], [0, 0]]} m={liso('#ece3d2', { roughness: 0.6 })} /></group>;
const Potes = () => <><Pote p={[-0.2, 0, 0]} /><Pote p={[0.32, 0, -0.08]} e={0.8} /></>;

// ---------- 5.1 inscrição antiga (alcova da escadaria) e estelas ----------
const texInscricao = () => quadro('insc', 256, 384, (g, w, h, r) => {
  g.fillStyle = 'rgba(0,0,0,0)'; g.strokeStyle = 'rgba(48,26,20,.88)'; g.lineWidth = 3; letras(g, 22, 18, 212, 22, r, 9); letras(g, 22, 344, 212, 22, r, 9);
  g.lineWidth = 4; g.beginPath(); g.moveTo(128, 60); g.lineTo(220, 190); g.lineTo(128, 320); g.lineTo(36, 190); g.closePath(); g.stroke();
  g.strokeStyle = 'rgba(150,40,24,.9)'; g.lineWidth = 5; // a mãe com a criança no colo; o pai olha de cima
  g.beginPath(); g.arc(110, 200, 10, 0, 6.28); g.moveTo(110, 210); g.bezierCurveTo(90, 240, 92, 270, 104, 285); g.moveTo(112, 212); g.bezierCurveTo(128, 236, 126, 262, 118, 284); g.moveTo(96, 236); g.bezierCurveTo(112, 248, 130, 240, 136, 228); g.stroke();
  g.beginPath(); g.arc(128, 233, 6, 0, 6.28); g.stroke();
  g.beginPath(); g.arc(146, 128, 11, 0, 6.28); g.moveTo(146, 139); g.lineTo(146, 184); g.moveTo(146, 150); g.lineTo(130, 172); g.moveTo(146, 150); g.lineTo(160, 170); g.moveTo(138, 132); g.lineTo(130, 150); g.stroke();
});
const Inscricao = () => <group rotation={[-0.08, 0, 0]}><Talhada k="insc" w={1.45} h={2.1} d={0.32} afina={0.08} p={[0, 0, 0]} /><Decal t={texInscricao()} w={1.25} h={1.85} p={[0, 1.08, 0.175]} /><Pedra sem={85} s={[0.6, 0.2, 0.35]} p={[0.2, 0.05, 0.3]} m={pedraEscura()} /></group>;
const texEstela = () => quadro('estela', 256, 384, (g, w, h, r) => {
  g.strokeStyle = 'rgba(40,24,22,.9)'; g.lineWidth = 3; g.beginPath(); g.moveTo(128, 30); g.lineTo(232, 190); g.lineTo(128, 354); g.lineTo(24, 190); g.closePath(); g.stroke(); letras(g, 70, 70, 50, 16, r, 3); letras(g, 140, 290, 50, 16, r, 3);
  g.lineWidth = 6; g.beginPath(); g.arc(102, 166, 42, Math.PI * 0.2, Math.PI * 1.3); g.moveTo(154, 214); g.arc(154, 214, 42, Math.PI * 1.2, Math.PI * 2.3); g.stroke();
  g.strokeStyle = 'rgba(150,30,22,.95)'; g.lineWidth = 7; g.beginPath(); g.moveTo(96, 236); g.bezierCurveTo(110, 200, 146, 230, 128, 190); g.bezierCurveTo(110, 150, 146, 180, 160, 144); g.stroke(); g.lineWidth = 4; g.beginPath(); g.moveTo(80, 140); g.lineTo(100, 110); g.lineTo(112, 140); g.moveTo(150, 242); g.lineTo(168, 268); g.lineTo(184, 238); g.stroke();
});
const Estela = () => <group rotation={[0, 0, 0.05]}><mesh position={[0, 1.15, 0]} geometry={uma('estela', () => { const s = new THREE.Shape(); s.moveTo(-0.55, 0); s.lineTo(0.55, 0); s.lineTo(0.55, 1.75); s.quadraticCurveTo(0.5, 2.35, 0, 2.4); s.quadraticCurveTo(-0.5, 2.35, -0.55, 1.75); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: 0.28, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3 }).translate(0, -1.15, -0.14); })} material={pedraClara()} castShadow receiveShadow /><Decal t={texEstela()} w={1.05} h={1.6} p={[0, 1.2, 0.2]} /><Pedra sem={86} s={[0.7, 0.25, 0.45]} p={[0, 0.05, 0]} m={pedraEscura()} /></group>;
// painel grande da alcova, com o losango e o oito
const texPainel = () => quadro('painel', 256, 384, (g, w, h, r) => { g.strokeStyle = 'rgba(70,30,26,.88)'; g.lineWidth = 3; letras(g, 14, 20, 40, 300, r, 1); letras(g, 200, 20, 40, 300, r, 1); [[60, 30], [60, 330], [180, 30], [180, 330]].forEach(([x, y]) => letras(g, x, y, 30, 14, r, 2)); g.lineWidth = 5; g.beginPath(); g.arc(128, 96, 40, 0, 6.28); g.moveTo(128, 104); g.lineTo(212, 192); g.lineTo(128, 280); g.lineTo(44, 192); g.closePath(); g.moveTo(128, 136); g.quadraticCurveTo(140, 192, 176, 192); g.quadraticCurveTo(140, 192, 128, 248); g.quadraticCurveTo(116, 192, 80, 192); g.quadraticCurveTo(116, 192, 128, 136); g.stroke(); g.beginPath(); g.arc(128, 300, 38, 0, 6.28); g.moveTo(108, 280); g.lineTo(148, 320); g.moveTo(148, 280); g.lineTo(108, 320); g.stroke(); });
const Painel = () => <group><Bloco p={[0, 1.55, 0]} s={[1.7, 2.9, 0.22]} m={pedraClara()} b={0.06} /><Decal t={texPainel()} w={1.55} h={2.7} p={[0, 1.55, 0.115]} /></group>;

// ---------- 6. monólito pesado caído rente à parede, com o nicho atrás ----------
const MonolitoCaido = () => <group>
  <group position={[0, 0.72, 0]} rotation={[0, 0, 1.2]}><Talhada k="mono" w={0.85} h={4.6} d={0.8} afina={0.15} p={[0, -2.3, 0]} /></group>
  <Pedra sem={96} s={[0.35, 0.3, 0.32]} p={[-1.35, 0.15, 0.15]} m={pedraEscura()} /><Pedra sem={97} s={[0.28, 0.22, 0.25]} p={[1.6, 0.1, 0.2]} m={pedraEscura()} />
  <mesh position={[0.1, 0.35, -0.45]} material={liso('#0b0908', { roughness: 1 })}><boxGeometry args={[0.9, 0.55, 0.2]} /></mesh>
</group>;

// ---------- 7. a parede dos seis nichos, com a faixa de runas e o trísquele ----------
const R = 6;
// vista de dentro do arco (o lado de dentro é o que aparece)
const dentro = (cor, mus) => uma('dn' + cor, () => { const m = matPedra(cor, mus); m.side = THREE.BackSide; return m; });
const texFaixa = () => quadro('faixa', 2048, 128, (g, w, h, r) => { g.fillStyle = 'rgba(0,0,0,0)'; g.strokeStyle = 'rgba(26,20,16,.95)'; g.lineWidth = 9; letras(g, 30, 22, w - 60, 80, r, 34); });
const matFaixa = () => uma('mfx', () => new THREE.MeshStandardMaterial({ map: texFaixa(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, side: THREE.BackSide, roughness: 0.9 }));
const triskele = () => uma('tri', () => { const gs = [0, 1, 2].map((i) => { const a = (i / 3) * Math.PI * 2, c = new THREE.EllipseCurve(0, 0.16, 0.12, 0.2, 0, Math.PI * 2), pts = c.getPoints(40).map((p) => V(p.x, p.y, 0).applyAxisAngle(V(0, 0, 1), a)); return tubo(pts, 0.03, 0.03, 40, 6); }); return mergeGeometries(gs); });
const ParedeNichos = () => {
  const L = 1.5, ang = (i) => -0.5 + (i / 5);
  return <group position={[0, 0, R]}>
    <mesh geometry={uma('pnc1', () => new THREE.CylinderGeometry(R, R, 3.8, 48, 1, true, Math.PI - L / 2, L).translate(0, 1.9, 0))} material={dentro('#e6ddcb', 0.12)} castShadow receiveShadow />
    <mesh geometry={uma('pnc2', () => new THREE.CylinderGeometry(R + 0.6, R + 0.6, 3.8, 48, 1, true, Math.PI - L / 2, L).translate(0, 1.9, 0))} material={pedraClara()} />
    <mesh position={[0, 3.82, 0]} rotation={[-Math.PI / 2, 0, 0]} material={pedraClara()}><ringGeometry args={[R, R + 0.6, 48, 1, Math.PI / 2 - L / 2, L]} /></mesh>
    {/* a faixa de runas, mais alta e projetada para a frente */}
    <mesh geometry={uma('pnc3', () => new THREE.CylinderGeometry(R - 0.9, R - 0.9, 0.75, 48, 1, true, Math.PI - L * 0.62, L * 1.24).translate(0, 5.1, 0))} material={dentro('#f2ecdf', 0.05)} castShadow />
    <mesh position={[0, 5.1, 0]} material={matFaixa()}><cylinderGeometry args={[R - 0.92, R - 0.92, 0.7, 48, 1, true, Math.PI - L * 0.62, L * 1.24]} /></mesh>
    <mesh position={[0, 5.48, 0]} rotation={[-Math.PI / 2, 0, 0]} material={matPedra('#e6e0d0', 0.1)}><ringGeometry args={[R - 0.9, R - 0.4, 48, 1, Math.PI / 2 - L * 0.62, L * 1.24]} /></mesh>
    <mesh geometry={triskele()} material={liso('#f4ead2', { roughness: 0.4 })} position={[0, 4.98, -(R - 0.97)]} castShadow />
    {[-1, 1].map((s) => <Talhada key={s} k="pil" w={0.8} h={5.4} d={0.8} afina={0.1} p={[Math.sin(Math.PI + s * L * 0.58) * (R - 0.75), 0, Math.cos(Math.PI + s * L * 0.58) * (R - 0.75)]} rot={[0, s * 0.4, 0]} m={pedraEscura()} />)}
    {Array.from({ length: 6 }, (_, i) => { const a = Math.PI + ang(i) * L * 0.8, x = Math.sin(a) * (R - 0.02), z = Math.cos(a) * (R - 0.02); return <group key={i} position={[x, 1.55, z]} rotation={[0, a + Math.PI, 0]}><mesh position={[0, 0, -0.1]} material={liso('#0d0b09', { roughness: 1 })}><boxGeometry args={[0.62, 0.8, 0.25]} /></mesh>{[[-0.34, 0, 0.06, 0.95], [0.34, 0, 0.06, 0.95]].map(([px, py, w, hh], j) => <mesh key={j} position={[px, py, 0.02]} material={pedraClara()}><boxGeometry args={[w, hh, 0.1]} /></mesh>)}<mesh position={[0, -0.38, 0.03]} material={liso('#9a6a3f', { metalness: 0.4, roughness: 0.5 })}><boxGeometry args={[0.58, 0.04, 0.16]} /></mesh></group>; })}
  </group>;
};

// ---------- pórtico de madeira com fitas vermelhas e guizos ----------
const matFita = () => uma('mfita', () => comVento(new THREE.MeshStandardMaterial({ color: '#8e1f1a', roughness: 0.85, side: THREE.DoubleSide }), { alt: 4, amp: 0.05 }));
const Portico = () => {
  const fitas = uma('fitas', () => { const r = sorteio(12), gs = []; for (let i = 0; i < 9; i++) { const x = -2.1 + (i / 8) * 4.2 + (r() - 0.5) * 0.3, y = 5.15 + r() * 0.3, l = 0.5 + r() * 2.6, g = new THREE.PlaneGeometry(0.09, l, 1, 8).translate(0, -l / 2, 0), p = g.attributes.position; for (let j = 0; j < p.count; j++) { const t = -p.getY(j); p.setZ(j, Math.sin(t * 2.2 + i) * 0.12 * t); p.setX(j, p.getX(j) + Math.sin(t * 1.4 + i) * 0.06 * t); } gs.push(g.translate(x, y, 0.16)); } for (let i = 0; i < 2; i++) { const pts = Array.from({ length: 13 }, (_, k) => { const t = k / 12; return V(-2.2 + t * 4.4, 5.25 - Math.sin(t * Math.PI) * (0.6 + i * 0.4), 0.2 + i * 0.05); }); gs.push(tubo(pts, 0.022, 0.022, 24, 4)); } return mergeGeometries(gs.map((g) => (g.index ? g.toNonIndexed() : g))); });
  return <group>
    {[-2.15, 2.15].map((x) => <group key={x}><Cil p={[x, 2.8, 0]} a={[0.13, 0.16, 5.6, 10]} m={madeira('#6e4127')} />{[2.6, 3.0].map((y) => <mesh key={y} position={[x, y, 0.12]} rotation={[0, 0, y === 2.6 ? 0.7 : -0.7]} material={madeira('#a1683b')}><boxGeometry args={[0.32, 0.05, 0.05]} /></mesh>)}{[5.0, 5.55].map((y, j) => <mesh key={y} position={[x, y, 0.15]} rotation={[0, 0, j ? 0.75 : -0.75]} material={liso(j ? '#d2a13a' : '#a1683b')}><boxGeometry args={[0.34, 0.06, 0.06]} /></mesh>)}<Pedra sem={x > 0 ? 3 : 4} s={[0.35, 0.18, 0.3]} p={[x + 0.25, 0.05, 0.2]} m={pedraClara()} /></group>)}
    <Bloco p={[0, 5.3, 0]} s={[5.4, 0.2, 0.24]} m={madeira('#6e4127')} /><Bloco p={[0, 5.75, 0]} s={[5.8, 0.18, 0.22]} m={madeira('#5a3520')} />
    <mesh geometry={fitas} material={matFita()} castShadow />
    {Array.from({ length: 10 }, (_, i) => <mesh key={i} position={[-1.9 + i * 0.42, 4.8 - Math.sin((i / 9) * Math.PI) * 0.7, 0.24]} material={liso(i % 3 ? '#e2c34a' : '#d47a2a', { metalness: 0.5, roughness: 0.4 })}><coneGeometry args={[0.05, 0.1, 6]} /></mesh>)}
  </group>;
};

// ---------- a entrada da gruta: arco de pedras talhadas com runas, encaixado no paredão, e o túnel escuro atrás ----------
const texArco = () => quadro('arco', 1024, 96, (g, w, h, r) => { g.strokeStyle = 'rgba(24,22,18,.92)'; g.lineWidth = 7; letras(g, 20, 16, w - 40, 64, r, 18); });
const texTrisq = () => quadro('trisqA', 128, 128, (g) => { g.strokeStyle = 'rgba(28,24,18,.92)'; g.lineWidth = 8; for (let i = 0; i < 3; i++) { g.save(); g.translate(64, 64); g.rotate(i * 2.094); g.beginPath(); g.arc(0, -20, 19, Math.PI * 0.5, Math.PI * 2.15); g.stroke(); g.restore(); } });
// túnel em arco que some na escuridão (de dentro para fora: escuro no fundo, pedra na boca)
const tunel = () => uma('tunel', () => {
  const s = new THREE.Shape(); s.moveTo(-1.5, -0.3); s.lineTo(1.5, -0.3); s.lineTo(1.5, 2.6); s.absarc(0, 2.6, 1.5, 0, Math.PI, false); s.lineTo(-1.5, -0.3);
  const g = new THREE.ExtrudeGeometry(s, { depth: 2.5, bevelEnabled: false, curveSegments: 18, steps: 6 }).translate(0, 0, -2.8), p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const k = Math.max(0, Math.min(1, 1 + (p.getZ(i) + 0.3) / 1.5)), v = 0.004 + 0.3 * k * k * k; c.set([v, v * 0.96, v * 0.9], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
});
// chão do túnel: escurece de dentro para fora (preto opaco no fundo, transparente na soleira)
const chaoTunel = () => uma('chtun', () => { const g = new THREE.PlaneGeometry(3.2, 2.7, 1, 8).rotateX(-Math.PI / 2).translate(0, 0, -1.45), p = g.attributes.position, c = new Float32Array(p.count * 4); for (let i = 0; i < p.count; i++) c.set([0, 0, 0, Math.min(1, Math.max(0, -(p.getZ(i) + 0.1) / 1.2))], i * 4); g.setAttribute('color', new THREE.BufferAttribute(c, 4)); return g; });
const matTunel = () => uma('mtun', () => new THREE.MeshStandardMaterial({ map: foto('penedo', 'c', 0.6, 0.6), normalMap: foto('penedo', 'n', 0.6, 0.6), color: '#8b8478', vertexColors: true, roughness: 0.95, side: THREE.BackSide, fog: false })); // sem neblina: o fundo do túnel fica escuro de verdade
// cipós que pendem do alto, com folhas presas ao longo deles (não soltas no ar)
const cipos = (k, n, f) => uma('cp' + k, () => {
  const r = sorteio(k.length * 19 + n), tubos = [], folhas = [];
  for (let i = 0; i < n; i++) {
    const [x0, y0, z0, L] = f(r, i), pts = []; for (let j = 0; j <= 6; j++) { const t = j / 6; pts.push(V(x0 + Math.sin(t * 3 + i) * 0.12 * t, y0 - L * t, z0 + Math.sin(t * Math.PI) * 0.12 + t * 0.05)); }
    tubos.push(tubo(pts, 0.03 + r() * 0.012, 0.012, 14, 4, 0.05));
    const c = new THREE.CatmullRomCurve3(pts); for (let t = 0.05; t < 1; t += 0.12 + r() * 0.08) { const q = c.getPoint(t), s = 0.13 + r() * 0.13; folhas.push(new THREE.PlaneGeometry(s, s).rotateX((r() - 0.5) * 0.9).rotateY((r() - 0.5) * 1.4).translate(q.x + (r() - 0.5) * 0.12, q.y, q.z + 0.05 + r() * 0.08)); }
  }
  const fo = mergeGeometries(folhas), nq = fo.attributes.normal; for (let i = 0; i < nq.count; i++) nq.setXYZ(i, nq.getX(i) * 0.5, 0.5, Math.abs(nq.getZ(i)));
  return { t: mergeGeometries(tubos), f: fo };
});
// hera grudada nas faces das pedras
const hera = (k, n, f) => uma('hr' + k, () => { const r = sorteio(k.length * 23 + n), gs = []; for (let i = 0; i < n; i++) { const [x, y, z] = f(r, i), s = 0.16 + r() * 0.16; gs.push(new THREE.PlaneGeometry(s, s).rotateZ(r() * 6.28).rotateX((r() - 0.5) * 0.7).rotateY((r() - 0.5) * 0.7).translate(x, y, z)); } const m = mergeGeometries(gs), q = m.attributes.normal; for (let i = 0; i < q.count; i++) q.setXYZ(i, q.getX(i) * 0.4, 0.5, 0.75); return m; });
const matHera = () => uma('mhera', () => comVento(new THREE.MeshStandardMaterial({ map: texFolhas(false), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.85, color: '#7d9a5c' }), { alt: 2, amp: 0.012 }));
const ArcoRunico = () => {
  const pa = matPedra('#a8a294', 0.6), R0 = 1.58;
  const cp = cipos('arco', 18, (r, i) => { const a = 0.15 + (i / 17) * (Math.PI - 0.3), lado = i % 3 === 0; return lado ? [(i < 9 ? -1 : 1) * (2.5 + r() * 0.9), 3.2 + r() * 1.4, 0.35 + r() * 0.3, 1.4 + r() * 1.6] : [Math.cos(a) * (R0 + 0.55), 2.6 + Math.sin(a) * (R0 + 0.5), 0.62, 0.9 + r() * r() * 2.6]; });
  const hr = hera('arco', 120, (r, i) => { const q = r(); if (q < 0.45) { const a = r() * Math.PI, d = R0 + 0.15 + r() * 0.75; return [Math.cos(a) * d, 2.6 + Math.sin(a) * d, 0.56 + r() * 0.06]; } if (q < 0.75) return [(i % 2 ? -1 : 1) * (1.6 + r() * 0.75), r() * 2.6, 0.57]; return [(r() - 0.5) * 7.5, 3.3 + r() * 1.9, 0.2 + r() * 0.5]; });
  const rz = raizes('arcoR', 6, (r, i) => { const s = i % 2 ? 1 : -1, a0 = Math.PI / 2 + s * (0.1 + r() * 0.2), a1 = Math.PI / 2 + s * (0.9 + r() * 0.6), d = R0 + 0.85; return [[V(Math.cos(a0) * d * 0.5, 4.9, 0.1), V(Math.cos(a0) * d, 2.6 + Math.sin(a0) * d, 0.5), V(Math.cos((a0 + a1) / 2) * (d + 0.05), 2.6 + Math.sin((a0 + a1) / 2) * (d + 0.05), 0.6), V(Math.cos(a1) * d, 2.6 + Math.sin(a1) * d, 0.55), V(Math.cos(a1) * (d + 0.3), 2.6 + Math.sin(a1) * d - 0.9, 0.6)], 0.07 + r() * 0.04]; });
  return <group>
    <mesh geometry={tunel()} material={matTunel()} receiveShadow />
    <mesh geometry={chaoTunel()} material={uma('mchtun', () => new THREE.MeshBasicMaterial({ color: '#000', transparent: true, vertexColors: true, depthWrite: false, fog: false }))} position={[0, 0.04, 0]} raycast={() => null} />
    {/* ombreiras e aduelas de pedra talhada; a chave do arco leva o trísquele */}
    {[-1, 1].flatMap((s) => [0, 1, 2].map((f) => <Talhada key={s + '' + f} k={'om' + f} w={0.78} h={0.86} d={1.1} afina={0.04} p={[s * (R0 + 0.36) + (f % 2) * 0.03 * s, f * 0.87 - 0.05, 0]} rot={[0, s * f * 0.03, 0]} m={pa} />))}
    {Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI, chave = i === 6; return <Talhada key={i} k={chave ? 'chave' : 'adu' + (i % 3)} w={chave ? 0.78 : 0.6} h={chave ? 1.02 : 0.8} d={chave ? 1.25 : 1.1} afina={-0.12} p={[Math.cos(a) * R0, 2.6 + Math.sin(a) * R0, 0]} rot={[0, 0, a - Math.PI / 2]} m={pa} />; })}
    <mesh position={[0, 2.6, 0.58]} material={decal(texArco(), 0.88)}><ringGeometry args={[R0 + 0.08, R0 + 0.72, 48, 1, 0.12, Math.PI - 0.24]} /></mesh>
    <Decal t={texTrisq()} w={0.55} h={0.55} p={[0, 2.6 + R0 + 0.5, 0.65]} op={0.9} />
    {/* o paredão em volta: blocos brutos que prendem o arco na encosta */}
    <Lasca sem={501} s={[1.3, 3.1, 1.3]} p={[-3.05, -0.3, -0.55]} rot={[0, 0.4, 0.05]} m={rochaGruta()} /><Lasca sem={502} s={[1.4, 4.3, 1.3]} p={[-4.35, -0.3, -1.3]} rot={[0, 1.2, 0]} m={rochaEscura()} />
    <Lasca sem={503} s={[1.3, 2.8, 1.25]} p={[3.1, -0.3, -0.5]} rot={[0, 2.2, -0.05]} m={rochaGruta()} /><Lasca sem={504} s={[1.25, 3.9, 1.35]} p={[4.4, -0.3, -1.2]} rot={[0, 0.3, 0]} m={rochaEscura()} />
    <Pedra sem={505} s={[3.4, 1.25, 1.7]} p={[0, 5.0, -0.8]} m={rochaGruta()} /><Pedra sem={506} s={[1.1, 0.8, 0.9]} p={[-2.4, 4.3, -0.3]} m={rochaEscura()} /><Pedra sem={507} s={[1.2, 0.85, 0.9]} p={[2.5, 4.1, -0.3]} m={rochaEscura()} />
    {/* entulho e pedras caídas na soleira */}
    {[[-1.9, 0.9, 0.3], [2.1, 1.1, 0.25], [-0.6, 1.4, 0.14], [1.0, 1.7, 0.18], [2.9, 0.7, 0.35]].map(([x, z, e], i) => <Pedra key={i} sem={520 + i} s={[e * 1.3, e * 0.7, e]} p={[x, e * 0.3, z]} m={i % 2 ? rochaEscura() : pa} />)}
    <mesh geometry={rz} material={mat('casca', 1, 1, { color: '#4a3a2a' })} castShadow />
    <mesh geometry={cp.t} material={mat('casca', 1, 1, { color: '#3d4a2c' })} castShadow /><mesh geometry={cp.f} material={matHera()} castShadow /><mesh geometry={hr} material={matHera()} />
    <group position={[0, -0.05, 1.6]}><Nuvem n={8} d={[3.4, 0.15, 1.6]} tam={0.9} cor="#c2d2ce" op={0.14} sem={4} deriva={0.3} /></group>
  </group>;
};

// ---------- tronco caído e coberto de musgo, ponte sobre o rio (escorregadio) ----------
// fica por cima da água, com as pontas apoiadas nas margens; raiz arrancada numa ponta, lascas quebradas na outra
const TroncoPonte = () => {
  const g = uma('tponte2', () => { const pts = Array.from({ length: 11 }, (_, i) => V(Math.sin(i * 0.8) * 0.16, Math.sin((i / 10) * Math.PI) * 0.18, -5.4 + (i / 10) * 10.8)), t = tubo(pts, 0.52, 0.4, 60, 16, 0.07), p = t.attributes.position, n = t.attributes.normal, C = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const z = p.getZ(i), q = Math.max(0, Math.min(1, (n.getY(i) - 0.1) * 1.7 + Math.sin(z * 2.1) * 0.3 + Math.sin(z * 5.3 + 1) * 0.15)), w = 0.85 + Math.sin(z * 9 + n.getX(i) * 4) * 0.08; C.set([(0.52 + (0.34 - 0.52) * q) * w, (0.44 + (0.46 - 0.44) * q) * w, (0.34 + (0.16 - 0.34) * q) * w], i * 3); } t.setAttribute('color', new THREE.BufferAttribute(C, 3)); return t; });
  const rz = raizes('tpr3', 18, (r, i) => { const a = (i / 18) * 6.28 + r() * 0.3, d = 0.8 + r() * 0.8; return [[V(0, 0.15, -5.35), V(Math.cos(a) * 0.55, Math.sin(a) * 0.55 + 0.15, -5.55), V(Math.cos(a) * d, Math.sin(a) * d * 0.85 + 0.15, -5.75 - r() * 0.25), V(Math.cos(a) * (d + 0.4), Math.sin(a) * (d + 0.2) * 0.8 - 0.1, -5.9 - r() * 0.3)], 0.05 + r() * 0.05]; });
  const lascas = uma('tlasc', () => { const r = sorteio(4), gs = []; for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.28, h = 0.25 + r() * 0.55, c = new THREE.ConeGeometry(0.09 + r() * 0.05, h, 4).rotateX(Math.PI / 2).translate(Math.cos(a) * 0.28, Math.sin(a) * 0.28, 5.45 + h / 2); gs.push(c); } return mergeGeometries(gs); });
  const fungos = [[-2.6, 0.45, 1], [-2.35, 0.47, 0.8], [0.8, -0.48, 1.1], [1.1, -0.47, 0.8], [3.6, 0.42, 0.9]];
  return <group position={[0, 0.3, 0]}>
    <mesh geometry={g} material={uma('mtp2', () => new THREE.MeshStandardMaterial({ map: foto('casca', 'c', 1, 3), normalMap: foto('casca', 'n', 1, 3), vertexColors: true, roughness: 0.72, normalScale: new THREE.Vector2(2.2, 2.2) }))} castShadow receiveShadow />
    <mesh geometry={rz} material={mat('casca', 1, 1, { color: '#7a6650' })} castShadow />
    <mesh geometry={lascas} material={mat('madeira', 1, 1, { color: '#8a7458' })} castShadow />
    {[[-2, 0.5], [1.5, -0.6], [3.4, 0.55]].map(([z, x], i) => <mesh key={i} position={[x, 0.38, z]} rotation={[0, 0, x > 0 ? -1.1 : 1.1]} material={mat('casca', 1, 1, { color: '#4f4434' })} castShadow><cylinderGeometry args={[0.035, 0.1, 0.9, 6]} /></mesh>)}
    {fungos.map(([z, x, e], i) => <mesh key={i} position={[x, 0.12 + (i % 2) * 0.12, z]} rotation={[0, x > 0 ? Math.PI / 2 : -Math.PI / 2, 0]} scale={[e, 0.35 * e, e]} material={liso(i % 2 ? '#c9a46a' : '#b8874e', { roughness: 0.8 })} castShadow><cylinderGeometry args={[0.16, 0.18, 0.12, 12, 1, false, 0, Math.PI]} /></mesh>)}
  </group>;
};

// ---------- fogueira enorme (o centro da vila): roda de pedras, toras em pirâmide, brasas e labaredas altas ----------
const tora = (k, e, c) => uma('tora' + k, () => new THREE.CylinderGeometry(e * 0.85, e, c, 9, 3).translate(0, c / 2, 0));
const Fogueira = () => {
  const d = useMemo(() => {
    const r = sorteio(19), up = new THREE.Vector3(0, 1, 0), toras = [], pedras = [], brasas = [];
    const pe = (B, T, e, i) => { const v = T.clone().sub(B), q = new THREE.Quaternion().setFromUnitVectors(up, v.clone().normalize()); toras.push({ p: B.toArray(), q: q.toArray(), c: +v.length().toFixed(1), e: +e.toFixed(2), i }); };
    for (let i = 0; i < 18; i++) { const a = (i / 18) * 6.283 + r() * 0.15, R0 = 1.35 + r() * 0.25; pe(V(Math.cos(a) * R0, 0.05, Math.sin(a) * R0), V(Math.cos(a + 0.4) * 0.14, 3.1 + r() * 0.7, Math.sin(a + 0.4) * 0.14), 0.1 + r() * 0.05, i); }
    for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283 + 0.3, R0 = 0.75; pe(V(Math.cos(a) * R0, 0.05, Math.sin(a) * R0), V(Math.cos(a - 0.5) * 0.1, 2.1 + r() * 0.3, Math.sin(a - 0.5) * 0.1), 0.08, 20 + i); }
    for (let i = 0; i < 4; i++) { const a = i * 1.6 + 0.4; pe(V(Math.cos(a) * 2.6 - Math.sin(a) * 0.9, 0.1, Math.sin(a) * 2.6 + Math.cos(a) * 0.9), V(Math.cos(a) * 2.6 + Math.sin(a) * 0.9, 0.16, Math.sin(a) * 2.6 - Math.cos(a) * 0.9), 0.12, 40 + i); } // toras de reserva no chão
    for (let i = 0; i < 22; i++) { const a = (i / 22) * 6.283; pedras.push([Math.cos(a) * 2.15, Math.sin(a) * 2.15, a, i]); }
    for (let i = 0; i < 26; i++) { const a = r() * 6.283, q = Math.sqrt(r()) * 1.7; brasas.push([Math.cos(a) * q, Math.sin(a) * q, 0.05 + r() * 0.07, i]); }
    return { toras, pedras, brasas };
  }, []);
  const carvao = mat('casca', 1, 1, { color: '#3b2b21' }), queimada = mat('casca', 1, 1, { color: '#1c1512' });
  return <group>
    <mesh position={[0, 0.03, 0]} material={liso('#2a2522', { roughness: 1 })} receiveShadow><cylinderGeometry args={[2, 2.1, 0.08, 24]} /></mesh>
    {d.pedras.map(([x, z, a, i]) => <Pedra key={i} sem={110 + (i % 7)} s={[0.34, 0.26, 0.3]} p={[x, 0.12, z]} rot={[0, -a, 0]} m={matPedra(i % 3 ? '#8a8378' : '#5e5750', 0.2)} />)}
    {d.toras.map(({ p, q, c, e, i }) => <mesh key={i} geometry={tora(c + '/' + e, e, c)} position={p} quaternion={q} material={i < 20 && i % 3 ? queimada : carvao} castShadow />)}
    {d.brasas.map(([x, z, e, i]) => <mesh key={i} position={[x, e * 0.6, z]} rotation={[i, i * 2, 0]} material={brilho(i % 3 ? '#ff5a12' : '#ffa23a', 3.2)}><icosahedronGeometry args={[e, 0]} /></mesh>)}
    <mesh position={[0, 0.5, 0]} scale={[1.2, 0.5, 1.2]} material={brilho('#ff6a1c', 2.4)}><sphereGeometry args={[0.6, 14, 8]} /></mesh>
    {[[0, 1.3, 0, 4], [0.45, 0.8, 0.3, 2.6], [-0.5, 0.9, -0.25, 2.7], [0.1, 2.7, -0.1, 3.2], [0, 4.2, 0, 2]].map(([x, y, z, s], i) => <Fogo key={i} p={[x, y, z]} s={s} />)}
  </group>;
};

// ---------- espinheiro: árvore seca, galhos retorcidos e espinhos longos como agulhas de ferro ----------
function espinheiro(sem) {
  return uma('esp' + sem, () => {
    const r = sorteio(sem * 37), gs = [], esp = [];
    const ramo = (o, d, comp, e, n) => { const l = [o.clone()], dir = d.clone(); let p = o.clone(); const k = n ? 5 : 3; for (let i = 0; i < k; i++) { dir.add(V((r() - 0.5) * 0.8, (r() - 0.35) * 0.5, (r() - 0.5) * 0.8)).normalize(); p = p.clone().addScaledVector(dir, comp / k); l.push(p); for (let j = 0; j < (n ? 2 : 4); j++) { const q = l[i].clone().lerp(p, r()), a = V(r() - 0.5, r() - 0.3, r() - 0.5).normalize(); esp.push([q, a, 0.08 + r() * 0.16]); } if (n && i > 0 && r() < 0.8) ramo(p, dir.clone().add(V((r() - 0.5) * 1.6, r() * 0.6, (r() - 0.5) * 1.6)).normalize(), comp * 0.55, e * 0.5, n - 1); } gs.push(tubo(l, e, e * 0.18, k * 2, n ? 6 : 4, 0.12)); };
    const base = [V(0, -0.3, 0), V(0.1, 0.8, 0.05), V(-0.12, 1.7, -0.1), V(0.08, 2.5, 0.05)]; gs.push(tubo(base, 0.22, 0.12, 18, 8, 0.14));
    for (let i = 0; i < 5; i++) { const a = i * 1.25 + r(); ramo(base[1 + (i % 3)], V(Math.cos(a), 0.4 + r() * 0.6, Math.sin(a)).normalize(), 1.4 + r() * 0.9, 0.08, 2); }
    esp.forEach(([q, a, l]) => { const g = new THREE.ConeGeometry(0.007, l, 3).translate(0, l / 2, 0); g.lookAt(a); g.rotateX(Math.PI / 2); gs.push(g.translate(q.x, q.y, q.z)); });
    return mergeGeometries(gs.map((g) => (g.index ? g.toNonIndexed() : g)));
  });
}
const Espinheiro = ({ sem = 1 }) => <mesh geometry={espinheiro(sem)} material={uma('mesp', () => comVento(mat('casca', 1, 1, { color: '#6b625a' }).clone(), { alt: 3, amp: 0.01 }))} castShadow receiveShadow />;

// ---------- Ellén Trechend: o demônio de três cabeças ----------
// corpo retorcido de couro, escamas e feridas; uma cabeça de muitos olhos, uma de presas e uma que grita com a língua bifurcada
const fera = (x, y, z) => {
  let d = elip(x, y, z, [0, 3.3, -0.8], [2.3, 1.9, 3.1]);
  d = mistura(d, elip(x, y, z, [0, 4.2, 1.1], [2, 1.7, 1.8]), 0.9); // ombros curvados
  d = mistura(d, elip(x, y, z, [0.5, 4.8, -1.4], [1.4, 1.1, 1.6]), 0.7); // corcova torta
  for (const s of [-1, 1]) {
    d = mistura(d, caps(x, y, z, [s * 1.7, 3.6, 1.5], [s * 2.6, 1.6, 2.2], 0.7, 0.5), 0.45); d = mistura(d, caps(x, y, z, [s * 2.6, 1.6, 2.2], [s * 2.4, 0, 2.9], 0.5, 0.45), 0.3); // patas da frente
    d = mistura(d, caps(x, y, z, [s * 1.7, 2.8, -2.5], [s * 2.3, 1.3, -3], 0.75, 0.5), 0.45); d = mistura(d, caps(x, y, z, [s * 2.3, 1.3, -3], [s * 2.1, 0, -2.5], 0.5, 0.45), 0.3); // de trás
    for (let i = 0; i < 3; i++) d = Math.min(d, caps(x, y, z, [s * 2.4 + s * (i - 1) * 0.18, 0.2, 2.9 + (i - 1) * 0.2], [s * 2.5 + s * (i - 1) * 0.3, 0.05, 3.45 + (i - 1) * 0.15], 0.11, 0.03)); // garras
  }
  d = mistura(d, caps(x, y, z, [0, 2.6, -3.6], [0.6, 1.3, -5.2], 0.55, 0.15), 0.4); // cauda
  // os três pescoços, bem separados
  d = mistura(d, caps(x, y, z, [-1.3, 4.6, 1.7], [-2.7, 5.8, 3.5], 0.65, 0.48), 0.45);
  d = mistura(d, caps(x, y, z, [0, 5.1, 1.9], [0.15, 6.6, 3.5], 0.7, 0.5), 0.45);
  d = mistura(d, caps(x, y, z, [1.3, 4.6, 1.7], [2.9, 5.3, 3.4], 0.65, 0.48), 0.45);
  // cabeça dos muitos olhos: crânio largo e bulboso
  d = mistura(d, elip(x, y, z, [-2.95, 6, 3.95], [0.95, 0.8, 1]), 0.3);
  // cabeça das presas: focinho comprido, mandíbula de baixo
  d = mistura(d, caps(x, y, z, [0.15, 6.8, 3.6], [0.25, 6.4, 5.3], 0.72, 0.4), 0.3);
  d = mistura(d, caps(x, y, z, [0.15, 6.2, 3.8], [0.25, 5.85, 5.05], 0.5, 0.28), 0.25);
  // cabeça que grita: mandíbulas escancaradas
  d = mistura(d, caps(x, y, z, [2.95, 5.45, 3.5], [3.5, 6.1, 4.9], 0.58, 0.32), 0.25);
  d = mistura(d, caps(x, y, z, [2.95, 5.05, 3.5], [3.35, 4.25, 4.7], 0.48, 0.26), 0.25);
  d = corta(d, elip(x, y, z, [3.3, 5.1, 4.65], [0.36, 0.48, 0.75]), 0.1);
  // espinhos ao longo da espinha
  for (let i = 0; i < 8; i++) { const zz = -3.4 + i * 0.75, yy = 4.9 + Math.sin(i * 0.8) * 0.4 + (i > 4 ? 0.4 : 0), xx = 0.4 * Math.sin(i * 1.3); d = Math.min(d, caps(x, y, z, [xx, yy - 0.4, zz], [xx + 0.15, yy + 0.9 + (i % 3) * 0.3, zz - 0.25], 0.17, 0.02)); }
  // feridas abertas
  d = corta(d, elip(x, y, z, [1.95, 3.9, 0.3], [0.45, 0.35, 0.55]), 0.15); d = corta(d, elip(x, y, z, [-2.05, 3.2, -1.3], [0.4, 0.45, 0.65]), 0.15); d = corta(d, elip(x, y, z, [0.7, 5.3, -1.1], [0.55, 0.32, 0.45]), 0.15);
  return d + ruido(x, y, z, 2.3) * 0.16 + ruido(x, y, z, 5.1) * 0.07 + ruido(x, y, z, 11) * 0.035 + Math.abs(ruido(x, y, z, 23)) * 0.03; // couro retorcido, calombos e escamas
};
const FERIDAS = [[1.95, 3.9, 0.3, 0.45, 0.35, 0.55], [-2.05, 3.2, -1.3, 0.4, 0.45, 0.65], [0.7, 5.3, -1.1, 0.55, 0.32, 0.45]];
const geoFera = () => uma('fera', () => esculpir(fera, [-4.2, -0.2, -5.6], [4.4, 7.7, 6], 104, { suja: '#070605', limpa: '#48443a', alcance: 0.3, tinta: (c, x, y, z, ny, man) => { const f = Math.min(...FERIDAS.map(([a, b, e, u, v, w]) => Math.hypot((x - a) / (u + 0.1), (y - b) / (v + 0.1), (z - e) / (w + 0.1)))); if (f < 1.15) { c.set('#3f6d3a').lerp(new THREE.Color('#1c2a16'), Math.max(0, f - 0.6)); return; } if (Math.hypot(x - 3.3, y - 5.1, z - 4.65) < 0.7) { c.set('#4a0f14'); return; } if (man > 0.25) c.lerp(new THREE.Color('#38412f'), 0.5); if (ny < -0.2) c.multiplyScalar(0.6); } }));
const matFera = () => uma('mfera', () => new THREE.MeshStandardMaterial({ color: '#b3ab98', vertexColors: true, roughness: 0.55, normalMap: foto('casca', 'n', 1, 1), normalScale: new THREE.Vector2(2.2, 2.2) }));
const Ellen = () => {
  const olhos = uma('olhosF', () => { const r = sorteio(9), l = []; for (let i = 0; i < 60 && l.length < 30; i++) { const a = (r() - 0.5) * 2.2, b = (r() - 0.35) * 1.5, q = V(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)); if (q.z < 0.25) continue; l.push([-2.95 + q.x * 0.97, 6 + q.y * 0.82, 3.95 + q.z * 1.02, 0.06 + r() * 0.09]); } return l; });
  const presas = uma('presasF', () => { const gs = []; for (const s of [-1, 1]) for (let i = 0; i < 3; i++) gs.push(tubo([V(0.2 + s * (0.3 - i * 0.05), 6.25, 4.6 + i * 0.22), V(0.2 + s * (0.55 - i * 0.07), 5.6 - i * 0.1, 5 + i * 0.15), V(0.2 + s * (0.4 - i * 0.05), 4.9 - i * 0.15, 5.3 + i * 0.12)], 0.11 - i * 0.02, 0.008, 10, 7)); return mergeGeometries(gs); });
  const lingua = uma('linguaF', () => mergeGeometries([-1, 1].map((s) => tubo([V(3.25, 5, 4.4), V(3.55, 4.75, 5.3), V(3.7 + s * 0.15, 4.35, 5.9), V(3.75 + s * 0.35, 3.9, 6.15)], 0.09, 0.012, 12, 6))));
  return <group>
    <mesh geometry={geoFera()} material={matFera()} castShadow receiveShadow />
    {olhos.map(([x, y, z, e], i) => <mesh key={i} position={[x, y, z]} material={brilho(i % 4 ? '#ffb02e' : '#ff4a1a', 2.2)}><sphereGeometry args={[e, 8, 6]} /></mesh>)}
    {[-1, 1].map((s) => <mesh key={s} position={[0.2 + s * 0.38, 7.05, 4.15]} material={brilho('#ff3a12', 2)}><sphereGeometry args={[0.1, 8, 6]} /></mesh>)}{[-1, 1].map((s) => <mesh key={'g' + s} position={[3.2 + s * 0.32, 6.05, 4.1]} material={brilho('#ff3a12', 2)}><sphereGeometry args={[0.08, 8, 6]} /></mesh>)}
    <mesh geometry={presas} material={liso('#e7dcc0', { roughness: 0.5 })} castShadow />
    <mesh geometry={lingua} material={liso('#6a1b2e', { roughness: 0.35 })} castShadow /><mesh position={[3.85, 3.85, 6.2]} material={brilho('#7cff6a', 1.6)}><sphereGeometry args={[0.07, 6, 5]} /></mesh>
    {FERIDAS.map(([x, y, z], i) => <mesh key={i} position={[x * 0.93, y, z]} material={brilho('#68e08a', 1.1)}><sphereGeometry args={[0.2, 8, 6]} /></mesh>)}
  </group>;
};

export const CRUACHAN = {
  cranio_porco: () => <CranioPorco e={1.3} />, cranio_porco_aceso: () => <CranioPorco e={1.3} aceso />,
  altar_vinhas: Altar, buraco_raizes: Buraco, pilha_cinzas: Cinzas, nicho_nevoa: Nicho, estalagmites: Estalagmites, estalagmites_escuras: EstalagmitesEscuras, estalactites: Estalactites,
  paredao_gruta: () => <Paredao sem={1} />, paredao_gruta2: () => <Paredao sem={2} />, plataforma_gruta: () => <Plataforma />, patamar_lajes: () => <Patamar />, escada_lajes: EscadaLajes, feixe_sol: FeixeSol,
  cristais: Cristais, cogumelos_ruivos: Ruivos, potes_argila: Potes, inscricao_antiga: Inscricao, estela_runica: Estela, painel_runico: Painel,
  monolito_caido: MonolitoCaido, parede_nichos: ParedeNichos, portico_fitas: Portico, arco_runico: ArcoRunico, tronco_ponte: TroncoPonte, fogueira_grande: Fogueira,
  espinheiro_seco: () => <Espinheiro sem={1} />, espinheiro_torto: () => <Espinheiro sem={2} />, ellen_trechend: Ellen,
  ...Object.fromEntries(Object.keys(RUNAS).map((k) => ['runa_' + k, () => <PedraRunica tipo={k} />]))
};
// estes se mexem (fumaça): ficam fora da fusão de malhas
export const VIVOS_CRUACHAN = ['nicho_nevoa', 'arco_runico', 'cranio_porco_aceso', 'feixe_sol'];
void Cil; void rocha;
