import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';

// Chama de tocha viva: três camadas de fogo desenhadas na placa de vídeo (ondulam, sobem e
// tremem cada uma no seu ritmo), um halo de calor e fagulhas que sobem e apagam.
const VS = 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
const FS = `uniform float t, sem, forca; uniform vec3 cA, cB, cC; varying vec2 vU;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 4; i++){ v += a*n(p); p *= 2.03; a *= .5; } return v; }
void main(){
  vec2 u = vU; float y = u.y;
  // a chama sobe e ondula; o topo balança mais
  float ond = (fbm(vec2(u.x*3. + sem, y*2.5 - t*2.6)) - .5) * .42 * y;
  float x = (u.x - .5 + ond) * 2.;
  float largura = mix(.62, .04, pow(y, .85)) * (.85 + .3*n(vec2(t*3. + sem, 0.)));
  float corpo = 1. - smoothstep(largura*.55, largura, abs(x));
  float rasgo = fbm(vec2(u.x*5. + sem, y*4. - t*4.2));
  float fogo = corpo * smoothstep(1.02, .35, y + rasgo*.55) * smoothstep(0., .08, y);
  if (fogo < .02) discard;
  vec3 c = mix(cC, cB, smoothstep(.15, .55, fogo));
  c = mix(c, cA, smoothstep(.62, .95, fogo) * (1. - y*.6));
  gl_FragColor = vec4(c * forca, fogo);
}`;

function Camada({ esc, pos, cores, sem, forca = 1 }) {
  const m = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { t: { value: 0 }, sem: { value: sem }, forca: { value: forca }, cA: { value: new THREE.Color(cores[0]) }, cB: { value: new THREE.Color(cores[1]) }, cC: { value: new THREE.Color(cores[2]) } }
  }), []); // eslint-disable-line react-hooks/exhaustive-deps
  useFrame((st) => { m.uniforms.t.value = st.clock.elapsedTime; });
  return <mesh position={pos} scale={esc} material={m} raycast={() => null}><planeGeometry args={[1, 1]} /></mesh>;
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
        <Camada esc={[0.5 * s, 0.95 * s, 1]} pos={[0, 0.42 * s, 0]} cores={['#fff1c4', '#ff9a2e', '#b2280c']} sem={sem} forca={1.1} />
        <Camada esc={[0.34 * s, 0.7 * s, 1]} pos={[0.03 * s, 0.32 * s, 0.01]} cores={['#fffbe8', '#ffc457', '#ff5a1a']} sem={sem + 7} forca={0.9} />
        {!leve && <Camada esc={[0.62 * s, 1.15 * s, 1]} pos={[-0.02 * s, 0.5 * s, -0.01]} cores={['#ffcf7a', '#ff6a1e', '#5a1206']} sem={sem + 19} forca={0.45} />}
        {/* halo de calor em volta */}
        <mesh position={[0, 0.35 * s, -0.02]} raycast={() => null}><circleGeometry args={[0.55 * s, 24]} /><meshBasicMaterial color="#ff7a24" transparent opacity={0.09} depthWrite={false} blending={THREE.AdditiveBlending} /></mesh>
      </group>
      {!leve && <Fagulhas s={s} />}
    </group>
  );
}
