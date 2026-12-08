import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Esculturas por campo de distância: as formas se fundem como argila (sem emendas) e viram malha uma vez só.
// Usado em crânios, ossos e corpos, que com esferas e caixas pareciam brinquedo.

export const mistura = (a, b, k) => { const h = Math.max(0, Math.min(1, 0.5 + (0.5 * (b - a)) / k)); return b + (a - b) * h - k * h * (1 - h); }; // união suave
export const corta = (a, b, k) => -mistura(-a, b, k); // tira b de a, com a borda arredondada
export const elip = (x, y, z, c, r) => { const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2], k0 = Math.hypot(a, b, d), k1 = Math.hypot(a / r[0], b / r[1], d / r[2]); return k1 ? (k0 * (k0 - 1)) / k1 : -Math.min(...r); };
export const caps = (x, y, z, a, b, ra, rb = ra) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz))); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t) - (ra + (rb - ra) * t); };
export const ruido = (x, y, z, f) => Math.sin(x * f + 1.3) * Math.sin(y * f * 1.13 + 2.1) * Math.sin(z * f * 0.93 + 0.4);

// Surface nets: uma malha lisa a partir do campo. Cor do vértice = sujeira nas cavidades.
export function esculpir(f, min, max, n, { suja = '#3a2c1b', limpa = '#ffffff', alcance = 0.02, tinta } = {}) {
  const t = max.map((v, i) => v - min[i]), p = Math.max(...t) / n, N = t.map((v) => Math.ceil(v / p) + 3), [A, B, C] = N, o = min.map((v) => v - p * 1.2);
  const F = new Float32Array(A * B * C), id = (i, j, k) => i + A * (j + B * k);
  for (let k = 0; k < C; k++) for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) F[id(i, j, k)] = i && j && k && i < A - 1 && j < B - 1 && k < C - 1 ? f(o[0] + i * p, o[1] + j * p, o[2] + k * p) : p; // borda sempre fechada
  const V = new Int32Array(A * B * C).fill(-1), P = [], I = [];
  for (let k = 0; k < C - 1; k++) for (let j = 0; j < B - 1; j++) for (let i = 0; i < A - 1; i++) {
    let x = 0, y = 0, z = 0, q = 0;
    const a = (i0, j0, k0, i1, j1, k1) => { const u = F[id(i + i0, j + j0, k + k0)], v = F[id(i + i1, j + j1, k + k1)]; if (u < 0 === v < 0) return; const s = u / (u - v); x += i0 + (i1 - i0) * s; y += j0 + (j1 - j0) * s; z += k0 + (k1 - k0) * s; q++; };
    for (const b of [0, 1]) for (const c of [0, 1]) { a(0, b, c, 1, b, c); a(b, 0, c, b, 1, c); a(b, c, 0, b, c, 1); }
    if (!q) continue; V[id(i, j, k)] = P.length / 3; P.push(o[0] + (i + x / q) * p, o[1] + (j + y / q) * p, o[2] + (k + z / q) * p);
  }
  for (let k = 1; k < C - 1; k++) for (let j = 1; j < B - 1; j++) for (let i = 1; i < A - 1; i++) {
    const s = F[id(i, j, k)] < 0, face = (a, b, c, d) => (s ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c));
    if (s !== F[id(i + 1, j, k)] < 0) face(V[id(i, j - 1, k - 1)], V[id(i, j, k - 1)], V[id(i, j, k)], V[id(i, j - 1, k)]);
    if (s !== F[id(i, j + 1, k)] < 0) face(V[id(i - 1, j, k - 1)], V[id(i - 1, j, k)], V[id(i, j, k)], V[id(i, j, k - 1)]);
    if (s !== F[id(i, j, k + 1)] < 0) face(V[id(i - 1, j - 1, k)], V[id(i, j - 1, k)], V[id(i, j, k)], V[id(i - 1, j, k)]);
  }
  const m = P.length / 3, Nn = new Float32Array(m * 3), U = new Float32Array(m * 2), Cc = new Float32Array(m * 3), e = p * 0.6, A0 = new THREE.Color(suja), B0 = new THREE.Color(limpa), c = new THREE.Color();
  for (let i = 0; i < m; i++) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2]; let a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), d = f(x, y, z + e) - f(x, y, z - e); const l = Math.hypot(a, b, d) || 1; a /= l; b /= l; d /= l;
    Nn[i * 3] = a; Nn[i * 3 + 1] = b; Nn[i * 3 + 2] = d;
    U[i * 2] = (Math.abs(a) > Math.abs(d) ? z : x) * 3; U[i * 2 + 1] = (Math.abs(b) > 0.7 ? z : y) * 3;
    let oc = 0; for (const h of [0.35, 0.7, 1]) oc += Math.max(0, Math.min(1, f(x + a * h * alcance, y + b * h * alcance, z + d * h * alcance) / (h * alcance))); oc /= 3;
    const man = ruido(x, y, z, 34) * 0.5 + ruido(x, y, z, 81) * 0.3; c.copy(A0).lerp(B0, Math.max(0, Math.min(1, oc * oc * 1.12 + man * 0.28 - 0.06))); if (tinta) tinta(c, x, y, z, b, man); c.toArray(Cc, i * 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Nn, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('color', new THREE.BufferAttribute(Cc, 3)); g.setIndex(I); return g;
}
const memo = {}; const uma = (k, f) => (memo[k] = memo[k] || f());
const pele = (k, cor, r) => uma('mat' + k, () => new THREE.MeshStandardMaterial({ color: cor, roughness: r, vertexColors: true }));
export const matOsso = () => pele('osso', '#a39370', 0.78);
const osso3 = { suja: '#2c1f12', limpa: '#fff6e2', alcance: 0.028 };

// ---- crânio humano (frente = +z; y 0 = base da mandíbula) ----
const cranio = (x0, y, z) => {
  const x = Math.abs(x0);
  let d = elip(x, y, z, [0, 0.168, -0.018], [0.073, 0.07, 0.094]);                               // calota
  d = mistura(d, elip(x, y, z, [0, 0.148, -0.052], [0.066, 0.062, 0.066]), 0.02);                 // nuca
  d = mistura(d, elip(x, y, z, [0, 0.172, 0.036], [0.06, 0.05, 0.046]), 0.022);                  // testa
  d = mistura(d, caps(x, y, z, [0.012, 0.143, 0.083], [0.05, 0.149, 0.062], 0.0085, 0.008), 0.014); // arco da sobrancelha
  d = mistura(d, caps(x, y, z, [0.054, 0.146, 0.056], [0.06, 0.112, 0.05], 0.007), 0.01);          // lado da órbita
  d = mistura(d, caps(x, y, z, [0.03, 0.1, 0.07], [0.06, 0.108, 0.049], 0.0125, 0.0105), 0.012);   // maçã do rosto
  d = mistura(d, caps(x, y, z, [0.062, 0.108, 0.046], [0.071, 0.117, -0.018], 0.006, 0.0055), 0.006); // arco zigomático
  d = mistura(d, elip(x, y, z, [0, 0.078, 0.052], [0.037, 0.036, 0.036]), 0.02);
  d = mistura(d, caps(x, y, z, [0.012, 0.085, 0.076], [0.04, 0.098, 0.06], 0.018, 0.013), 0.012);                  // maxila
  d = mistura(d, caps(x, y, z, [0, 0.137, 0.083], [0, 0.113, 0.094], 0.0075, 0.005), 0.008);       // osso do nariz
  d = mistura(d, caps(x, y, z, [0.05, 0.108, -0.04], [0.048, 0.086, -0.032], 0.013, 0.008), 0.012); // atrás da orelha
  d = corta(d, elip(x, y, z, [0.083, 0.135, 0.034], [0.023, 0.028, 0.026]), 0.016);                // têmpora
  d = corta(d, elip(x, y, z, [0.0305, 0.128, 0.078], [0.019, 0.0162, 0.028]), 0.006);            // órbita
  d = corta(d, caps(x, y, z, [0.007, 0.0945, 0.098], [0.0015, 0.112, 0.1], 0.0092, 0.0045), 0.004);  // nariz
  d = corta(d, elip(x, y, z, [0.056, 0.07, 0.026], [0.014, 0.026, 0.024]), 0.01);                  // face funda
  d = corta(d, elip(x, y, z, [0, 0.074, -0.02], [0.04, 0.02, 0.05]), 0.014);                       // por baixo
  d += ruido(x0, y, z, 95) * 0.0009 + ruido(x0, y, z, 41) * 0.0012;
  const rx = Math.abs(x0 * 0.9 + Math.sin(z * 260) * 0.0015); if (y > 0.2 && z < 0.06) d += Math.max(0, 0.0014 - rx * 0.6) * 1.2; // sutura no topo
  return d;
};
const mandibula = (x0, y, z) => {
  const x = Math.abs(x0);
  let d = caps(x, y, z, [0, 0.016, 0.076], [0.026, 0.017, 0.068], 0.0115);
  d = mistura(d, caps(x, y, z, [0.026, 0.017, 0.067], [0.055, 0.03, 0.008], 0.0105, 0.0095), 0.01);
  d = mistura(d, caps(x, y, z, [0.055, 0.028, 0.006], [0.06, 0.098, -0.008], 0.011, 0.0065), 0.01);
  d = mistura(d, caps(x, y, z, [0.056, 0.05, 0.014], [0.057, 0.098, 0.022], 0.007, 0.0045), 0.01);
  d = mistura(d, elip(x, y, z, [0, 0.012, 0.083], [0.014, 0.011, 0.009]), 0.008);
  return d + ruido(x0, y, z, 80) * 0.0008;
};
// dentes: um a um, seguindo a arcada; alguns faltam
const geoDentes = (cima) => uma('den' + cima, () => {
  const gs = []; for (let i = -7; i <= 7; i++) { if (cima ? i === 4 || i === -6 : i === -2 || i === 6) continue; const a = i * 0.2, g = new THREE.SphereGeometry(1, 7, 6), l = Math.abs(i) > 4 ? 0.0052 : Math.abs(i) > 1 ? 0.0039 : 0.0043, h = Math.abs(i) === 2 ? 0.0105 : 0.009;
    g.scale(l, h, 0.0042).rotateY(a).translate(Math.sin(a) * 0.0335, cima ? 0.0505 : 0.0365, 0.046 + Math.cos(a) * (cima ? 0.0385 : 0.036)); const n = g.attributes.position.count, c = new Float32Array(n * 3), k = 0.82 + ((i * 7 + 70) % 5) * 0.05; for (let j = 0; j < n; j++) c.set([k, k * 0.9, k * 0.68], j * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); gs.push(g); }
  return mergeGeometries(gs);
});
const tintaCranio = (c, x, y, z, ny, man) => { tintaOsso(c, x, y, z, ny, man); const o = Math.hypot((Math.abs(x) - 0.0305) / 0.019, (y - 0.128) / 0.0162), n = Math.hypot(x / 0.013, (y - 0.102) / 0.017); if (z > 0.02 && z < 0.1 && o < 1.15) c.lerp(new THREE.Color('#070403'), Math.min(1, (1.15 - o) * 2.6) * Math.min(1, Math.max(0, (0.094 - z) * 45))); if (z > 0.05 && z < 0.093 && n < 1.1) c.lerp(new THREE.Color('#070403'), Math.min(1, (1.1 - n) * 3)); };
const tintaOsso = (c, x, y, z, ny, man) => { if (man > 0.36) c.lerp(new THREE.Color('#5d5a32'), 0.35); if (ny < -0.3) c.multiplyScalar(0.75); };
export const geoCranio = (det = 36, queixo = true) => uma('cra' + det + queixo, () => esculpir((x, y, z) => { const d = cranio(x, y, z); return queixo && y < 0.12 ? Math.min(d, mandibula(x, y, z)) : d; }, [-0.085, 0, -0.125], [0.085, 0.245, 0.112], det, { ...osso3, tinta: tintaCranio }));
// p = onde o crânio apoia. e: tamanho
export const Cranio = ({ p = [0, 0, 0], rot = [0, 0, 0], e = 1, det = 36, queixo = true, m }) => <group position={p} rotation={rot} scale={e}><mesh geometry={geoCranio(det, queixo)} material={m || matOsso()} position={[0, queixo ? 0 : -0.045, 0]} castShadow receiveShadow /><mesh geometry={geoDentes(true)} material={m || matOsso()} position={[0, queixo ? 0 : -0.045, 0]} />{queixo && <mesh geometry={geoDentes(false)} material={m || matOsso()} />}</group>;

// ---- crânio de cavalo (focinho = +z) ----
const cavalo = (x0, y, z) => {
  const x = Math.abs(x0);
  let d = elip(x, y, z, [0, 0.2, -0.16], [0.085, 0.085, 0.13]);
  d = mistura(d, caps(x, y, z, [0, 0.21, -0.06], [0, 0.11, 0.32], 0.072, 0.04), 0.05);
  d = mistura(d, caps(x, y, z, [0.05, 0.13, -0.04], [0.026, 0.075, 0.24], 0.05, 0.026), 0.03);
  d = mistura(d, caps(x, y, z, [0.075, 0.235, -0.06], [0.1, 0.2, 0.01], 0.02, 0.016), 0.02);
  d = mistura(d, caps(x, y, z, [0.1, 0.2, 0.0], [0.092, 0.2, -0.17], 0.013, 0.012), 0.012);
  d = mistura(d, caps(x, y, z, [0.01, 0.09, 0.3], [0.014, 0.05, 0.4], 0.033, 0.022), 0.02);
  d = corta(d, elip(x, y, z, [0.093, 0.2, -0.032], [0.032, 0.034, 0.038]), 0.012);
  d = corta(d, caps(x, y, z, [0.016, 0.135, 0.24], [0.013, 0.095, 0.36], 0.013, 0.019), 0.008);
  d = corta(d, elip(x, y, z, [0.1, 0.13, 0.1], [0.04, 0.04, 0.13]), 0.02);
  d = corta(d, caps(x, y, z, [0, 0.05, -0.12], [0, 0.03, 0.26], 0.035, 0.014), 0.02);
  for (let i = 0; i < 6; i++) d = Math.min(d, caps(x, y, z, [0.034, 0.07, 0.02 + i * 0.026], [0.034, 0.028, 0.02 + i * 0.026], 0.0125, 0.0118));
  for (let i = 0; i < 3; i++) d = Math.min(d, caps(x, y, z, [0.007 + i * 0.012, 0.045, 0.405 - i * 0.012], [0.007 + i * 0.012, 0.012, 0.418 - i * 0.012], 0.0085, 0.0062));
  return d + ruido(x0, y, z, 46) * 0.002 + ruido(x0, y, z, 90) * 0.001;
};
export const CranioCavalo = ({ p, rot, e = 1 }) => <mesh geometry={uma('cav', () => esculpir(cavalo, [-0.13, 0, -0.3], [0.13, 0.31, 0.44], 50, { ...osso3, alcance: 0.05, tinta: tintaOsso }))} material={matOsso()} position={p} rotation={rot} scale={e} castShadow receiveShadow />;

// ---- osso longo entre dois pontos ----
const geoOsso = () => uma('osso', () => esculpir((x, y, z) => { let d = caps(x, y, z, [0, 0.07, 0], [0.004, 0.93, 0], 0.034, 0.028); for (const s of [-1, 1]) { d = mistura(d, elip(x, y, z, [s * 0.032, 0.035, 0.01], [0.036, 0.036, 0.034]), 0.04); d = mistura(d, elip(x, y, z, [s * 0.03, 0.965, 0], [0.032, 0.034, 0.034]), 0.04); } return d + ruido(x, y, z, 30) * 0.002; }, [-0.075, -0.005, -0.05], [0.075, 1.005, 0.055], 26, { ...osso3, alcance: 0.04 }));
const eixoY = new THREE.Vector3(0, 1, 0);
export function Osso({ a, b, r = 0.026 }) { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), l = d.length(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(eixoY, d.divideScalar(l))), k = r / 0.034; return <mesh geometry={geoOsso()} material={matOsso()} position={a} rotation={[e.x, e.y, e.z]} scale={[k, l, k]} castShadow />; }
// caixa torácica com esterno e coluna (y 0 = cintura)
const COSTELAS = []; for (let i = 0; i < 9; i++) { const Y = 0.045 + i * 0.046, w = 0.075 + Math.sin(0.5 + (i / 8) * 2.1) * 0.062, pr = 0.1 + Math.sin((i / 8) * 2.4) * 0.012, curto = i < 2 ? 0.35 - i * 0.18 : 0; let ant = null; for (let k = 0; k <= 9; k++) { const a = -Math.PI / 2 + (k / 9) * (Math.PI * (1 - curto)), P = [Math.cos(a) * w, Y + 0.03 - (k / 9) * 0.06, Math.sin(a) * pr + 0.005]; if (ant) COSTELAS.push([ant, P]); ant = P; } }
const torax = (x0, y, z) => {
  const x = Math.abs(x0); let d = 1;
  for (const [a, b] of COSTELAS) if (Math.abs(a[1] - y) < 0.06) d = Math.min(d, caps(x, y, z, a, b, 0.0085));
  for (let i = 0; i < 12; i++) { const Y = -0.1 + i * 0.05; d = Math.min(d, elip(x, y, z, [0, Y, -0.095], [0.026, 0.02, 0.024])); d = Math.min(d, caps(x, y, z, [0, Y, -0.115], [0, Y - 0.014, -0.14], 0.008, 0.005)); }
  d = mistura(d, caps(x, y, z, [0, 0.14, 0.098], [0, 0.37, 0.086], 0.011, 0.016), 0.01);
  d = mistura(d, caps(x, y, z, [0.015, 0.415, 0.07], [0.15, 0.44, 0.005], 0.01, 0.009), 0.01);
  d = mistura(d, elip(x, y, z, [0.1, 0.34, -0.105], [0.045, 0.07, 0.009]), 0.008);
  d = mistura(d, elip(x, y, z, [0.07, -0.13, -0.05], [0.062, 0.062, 0.02]), 0.02);
  d = mistura(d, caps(x, y, z, [0.1, -0.13, -0.02], [0.03, -0.2, 0.02], 0.018, 0.014), 0.02);
  return d + ruido(x0, y, z, 70) * 0.0008;
};
export const Torax = (p) => <mesh geometry={uma('tor', () => esculpir(torax, [-0.18, -0.24, -0.16], [0.18, 0.47, 0.12], 64, { ...osso3, alcance: 0.06 }))} material={matOsso()} castShadow receiveShadow {...p} />;

// ---- corpos dos afogados ----
// pele encharcada: lodo nas dobras, algas e manchas
const tintaMorto = (c, x, y, z, ny, man) => { const q = ruido(x, y * 0.6, z, 13) + man * 0.4; c.lerp(new THREE.Color('#4c5a34'), Math.max(0, Math.min(0.6, q * 1.4))); c.lerp(new THREE.Color('#54434a'), Math.max(0, Math.min(0.45, -q * 1.2))); };
const mMorto = { suja: '#141a14', limpa: '#b9c4ae', alcance: 0.06, tinta: tintaMorto };
export const matMorto = () => pele('morto', '#93a089', 0.28);
// mão com antebraço saindo da água (y 0 = água)
const DEDOS = [[-0.042, 0.535, 0.1, -0.03], [-0.016, 0.555, 0.13, -0.012], [0.012, 0.552, 0.12, 0.008], [0.037, 0.53, 0.09, 0.026]];
const mao = (x, y, z) => {
  let d = caps(x, y, z, [0, -0.35, -0.02], [0.012, 0.1, 0], 0.062, 0.05); d = mistura(d, caps(x, y, z, [0.012, 0.1, 0], [0, 0.4, 0.01], 0.05, 0.031), 0.03);
  d = mistura(d, elip(x, y, z, [0, 0.485, 0.012], [0.052, 0.075, 0.026]), 0.028);
  DEDOS.forEach(([X, Y, l, i]) => { const a = [X * 1.25, Y + l * 0.45, 0.022], b = [X * 1.4 + i * 0.3, Y + l * 0.72, 0.062], c = [X * 1.35 + i * 0.4, Y + l * 0.6, 0.105]; let k = caps(x, y, z, [X, Y, 0.012], a, 0.019, 0.0165); k = mistura(k, caps(x, y, z, a, b, 0.0165, 0.0145), 0.007); k = mistura(k, caps(x, y, z, b, c, 0.0145, 0.009), 0.007); d = mistura(d, k, 0.012); });
  d = mistura(d, mistura(caps(x, y, z, [0.04, 0.45, 0.02], [0.095, 0.51, 0.05], 0.018, 0.0135), caps(x, y, z, [0.095, 0.51, 0.05], [0.105, 0.56, 0.085], 0.0135, 0.008), 0.008), 0.02);
  for (const X of [-0.02, 0, 0.02]) d = mistura(d, caps(x, y, z, [X, 0.53, -0.012], [X * 0.4, 0.41, -0.012], 0.004), 0.008); // tendões
  return d + ruido(x, y, z, 38) * 0.003;
};
export const Mao = ({ p, rot, e = 1 }) => <mesh geometry={uma('mao', () => esculpir(mao, [-0.09, -0.3, -0.075], [0.13, 0.69, 0.13], 62, mMorto))} material={matMorto()} position={p} rotation={rot} scale={e} castShadow receiveShadow />;
// corpo de bruços, meio afundado (cabeça = +z, y 0 = água)
const MEMBROS = [[[[-0.18, 0.0, 0.3], [-0.4, -0.05, 0.42], [-0.44, 0.0, 0.7], [-0.45, 0.03, 0.8]], [0.06, 0.045, 0.034, 0.026]], [[[0.18, 0.0, 0.3], [0.37, -0.04, 0.18], [0.5, 0.0, 0.0], [0.55, 0.0, -0.1]], [0.06, 0.045, 0.034, 0.026]], [[[-0.085, -0.02, -0.34], [-0.15, -0.04, -0.72], [-0.17, -0.02, -1.05], [-0.2, -0.05, -1.18]], [0.085, 0.06, 0.04, 0.035]], [[[0.085, -0.02, -0.34], [0.2, -0.03, -0.7], [0.18, -0.06, -1.04], [0.22, -0.08, -1.16]], [0.085, 0.06, 0.04, 0.035]]];
const corpo = (x, y, z) => {
  let d = elip(x, y, z, [0, 0.0, 0.2], [0.19, 0.095, 0.2]); d = mistura(d, elip(x, y, z, [0, -0.02, -0.08], [0.145, 0.085, 0.2]), 0.07); d = mistura(d, elip(x, y, z, [0, 0.0, -0.28], [0.16, 0.1, 0.14]), 0.06);
  d = mistura(d, caps(x, y, z, [0, 0.01, 0.36], [0.01, 0.02, 0.46], 0.05), 0.04); d = mistura(d, elip(x, y, z, [0.015, 0.025, 0.55], [0.083, 0.092, 0.112]), 0.02);
  for (const [p, r] of MEMBROS) { let k = 1; for (let i = 1; i < p.length; i++) k = mistura(k, caps(x, y, z, p[i - 1], p[i], r[i - 1], r[i]), 0.02); d = mistura(d, k, 0.035); }
  d = mistura(d, caps(x, y, z, [0, 0.085, 0.3], [0, 0.07, -0.16], 0.008), 0.03); for (const s of [-1, 1]) d = mistura(d, elip(x, y, z, [s * 0.09, 0.07, 0.24], [0.06, 0.02, 0.08]), 0.02);
  return d + ruido(x, y, z, 17) * 0.006 + ruido(x, y, z, 48) * 0.003;
};
const tintaCorpo = (c, x, y, z, ny, man) => { tintaMorto(c, x, y, z, ny, man); const r = Math.sin(x * 31) * 0.02; if (z < -0.12 + r && z > -0.98 + r * 2) c.multiply(new THREE.Color('#8a8468')); else if (z < 0.38 + r && Math.abs(x) < 0.36 && man < 0.22) c.multiply(new THREE.Color('#a39c7c')); if (z > 0.5 && y > 0.0) c.lerp(new THREE.Color('#2a221a'), 0.8); };
export const Corpo = (p) => <mesh geometry={uma('corpo', () => esculpir(corpo, [-0.5, -0.12, -1.24], [0.62, 0.14, 0.86], 66, { ...mMorto, tinta: tintaCorpo }))} material={matMorto()} castShadow receiveShadow {...p} />;
