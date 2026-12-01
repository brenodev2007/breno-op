import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { somPasso } from './somAmbiente.js';
import { casasInternas } from './construcao.js';

// Movimento com peso: cada passo dos bonecos levanta poeira, espirra água, deixa pegada
// que some aos poucos e, no boneco que a câmera segue, dá um leve tranco na câmera.
const passos = []; // fila de passos ainda não desenhados
export function emitirPasso(p) { if (passos.length < 64) passos.push(p); }

const MAX_PEG = 260, MAX_PART = 420, VIDA_PEG = 14;
const NATURAL = /terra|folhas|grama|mata|lama|cascalho|neve|areia|penedo|rocha/;
// tipo do chão onde o pé caiu
function tipoChao(tab, H, cols, rows, x, z) {
  if (H.leito && H.leito(x, z) > 0.15) return 'agua';
  const k = Math.floor(x + cols / 2) + ',' + Math.floor(z + rows / 2);
  const piso = (tab.pisos || {})[k] || (tab.preset ? 'interior' : tab.piso || 'folhas');
  if (tab.clima === 'nevando' || piso === 'neve') return 'neve';
  if (piso === 'lama' || tab.ambiente === 'pantano' || (tab.clima === 'chuvoso' || tab.clima === 'tempestade' || tab.clima === 'sangue') && NATURAL.test(piso)) return 'lama';
  if (NATURAL.test(piso)) return 'terra';
  return 'duro'; // madeira, pedra, piso de casa: só o som (sem poeira nem marca)
}
const ESTILO = {
  terra: { cor: '#a08a6a', n: 7, sobe: 0.9, tam: 0.16, peg: '#3b3024', pegOp: 0.28 },
  lama: { cor: '#4a3c2a', n: 5, sobe: 1.4, tam: 0.07, peg: '#1d160e', pegOp: 0.5 },
  neve: { cor: '#f4f8ff', n: 8, sobe: 1.1, tam: 0.07, peg: '#9fb0c4', pegOp: 0.45 },
  agua: { cor: '#cfe6f2', n: 12, sobe: 2.4, tam: 0.06, peg: null },
  duro: null
};

export function Rastros({ tab, H, cols, rows, chao, leve }) {
  const { camera } = useThree();
  // pegadas: elipses no chão desenhadas em lote
  const pegGeo = useMemo(() => { const g = new THREE.CircleGeometry(0.5, 12); g.scale(0.11, 0.2, 1); g.rotateX(-Math.PI / 2); return g; }, []);
  const pegMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), []);
  const pegRef = useRef(), peg = useRef([]); // { x, y, z, r, nasc, cor, op }
  // partículas: poeira, respingos, flocos
  const part = useMemo(() => {
    const g = new THREE.BufferGeometry(), pos = new Float32Array(MAX_PART * 3), cor = new Float32Array(MAX_PART * 3), tam = new Float32Array(MAX_PART);
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(cor, 3)); g.setAttribute('tam', new THREE.BufferAttribute(tam, 1));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexColors: true,
      vertexShader: 'attribute float tam; varying vec3 vC; varying float vA; void main(){ vC = color; vA = clamp(tam*6.,0.,1.); vec4 mv = modelViewMatrix*vec4(position,1.); gl_PointSize = tam*420./-mv.z; gl_Position = projectionMatrix*mv; }',
      fragmentShader: 'varying vec3 vC; varying float vA; void main(){ float d = length(gl_PointCoord-.5); if(d>.5) discard; gl_FragColor = vec4(vC, (1.-d*2.)*.75*vA); }' });
    return { g, m, pos, cor, tam, v: Array.from({ length: MAX_PART }, () => ({ vida: 0, vx: 0, vy: 0, vz: 0, t0: 0 })), prox: 0 };
  }, []);
  useEffect(() => () => { pegGeo.dispose(); pegMat.dispose(); part.g.dispose(); part.m.dispose(); }, [pegGeo, pegMat, part]);
  const tranco = useRef(0), aux = useMemo(() => ({ o: new THREE.Object3D(), c: new THREE.Color(), d: new THREE.Vector3() }), []);

  useFrame((st, dt) => {
    dt = Math.min(dt, 0.05);
    const agora = st.clock.elapsedTime;
    // novos passos
    while (passos.length) {
      const p = passos.shift(), tipo = tipoChao(tab, H, cols, rows, p.x, p.z), e = ESTILO[tipo];
      if (p.seguido) tranco.current = Math.min(1, tranco.current + (p.corrida ? 0.55 : 0.25));
      // som do passo, conforme o chão e a distância da câmera
      { const k = Math.floor(p.x + cols / 2) + ',' + Math.floor(p.z + rows / 2), piso = casasInternas(tab).has(k) ? 'madeira' : (tab.pisos || {})[k] || tab.piso || ''; aux.d.set(p.x, chao(p.x, p.z) + 1, p.z); const dist = st.camera.position.distanceTo(aux.d); aux.d.project(st.camera); somPasso(/pedra|ladrilho|azulejo|marmore|concreto|asfalto|penedo|rocha|tijolo/.test(piso) ? 'pedra' : piso === 'cascalho' ? 'cascalho' : /tabuas|madeira/.test(piso) ? 'madeira' : tipo, dist, Math.max(-0.8, Math.min(0.8, aux.d.x * 0.7)), p.corrida); }
      if (!e) continue;
      const y = chao(p.x, p.z);
      if (e.peg) { peg.current.push({ x: p.x, y: y + 0.015, z: p.z, r: p.olhar, nasc: agora, cor: e.peg, op: e.pegOp }); if (peg.current.length > MAX_PEG) peg.current.shift(); }
      const n = Math.round(e.n * (leve ? 0.4 : 1) * (p.corrida ? 1.5 : 1));
      aux.c.set(e.cor);
      for (let i = 0; i < n; i++) {
        const j = part.prox; part.prox = (part.prox + 1) % MAX_PART;
        const a = Math.random() * Math.PI * 2, f = 0.3 + Math.random() * 0.7;
        part.pos[j * 3] = p.x + Math.cos(a) * 0.08; part.pos[j * 3 + 1] = y + 0.03; part.pos[j * 3 + 2] = p.z + Math.sin(a) * 0.08;
        part.cor[j * 3] = aux.c.r; part.cor[j * 3 + 1] = aux.c.g; part.cor[j * 3 + 2] = aux.c.b;
        const v = part.v[j]; v.vida = 0.6 + Math.random() * 0.6; v.t0 = v.vida; v.vx = Math.cos(a) * f * 0.6; v.vz = Math.sin(a) * f * 0.6; v.vy = e.sobe * (0.5 + Math.random() * 0.7); v.tam = e.tam * (0.7 + Math.random() * 0.6); v.tipo = tipo;
      }
    }
    // partículas andando
    for (let j = 0; j < MAX_PART; j++) {
      const v = part.v[j];
      if (v.vida <= 0) { part.tam[j] = 0; continue; }
      v.vida -= dt;
      const poeira = v.tipo === 'terra';
      v.vy -= (poeira ? 0.4 : 6) * dt; if (poeira) { v.vx *= 0.96; v.vz *= 0.96; }
      part.pos[j * 3] += v.vx * dt; part.pos[j * 3 + 1] += v.vy * dt; part.pos[j * 3 + 2] += v.vz * dt;
      const k = Math.max(0, v.vida / v.t0);
      part.tam[j] = poeira ? v.tam * (1.6 - k) * k * 2 : v.tam * k; // poeira cresce e some; respingo só some
    }
    part.g.attributes.position.needsUpdate = true; part.g.attributes.tam.needsUpdate = true; part.g.attributes.color.needsUpdate = true;
    // pegadas somem encolhendo
    const im = pegRef.current;
    if (im) {
      let n = 0;
      peg.current = peg.current.filter((q) => agora - q.nasc < VIDA_PEG);
      peg.current.forEach((q) => {
        const k = 1 - (agora - q.nasc) / VIDA_PEG, s = Math.min(1, k * 3);
        aux.o.position.set(q.x, q.y, q.z); aux.o.rotation.set(0, q.r, 0); aux.o.scale.setScalar(s); aux.o.updateMatrix();
        im.setMatrixAt(n, aux.o.matrix); aux.c.set(q.cor); im.setColorAt(n, aux.c); n++;
      });
      im.count = n; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
    }
    // tranco da câmera (só quando ela segue o boneco)
    if (tranco.current > 0.001) {
      const s = tranco.current * 0.03;
      camera.position.y += Math.sin(agora * 38) * s * dt * 10; camera.position.x += Math.cos(agora * 29) * s * dt * 6;
      tranco.current *= Math.max(0, 1 - dt * 7);
    }
  });

  return (
    <>
      <instancedMesh ref={pegRef} args={[pegGeo, pegMat, MAX_PEG]} raycast={() => null} frustumCulled={false} renderOrder={1} />
      <points geometry={part.g} material={part.m} frustumCulled={false} raycast={() => null} />
    </>
  );
}
