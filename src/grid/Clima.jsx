import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { somRaio } from './somAmbiente.js';
import { sorteio } from './mapas.js';

// Partículas do clima. Ficam numa caixa que acompanha a câmera e são animadas na placa de vídeo.
const VERT = `attribute float lado; uniform vec3 c, cx, v; uniform float t, tam, osc, px; varying float vA; varying vec2 vS;
void main(){ vec3 s = position; vec3 p = s*cx + v*t*(.75+.5*s.x); p.x += sin(t*(.6+s.y)+s.z*40.)*osc; p.z += cos(t*(.5+s.x)+s.y*40.)*osc;
 p = mod(p - c, cx) - cx*.5 + c; p += lado*normalize(v)*-tam*.5*step(.5,abs(v.y)*step(0.,-px)); vS = vec2(s.x, s.z);
 vec4 m = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*m; gl_PointSize = abs(px)*tam*(.5+s.y)/max(.5,-m.z);
 vA = smoothstep(.5,2.,-m.z)*smoothstep(cx.x*.5, cx.x*.3, length(p.xz-c.xz)); }`;
const FRAG = { ponto: 'uniform vec3 cor; uniform float op; varying float vA; void main(){ float d = length(gl_PointCoord-.5); gl_FragColor = vec4(cor, op*vA*smoothstep(.5,.1,d)); }', linha: 'uniform vec3 cor; uniform float op; varying float vA; void main(){ gl_FragColor = vec4(cor, op*vA); }', fumo: 'uniform vec3 cor; uniform float op; varying float vA; varying vec2 vS; void main(){ vec2 q = gl_PointCoord-.5; float d = length(q); float n = sin(q.x*9.+vS.x*30.)*sin(q.y*8.+vS.y*30.)*.5+.5; gl_FragColor = vec4(cor, op*vA*smoothstep(.5,0.,d)*(.5+n*.5)); }' };
function Particulas({ n: n0, leve, cor, caixa = [44, 18, 44], v, tam, op, osc = 0, linha, fumo, aditiva }) {
  const n = leve ? Math.max(8, Math.round(n0 * 0.3)) : n0; // modo leve: 30% das partículas
  const { gl, size, camera } = useThree();
  const geo = useMemo(() => { const r = sorteio(n + 7), p = [], l = []; for (let i = 0; i < n; i++) { const s = [r(), r(), r()]; p.push(...s); l.push(0); if (linha) { p.push(...s); l.push(1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('lado', new THREE.Float32BufferAttribute(l, 1)); return g; }, [n, linha]);
  const m = useMemo(() => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG[fumo ? 'fumo' : linha ? 'linha' : 'ponto'], transparent: true, depthWrite: false, blending: aditiva ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { c: { value: new THREE.Vector3() }, cx: { value: new THREE.Vector3(...caixa) }, v: { value: new THREE.Vector3(...v) }, t: { value: 0 }, tam: { value: tam }, osc: { value: osc }, px: { value: 1 }, cor: { value: new THREE.Color(cor) }, op: { value: op } } }), []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { geo.dispose(); m.dispose(); }, [geo, m]);
  const d = useMemo(() => new THREE.Vector3(), []);
  const alvo = useMemo(() => new THREE.Color(cor), [cor]);
  useFrame((s, dt) => { m.uniforms.cor.value.lerp(alvo, Math.min(1, dt * 0.5)); m.uniforms.t.value = s.clock.elapsedTime; camera.getWorldDirection(d); m.uniforms.c.value.copy(camera.position).addScaledVector(d, caixa[0] * 0.36); m.uniforms.px.value = (linha ? -1 : 1) * size.height * gl.getPixelRatio() * 1.2; });
  return linha ? <lineSegments geometry={geo} material={m} frustumCulled={false} raycast={() => null} renderOrder={8} /> : <points geometry={geo} material={m} frustumCulled={false} raycast={() => null} renderOrder={8} />;
}
// respingos da chuva no chão
const anel = new THREE.RingGeometry(0.7, 1, 18).rotateX(-Math.PI / 2);
function Respingos({ H, cols, rows, n }) {
  const ref = useRef(), est = useMemo(() => Array.from({ length: n }, () => ({ t: Math.random(), x: 0, y: -99, z: 0 })), [n]);
  const o = useMemo(() => new THREE.Object3D(), []);
  useFrame((_, dt) => { est.forEach((e, i) => { e.t += dt * 2.6; if (e.t > 1) { e.t = 0; e.x = (Math.random() - 0.5) * (cols + 4); e.z = (Math.random() - 0.5) * (rows + 4); e.y = Math.max(H.em(e.x, e.z), H.leito(e.x, e.z) > 0.5 ? H.solo(e.x, e.z) - 0.1 : -99) + 0.03; } o.position.set(e.x, e.y, e.z); o.scale.setScalar(0.015 + e.t * 0.1 * (1 - e.t * 0.3)); o.updateMatrix(); ref.current.setMatrixAt(i, o.matrix); }); ref.current.instanceMatrix.needsUpdate = true; });
  return <instancedMesh ref={ref} args={[anel, null, n]} frustumCulled={false} raycast={() => null}><meshBasicMaterial color="#b9c8d6" transparent opacity={0.28} depthWrite={false} /></instancedMesh>;
}
function Relampagos() {
  const l = useRef(), prox = useRef(3), f = useRef(0);
  useFrame((_, dt) => { prox.current -= dt; if (prox.current < 0) { prox.current = 4 + Math.random() * 9; f.current = 1; if (Math.random() < 0.6) somRaio(0.2 + Math.random() * 0.7); } f.current = Math.max(0, f.current - dt * 2.4); if (l.current) l.current.intensity = f.current > 0 ? f.current * (Math.random() > 0.45 ? 5 : 1) : 0; });
  return <directionalLight ref={l} position={[30, 60, -40]} color="#cfdcff" intensity={0} />;
}
export default function Clima({ tipo, H, cols, rows, escuro, leve }) {
  const g = escuro ? '#8fa0b4' : '#c4ced8';
  switch (tipo) {
    case 'chuvoso': return <><Particulas leve={leve} key="c" linha n={3200} cor={g} v={[1.2, -17, 0.6]} tam={0.6} op={0.26} /><Respingos H={H} cols={cols} rows={rows} n={260} /></>;
    case 'tempestade': return <><Particulas leve={leve} key="t" linha n={6500} cor={g} v={[7, -23, 2.5]} tam={0.95} op={0.3} /><Respingos H={H} cols={cols} rows={rows} n={420} /><Particulas leve={leve} key="tn" fumo n={46} cor={escuro ? '#39434f' : '#8d98a3'} v={[2.6, 0, 0.6]} tam={9} op={0.1} caixa={[60, 9, 60]} /><Relampagos /></>;
    case 'neblina': return <Particulas leve={leve} key="n" fumo n={120} cor={escuro ? '#4a525a' : '#c3c9cb'} v={[0.35, 0, 0.18]} tam={11} op={0.13} caixa={[64, 7, 64]} osc={0.8} />;
    case 'quente': return <><Particulas leve={leve} key="q" n={420} cor="#ffd9a0" v={[0.5, 0.14, 0.2]} tam={0.05} op={0.6} osc={0.7} caixa={[36, 9, 36]} /><Particulas leve={leve} key="qp" fumo n={34} cor="#d9b583" v={[0.9, 0, 0.3]} tam={8} op={0.07} caixa={[56, 6, 56]} /></>;
    case 'frio': return <><Particulas leve={leve} key="f" n={700} cor="#e6f4ff" v={[0.35, -0.22, 0.15]} tam={0.04} op={0.85} osc={0.5} caixa={[34, 10, 34]} aditiva /><Particulas leve={leve} key="fn" fumo n={50} cor={escuro ? '#4b5a6b' : '#cfdce8'} v={[0.5, 0, 0.1]} tam={9} op={0.09} caixa={[56, 5, 56]} /></>;
    case 'nevando': return <><Particulas leve={leve} key="s" n={5200} cor="#ffffff" v={[0.9, -1.9, 0.4]} tam={0.085} op={0.92} osc={0.6} /><Particulas leve={leve} key="s2" n={900} cor="#ffffff" v={[1.3, -2.4, 0.6]} tam={0.17} op={0.5} osc={0.8} caixa={[26, 14, 26]} /></>;
    case 'mofo': return <><Particulas leve={leve} key="m" n={520} cor="#8fe8d2" v={[0.35, 0.05, 0.12]} tam={0.045} op={0.6} osc={0.6} caixa={[38, 8, 38]} aditiva /><Particulas leve={leve} key="mr" linha n={150} cor="#4fc9c0" v={[2.6, -0.25, 0.5]} tam={0.35} op={0.24} caixa={[36, 7, 36]} /><Particulas leve={leve} key="mf" fumo n={80} cor={escuro ? '#2c4a4a' : '#5d9a97'} v={[0.4, 0, 0.14]} tam={10} op={0.1} caixa={[60, 6, 60]} osc={0.6} /></>;
    case 'cinzas': return <><Particulas leve={leve} key="z" n={1300} cor="#9c938a" v={[1.1, -0.75, 0.3]} tam={0.07} op={0.7} osc={0.9} /><Particulas leve={leve} key="zb" n={220} cor="#ff7a2a" v={[1.5, 0.5, 0.4]} tam={0.06} op={0.9} osc={0.8} caixa={[36, 10, 36]} aditiva /><Particulas leve={leve} key="zf" fumo n={46} cor={escuro ? '#2f2a27' : '#7c7068'} v={[0.8, 0, 0.2]} tam={9} op={0.09} caixa={[58, 6, 58]} /></>;
    case 'sangue': return <><Particulas leve={leve} key="g" linha n={2600} cor="#8a1410" v={[1, -15, 0.5]} tam={0.7} op={0.5} /><Particulas leve={leve} key="gf" fumo n={50} cor="#4a1a18" v={[0.5, 0, 0.1]} tam={9} op={0.09} caixa={[58, 6, 58]} /></>;
    default: return null;
  }
}
