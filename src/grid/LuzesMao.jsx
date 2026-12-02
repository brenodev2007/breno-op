import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

// Tochas, lampiões, lanternas e luzes postas no mapa. Criar ou tirar uma luz obriga a placa de vídeo a refazer todos
// os materiais (a mesa congelava). Aqui a quantidade é fixa: as luzes já nascem com a cena, apagadas, e cada chama ocupa uma.
const PONTOS = 5, FACHOS = 2;
const MAO = new Set();

// marca onde há luz. cone: facho de lanterna (aponta para +z); sem cone: luz em volta
export function LuzMovel({ raio = 4, cor = '#ffb35c', p = [0, 1, 0], tremula = true, forca = 6, cone = 0 }) {
  const o = useRef(), it = useRef({ semente: Math.random() * 100 });
  Object.assign(it.current, { raio, cor, tremula, forca, cone });
  useEffect(() => { const e = it.current; e.o = o.current; MAO.add(e); return () => { MAO.delete(e); }; }, []);
  return <group ref={o} position={p} />;
}

// as mais próximas de onde a câmera olha ficam com as luzes; quem já tem uma continua com ela
export function repartir(lista, slots, n) {
  const perto = [...lista].sort((a, b) => a.d - b.d).slice(0, n);
  for (let i = 0; i < n; i++) if (!perto.includes(slots[i])) slots[i] = null;
  perto.forEach((e) => { if (!slots.includes(e)) slots[slots.indexOf(null)] = e; });
  return slots;
}

export function LuzesMao({ leve }) {
  const nP = leve ? 3 : PONTOS, nF = leve ? 1 : FACHOS;
  const pts = useRef([]), fcs = useRef([]), dono = useMemo(() => ({ p: Array(nP).fill(null), f: Array(nF).fill(null) }), [nP, nF]);
  const alvos = useMemo(() => Array.from({ length: nF }, () => new THREE.Object3D()), [nF]);
  const aux = useMemo(() => ({ c: new THREE.Vector3(), q: new THREE.Vector3() }), []);
  useFrame((s) => {
    if (s.controls) aux.c.copy(s.controls.target);
    const todas = [...MAO].filter((e) => e.o && e.o.parent);
    todas.forEach((e) => { e.v = e.v || new THREE.Vector3(); e.o.updateWorldMatrix(true, false); e.v.setFromMatrixPosition(e.o.matrixWorld); e.d = e.v.distanceToSquared(aux.c); });
    repartir(todas.filter((e) => !e.cone), dono.p, nP); repartir(todas.filter((e) => e.cone), dono.f, nF);
    const t = s.clock.elapsedTime * 9;
    pts.current.forEach((l, i) => {
      const e = dono.p[i]; if (!l) return; if (!e) { l.intensity = 0; return; }
      const k = t + e.semente; l.position.copy(e.v); l.color.set(e.cor); l.distance = e.raio * 1.6;
      l.intensity = e.forca * (e.tremula ? 0.88 + Math.sin(k) * 0.05 + Math.sin(k * 2.3) * 0.04 + Math.random() * 0.03 : 1);
    });
    fcs.current.forEach((l, i) => {
      const e = dono.f[i]; if (!l) return; l.target = alvos[i]; l.shadow.autoUpdate = !!e; if (!e) { l.intensity = 0; return; }
      l.position.copy(e.v); alvos[i].position.copy(e.o.localToWorld(aux.q.set(-0.28, -0.62, 5.7))); alvos[i].updateMatrixWorld();
      l.color.set(e.cor); l.intensity = e.forca; l.angle = e.cone * 1.05; l.distance = e.raio * 1.6;
    });
  });
  return (
    <>
      {Array.from({ length: nP }, (_, i) => <pointLight key={i} ref={(r) => { pts.current[i] = r; }} intensity={0} decay={1.6} />)}
      {alvos.map((a, i) => <group key={i}><primitive object={a} /><spotLight ref={(r) => { fcs.current[i] = r; }} intensity={0} penumbra={0.45} decay={1.4} castShadow={!leve} shadow-mapSize={[1024, 1024]} shadow-bias={-0.0005} /></group>)}
    </>
  );
}
