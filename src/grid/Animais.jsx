import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { esculpir } from './Ossos.jsx';
import { alcance, caminho, sorteio } from './mapas.js';
import { casasInternas } from './construcao.js';
import { celulaParaMundo } from './Boneco.jsx';
import { RITMO } from './vento.js';

// Animais vivos: corpo esculpido por campo de distância, com esqueleto. Andam, pastam, respiram e abanam o rabo.
// O passeio é calculado pela hora do relógio, então todos na mesa veem o bicho no mesmo lugar sem gravar nada.
const mistura = (a, b, k) => { const h = Math.max(0, Math.min(1, 0.5 + (0.5 * (b - a)) / k)); return b + (a - b) * h - k * h * (1 - h); };
const elip = (x, y, z, c, r) => { const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2], k0 = Math.hypot(a, b, d), k1 = Math.hypot(a / r[0], b / r[1], d / r[2]); return k1 ? (k0 * (k0 - 1)) / k1 : -Math.min(...r); };
const caps = (x, y, z, a, b, ra, rb) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz))); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t) - (ra + (rb - ra) * t); };
const ru = (x, y, z, f) => Math.sin(x * f + 1.3) * Math.sin(y * f * 1.13 + 2.1) * Math.sin(z * f * 0.93 + 0.4);
const C = (h) => new THREE.Color(h);

// Formas, com a frente em +z e medidas em casas. o: osso · e: elipsoide [centro, raios] · c: cápsula [a, b, ra, rb] · par: espelha em x
// ossos: 0 tronco · 1 pescoço · 2 cabeça · 3 cauda · 4/5 pata da frente esq. (cima/baixo) · 6/7 dir. · 8/9 traseira esq. · 10/11 dir.
const E = (o, c, r, k = 0.05, par) => ({ o, e: [c, r], k, par }), K = (o, a, b, ra, rb = ra, k = 0.04, par) => ({ o, c: [a, b, ra, rb], k, par });
const bovino = (boi) => ({
  passo: 0.55, raio: 3, pasta: 1, altura: 1.05, n: 74, caixa: [[-0.34, 0, -0.86], [0.34, boi ? 1.36 : 1.3, 1.13]], cauda: [0, 0.97, -0.7, 0.6], juntas: { p: [0, 0.94, 0.5], h: [0, 1.08, 0.82], f: [0.15, 0.62, 0.42], fb: [0.15, 0.33, 0.43], t: [0.16, 0.66, -0.52], tb: [0.16, 0.36, -0.6] }, olho: [0.088, 1.1, 0.905, 0.021],
  formas: [E(0, [0, 0.79, 0.02], [0.255, 0.275, 0.5], 0.1), E(0, [0, 0.8, 0.36], [boi ? 0.255 : 0.225, 0.275, 0.26], 0.1), E(0, [0, 0.83, -0.46], [0.235, 0.24, 0.27], 0.1), E(0, [0, boi ? 1.03 : 0.97, 0.36], [0.1, boi ? 0.13 : 0.1, 0.2], 0.12), E(0, [0.13, 0.97, -0.56], [0.07, 0.07, 0.1], 0.1, 1), E(0, [0, 0.6, -0.05], [0.19, 0.15, 0.36], 0.12),
    K(1, [0, 0.86, 0.46], [0, 1.02, 0.74], boi ? 0.2 : 0.165, boi ? 0.155 : 0.115, 0.1), K(1, [0, 0.66, 0.5], [0, 0.82, 0.68], 0.06, 0.04, 0.12), E(2, [0, 1.08, 0.84], [0.105, 0.115, 0.12], 0.05), K(2, [0, 1.07, 0.88], [0, 0.93, 1.02], 0.09, 0.068, 0.06), E(2, [0, 0.915, 1.035], [0.074, 0.058, 0.058], 0.03), E(2, [0.085, 1.125, 0.875], [0.028, 0.028, 0.035], 0.03, 1), K(2, [0.1, 1.12, 0.79], [0.22, 1.09, 0.77], 0.03, 0.014, 0.015, 1), K(2, [0.07, 1.17, 0.8], [0.165, 1.21, 0.82], 0.028, 0.022, 0.015, 1), K(2, [0.165, 1.21, 0.82], boi ? [0.22, 1.34, 0.87] : [0.18, 1.27, 0.85], 0.021, 0.007, 0.012, 1),
    E(4, [0.145, 0.66, 0.4], [0.095, 0.19, 0.13], 0.08, 1), K(4, [0.15, 0.6, 0.42], [0.15, 0.34, 0.43], 0.072, 0.05, 0.05, 1), E(5, [0.15, 0.335, 0.435], [0.05, 0.052, 0.052], 0.03, 1), K(5, [0.15, 0.33, 0.43], [0.15, 0.1, 0.41], 0.04, 0.034, 0.03, 1), E(5, [0.15, 0.1, 0.41], [0.043, 0.04, 0.045], 0.02, 1), K(5, [0.15, 0.06, 0.425], [0.15, 0.03, 0.44], 0.046, 0.054, 0.015, 1),
    E(8, [0.15, 0.7, -0.5], [0.11, 0.22, 0.19], 0.09, 1), K(8, [0.16, 0.6, -0.5], [0.16, 0.37, -0.62], 0.1, 0.052, 0.06, 1), E(9, [0.16, 0.365, -0.625], [0.047, 0.058, 0.055], 0.03, 1), K(9, [0.16, 0.36, -0.62], [0.16, 0.1, -0.57], 0.043, 0.034, 0.03, 1), E(9, [0.16, 0.1, -0.57], [0.043, 0.04, 0.045], 0.02, 1), K(9, [0.16, 0.06, -0.555], [0.16, 0.03, -0.54], 0.046, 0.054, 0.015, 1),
    ...(boi ? [] : [E(0, [0, 0.47, -0.38], [0.13, 0.1, 0.15], 0.05), E(0, [0.05, 0.385, -0.33], [0.018, 0.04, 0.018], 0.015, 1), E(0, [0.05, 0.385, -0.43], [0.018, 0.04, 0.018], 0.015, 1)])],
  pelos: boi ? ['#4a3120', '#2a211b', '#8a6038'] : ['#e9e2d2', '#8a5a34', '#2d2724'],
  pinta: (c, x, y, z, v) => { const m = ru(x, y, z, 4.3) + ru(x + 3, y, z + 1, 8) * 0.45; if (!boi && v === 0 && m > 0.02) c.multiply(C('#1f1b1a')); if (!boi && v === 2 && m > 0.16) c.lerp(C('#e6dfd0'), 0.95); if (boi && v === 2) c.multiplyScalar(0.8 + Math.min(0.4, y * 0.3)); if (!boi && y < 0.5 && y > 0.33 && z < -0.2 && z > -0.55 && Math.abs(x) < 0.12) c.copy(C('#d2a391')); if (z > 0.99 && y < 1) c.lerp(C('#4e3f3a'), 0.85); if (y > 1.17 && Math.abs(x) > 0.1 && z < 0.95) c.copy(C(y > 1.26 ? '#3a332b' : '#cfc3a4')); if (y < 0.07) c.copy(C('#2a2421')); }, fios: { cauda: '#2a211b' }
});
const cavalo = () => ({
  passo: 0.8, raio: 4, pasta: 1, altura: 1.2, n: 78, caixa: [[-0.28, 0, -0.82], [0.28, 1.66, 1.03]], cauda: [0, 1.06, -0.62, 0.78], juntas: { p: [0, 1.06, 0.44], h: [0, 1.46, 0.68], f: [0.125, 0.74, 0.36], fb: [0.125, 0.42, 0.37], t: [0.14, 0.8, -0.44], tb: [0.14, 0.47, -0.56] }, olho: [0.072, 1.48, 0.77, 0.02],
  formas: [E(0, [0, 0.93, 0.02], [0.2, 0.22, 0.44], 0.1), E(0, [0, 0.93, 0.34], [0.185, 0.245, 0.2], 0.1), E(0, [0, 0.96, -0.4], [0.205, 0.21, 0.23], 0.1), E(0, [0, 1.1, 0.26], [0.07, 0.08, 0.16], 0.1), E(0, [0, 0.8, -0.1], [0.15, 0.11, 0.3], 0.1),
    K(1, [0, 1.0, 0.4], [0, 1.4, 0.64], 0.16, 0.078, 0.1), K(1, [0, 1.12, 0.34], [0, 1.46, 0.6], 0.07, 0.045, 0.06), E(2, [0, 1.45, 0.7], [0.07, 0.085, 0.09], 0.04), K(2, [0, 1.44, 0.72], [0, 1.24, 0.9], 0.07, 0.048, 0.05), E(2, [0, 1.4, 0.715], [0.062, 0.07, 0.06], 0.04), E(2, [0, 1.215, 0.92], [0.05, 0.048, 0.052], 0.03), E(2, [0.04, 1.235, 0.95], [0.016, 0.02, 0.018], 0.015, 1), E(2, [0.06, 1.48, 0.77], [0.022, 0.024, 0.03], 0.02, 1), K(2, [0.04, 1.51, 0.63], [0.055, 1.62, 0.65], 0.025, 0.008, 0.015, 1),
    E(4, [0.12, 0.8, 0.34], [0.08, 0.19, 0.12], 0.07, 1), K(4, [0.125, 0.72, 0.36], [0.125, 0.43, 0.37], 0.064, 0.042, 0.05, 1), E(5, [0.125, 0.42, 0.375], [0.041, 0.045, 0.045], 0.03, 1), K(5, [0.125, 0.41, 0.37], [0.125, 0.14, 0.35], 0.032, 0.026, 0.03, 1), E(5, [0.125, 0.135, 0.35], [0.034, 0.035, 0.037], 0.02, 1), K(5, [0.125, 0.11, 0.355], [0.125, 0.03, 0.395], 0.03, 0.052, 0.02, 1),
    E(8, [0.125, 0.87, -0.42], [0.1, 0.22, 0.18], 0.09, 1), K(8, [0.14, 0.76, -0.42], [0.14, 0.48, -0.57], 0.1, 0.046, 0.06, 1), E(9, [0.14, 0.47, -0.58], [0.039, 0.052, 0.048], 0.03, 1), K(9, [0.14, 0.46, -0.575], [0.14, 0.14, -0.53], 0.035, 0.027, 0.03, 1), E(9, [0.14, 0.135, -0.53], [0.034, 0.035, 0.037], 0.02, 1), K(9, [0.14, 0.11, -0.525], [0.14, 0.03, -0.485], 0.03, 0.052, 0.02, 1)],
  pelos: ['#6a3c20', '#2b211d', '#b9b2a8', '#a8794a'], pinta: (c, x, y, z, v) => { if (v === 0 && (y < 0.42 || (z > 0.9 && y < 1.3))) c.lerp(C('#1c1512'), Math.min(1, y < 0.42 ? (0.46 - y) * 5 : 0.8)); if (v === 2) c.multiplyScalar(0.85 + ru(x, y, z, 26) * 0.35); if (Math.abs(x) < 0.026 && z > 0.74 && y > 1.28 && v !== 2) c.copy(C('#e8e2d6')); if (v === 3 && y < 0.3) c.lerp(C('#e3dccb'), 0.9); if (y < 0.085) c.copy(C('#231d19')); }, fios: { cauda: 1, crina: 1 }
});
const cao = () => ({
  passo: 0.95, raio: 6, abana: 1, altura: 0.46, n: 66, caixa: [[-0.15, 0, -0.46], [0.15, 0.64, 0.47]], cauda: null, juntas: { p: [0, 0.4, 0.17], h: [0, 0.5, 0.28], f: [0.06, 0.27, 0.15], fb: [0.06, 0.15, 0.145], t: [0.062, 0.29, -0.2], tb: [0.062, 0.17, -0.27], c: [0, 0.39, -0.24] }, olho: [0.036, 0.532, 0.352, 0.0098],
  formas: [E(0, [0, 0.35, 0.11], [0.098, 0.118, 0.15], 0.05), E(0, [0, 0.35, -0.05], [0.08, 0.092, 0.17], 0.06), E(0, [0, 0.36, -0.19], [0.082, 0.088, 0.1], 0.05), K(1, [0, 0.38, 0.15], [0, 0.49, 0.27], 0.076, 0.058, 0.05), E(2, [0, 0.52, 0.3], [0.064, 0.06, 0.07], 0.03), K(2, [0, 0.505, 0.335], [0, 0.485, 0.42], 0.038, 0.027, 0.025), E(2, [0, 0.492, 0.447], [0.016, 0.013, 0.013], 0.008), K(2, [0, 0.47, 0.34], [0, 0.464, 0.41], 0.022, 0.015, 0.015), K(2, [0.042, 0.55, 0.27], [0.062, 0.6, 0.265], 0.026, 0.02, 0.02, 1), K(2, [0.062, 0.6, 0.265], [0.085, 0.55, 0.295], 0.02, 0.012, 0.015, 1),
    E(4, [0.06, 0.31, 0.14], [0.04, 0.09, 0.055], 0.04, 1), K(4, [0.06, 0.27, 0.15], [0.06, 0.155, 0.14], 0.034, 0.023, 0.025, 1), K(5, [0.06, 0.15, 0.145], [0.06, 0.04, 0.15], 0.021, 0.018, 0.02, 1), E(5, [0.06, 0.023, 0.168], [0.026, 0.021, 0.037], 0.012, 1), E(8, [0.062, 0.3, -0.19], [0.046, 0.1, 0.08], 0.04, 1), K(8, [0.062, 0.26, -0.18], [0.062, 0.18, -0.265], 0.044, 0.022, 0.03, 1), K(9, [0.062, 0.175, -0.27], [0.062, 0.045, -0.235], 0.021, 0.017, 0.02, 1), E(9, [0.062, 0.023, -0.215], [0.026, 0.021, 0.037], 0.012, 1), K(3, [0, 0.4, -0.25], [0, 0.48, -0.36], 0.026, 0.024, 0.03), K(3, [0, 0.48, -0.36], [0, 0.57, -0.38], 0.026, 0.009, 0.02)],
  pelos: ['#a9743f', '#2b2523', '#d9cdb8', '#6b4a33'], pinta: (c, x, y, z, v) => { const peito = z > 0.18 && y < 0.42 && Math.abs(x) < 0.07; if (peito || y < 0.07) c.lerp(C(v === 1 ? '#a56a35' : '#e6dccb'), 0.8); if (v === 0 && y > 0.44 && z < 0.2 && z > -0.3) c.multiplyScalar(0.5); if (v === 2 && ru(x, y, z, 11) > 0.12) c.multiply(C('#8a5a36')); if (v === 1 && z > 0.33 && y < 0.52) c.lerp(C('#a56a35'), 0.7); if (z > 0.432 && y > 0.478) c.copy(C('#100c0b')); if (v === 3 && Math.abs(x) < 0.02 && z > 0.28 && y > 0.5) c.lerp(C('#e6dccb'), 0.85); }, fios: {}
});
const gato = () => ({
  passo: 0.6, raio: 5, gato: 1, altura: 0.28, n: 66, caixa: [[-0.095, 0, -0.46], [0.095, 0.37, 0.27]], cauda: null, juntas: { p: [0, 0.21, 0.1], h: [0, 0.27, 0.17], f: [0.036, 0.15, 0.085], fb: [0.036, 0.08, 0.08], t: [0.038, 0.16, -0.12], tb: [0.038, 0.095, -0.165], c: [0, 0.21, -0.16] }, olho: [0.0225, 0.284, 0.219, 0.0086],
  formas: [E(0, [0, 0.195, 0.06], [0.058, 0.066, 0.09], 0.03), E(0, [0, 0.19, -0.03], [0.054, 0.062, 0.11], 0.04), E(0, [0, 0.195, -0.115], [0.057, 0.064, 0.07], 0.03), K(1, [0, 0.21, 0.09], [0, 0.26, 0.155], 0.044, 0.036, 0.03), E(2, [0, 0.278, 0.18], [0.046, 0.041, 0.044], 0.015), E(2, [0, 0.264, 0.214], [0.023, 0.018, 0.02], 0.015), K(2, [0.028, 0.305, 0.17], [0.036, 0.352, 0.165], 0.018, 0.004, 0.012, 1),
    E(4, [0.036, 0.17, 0.08], [0.023, 0.05, 0.032], 0.025, 1), K(4, [0.036, 0.15, 0.085], [0.036, 0.085, 0.078], 0.02, 0.0145, 0.015, 1), K(5, [0.036, 0.08, 0.08], [0.036, 0.025, 0.085], 0.014, 0.012, 0.012, 1), E(5, [0.036, 0.0145, 0.094], [0.0165, 0.0135, 0.022], 0.008, 1), E(8, [0.038, 0.165, -0.115], [0.029, 0.056, 0.05], 0.025, 1), K(8, [0.038, 0.14, -0.11], [0.038, 0.1, -0.16], 0.026, 0.015, 0.02, 1), K(9, [0.038, 0.095, -0.165], [0.038, 0.025, -0.145], 0.0145, 0.012, 0.012, 1), E(9, [0.038, 0.0145, -0.135], [0.0165, 0.0135, 0.022], 0.008, 1), K(3, [0, 0.215, -0.165], [0, 0.2, -0.29], 0.0175, 0.016, 0.02), K(3, [0, 0.2, -0.29], [0, 0.27, -0.4], 0.016, 0.0145, 0.015), K(3, [0, 0.27, -0.4], [0, 0.34, -0.41], 0.0145, 0.011, 0.01)],
  pelos: ['#8d8378', '#c47a36', '#1f1c1b', '#e4ddd0'], pinta: (c, x, y, z, v) => { const l = Math.sin(z * 95 + Math.sin(y * 30) * 1.4); if (v < 2 && l > 0.25 && y > 0.05) c.multiplyScalar(0.52); if (v < 2 && (y < 0.03 || (z > 0.1 && y < 0.2 && Math.abs(x) < 0.03) || (z > 0.205 && y < 0.272))) c.lerp(C('#efe6d8'), 0.8); if (v === 3 && ru(x, y, z, 17) > 0.06) c.copy(C(ru(x, y, z, 23) > 0 ? '#b8743a' : '#221d1b')); if (z > 0.229 && y > 0.262 && Math.abs(x) < 0.007) c.copy(C('#b5716a')); if (y > 0.315 && z > 0.17 && Math.abs(x) < 0.036) c.lerp(C('#d29a8c'), 0.5); }, fios: {}
});
export const ANIMAIS = { vaca: bovino(false), boi: bovino(true), cavalo: cavalo(), cachorro: cao(), gato: gato() };
export const pelagens = (k) => ANIMAIS[k].pelos.length;
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 13; h = Math.imul(h, 1540483477); return (h ^ (h >>> 15)) >>> 0; };

// distância até uma forma (espelhada quando tem par)
const dist = (f, x, y, z) => { const q = f.par ? Math.abs(x) : x; return f.e ? elip(q, y, z, f.e[0], f.e[1]) : caps(q, y, z, f.c[0], f.c[1], f.c[2], f.c[3]); };
const corpos = {};
function corpo(k, v) {
  const id = k + v; if (corpos[id]) return corpos[id];
  const A = ANIMAIS[k], F = A.formas, base = C(A.pelos[v]);
  let g = corpos['f' + k];
  if (!g) {
    const f = (x, y, z) => { let d = 1; for (const p of F) d = mistura(d, dist(p, x, y, z), p.k); return d; };
    g = corpos['f' + k] = esculpir(f, A.caixa[0], A.caixa[1], A.n, { suja: '#5a5450', limpa: '#ffffff', alcance: A.altura * 0.07 });
    // peso dos ossos: o mais perto manda, com transição suave nas juntas
    const P = g.attributes.position, n = P.count, I = new Uint16Array(n * 4), W = new Float32Array(n * 4), s = A.altura * 0.035;
    for (let i = 0; i < n; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), m = new Float32Array(12).fill(9); for (const p of F) { let o = p.o; if (o >= 4 && x < 0) o += 2; const d = dist(p, x, y, z); if (d < m[o]) m[o] = d; } const l = [...m].map((d, o) => [o, Math.exp(-Math.max(0, d + s) / s * 1.6)]).sort((a, b) => b[1] - a[1]).slice(0, 4), t = l.reduce((q, b) => q + b[1], 0) || 1; l.forEach(([o, w], j) => { I[i * 4 + j] = o; W[i * 4 + j] = w / t; }); }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4));
    const U = g.attributes.uv; for (let i = 0; i < n; i++) U.setXY(i, P.getZ(i) * 5 / A.altura, (P.getY(i) + Math.abs(P.getX(i)) * 0.6) * 5 / A.altura);
  }
  // cor final: pelagem, lama nas patas e o dorso um pouco mais claro
  const h = g.clone(), P = h.attributes.position, K0 = h.attributes.color, c = new THREE.Color(), oc = new THREE.Color(), lama = C('#4a3a2a');
  for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); oc.setRGB(K0.getX(i), K0.getY(i), K0.getZ(i)); c.copy(base); A.pinta(c, x, y, z, v); const s = 1 + ru(x, y, z, 38 / A.altura) * 0.09 + ru(x, y, z, 11 / A.altura) * 0.06 - (y < A.altura * 0.55 ? 0.08 : 0) + Math.max(0, (y - A.altura * 0.85) / A.altura) * 0.12; c.lerp(lama, Math.max(0, 1 - y / (A.altura * 0.2)) * 0.5); c.multiply(oc).multiplyScalar(s); K0.setXYZ(i, c.r, c.g, c.b); }
  return (corpos[id] = h);
}
// pelo curto: fios finos que seguem o corpo
let mPelo; const matPelo = () => {
  if (mPelo) return mPelo; const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), r = sorteio(27); g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5200; i++) { const x = r() * 256, y = r() * 256, l = 5 + r() * 11, v = Math.round(70 + r() * 140); g.strokeStyle = `rgba(${v},${v},${v},.5)`; g.lineWidth = 0.6 + r() * 0.7; g.beginPath(); g.moveTo(x, y); g.lineTo(x - l, y - l * (0.15 + r() * 0.35)); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  // brilho aveludado nas bordas (sheen), como o pelo de verdade contra a luz
  return (mPelo = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.86, bumpMap: t, bumpScale: 2.2, sheen: 0.7, sheenRoughness: 0.7, sheenColor: new THREE.Color('#d9cfbd'), envMapIntensity: 0.55 }));
};
const mOlho = new THREE.MeshStandardMaterial({ color: '#120b07', roughness: 0.06 }), gOlho = new THREE.SphereGeometry(1, 14, 10);
const fiosMat = {}; const matFio = (cor) => (fiosMat[cor] = fiosMat[cor] || new THREE.MeshStandardMaterial({ color: cor, roughness: 0.75, side: THREE.DoubleSide }));
// mecha: fitas finas que caem de um ponto
function mechas(n, f) { const r = sorteio(n * 3 + 7), V = [], I = []; for (let i = 0; i < n; i++) { const { o, d, l, w } = f(r, i / n), b = V.length / 3; for (let j = 0; j <= 5; j++) { const t = j / 5, x = o[0] + d[0] * t * l, y = o[1] + d[1] * t * l - t * t * l * 0.45, z = o[2] + d[2] * t * l, e = w * (1 - t * 0.85); V.push(x - e, y, z, x + e, y, z + e * 0.4); if (j < 5) { const a = b + j * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setIndex(I); g.computeVertexNormals(); return g; }
const fiosGeo = {};
function fiosDe(k) {
  if (fiosGeo[k]) return fiosGeo[k]; const o = {};
  if (k === 'cavalo') { o.crina = mechas(150, (r, t) => { const s = r() > 0.5 ? 1 : -1; return { o: [s * 0.02, 1.2 + t * 0.35 - 1.06, 0.245 + t * 0.29 - 0.44], d: [s * (0.62 + r() * 0.25), -0.28, (r() - 0.5) * 0.2], l: 0.17 + r() * 0.12, w: 0.009 }; }); o.cauda = mechas(130, (r) => ({ o: [(r() - 0.5) * 0.05, 0.02 - r() * 0.05, 0], d: [(r() - 0.5) * 0.2, -0.75, -0.2 - r() * 0.14], l: 0.5 + r() * 0.16, w: 0.01 })); o.topete = mechas(26, (r) => ({ o: [(r() - 0.5) * 0.05, 0.07, 0.01], d: [(r() - 0.5) * 0.3, -0.3, 0.7], l: 0.12, w: 0.008 })); }
  if (k === 'vaca' || k === 'boi') o.cauda = mechas(60, (r) => ({ o: [(r() - 0.5) * 0.02, -0.5, -0.1], d: [(r() - 0.5) * 0.25, -0.7, -0.05], l: 0.15 + r() * 0.07, w: 0.008 }));
  return (fiosGeo[k] = o);
}
const hasteCauda = new THREE.CylinderGeometry(0.026, 0.014, 0.5, 8).translate(0, -0.25, 0);

// esqueleto em repouso
function montar(k, v) {
  const A = ANIMAIS[k], J = A.juntas, pos = [[0, J.p[1], 0], J.p, J.h, J.c || [0, A.cauda[1], A.cauda[2]], J.f, J.fb, [-J.f[0], J.f[1], J.f[2]], [-J.fb[0], J.fb[1], J.fb[2]], J.t, J.tb, [-J.t[0], J.t[1], J.t[2]], [-J.tb[0], J.tb[1], J.tb[2]]], pai = [-1, 0, 1, 0, 0, 4, 0, 6, 0, 8, 0, 10];
  const B = pos.map((p, i) => { const b = new THREE.Bone(), q = pai[i] >= 0 ? pos[pai[i]] : [0, 0, 0]; b.position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]); return b; }); pai.forEach((p, i) => { if (p >= 0) B[p].add(B[i]); });
  const m = new THREE.SkinnedMesh(corpo(k, v), matPelo()); m.add(B[0]); m.updateMatrixWorld(true); m.bind(new THREE.Skeleton(B)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.raycast = () => {};
  const [ox, oy, oz, or] = A.olho; [-1, 1].forEach((s) => { const o = new THREE.Mesh(gOlho, A.gato ? new THREE.MeshStandardMaterial({ color: v === 2 ? '#b8a52a' : '#7d9a3a', roughness: 0.08 }) : mOlho); o.scale.setScalar(or); o.position.set(s * ox - J.h[0], oy - J.h[1], oz - J.h[2]); B[2].add(o); if (A.gato) { const p = new THREE.Mesh(gOlho, mOlho); p.scale.set(or * 0.28, or * 0.8, or * 0.3); p.position.set(s * (ox + 0.002) - J.h[0], oy - J.h[1], oz - J.h[2] + or * 0.82); B[2].add(p); } });
  const G = fiosDe(k), cor = k === 'cavalo' ? ['#17110e', '#120f0e', '#e2ddd2', '#e9dfc6'][v] : '#2a211b', poe = (g, b) => { const x = new THREE.Mesh(g, matFio(cor)); x.castShadow = true; x.raycast = () => {}; B[b].add(x); return x; };
  if (G.crina) poe(G.crina, 1); if (G.topete) poe(G.topete, 2); if (G.cauda) poe(G.cauda, 3); if (k === 'vaca' || k === 'boi') { const h = new THREE.Mesh(hasteCauda, new THREE.MeshStandardMaterial({ color: A.pelos[v], roughness: 0.85 })); h.rotation.x = 0.18; h.castShadow = true; h.raycast = () => {}; B[3].add(h); }
  return { m, B };
}

// lugar do bicho num instante: anda de um ponto a outro e descansa. Determinístico pelo id e pela hora
export function passeio(p, A, tab) {
  const T = 13000 + (hash(p.id) % 9000); // só destinos em que dá tempo de chegar: senão o bicho saltaria no fim
  const agua = tab.agua || {}, dentro = casasInternas(tab), base = { cols: tab.cols, rows: tab.rows, preset: tab.preset, muros: tab.muros, agua: tab.agua, pecas: tab.pecas, aguaAndar: tab.aguaAndar, relevo: tab.relevo, tokens: [] }, de = { x: p.x, z: p.z };
  const l = [de, ...alcance(base, { ...de, id: '' }, A.raio).filter((c) => !agua[c.x + ',' + c.z] && !dentro.has(c.x + ',' + c.z)).sort((a, b) => a.x - b.x || a.z - b.z)].filter((c, i) => { if (!i) return true; const r = caminho(base, c, de); return r && r.length * 1.42 < (T / 1000) * A.passo * 0.46; }), memo = new Map();
  const ponto = (n) => l[hash(p.id + ':' + n) % l.length];
  const trecho = (n) => { if (!memo.has(n)) { if (memo.size > 6) memo.clear(); const a = ponto(n), b = ponto(n + 1); memo.set(n, [a, ...(a === b ? [] : caminho(base, a, b) || [])]); } return memo.get(n); };
  return (ms) => {
    const n = Math.floor(ms / T), t = (ms - n * T) / 1000, r = trecho(n), v = A.passo, fim = r.length - 1;
    let s = t * v; for (let i = 0; i < fim; i++) { const a = r[i], b = r[i + 1], d = Math.hypot(b.x - a.x, b.z - a.z); if (s < d) { const k = s / d; return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, dir: Math.atan2(b.x - a.x, b.z - a.z), anda: 1, n }; } s -= d; }
    const u = r[fim], q = r[fim - 1]; return { x: u.x, z: u.z, dir: q ? Math.atan2(u.x - q.x, u.z - q.z) : null, anda: 0, n, para: s / v };
  };
}

// esculpir um bicho leva uma fração de segundo: faz um por vez, quando a página está livre, para não atrasar a abertura do mapa
const fila = []; let andando = false;
const pedir = (k, v, ok) => { if (corpos[k + v]) { ok(); return () => {}; } const it = { k, v, ok }; fila.push(it); if (!andando) { andando = true; const vez = () => { const x = fila.shift(); if (!x) { andando = false; return; } corpo(x.k, x.v); x.ok(); ocioso(vez); }; ocioso(vez); } return () => { const i = fila.indexOf(it); if (i >= 0) fila.splice(i, 1); }; };
const ocioso = (f) => (window.requestIdleCallback ? window.requestIdleCallback(f, { timeout: 1500 }) : setTimeout(f, 120));
export function Animal(props) {
  const { p } = props, v = p.pelo !== undefined ? p.pelo % ANIMAIS[p.k].pelos.length : hash(p.id) % ANIMAIS[p.k].pelos.length, [pronto, setPronto] = useState('');
  useEffect(() => pedir(p.k, v, () => setPronto(p.k + v)), [p.k, v]);
  return pronto === p.k + v ? <Vivo {...props} /> : null;
}
function Vivo({ p, tab, H, parado }) {
  const A = ANIMAIS[p.k], v = p.pelo !== undefined ? p.pelo % A.pelos.length : hash(p.id) % A.pelos.length, g = useRef(), est = useRef({ fase: 0, anda: 0, baixo: 0, t: hash(p.id) % 100 });
  const { m, B } = useMemo(() => montar(p.k, v), [p.k, v]);
  useEffect(() => () => { m.skeleton.dispose(); }, [m]);
  const fixo = parado || p.quieto, rota = useMemo(() => (fixo ? null : passeio(p, A, tab)), [p.id, p.x, p.z, p.k, fixo, tab.muros, tab.agua, tab.pecas, tab.relevo, tab.cols, tab.rows]); // eslint-disable-line react-hooks/exhaustive-deps
  const rep = useMemo(() => B.map((b) => b.position.clone()), [B]);
  useFrame(({ camera }, dt) => {
    const r = g.current; if (!r) return; dt = Math.min(dt, 0.05); const e = est.current, s = p.s || 1;
    const q = rota ? rota(Date.now()) : { x: p.x, z: p.z, dir: null, anda: 0, n: Math.floor(Date.now() / 15000), para: 3 }, [wx, wz] = celulaParaMundo(q.x, q.z, tab.cols, tab.rows);
    const pula = !e.pronto || Math.hypot(wx - r.position.x, wz - r.position.z) > 2.5; if (pula) { r.position.x = wx; r.position.z = wz; } else { const k = Math.min(1, dt * 7); r.position.x += (wx - r.position.x) * k; r.position.z += (wz - r.position.z) * k; }
    const dir = q.dir === null ? p.r || 0 : q.dir; if (pula) r.rotation.y = dir; else { let d = dir - r.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); r.rotation.y += d * Math.min(1, dt * 4.5); } e.pronto = 1;
    const c = Math.cos(r.rotation.y), n = Math.sin(r.rotation.y), L = A.altura * 0.5 * s, hf = H.em(r.position.x + n * L, r.position.z + c * L), ht = H.em(r.position.x - n * L, r.position.z - c * L); r.position.y = (hf + ht) / 2; r.rotation.x = -Math.atan2(hf - ht, 2 * L) * 0.85;
    if (camera.position.distanceToSquared(r.position) > 4900) { r.visible = A.altura > 0.6; return; } r.visible = true; // de longe não gasta animando
    e.t += dt; e.anda += (q.anda - e.anda) * Math.min(1, dt * 5); const a = e.anda, t = e.t; e.fase += dt * (A.passo / A.altura) * 9.5 * (0.2 + a) / s;
    // pasto, farejada ou olhar em volta enquanto descansa
    const h = hash(p.id + 'b' + q.n) % 100, querBaixo = !q.anda && q.para > 1.2 && (A.pasta ? h < 72 : A.abana ? h < 35 : h < 20) ? 1 : 0; e.baixo += (querBaixo - e.baixo) * Math.min(1, dt * 1.5); const b = e.baixo, resp = Math.sin(t * (A.altura > 0.6 ? 1.5 : 2.6) * RITMO.respira + (h % 7)), f = e.fase;
    B[0].position.y = rep[0].y + Math.abs(Math.sin(f)) * 0.012 * a * A.altura; B[0].scale.set(1 + resp * 0.011, 1 + resp * 0.009, 1); B[0].rotation.z = Math.sin(f) * 0.018 * a;
    // cada pata com seu tempo (diagonal), dobrando só quando vem para a frente
    [[4, 0], [6, Math.PI], [8, Math.PI], [10, 0]].forEach(([o, d]) => { const w = Math.sin(f + d), up = Math.max(0, Math.cos(f + d)), tr = o > 7; B[o].rotation.x = -w * (tr ? 0.42 : 0.45) * a + (tr ? -1 : 1) * 0.01 * Math.sin(t * 0.4 + o); B[o + 1].rotation.x = (tr ? 0.75 : 0.8) * up * a * (tr ? 0.8 : 1); });
    const vira = Math.sin(t * 0.37 + h) * Math.sin(t * 0.23) * (1 - a) * (1 - b * 0.7), mast = b > 0.7 ? Math.sin(t * 5.5) * 0.04 : 0;
    B[1].rotation.x = b * (p.k === 'cavalo' ? 1.32 : A.altura > 0.6 ? 0.95 : 0.75) + Math.sin(f * 2) * 0.035 * a + resp * 0.008; B[1].rotation.y = vira * 0.45; B[2].rotation.x = b * (A.altura > 0.6 ? 0.12 : 0.1) + mast; B[2].rotation.y = vira * 0.4; B[2].rotation.z = Math.sin(t * 0.9 + h) * 0.03;
    B[3].rotation.z = A.abana ? Math.sin(t * 11) * 0.5 * (0.35 + 0.65 * Math.max(0, Math.sin(t * 0.5 + h))) : Math.sin(t * 1.7) * 0.16 + Math.max(0, Math.sin(t * 0.8 + h)) * Math.sin(t * 6) * 0.22; B[3].rotation.y = A.abana ? B[3].rotation.z : A.gato ? Math.sin(t * 1.1) * 0.4 : 0; B[3].rotation.x = A.gato ? Math.sin(t * 0.8) * 0.16 : a * 0.12;
  });
  return <group ref={g} rotation={[0, p.r || 0, 0, 'YXZ']} scale={p.s || 1}><primitive object={m} /></group>;
}
