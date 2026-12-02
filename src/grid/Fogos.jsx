import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { HDRIS, LUZ } from './luzCeu.js';
import { sorteio } from './mapas.js';

// Luz das chamas. Um número fixo de luzes pula para as fontes mais próximas de onde a câmera olha, então o mapa
// pode ter dezenas de tochas. A fonte principal projeta sombra de verdade, que dança com o fogo.
const N_LUZES = 7;
// o que está aceso agora: o compositor (Fumaca.jsx) usa para espalhar a luz na névoa
export const ACESAS = Array.from({ length: N_LUZES }, () => ({ v: new THREE.Vector3(), cor: new THREE.Color(), forca: 0, raio: 1 }));
// ruído de chama: lento e rápido somados, sem repetição visível
const n1 = (x) => { const i = Math.floor(x), f = x - i, h = (k) => { const s = Math.sin(k * 127.1) * 43758.5453; return s - Math.floor(s); }, u = f * f * (3 - 2 * f); return h(i) * (1 - u) + h(i + 1) * u; };
export const tremor = (t, s) => 0.74 + n1(t * 2.1 + s * 17) * 0.2 + n1(t * 7.3 + s * 31) * 0.17 + n1(t * 17 + s * 5) * 0.09;
const QUENTE = new THREE.Color('#ffb066'), BRASA = new THREE.Color('#ff6a1e'), aux = new THREE.Color();

// ganho: com sol forte a chama quase não ilumina em volta; à noite ela manda
export function Luzes({ fontes, sombras }) {
  const refs = useRef([]), alvo = useRef([]), t0 = useRef(0), ultima = useRef(0);
  const centro = useMemo(() => new THREE.Vector3(), []);
  const peso = (f) => centro.distanceToSquared(f.v) / (0.5 + f.forca);
  useEffect(() => { const l = refs.current[0]; if (l && l.shadow) l.shadow.needsUpdate = true; }, [fontes]);
  useFrame((s, dt) => {
    t0.current -= dt;
    if (t0.current <= 0) {
      t0.current = 0.25;
      if (s.controls) centro.copy(s.controls.target); else centro.set(0, 0, 0);
      const perto = [...fontes].sort((a, b) => centro.distanceToSquared(a.v) - centro.distanceToSquared(b.v)).slice(0, N_LUZES), ids = new Set(perto.map((f) => f.id)), usados = new Set();
      // a luz 0 é a que faz sombra: fica com a fonte mais importante, e só troca se outra for bem melhor
      const forte = perto.filter((f) => f.fogo).sort((a, b) => peso(a) - peso(b))[0] || perto[0], atual = alvo.current[0] && perto.find((f) => f.id === alvo.current[0].id);
      if (forte && (!atual || peso(forte) < peso(atual) * 0.6) && (!atual || atual.id !== forte.id)) { alvo.current[0] = forte; const i = alvo.current.findIndex((f, k) => k && f && f.id === forte.id); if (i > 0) alvo.current[i] = null; if (refs.current[0]) refs.current[0].intensity = 0; } else alvo.current[0] = atual || null;
      if (alvo.current[0]) usados.add(alvo.current[0].id);
      for (let i = 1; i < N_LUZES; i++) { const f = alvo.current[i]; alvo.current[i] = f && ids.has(f.id) && !usados.has(f.id) ? perto.find((x) => x.id === f.id) : null; if (alvo.current[i]) usados.add(f.id); }
      perto.filter((f) => !usados.has(f.id)).forEach((f) => { let i = -1; for (let j = 1; j < N_LUZES; j++) if (!alvo.current[j]) { i = j; break; } if (i > 0) { alvo.current[i] = f; if (refs.current[i]) refs.current[i].intensity = 0; } });
    }
    const t = s.clock.elapsedTime;
    refs.current.forEach((l, i) => {
      if (!l) return; const f = alvo.current[i], a = ACESAS[i];
      if (!f) { l.intensity *= 0.8; a.forca = 0; return; }
      const q = f.fogo ? tremor(t, f.v.x * 0.37 + f.v.z * 0.71) : 1, k = f.fogo ? 0.045 * Math.sqrt(f.forca) : 0;
      // a chama balança: a origem da luz anda um pouco e as sombras se mexem
      l.position.set(f.v.x + (n1(t * 3.1 + i) - 0.5) * k * 2, f.v.y + (n1(t * 4.3 + i * 3) - 0.5) * k, f.v.z + (n1(t * 2.7 + i * 7) - 0.5) * k * 2);
      l.color.set(f.cor); if (f.fogo) l.color.lerp(aux.copy(BRASA).lerp(QUENTE, Math.min(1, Math.max(0, (q - 0.75) * 2.6))), 0.5); // chama baixa é mais vermelha
      l.distance = f.raio * 2.1; l.intensity += (f.forca * 10 * q * LUZ.ganho - l.intensity) * Math.min(1, dt * 14);
      a.v.copy(l.position); a.cor.copy(l.color); a.forca = l.intensity; a.raio = f.raio; a.ar = !f.semAr;
      // a vasilha, as pedras e o poste que seguram a chama ficam de fora da sombra: senão aparece uma bola escura em volta da luz
      if (i === 0 && l.castShadow) { const perto = f.lampada ? 0.55 : Math.min(2.4, 0.75 + f.forca * 0.14), c = l.shadow.camera; if (Math.abs(c.near - perto) > 0.01) { c.near = perto; c.updateProjectionMatrix(); l.shadow.needsUpdate = true; } }
      // as seis faces da sombra são caras: refaz poucas vezes por segundo
      if (i === 0 && l.castShadow && t - ultima.current > 0.28) { ultima.current = t; l.shadow.needsUpdate = true; }
    });
  });
  return Array.from({ length: N_LUZES }, (_, i) => (
    <pointLight key={i + (sombras ? 's' : '')} ref={(r) => { refs.current[i] = r; if (r && i === 0 && sombras) { r.shadow.autoUpdate = false; r.shadow.needsUpdate = true; } }} intensity={0} decay={2}
      castShadow={i === 0 && !!sombras} shadow-mapSize={[512, 512]} shadow-bias={-0.004} shadow-normalBias={0.03} shadow-radius={4} shadow-camera-near={0.28} shadow-camera-far={16} />
  ));
}

// fagulhas e fumaça de todas as fogueiras e tochas, numa chamada cada
const VF = `attribute vec4 aI; attribute vec4 aC; uniform float t, esc, tipo; varying float vK, vR; varying vec2 vU;
void main(){ vU = uv; float v = mix(.55,.17,tipo)*(.7+.6*aI.w), k = fract(t*v + aI.x*7.3 + aI.w*3.7); vK = k; vR = aI.w; float f = aC.w;
 vec3 p = aC.xyz; float gi = t*(.8+aI.y)+aI.z*40.;
 if (tipo < .5) { p += vec3((aI.x-.5)*.3, 0., (aI.z-.5)*.3)*f; p.y += k*(1.1+aI.y*1.3)*f; p.x += (sin(gi)*.16 + k*k*.5)*f; p.z += cos(gi*1.3)*.16*f*k; }
 else { p += vec3((aI.x-.5)*.16, .35 + k*2.6, (aI.z-.5)*.16)*f; p.x += (k*k*.95 + sin(gi*.4)*.1*k)*f; p.z += (k*k*.3 + cos(gi*.3)*.1*k)*f; }
 vec4 m = modelViewMatrix*vec4(p,1.); float s = tipo < .5 ? .022*(.5+aI.y)*(1.-k*.6)*sqrt(f) : (.18 + k*.95)*f; float a = aI.x*6.283 + k*(aI.y-.5)*2.; vec2 q = position.xy; if (tipo > .5) q = mat2(cos(a),-sin(a),sin(a),cos(a))*q; m.xy += q*s; gl_Position = projectionMatrix*m; }`;
const FF = `uniform float tipo, op; uniform sampler2D mapa; varying float vK, vR; varying vec2 vU;
void main(){ if (tipo < .5) { float d = length(vU-.5)*2.; float a = smoothstep(1.,.1,d)*smoothstep(1.,.55,vK)*smoothstep(0.,.06,vK); gl_FragColor = vec4(mix(vec3(9.,3.6,.9), vec3(4.,.5,.05), vK)*a, a); }
 else { float a = texture2D(mapa, vU).r*smoothstep(0.,.16,vK)*pow(1.-vK,1.5)*op; gl_FragColor = vec4(mix(vec3(.42,.2,.09), vec3(.1,.1,.105), smoothstep(0.,.35,vK)), a); } }`;
let texF; const texFumo = () => { if (texF) return texF; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = sorteio(41); g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 70; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 34, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, q = 8 + r() * 18, k = g.createRadialGradient(x, y, 0, x, y, q); k.addColorStop(0, 'rgba(255,255,255,.13)'); k.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = k; g.fillRect(0, 0, 128, 128); } return (texF = new THREE.CanvasTexture(c)); };
function Camada({ fogos, n, tipo, leve }) {
  const geo = useMemo(() => {
    const r = sorteio(tipo * 13 + 5), b = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(), A = [], C = []; g.index = b.index; g.setAttribute('position', b.attributes.position); g.setAttribute('uv', b.attributes.uv);
    fogos.forEach((f) => { const q = Math.max(1, Math.round(n * Math.min(1.6, f.porte) * (leve ? 0.4 : 1))); for (let i = 0; i < q; i++) { A.push(r(), r(), r(), r()); C.push(f.v.x, f.v.y - 0.12 * f.porte, f.v.z, f.porte); } });
    g.setAttribute('aI', new THREE.InstancedBufferAttribute(new Float32Array(A), 4)); g.setAttribute('aC', new THREE.InstancedBufferAttribute(new Float32Array(C), 4)); g.instanceCount = A.length / 4; return g;
  }, [fogos, n, tipo, leve]);
  const m = useMemo(() => new THREE.ShaderMaterial({ vertexShader: VF, fragmentShader: FF, transparent: true, depthWrite: false, blending: tipo ? THREE.NormalBlending : THREE.AdditiveBlending, uniforms: { t: { value: 0 }, esc: { value: 1 }, tipo: { value: tipo }, op: { value: 0.3 }, mapa: { value: tipo ? texFumo() : null } } }), [tipo]);
  useEffect(() => () => geo.dispose(), [geo]); useEffect(() => () => m.dispose(), [m]);
  useFrame((s) => { m.uniforms.t.value = s.clock.elapsedTime; });
  return geo.instanceCount ? <mesh geometry={geo} material={m} frustumCulled={false} raycast={() => null} renderOrder={7} /> : null;
}
export function Fagulhas({ fontes, leve }) {
  // vela e lamparina não soltam fagulha nem fumaça
  const fogos = useMemo(() => fontes.filter((f) => f.fogo && f.raio >= 8.5 && !f.lampada).slice(0, 40).map((f) => ({ v: f.v, porte: Math.min(2.6, 0.32 + f.forca * 0.21) })), [fontes]);
  return <><Camada fogos={fogos} n={16} tipo={0} leve={leve} /><Camada fogos={fogos} n={7} tipo={1} leve={leve} /></>;
}

// fotos HDRI reais (já normalizadas): baixadas uma vez só, quando o ambiente que as usa aparece
const fotos = {}, VAZIA = new THREE.DataTexture(new Uint8Array(4), 1, 1); VAZIA.needsUpdate = true;
let prontas = 0;
const pedirFoto = (k) => { if (fotos[k]) return; const f = (fotos[k] = { t: null }); new RGBELoader().load(`${import.meta.env.BASE_URL}panoramas/hdri-${k}.hdr`, (t) => { t.wrapS = THREE.RepeatWrapping; f.t = t; prontas++; }, undefined, () => { /* sem a foto, fica o céu calculado */ }); };
// reflexo do céu deste ambiente: a cor vem do ambiente e o detalhe, da foto
export function ReflexoCeu({ leve }) {
  const { gl, scene } = useThree(), refaz = useRef(null), visto = useRef('');
  useEffect(() => {
    const c = new THREE.Scene(), u = { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, c: { value: new THREE.Color() }, s: { value: new THREE.Color() }, d: { value: new THREE.Vector3() }, f: { value: 1 }, w: { value: new THREE.Vector4() }, dentro: { value: 0 }, h0: { value: VAZIA }, h1: { value: VAZIA }, h2: { value: VAZIA }, h3: { value: VAZIA } }, m = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: u,
      vertexShader: 'varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 v; uniform vec3 a,b,c,s,d; uniform float f, dentro; uniform vec4 w; uniform sampler2D h0,h1,h2,h3; void main(){ vec3 n = normalize(v); vec3 k = mix(b*1.5, a*1.3, smoothstep(0.,.65,n.y)); k = mix(k, c*.55, smoothstep(.03,-.12,n.y)); float W = dot(w, vec4(1.)); if (W > .001) { vec2 e = vec2(atan(n.z,n.x)*.1591549+.5, asin(clamp(n.y,-1.,1.))*.3183099+.5); vec3 h = (texture2D(h0,e).rgb*w.x + texture2D(h1,e).rgb*w.y + texture2D(h2,e).rgb*w.z + texture2D(h3,e).rgb*w.w)/W, md = mix(b*1.5, a*1.3, .5); vec3 L = mix(vec3(dot(md, vec3(.2126,.7152,.0722))), md, .5); k = mix(k, h*L, .65*min(W,1.)*mix(smoothstep(-.1,.05,n.y), 1., dentro)); } float q = max(dot(n,d),0.); k += s*f*(pow(q,220.)*16. + pow(q,18.)*.75); gl_FragColor = vec4(k,1.); }' });
    const g = new THREE.SphereGeometry(20, 40, 24); c.add(new THREE.Mesh(g, m));
    const pm = new THREE.PMREMGenerator(gl); let rt = null;
    refaz.current = () => {
      u.a.value.copy(LUZ.topo); u.b.value.copy(LUZ.fundo); u.c.value.copy(LUZ.base); u.s.value.copy(LUZ.sol); u.d.value.copy(LUZ.solPos).normalize(); u.f.value = LUZ.forca; u.dentro.value = LUZ.dentro;
      HDRIS.forEach((h, i) => { const t = fotos[h] && fotos[h].t; u['h' + i].value = t || VAZIA; u.w.value.setComponent(i, t ? LUZ['h_' + h] : 0); });
      const velho = rt; rt = pm.fromScene(c, 0.02); scene.environment = rt.texture; if (velho) velho.dispose();
    };
    visto.current = '';
    return () => { refaz.current = null; scene.environment = null; if (rt) rt.dispose(); pm.dispose(); g.dispose(); m.dispose(); };
  }, [gl, scene]);
  // o reflexo é caro: durante a passagem, refaz em poucas etapas
  useFrame(() => {
    scene.environmentIntensity = LUZ.reflexo * 1.9 * LUZ.brilho;
    HDRIS.forEach((h) => { if (LUZ['h_' + h] > 0) pedirFoto(h); });
    const k = prontas + ':' + LUZ.vez + ':' + Math.floor(LUZ.k * (leve ? 6 : 24));
    if (refaz.current && k !== visto.current) { visto.current = k; refaz.current(); }
  }, -0.9);
  return null;
}
