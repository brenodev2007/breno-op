import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { Fogo, Relogio } from './Kit.jsx';

// Tocha viva, desenhada na placa de vídeo:
// - a mesma chama dos outros fogos do mapa (Fogo, em Kit.jsx), com línguas que sobem e se soltam
// - fumaça escura subindo acima da chama e fagulhas
// - corpo: cabo de madeira afinado, anel de ferro e cabeça de pano com piche, com brasas que pulsam
const VS = 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
const RUIDO = `
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 4; i++){ v += a*n(p); p *= 2.03; a *= .5; } return v; }`;
const FUMO_FS = `uniform float t, sem; varying vec2 vU;
${RUIDO}
void main(){
  vec2 u = vU; float y = u.y;
  float x = (u.x - .5 + (fbm(vec2(u.x*2. + sem, y*1.6 - t*.7)) - .5)*.6*y) * 2.;
  float larg = mix(.18, .75, y);
  float f = (1. - smoothstep(larg*.3, larg, abs(x))) * smoothstep(0., .18, y) * smoothstep(1., .45, y);
  f *= smoothstep(.35, .75, fbm(vec2(u.x*3. + sem, y*2.4 - t*.9)));
  if (f < .01) discard;
  gl_FragColor = vec4(vec3(.06, .055, .05), f * .32);
}`;

function Fumo({ s, sem }) {
  const m = useMemo(() => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FUMO_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, sem: { value: sem } } }), []); // eslint-disable-line react-hooks/exhaustive-deps
  useFrame((st) => { m.uniforms.t.value = st.clock.elapsedTime; });
  return <mesh position={[0, 1.15 * s, -0.03]} scale={[0.7 * s, 1.5 * s, 1]} material={m} renderOrder={-1} raycast={() => null}><planeGeometry args={[1, 1]} /></mesh>;
}

const N_FAG = 14;
function Fagulhas({ s }) {
  const geo = useMemo(() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N_FAG * 3), 3)); return g; }, []);
  const v = useMemo(() => Array.from({ length: N_FAG }, () => ({ vida: Math.random(), x: 0, y: 0, z: 0, vx: 0, vz: 0 })), []);
  useFrame((_, dt) => {
    dt = Math.min(dt, 0.05);
    const a = geo.attributes.position;
    v.forEach((p, i) => {
      p.vida -= dt * 0.7;
      if (p.vida <= 0) { p.vida = 0.6 + Math.random() * 0.6; p.x = (Math.random() - 0.5) * 0.12 * s; p.y = 0.1 * s; p.z = (Math.random() - 0.5) * 0.12 * s; p.vx = (Math.random() - 0.5) * 0.25; p.vz = (Math.random() - 0.5) * 0.25; }
      p.y += dt * (0.55 + Math.random() * 0.3) * s; p.x += p.vx * dt + Math.sin(p.y * 9 + i) * dt * 0.08; p.z += p.vz * dt;
      a.setXYZ(i, p.x, p.y, p.z);
    });
    a.needsUpdate = true;
  });
  return <points geometry={geo} frustumCulled={false} raycast={() => null}><pointsMaterial size={0.035 * s} color="#ffb259" transparent opacity={0.9} depthWrite={false} blending={THREE.AdditiveBlending} /></points>;
}

// p: posição da base da chama; s: tamanho
export function ChamaTocha({ p = [0, 0, 0], s = 1, leve = false }) {
  const g = useRef();
  const sem = useMemo(() => Math.random() * 50, []);
  // a chama sempre de frente para a câmera (girando só em volta do eixo vertical)
  useFrame(({ camera }) => { if (!g.current) return; const w = g.current.getWorldPosition(new THREE.Vector3()); g.current.rotation.y = Math.atan2(camera.position.x - w.x, camera.position.z - w.z); });
  return (
    <group position={p}>
      <group ref={g}>
        {!leve && <Fumo s={s} sem={sem + 3} />}
        {/* a mesma chama dos outros fogos do mapa (fogueiras, braseiros, velas) */}
        <Fogo p={[0, 0.33 * s, 0]} s={0.62 * s} />
        {!leve && <Fogo p={[0.03 * s, 0.24 * s, 0.02]} s={0.42 * s} />}
      </group>
      {!leve && <Fagulhas s={s} />}
      <Relogio />
    </group>
  );
}

// Corpo da tocha de chão: cabo de madeira afinado, anel de ferro e cabeça de pano com piche (brasas pulsando).
// h: altura até o topo da cabeça
const MADEIRA = new THREE.MeshStandardMaterial({ color: '#4a3220', roughness: 0.88 });
const QUEIMADA = new THREE.MeshStandardMaterial({ color: '#1f1610', roughness: 0.95 });
const FERRO = new THREE.MeshStandardMaterial({ color: '#2b2b2b', roughness: 0.55, metalness: 0.75 });
export function CorpoTocha({ h = 0.8, acesa = true }) {
  const pano = useMemo(() => new THREE.MeshStandardMaterial({ color: '#17100b', roughness: 1, emissive: new THREE.Color('#ff4a10'), emissiveIntensity: 0.6 }), []);
  const sem = useMemo(() => Math.random() * 20, []);
  // as brasas da cabeça respiram com a chama; apagada, é só pano queimado
  useFrame((st) => { const t = st.clock.elapsedTime + sem; pano.emissiveIntensity = acesa ? 0.45 + 0.25 * Math.sin(t * 3.1) * Math.sin(t * 1.7 + 1) + 0.12 * Math.sin(t * 9.3) : 0; });
  const cabo = h * 0.82, cab = h - cabo;
  return (
    <group>
      <mesh castShadow material={MADEIRA} position={[0, cabo / 2, 0]}><cylinderGeometry args={[0.032, 0.046, cabo, 10]} /></mesh>
      <mesh material={QUEIMADA} position={[0, cabo - 0.05, 0]}><cylinderGeometry args={[0.036, 0.034, 0.1, 10]} /></mesh>
      <mesh castShadow material={FERRO} position={[0, cabo - 0.015, 0]}><torusGeometry args={[0.04, 0.009, 6, 16]} /></mesh>
      {/* pano enrolado: três voltas um pouco tortas */}
      {[0, 1, 2].map((i) => (
        <mesh key={i} material={pano} position={[0, cabo + cab * (0.2 + i * 0.3), 0]} rotation={[0.12 * (i - 1), i * 1.3, 0.1 * (1 - i)]} castShadow>
          <cylinderGeometry args={[0.062 - i * 0.004, 0.066 - i * 0.005, cab * 0.42, 10]} />
        </mesh>
      ))}
    </group>
  );
}
