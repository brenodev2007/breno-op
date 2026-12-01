import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';

// Cor fixa de cada pessoa (a mesma em todas as telas)
const CORES = ['#ff7a59', '#4fc3f7', '#ffd54f', '#81c784', '#ba68c8', '#f06292', '#4db6ac', '#ffb74d', '#9fa8ff', '#e57373'];
export function corDe(id = '') { let h = 0; for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0; return CORES[h % CORES.length]; }

const MAO = 'M9 11V5.5a1.5 1.5 0 0 1 3 0V10m0-1.5a1.5 1.5 0 0 1 3 0V10m0-.5a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7h-.6a6 6 0 0 1-4.8-2.4L3.4 15a1.5 1.5 0 0 1 2.3-1.9L9 16V11z';

// Meu mouse sobre o mapa: manda a posição (no chão) umas 10 vezes por segundo
export function MeuCursor({ onCursor }) {
  const { camera, pointer, gl } = useThree();
  const aux = useMemo(() => ({ r: new THREE.Raycaster(), plano: new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p: new THREE.Vector3() }), []);
  const dentro = useRef(false), ult = useRef(0), antes = useRef('');
  useEffect(() => {
    const el = gl.domElement;
    const entra = () => { dentro.current = true; }, sai = () => { dentro.current = false; onCursor(null); antes.current = ''; };
    el.addEventListener('pointerenter', entra); el.addEventListener('pointermove', entra); el.addEventListener('pointerleave', sai);
    return () => { el.removeEventListener('pointerenter', entra); el.removeEventListener('pointermove', entra); el.removeEventListener('pointerleave', sai); };
  }, [gl, onCursor]);
  useFrame((st) => {
    if (!dentro.current || st.clock.elapsedTime - ult.current < 0.09) return;
    ult.current = st.clock.elapsedTime;
    aux.r.setFromCamera(pointer, camera);
    if (!aux.r.ray.intersectPlane(aux.plano, aux.p)) return;
    const k = aux.p.x.toFixed(1) + ',' + aux.p.z.toFixed(1);
    if (k === antes.current) return;
    antes.current = k; onCursor({ x: +aux.p.x.toFixed(2), z: +aux.p.z.toFixed(2) });
  });
  return null;
}

// Mãozinhas das outras pessoas, na cor de cada uma; a etiqueta diz qual boneco ela controla (sem marcar o boneco)
function Mao({ c, chao }) {
  const g = useRef(), alvo = useRef(new THREE.Vector3(c.x, chao(c.x, c.z), c.z));
  alvo.current.set(c.x, chao(c.x, c.z) + 0.05, c.z);
  useFrame((_, dt) => { if (g.current) g.current.position.lerp(alvo.current, Math.min(1, dt * 14)); });
  return (
    <group ref={g} position={alvo.current.toArray()}>
      <Html center={false} zIndexRange={[25, 0]} style={{ pointerEvents: 'none' }}>
        <div className="g-mao" style={{ '--cor': c.cor }}>
          <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><path d={MAO} /></svg>
          <span>{c.nome}{c.tokNome ? ' · ' + c.tokNome : ''}</span>
        </div>
      </Html>
    </group>
  );
}
export function Cursores({ fonte, corMao, tokens, cols, rows, chao }) {
  const [, pintar] = useState(0);
  useEffect(() => {
    let id = 0; const f = () => { if (!id) id = setTimeout(() => { id = 0; pintar((n) => n + 1); }, 60); };
    const limpa = setInterval(() => { let mudou = false; fonte.current.forEach((c, k) => { if (Date.now() - c.em > 6000) { fonte.current.delete(k); mudou = true; } }); if (mudou) f(); }, 2000);
    window.addEventListener('rpg:cursores', f); return () => { clearTimeout(id); clearInterval(limpa); window.removeEventListener('rpg:cursores', f); };
  }, [fonte]);
  const lista = [...fonte.current.values()].filter((c) => c.x !== undefined || c.tok).map((c) => ({ ...c, cor: corMao(c.id) }));
  return lista.map((c) => {
    const tok = c.tok && tokens.find((t) => t.id === c.tok);
    return (
      <group key={c.id}>
        {c.x !== undefined && <Mao c={{ ...c, tokNome: tok ? tok.nome : '' }} chao={chao} />}
      </group>
    );
  });
}
