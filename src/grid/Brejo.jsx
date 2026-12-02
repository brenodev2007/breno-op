import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { comVento } from './vento.js';
import { foto } from './Kit.jsx';
import { sorteio } from './mapas.js';
import { tubo } from './Pantano.jsx';

// Árvores do Brejo Sem Fundo: só água e madeira velha. Todas dividem três materiais (casca, folhagem e barba-de-velho),
// e a cor de cada ponto da casca (base molhada, musgo, madeira seca) vai na própria forma.

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const memo = {};
const uma = (k, f) => (memo[k] = memo[k] || f());
const liga = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const matCasca = () => uma('mc', () => comVento(new THREE.MeshStandardMaterial({ map: foto('casca', 'c', 1, 1), normalMap: foto('casca', 'n', 1, 1), normalScale: new THREE.Vector2(1.7, 1.7), roughness: 0.94, vertexColors: true }), { alt: 9, amp: 0.011 }));

// ---------- barba-de-velho: fios compridos pendurados nos galhos ----------
const matBarba = () => uma('mb', () => {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d'), r = sorteio(33);
  for (let i = 0; i < 95; i++) { let x = 14 + r() * 100, y = Math.pow(Math.abs(x - 64) / 56, 1.6) * 50 + r() * 12; const fim = (0.25 + r() * 0.75) * 250 * (1 - Math.abs(x - 64) / 80), k = 92 + r() * 70; g.strokeStyle = `rgb(${k},${k * 1.04},${k * 0.8})`; g.lineWidth = 0.5 + r() * 0.9; g.beginPath(); g.moveTo(x, y); while (y < fim) { y += 7; x += (r() - 0.5) * 5 + (64 - x) * 0.012; g.lineTo(x, y); } g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return comVento(new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 1, color: '#a3a98d' }), { alt: 7, amp: 0.018 });
});
function barbas(pontos, r, tam) {
  const gs = pontos.map((p) => { const h = tam * (0.35 + r() * r() * 1.5), w = 0.16 + r() * 0.3; return new THREE.PlaneGeometry(w, h).translate(0, -h / 2 + 0.03, 0).rotateY(r() * 3.14).translate(p.x, p.y, p.z); });
  const m = mergeGeometries(gs), n = m.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, n.getX(i) * 0.5, 0.85, n.getZ(i) * 0.5); return m; // luz vinda de cima, como num tufo
}

// ---------- folhagem rala: ramos fotografados, virados para fora e um pouco caídos ----------
const matFolha = () => uma('mf', () => { const t = new THREE.TextureLoader().load(import.meta.env.BASE_URL + 'texturas/ramo.webp'); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return comVento(new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.34, side: THREE.DoubleSide, roughness: 0.95, color: '#93976b' }), { alt: 9, amp: 0.016 }); });
function folhas(pontas, r, tam) {
  const gs = pontas.map(([p, d]) => { const s = tam * (0.55 + r() * 0.75), g = new THREE.PlaneGeometry(s, s * 0.46).translate(-s / 2, 0, 0).rotateX(-Math.PI / 2 + (r() - 0.5) * 1.6).rotateZ(0.15 + r() * 0.5).rotateY(Math.PI - Math.atan2(d.z, d.x) + (r() - 0.5) * 1.3); return g.translate(p.x, p.y, p.z); });
  const m = mergeGeometries(gs), n = m.attributes.normal, q = m.attributes.position; for (let i = 0; i < n.count; i++) { const a = V(q.getX(i) * 0.25, 0.8, q.getZ(i) * 0.25).normalize(); n.setXYZ(i, a.x, a.y, a.z); } return m;
}

// tronco com raízes em gomos. raio(t) afina até a ponta; "gomos" abrem a base; nós e torções quebram a regularidade
function tronco(eixo, alt, raio, { gomos = 5, abre = 1.4, sobe = 0.9, n = 26, m = 26, ponta = 0.18, sem = 1, lasca = 0 }) {
  const P = [], U = [], I = [], voltas = Math.max(2, Math.round(raio * 7));
  for (let j = 0; j <= m; j++) {
    const t = Math.pow(j / m, 1.45), e = eixo(t), y = e.y, base = Math.exp(-Math.max(0, y + 0.25) / sobe);
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * 6.2832, b = a + t * 1.3 + sem, g = Math.pow(Math.abs(Math.cos(b * gomos * 0.5 + Math.sin(a * 2 + sem) * 0.5)), 1.6);
      const no = Math.sin(a * 3 + y * 1.9 + sem) * 0.045 + Math.sin(a * 5 - y * 3.3 + sem * 2) * 0.03 + Math.sin(a * 2 + y * 0.8) * 0.06;
      const q = raio * ((1 - t) * (1 - ponta) + ponta) * (1 + no) + raio * base * abre * (0.28 + 0.9 * g);
      P.push(e.x + Math.cos(a) * q, y + (lasca && j > m - 4 ? lasca * ((j - m + 4) / 4) * (Math.abs(Math.sin(a * 3.5 + sem) * Math.sin(a * 1.5)) - 0.45) : 0), e.z + Math.sin(a) * q); U.push((i / n) * voltas, (y / (raio * 6.28)) * voltas * 0.62);
    }
  }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; I.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
  const N = g.attributes.normal; for (let j = 0; j <= m; j++) { const a = j * (n + 1), b = a + n, x = V(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, x.x, x.y, x.z); N.setXYZ(b, x.x, x.y, x.z); } // sem emenda
  return g;
}
// galho: sai grosso, sobe, pesa e cai na ponta; se divide em galhos cada vez mais finos
function galho(A, o, d, comp, e, n, queda = 0.16) {
  const { gs, pend, pont, r } = A, l = [o.clone()], dir = d.clone(); let p = o.clone(); const passos = n > 1 ? 7 : n ? 5 : 3, filhos = [];
  for (let i = 0; i < passos; i++) {
    dir.add(V((r() - 0.5) * 0.62, (r() - 0.42) * 0.46 - queda * (i / passos), (r() - 0.5) * 0.62)).normalize();
    p = p.clone().addScaledVector(dir, comp / passos); l.push(p);
    if (n && i > 0) filhos.push([p, dir.clone().add(V((r() - 0.5) * 1.9, (r() - 0.4) * 0.8, (r() - 0.5) * 1.9)).normalize(), i / passos]);
    if (n && i > 1 && r() < A.musgo) pend.push(p.clone());
    if (n < 2 && i >= passos - 2) pont.push([p, dir.clone()]);
  }
  gs.push(tubo(l, e, n ? e * 0.22 : 0.005, passos * (n > 1 ? 3 : n ? 2 : 1), n > 1 ? 9 : n ? 5 : 3, n > 1 ? 0.07 : 0));
  filhos.forEach(([q, k, t]) => galho(A, q, k, comp * (0.62 - t * 0.28) * (0.75 + r() * 0.5), e * (0.5 - t * 0.2), n - 1, queda * 1.2));
}
// raiz que sai do pé, serpenteia e mergulha
const raiz = (A, a, q, y, e, comp) => { const c = Math.cos(a), s = Math.sin(a), k = (A.r() - 0.5) * 0.7; A.gs.push(tubo([V(c * q * 0.25, y, s * q * 0.25), V(c * q, y * 0.5, s * q), V(Math.cos(a + k * 0.5) * (q + comp * 0.5), 0.1 + A.r() * 0.12, Math.sin(a + k * 0.5) * (q + comp * 0.5)), V(Math.cos(a + k) * (q + comp), -0.45, Math.sin(a + k) * (q + comp))], e, e * 0.3, 12, 7, 0.1)); };

// junta tudo e pinta a casca: escura e encharcada embaixo, musgo onde apanha umidade, seca no alto
function feita(k, f, { musgo = 0.3, barba = 1.4, folha = 0, verde = 1, seca = [0.5, 0.49, 0.43] } = {}) {
  return uma('f' + k, () => {
    let sem = 7; for (const c of k) sem = (sem * 31 + c.charCodeAt(0)) % 9973;
    const A = { gs: [], pend: [], pont: [], r: sorteio(sem), musgo }; f(A);
    const g = mergeGeometries(A.gs), p = g.attributes.position, n = g.attributes.normal, C = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), m = Math.sin(x * 3.1 + y * 1.7) * Math.sin(z * 2.7 - y * 1.1) * 0.5 + Math.sin(x * 9 + z * 8 + y * 6) * 0.2;
      const q = verde * liga(0.05, 0.8, n.getY(i) * 0.55 + n.getZ(i) * 0.22 + m * 0.7 + liga(3.2, 0.3, y) * 0.45), w = liga(0.75, 0.05, y + m * 0.3);
      const c = [seca[0] + (0.27 - seca[0]) * q, seca[1] + (0.33 - seca[1]) * q, seca[2] + (0.13 - seca[2]) * q]; for (let j = 0; j < 3; j++) C[i * 3 + j] = c[j] * (1 - 0.68 * w) * (0.9 + m * 0.22);
    }
    g.setAttribute('color', new THREE.BufferAttribute(C, 3));
    return { pau: g, barba: barba && A.pend.length ? barbas(A.pend, A.r, barba) : null, folha: folha && A.pont.length ? folhas(A.pont.filter(() => A.r() < folha), A.r, 1) : null };
  });
}
const Arvore = ({ g }) => <><mesh geometry={g.pau} material={matCasca()} castShadow receiveShadow />{g.barba && <mesh geometry={g.barba} material={matBarba()} />}{g.folha && <mesh geometry={g.folha} material={matFolha()} castShadow />}</>;

// cipreste do brejo: base em gomos, fuste alto, copa rala no topo
const cipreste = (k, alt, raio, torto, opc) => feita(k, (A) => {
  const eixo = (t) => V(Math.sin(t * 2.4 + alt) * torto - Math.sin(alt) * torto, alt * t - 0.55, (Math.cos(t * 1.8) - 1) * torto * 0.7), { r } = A;
  A.gs.push(tronco(eixo, alt, raio, { gomos: 9, abre: 1.9, sobe: 0.75, n: 30, m: 24, ponta: 0.12, sem: alt }));
  for (let i = 0; i < 13; i++) { const t = 0.42 + i * 0.043, a = i * 2.4 + r() * 0.8; galho(A, eixo(t), V(Math.cos(a), 0.15 + r() * 0.35, Math.sin(a)).normalize(), (1 - t) * 3.1 + 0.6, raio * (1.02 - t) * 0.5, 1); }
}, opc);
// mangue: o tronco fica no ar, apoiado num emaranhado de raízes arqueadas
const mangue = () => feita('mangue', (A) => {
  const { r, gs } = A;
  for (let i = 0; i < 15; i++) { const a = i * 2.4 + r() * 0.5, q = 0.8 + r() * 1.25, y = 1 + r() * 0.75, b = a + (r() - 0.5) * 0.8; gs.push(tubo([V(Math.cos(b) * q, -0.6, Math.sin(b) * q), V(Math.cos(b) * q * 0.9, 0.45, Math.sin(b) * q * 0.9), V(Math.cos(a) * q * 0.5, y * 0.95, Math.sin(a) * q * 0.5), V(Math.cos(a) * 0.08, y + 0.4, Math.sin(a) * 0.08)], 0.028 + r() * 0.022, 0.085, 14, 6, 0.08)); }
  const topo = [V(0, 1.15, 0), V(0.12, 1.9, -0.08), V(-0.1, 2.7, 0.1), V(0.08, 3.4, 0)]; gs.push(tubo(topo, 0.2, 0.11, 20, 10, 0.08));
  for (let i = 0; i < 8; i++) { const a = i * 2.4 + r(); galho(A, topo[1 + (i % 3)], V(Math.cos(a), 0.3 + r() * 0.5, Math.sin(a)).normalize(), 1.5 + r() * 0.7, 0.085, i % 2 ? 1 : 2); }
}, { folha: 0.5, musgo: 0.2, barba: 1 });
// gigante: carvalho do brejo, tronco enorme e galhos pesados que quase tocam a água
const gigante = () => feita('gigante', (A) => {
  const { r } = A, eixo = (t) => V(Math.sin(t * 2.1) * 0.35, t * 4.1 - 0.55, Math.cos(t * 2.6) * 0.2 - 0.2); A.gs.push(tronco(eixo, 4.1, 0.52, { gomos: 7, abre: 1.25, sobe: 0.8, n: 40, m: 32, ponta: 0.5, sem: 3 }));
  for (let i = 0; i < 8; i++) raiz(A, i * 0.785 + r() * 0.4, 0.75, 0.62, 0.17, 0.9 + r() * 0.8);
  for (let i = 0; i < 9; i++) { const a = i * 2.4 + r() * 0.5, t = 0.52 + i * 0.053; galho(A, eixo(t), V(Math.cos(a), 0.45 + r() * 0.5, Math.sin(a)).normalize(), 3.1 - t * 0.9, 0.23 - i * 0.008, 2, 0.24); }
}, { barba: 1.5, musgo: 0.38, folha: 0.3 });
// figueira: raízes desceram dos galhos até a água e viraram troncos
const figueira = () => feita('figueira', (A) => {
  const { r, gs } = A, eixo = (t) => V(Math.sin(t * 2.6) * 0.2, t * 3.8 - 0.55, Math.cos(t * 2) * 0.2 - 0.2);
  gs.push(tronco(eixo, 3.8, 0.42, { gomos: 6, abre: 1, sobe: 1, n: 34, m: 26, ponta: 0.5, sem: 8 }));
  for (let i = 0; i < 11; i++) { const a = i * 2.4 + r() * 0.4, q = 0.3 + r() * 0.16; gs.push(tubo(Array.from({ length: 7 }, (_, j) => { const t = j / 6, b = a + t * 1.6 + Math.sin(j * 2 + i) * 0.16; return V(Math.cos(b) * (q + (1 - t) ** 3 * 0.65), t * 3.5 - 0.5, Math.sin(b) * (q + (1 - t) ** 3 * 0.65)); }), 0.055 + r() * 0.07, 0.05, 20, 7, 0.1)); }
  for (let i = 0; i < 8; i++) {
    const a = i * 2.4 + r() * 0.4, d = V(Math.cos(a), 0.35 + r() * 0.35, Math.sin(a)).normalize(), o = eixo(0.68 + i * 0.037), q = 1.2 + r() * 0.8; galho(A, o, d, 2.7, 0.17, 2, 0.2);
    if (i % 2 === 0) { const x = Math.cos(a) * q, z = Math.sin(a) * q, y = o.y + 0.35; gs.push(tubo([V(x * 0.75, y, z * 0.75), V(x, y - 0.5, z), V(x + (r() - 0.5) * 0.25, y * 0.5, z + (r() - 0.5) * 0.25), V(x + (r() - 0.5) * 0.4, -0.5, z + (r() - 0.5) * 0.4)], 0.03, 0.07, 14, 6, 0.1)); }
  }
}, { barba: 1.2, musgo: 0.3, folha: 0.42 });
// árvore de cipós: cordas de cipó e barba comprida pendendo dos galhos até a água
const cipos = () => feita('cipos', (A) => {
  const { r, gs } = A, eixo = (t) => V(Math.sin(t * 2.2) * 0.5, t * 4.4 - 0.55, (Math.cos(t * 1.9) - 1) * 0.3); gs.push(tronco(eixo, 4.4, 0.34, { gomos: 5, abre: 1.4, sobe: 0.8, ponta: 0.38, sem: 5 }));
  for (let i = 0; i < 6; i++) raiz(A, i * 1.05 + r() * 0.5, 0.5, 0.5, 0.11, 0.7 + r() * 0.6);
  for (let i = 0; i < 8; i++) { const a = i * 2.4 + r() * 0.5; galho(A, eixo(0.6 + i * 0.05), V(Math.cos(a), 0.35 + r() * 0.4, Math.sin(a)).normalize(), 2.5, 0.15, 2, 0.2); }
  for (let i = 0; i < 11; i++) { const a = i * 2.4, q = 0.7 + r() * 1.1, x = Math.cos(a) * q, z = Math.sin(a) * q, y = 3.4 + r() * 0.5, f = r() < 0.4 ? -0.3 : 0.6 + r() * 1.4, b = a + 0.5 + r() * 0.5; gs.push(tubo([V(x * 0.6, y + 0.1, z * 0.6), V(x, y - 0.35, z), V((x + Math.cos(b) * q) * 0.5, (y + f) * 0.5 - 0.2, (z + Math.sin(b) * q) * 0.5), V(Math.cos(b) * q, f, Math.sin(b) * q)], 0.016, 0.009, 14, 4, 0.12)); }
}, { barba: 2.3, musgo: 0.6, folha: 0.16 });
// tronco partido: o que sobrou de uma árvore enorme
const partida = () => feita('partida', (A) => {
  const eixo = (t) => V(Math.sin(t * 2) * 0.2, t * 2.9 - 0.55, t * 0.14); A.gs.push(tronco(eixo, 2.9, 0.4, { gomos: 6, abre: 1.1, sobe: 0.7, n: 36, m: 26, ponta: 0.66, sem: 9, lasca: 1.5 }), tronco((t) => eixo(1 - t * 0.5), -1.4, 0.25, { gomos: 4, abre: 0, n: 16, m: 5, ponta: 0.2, sem: 2 }));
  for (let i = 0; i < 7; i++) raiz(A, i * 0.9 + A.r() * 0.4, 0.55, 0.5, 0.13, 0.7 + A.r() * 0.6);
  galho(A, eixo(0.6), V(0.8, 0.5, 0.3).normalize(), 1.1, 0.1, 1);
}, { barba: 0.8, verde: 1.15 });
// joelhos: raízes que furam a água procurando ar
const joelhos = () => feita('joelhos', (A) => { const { r, gs } = A; for (let i = 0; i < 12; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 0.85, x = Math.cos(a) * d, z = Math.sin(a) * d, h = 0.14 + r() * r() * 0.85, e = 0.06 + h * 0.1; gs.push(tubo([V(x, -0.4, z), V(x + (r() - 0.5) * 0.08, h * 0.45, z + (r() - 0.5) * 0.08), V(x + (r() - 0.5) * 0.14, h, z + (r() - 0.5) * 0.14)], e, e * 0.45, 7, 8, 0.14), new THREE.SphereGeometry(e * 0.47, 8, 6).translate(x, h - 0.01, z)); } });

const Gigante = () => <Arvore g={gigante()} />, Figueira = () => <Arvore g={figueira()} />;
export const BREJO = {
  cipreste: () => <Arvore g={cipreste('cipreste', 9, 0.3, 0.16, { folha: 0.75, barba: 1.5, musgo: 0.5 })} />,
  cipreste_torto: () => <Arvore g={cipreste('cipreste_t', 6.8, 0.26, 0.7, { folha: 0.1, barba: 1.7, musgo: 0.75, seca: [0.56, 0.55, 0.5] })} />,
  mangue: () => <Arvore g={mangue()} />,
  arvore_partida: () => <Arvore g={partida()} />,
  joelhos_raiz: () => <Arvore g={joelhos()} />,
  arvore_gigante: Gigante, arvore_figueira: Figueira,
  arvore_cipos: () => <Arvore g={cipos()} />,
};
