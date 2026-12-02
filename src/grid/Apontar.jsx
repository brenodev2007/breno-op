import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { acertar } from './relevo.js';
import { CATALOGO } from './catalogo.js';
import { ESCALA_M, centroDaPeca } from './construcao.js';
import { celulaParaMundo } from './Boneco.jsx';

// altura aproximada do que é gerado no app (no catálogo, a altura dessas peças é só a da caixa de clique)
const ALTO = { casas: 3.2, vegetacao: 1.6, iluminacao: 1.5, estruturas: 1.3, rochas: 1.2, moveis: 0.8, objetos: 0.8, animais: 1 };
// Onde o raio toca: um boneco, um elemento do cenário ou o chão (o que estiver mais perto).
export function alvoDoRaio(tab, H, chao, o, d) {
  const solo = acertar(H, o, d); let t = solo === null ? Infinity : solo, topo = null;
  const caixa = (x, y, z, w, h, p, r) => {
    const c = Math.cos(r), s = Math.sin(r), ox = o.x - x, oz = o.z - z, O = [ox * c - oz * s, o.y - y, ox * s + oz * c], D = [d.x * c - d.z * s, d.y, d.x * s + d.z * c], min = [-w / 2, 0, -p / 2], max = [w / 2, h, p / 2];
    let a = 0, b = t;
    for (let i = 0; i < 3; i++) { if (Math.abs(D[i]) < 1e-6) { if (O[i] < min[i] || O[i] > max[i]) return; continue; } let u = (min[i] - O[i]) / D[i], v = (max[i] - O[i]) / D[i]; if (u > v) [u, v] = [v, u]; a = Math.max(a, u); b = Math.min(b, v); if (a > b) return; }
    if (a > 0.3 && a < t) { t = a; topo = y + h; }
  };
  (tab.pecas || []).forEach((p) => {
    const c = CATALOGO[p.k]; if (!c || c.tipo === 'efeitos' || c.ponte) return;
    const [x, z] = celulaParaMundo(...centroDaPeca(p), tab.cols, tab.rows), s = (p.s || 1) * ESCALA_M, copa = c.tipo === 'vegetacao' && c.ger, w = Math.max(0.35, copa ? 0.8 : c.w * s), h = Math.max(0.25, c.ger ? (ALTO[c.tipo] || 1) * (p.s || 1) : c.h * s), pr = Math.max(0.35, copa ? 0.8 : c.d * s);
    caixa(x, H.em(x, z) + (p.y || 0) - (c.alto && c.y < -0.3 ? h : 0), z, w, h, pr, p.r || 0);
  });
  tab.tokens.forEach((k) => { const [x, z] = celulaParaMundo(k.x, k.z, tab.cols, tab.rows); caixa(x, chao(x, z), z, 0.6, 1.4 * (k.altura || 1), 0.6, 0); });
  if (!Number.isFinite(t)) return null;
  // em cima de algo, a seta pousa no topo dele: assim não fica escondida dentro do objeto
  return { x: +(o.x + d.x * t).toFixed(2), y: +Math.min(topo === null ? Infinity : topo, o.y + d.y * t).toFixed(2), z: +(o.z + d.z * t).toFixed(2) };
}

// Com a ferramenta ligada, clicar (ou segurar e arrastar) manda a seta para todos
// cor fixa de cada pessoa (a mesma em todas as telas)
const CORES = ['#ff7a59', '#4fc3f7', '#ffd54f', '#81c784', '#ba68c8', '#f06292', '#4db6ac', '#ffb74d', '#9fa8ff', '#e57373'];
export function corDe(id = '') { let h = 0; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0; return CORES[h % CORES.length]; }

export function Apontador({ ativo, onApontar, H, tab, chao }) {
  const { camera, gl } = useThree();
  const v = useRef(null); v.current = { onApontar, H, tab, chao };
  useEffect(() => {
    if (!ativo) return undefined;
    const el = gl.domElement, ray = new THREE.Raycaster(), m = new THREE.Vector2(); let preso = false, ult = 0, pos = null, atraso = null;
    const manda = () => { atraso = null; ult = Date.now(); const r = el.getBoundingClientRect(), q = v.current; m.set(((pos[0] - r.left) / r.width) * 2 - 1, -((pos[1] - r.top) / r.height) * 2 + 1); ray.setFromCamera(m, camera); const a = alvoDoRaio(q.tab, q.H, q.chao, ray.ray.origin, ray.ray.direction); if (a && q.onApontar) q.onApontar(a); };
    const baixa = (e) => { if (e.button !== 0) return; preso = true; pos = [e.clientX, e.clientY]; manda(); };
    const move = (e) => { if (!preso) return; pos = [e.clientX, e.clientY]; if (!atraso) atraso = setTimeout(manda, Math.max(0, 110 - (Date.now() - ult))); };
    const solta = () => { preso = false; };
    el.addEventListener('pointerdown', baixa); window.addEventListener('pointermove', move); window.addEventListener('pointerup', solta);
    return () => { clearTimeout(atraso); el.removeEventListener('pointerdown', baixa); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', solta); };
  }, [ativo, camera, gl]);
  return null;
}

const haste = new THREE.CylinderGeometry(0.045, 0.06, 0.55, 12), ponta = new THREE.ConeGeometry(0.17, 0.36, 18), onda = new THREE.RingGeometry(0.86, 1, 48);
function Seta({ s, limpo }) {
  const g = useRef(), gira = useRef(), anel = useRef(), alvo = useMemo(() => new THREE.Vector3(s.x, s.y, s.z), []); // eslint-disable-line react-hooks/exhaustive-deps
  const cor = s.cor || '#d9b46a';
  const m = useMemo(() => ({ cheio: new THREE.MeshBasicMaterial({ color: cor, transparent: true, toneMapped: false }), tras: new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: 0.28, depthTest: false, depthWrite: false, toneMapped: false }), onda: new THREE.MeshBasicMaterial({ color: cor, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }) }), [cor]);
  useEffect(() => () => Object.values(m).forEach((x) => x.dispose()), [m]);
  useFrame(({ clock, camera }, dt) => {
    if (!g.current) return; const t = clock.elapsedTime;
    alvo.set(s.x, s.y, s.z); g.current.position.lerp(alvo, Math.min(1, dt * 16));
    // de longe a seta cresce, para todos verem
    g.current.scale.setScalar(Math.max(1, Math.min(4, camera.position.distanceTo(g.current.position) / 11)));
    gira.current.position.y = 0.06 + Math.abs(Math.sin(t * 3.4)) * 0.22; gira.current.rotation.y = t * 1.6;
    const k = (t * 0.9) % 1, some = Math.min(1, Math.max(0, (7000 - (Date.now() - s.em)) / 900));
    anel.current.scale.setScalar(0.15 + k * 0.6); m.onda.opacity = (1 - k) * 0.9 * some; m.cheio.opacity = some; m.tras.opacity = 0.28 * some;
  });
  return (
    <group ref={g} position={[s.x, s.y, s.z]}>
      <group ref={gira}>{[m.tras, m.cheio].map((x, i) => <group key={i} renderOrder={20 + i}><mesh geometry={ponta} material={x} position={[0, 0.18, 0]} rotation={[Math.PI, 0, 0]} raycast={() => null} /><mesh geometry={haste} material={x} position={[0, 0.62, 0]} raycast={() => null} /></group>)}</group>
      <mesh ref={anel} geometry={onda} material={m.onda} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.04, 0]} raycast={() => null} />
      {!limpo && <Html position={[0, 1.3, 0]} center zIndexRange={[26, 0]} style={{ pointerEvents: 'none' }}><div className="g-seta" style={{ '--cor': cor }}>{s.nome}</div></Html>}
    </group>
  );
}
export function Setas({ lista, limpo }) { return lista.map((s) => <Seta key={s.id} s={s} limpo={limpo} />); }
