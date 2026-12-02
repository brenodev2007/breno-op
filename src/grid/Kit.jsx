import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { sorteio } from './mapas.js';

// Peças usadas por todos os cenários: materiais com relevo, formas arredondadas e instâncias.

// ---------- materiais PBR fotografados (ambientCG, CC0; em public/texturas) ----------
const FOTO = { calcamento: 'pedra', terra: 'folhas', xadrez: 'azulejo', metalico: 'metal' };
const TOM = { 'tabuas-62-40-25': ['madeira', '#a08a74'], 'tabuas-70-46-30': ['madeira', '#c9b299'], papel: ['papel', '#8a5b64'], ladrilho: ['concreto', '#c8ccd0'], casca: ['casca', '#8c7a66'], grama: ['grama', '#b9b598'], 'pedra-128-126-118': ['rocha', '#d0ccc2'] };
// a foto é decodificada fora da página (não trava); onde o navegador não sabe fazer isso, carrega do jeito comum
const DIRETO = typeof createImageBitmap === 'function' && typeof navigator !== 'undefined' && !/^((?!chrome|android).)*safari/i.test(navigator.userAgent);
let carregador;
const carregar = (url, pronto) => { carregador = carregador || (DIRETO ? new THREE.ImageBitmapLoader().setOptions({ imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }) : new THREE.ImageLoader()); carregador.load(url, pronto); };
const PROVISORIA = { c: '#77706a', n: '#8080ff', r: '#e6e6e6' };
const provisoria = (canal) => { const c = document.createElement('canvas'); c.width = c.height = 4; const g = c.getContext('2d'); g.fillStyle = PROVISORIA[canal]; g.fillRect(0, 0, 4, 4); return c; };
const fotos = {};
export function foto(nome, canal, rx, ry) {
  const k = nome + '_' + canal;
  if (!fotos[k]) { const f = (fotos[k] = { copias: [], ok: false }); f.t = new THREE.Texture(provisoria(canal)); f.t.flipY = !DIRETO; carregar(import.meta.env.BASE_URL + 'texturas/' + k + '.webp', (img) => { f.ok = true; f.t.image = img; f.copias.forEach((c) => c.dispose()); f.copias.forEach((c) => { c.needsUpdate = true; }); }); }
  const f = fotos[k], t = f.t.clone(); // as cópias dividem a mesma imagem na placa de vídeo
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; if (canal === 'c') t.colorSpace = THREE.SRGBColorSpace;
  f.copias.push(t); t.needsUpdate = true;
  return t;
}
const mats = {};
export function mat(nome, rx = 1, ry = 1, extra = {}) {
  const k = nome + rx + '/' + ry + JSON.stringify(extra);
  if (mats[k]) return mats[k];
  const [arq, tom] = TOM[nome] || [FOTO[nome] || nome, '#ffffff'];
  return (mats[k] = new THREE.MeshStandardMaterial({ color: tom, map: foto(arq, 'c', rx, ry), normalMap: foto(arq, 'n', rx, ry), roughnessMap: foto(arq, 'r', rx, ry), ...extra, roughness: 1 }));
}
// material escolhido no construtor (nome do arquivo, sem as trocas acima)
export function matPuro(nome, rx = 1, ry = 1) { const k = '=' + nome + rx + '/' + ry; return (mats[k] = mats[k] || new THREE.MeshStandardMaterial({ map: foto(nome, 'c', rx, ry), normalMap: foto(nome, 'n', rx, ry), roughnessMap: foto(nome, 'r', rx, ry) })); }
const lisos = {};
export const liso = (cor, extra = {}) => { const k = cor + JSON.stringify(extra); return (lisos[k] = lisos[k] || new THREE.MeshStandardMaterial({ color: cor, roughness: 0.75, ...extra })); };
export const brilho = (cor, forca = 2) => { const k = '*' + cor + forca; return (lisos[k] = lisos[k] || new THREE.MeshStandardMaterial({ color: '#000', emissive: cor, emissiveIntensity: forca })); };
export const MADEIRA = () => mat('tabuas', 0.5, 0.5);
export const MADEIRA_ESC = () => mat('tabuas-62-40-25', 0.5, 0.5);

// ---------- peças ----------
const caixas = {};
// caixa com cantos arredondados: pega luz nas bordas e não parece "bloco"
export const Bloco = ({ p, s, m, rot, b = 0.035 }) => {
  const k = s.map((v) => v.toFixed(3)).join('/') + b;
  const g = (caixas[k] = caixas[k] || new RoundedBoxGeometry(...s, 2, Math.min(b, Math.min(...s) * 0.4)));
  return <mesh geometry={g} material={m} position={p} rotation={rot} castShadow receiveShadow />;
};
export const Cil = ({ p, a, m, rot }) => <mesh position={p} rotation={rot} material={m} castShadow receiveShadow><cylinderGeometry args={[a[0], a[1], a[2], a[3] || 20]} /></mesh>;
export const Esfera = ({ p, r, m, s }) => <mesh position={p} scale={s} material={m} castShadow><sphereGeometry args={[r, 18, 14]} /></mesh>;
// peça torneada: perfil [raio, altura]
export function Torno({ p, perfil, m, seg = 24 }) {
  const pts = useMemo(() => perfil.map(([x, y]) => new THREE.Vector2(x, y)), []); // eslint-disable-line react-hooks/exhaustive-deps
  return <mesh position={p} material={m} castShadow receiveShadow><latheGeometry args={[pts, seg]} /></mesh>;
}
export const Piso = ({ w, d, m, p = [0, 0, 0] }) => <mesh rotation={[-Math.PI / 2, 0, 0]} position={[p[0], 0.002 + p[1], p[2]]} material={m} receiveShadow><planeGeometry args={[w, d]} /></mesh>;

// muitas cópias da mesma forma numa chamada só. itens: { p, s, r }
export function Copias({ itens, geo, m, sombra = true }) {
  const ref = useRef();
  useLayoutEffect(() => {
    const o = new THREE.Object3D();
    itens.forEach((it, i) => { o.position.set(...it.p); o.rotation.set(...(it.r || [0, 0, 0])); if (Array.isArray(it.s)) o.scale.set(...it.s); else o.scale.setScalar(it.s || 1); o.updateMatrix(); ref.current.setMatrixAt(i, o.matrix); if (it.cor) ref.current.setColorAt(i, new THREE.Color(it.cor)); });
    ref.current.instanceMatrix.needsUpdate = true; if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
    ref.current.computeBoundingSphere();
  }, [itens]);
  return <instancedMesh ref={ref} args={[geo, m, itens.length]} castShadow={sombra} receiveShadow raycast={() => null} />;
}

// esfera amassada: copas, pedras e arbustos
export function amassada(raio, det, forca, semente) {
  const g = new THREE.IcosahedronGeometry(raio, det), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = Math.sin(v.x * 5.1 + semente) * Math.cos(v.y * 4.3 - semente) + Math.sin(v.z * 6.7 + semente * 2) * 0.6; v.multiplyScalar(1 + n * forca); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g;
}

// Parede que some quando a câmera está atrás dela (dá para girar livremente e ver o interior)
const aux = new THREE.Vector3();
export function Recorte({ normal, d, children, rodape }) {
  const g = useRef();
  useFrame(({ camera }) => { if (g.current) g.current.visible = aux.set(...normal).dot(camera.position) > d; });
  return <group>{rodape}<group ref={g}>{children}</group></group>;
}
// sala: quatro paredes externas com rodapé, lambri e viga
export function Sala({ cols, rows, h = 3.6, m, lambri, topo, porta, enfeite = {} }) {
  const W = cols / 2, D = rows / 2, e = 0.3;
  const lados = [
    { k: 'n', n: [0, 0, 1], L: cols, p: [0, 0, -D - e / 2], ry: 0, d: D }, { k: 's', n: [0, 0, -1], L: cols, p: [0, 0, D + e / 2], ry: Math.PI, d: D },
    { k: 'o', n: [1, 0, 0], L: rows, p: [-W - e / 2, 0, 0], ry: Math.PI / 2, d: W }, { k: 'l', n: [-1, 0, 0], L: rows, p: [W + e / 2, 0, 0], ry: -Math.PI / 2, d: W }
  ];
  return lados.map(({ k, n, L, p, ry, d }) => {
    const furo = porta && porta.lado === k ? porta : null, meio = furo ? furo.x * (k === 's' ? -1 : 1) : 0;
    const partes = furo ? [[-L / 2 - e, meio - 1.1], [meio + 1.1, L / 2 + e]] : [[-L / 2 - e, L / 2 + e]];
    return (
      <Recorte key={k} normal={n} d={-d} rodape={partes.map(([a, b], i) => <group key={i} position={p} rotation={[0, ry, 0]}><Bloco p={[(a + b) / 2, 0.14, 0]} s={[b - a, 0.28, e]} m={topo} /></group>)}>
        <group position={p} rotation={[0, ry, 0]}>
          {partes.map(([a, b], i) => (
            <group key={i}>
              <mesh position={[(a + b) / 2, h / 2, 0]} material={m(Math.max(1, (b - a) / 4), h / 4)} castShadow receiveShadow><boxGeometry args={[b - a, h, e]} /></mesh>
              {lambri && <Bloco p={[(a + b) / 2, 0.55, e / 2 + 0.02]} s={[b - a, 1.1, 0.06]} m={lambri} />}
              <Bloco p={[(a + b) / 2, 1.14, e / 2 + 0.03]} s={[b - a, 0.08, 0.12]} m={topo} />
              <Bloco p={[(a + b) / 2, h + 0.08, 0]} s={[b - a, 0.22, e + 0.16]} m={topo} />
            </group>
          ))}
          {furo && <><Bloco p={[meio, h - 0.45, 0]} s={[2.4, 0.9, e]} m={topo} />{[-1.1, 1.1].map((x) => <Bloco key={x} p={[meio + x, (h - 0.9) / 2, 0]} s={[0.2, h - 0.9, e + 0.14]} m={topo} />)}<Bloco p={[meio - 0.95, 1.3, e / 2 + 0.55]} rot={[0, -1.2, 0]} s={[1.3, 2.5, 0.1]} m={MADEIRA()} /></>}
          {Array.from({ length: Math.floor(L / 4) - 1 }, (_, i) => -L / 2 + 4 * (i + 1)).filter((x) => !furo || Math.abs(x - meio) > 1.6).map((x) => <Bloco key={x} p={[x, h / 2, e / 2 + 0.06]} s={[0.22, h, 0.16]} m={topo} />)}
          {enfeite[k]}
        </group>
      </Recorte>
    );
  });
}
// janela com vidro (encostada na parede, de frente para +z)
export const Janela = ({ x, y = 2.1, w = 1.3, h = 1.5, luz = '#5f7ea8', forca = 0.5 }) => (
  <group position={[x, y, 0.17]}>
    <mesh material={brilho(luz, forca)}><planeGeometry args={[w, h]} /></mesh>
    {[-w / 2, 0, w / 2].map((a) => <Bloco key={a} p={[a, 0, 0.02]} s={[0.07, h + 0.1, 0.08]} m={MADEIRA_ESC()} />)}
    {[-h / 2, 0, h / 2].map((a) => <Bloco key={a} p={[0, a, 0.02]} s={[w + 0.1, 0.07, 0.08]} m={MADEIRA_ESC()} />)}
  </group>
);
export const Quadro = ({ x, y = 2.1, w = 0.9, h = 1.1, cor = '#33413a' }) => <group position={[x, y, 0.2]}><Bloco p={[0, 0, 0]} s={[w, h, 0.07]} m={liso('#8a6a32', { metalness: 0.6, roughness: 0.35 })} /><mesh position={[0, 0, 0.04]} material={liso(cor)}><planeGeometry args={[w - 0.16, h - 0.16]} /></mesh></group>;

export function Barril({ p }) {
  return (
    <group position={p}>
      <Torno p={[0, 0, 0]} perfil={[[0, 0], [0.29, 0], [0.36, 0.25], [0.39, 0.48], [0.36, 0.71], [0.29, 0.96], [0.26, 0.96], [0.25, 0.92], [0, 0.92]]} m={MADEIRA()} />
      {[[0.2, 0.36], [0.76, 0.36]].map(([y, r]) => <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]} material={liso('#2b2c2e', { metalness: 0.8, roughness: 0.4 })} castShadow><torusGeometry args={[r, 0.024, 8, 28]} /></mesh>)}
    </group>
  );
}
// chama em HDR: miolo branco, corpo laranja, pontas vermelhas e base azulada; as línguas sobem e se soltam
const CHAMA = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { t: { value: 0 } },
  vertexShader: `varying vec2 u; varying float f; void main(){ u = uv; vec3 o = modelMatrix[3].xyz; f = fract(dot(o.xz, vec2(.37,.71)) + o.y*.53)*31.;
    vec3 d = normalize(cameraPosition - o), cima = normalize(mix(vec3(0.,1.,0.), vec3(viewMatrix[0].y, viewMatrix[1].y, viewMatrix[2].y), .55*abs(d.y)*abs(d.y))), lado = normalize(cross(cima, d));
    vec2 s = vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz))*vec2(1.25,1.3); vec2 p = position.xy + vec2(0., .07); gl_Position = projectionMatrix*viewMatrix*vec4(o + lado*p.x*s.x + cima*p.y*s.y, 1.); }`,
  fragmentShader: `varying vec2 u; varying float f; uniform float t;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
    float n(vec2 p){ vec2 i = floor(p), q = fract(p); q = q*q*(3.-2.*q); return mix(mix(h(i),h(i+vec2(1,0)),q.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),q.x), q.y); }
    float fb(vec2 p){ return n(p)*.5 + n(p*2.03+7.1)*.28 + n(p*4.1+3.3)*.15 + n(p*8.3+1.7)*.07; }
    void main(){ float y = u.y, T = t*1.15 + f; vec2 p = vec2(u.x-.5, y);
      float w1 = fb(vec2(p.x*3.+f, y*2.2 - T*1.9)), w2 = fb(vec2(p.x*7.-f, y*4.5 - T*3.3) + w1*1.6);
      p.x += (w1-.5)*.34*y + sin(T*2.3 + y*4.)*.03*y;                          // a chama ondula mais no alto
      float larg = .26*pow(max(0.,1.-y*.96), .62)*smoothstep(-.06,.2,y);      // gota: base cheia, ponta fina
      float c = 1. - abs(p.x)/max(larg,.001) ; float k = c*.95 + (w2-.5)*(1.1+y*1.9) - y*.32;
      float a = smoothstep(.02,.42,k)*smoothstep(1.,.7,y)*smoothstep(0.,.05,y);
      float q = clamp(k*1.15 - y*.5 + .12, 0., 1.);
      vec3 cor = mix(vec3(1.5,.13,.012), vec3(3.4,.88,.1), smoothstep(.04,.4,q)); cor = mix(cor, vec3(4.,1.75,.34), smoothstep(.36,.75,q)); cor = mix(cor, vec3(5.,3.3,1.25), smoothstep(.78,1.05,q));
      cor += vec3(.05,.16,.62)*smoothstep(.17,.02,y)*smoothstep(0.,.4,c);
      gl_FragColor = vec4(cor*a*(.82+.18*n(vec2(T*5.,f))), a); }`
});
export function Relogio() { useFrame((s) => { CHAMA.uniforms.t.value = s.clock.elapsedTime; }); return null; }
export const Fogo = ({ p, s = 1 }) => <mesh position={p} scale={[s, s, s]} material={CHAMA} raycast={() => null}><planeGeometry args={[0.8, 1.1]} /></mesh>;
export const Vela = ({ p }) => <group position={p}><Cil p={[0, 0.07, 0]} a={[0.03, 0.035, 0.14, 10]} m={liso('#e6dcc0')} /><Fogo p={[0, 0.2, 0]} s={0.18} /></group>;

// partículas no ar: poeira, vaga-lumes ou chuva
export function Particulas({ cols, rows, tipo = 'poeira', n = 220 }) {
  const ref = useRef();
  const alt = tipo === 'chuva' ? 12 : 4;
  const geo = useMemo(() => {
    const r = sorteio(91), v = [];
    for (let i = 0; i < n; i++) { const x = (r() - 0.5) * cols, y = r() * alt, z = (r() - 0.5) * rows; v.push(x, y, z); if (tipo === 'chuva') v.push(x, y + 0.45, z); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); return g;
  }, [cols, rows, n, tipo, alt]);
  useFrame((s, dt) => {
    const a = geo.attributes.position, t = s.clock.elapsedTime;
    if (tipo === 'chuva') { for (let i = 0; i < a.count; i += 2) { let y = a.getY(i) - Math.min(dt, 0.05) * 15; if (y < 0) y += alt; a.setY(i, y); a.setY(i + 1, y + 0.45); } } else for (let i = 0; i < a.count; i++) { a.setY(i, 0.3 + (a.getY(i) - 0.3 + Math.min(dt, 0.05) * 0.06) % alt); a.setX(i, a.getX(i) + Math.sin(t * 0.5 + i) * 0.0018); }
    a.needsUpdate = true;
  });
  if (tipo === 'chuva') return <lineSegments ref={ref} geometry={geo} frustumCulled={false} raycast={() => null}><lineBasicMaterial color="#9fb4cc" transparent opacity={0.22} /></lineSegments>;
  return <points ref={ref} geometry={geo} frustumCulled={false} raycast={() => null}><pointsMaterial size={tipo === 'vagalume' ? 0.08 : 0.03} color={tipo === 'vagalume' ? '#ffe58a' : '#ffe6c0'} transparent opacity={tipo === 'vagalume' ? 0.9 : 0.45} depthWrite={false} blending={THREE.AdditiveBlending} /></points>;
}

// reflexos do ambiente (gerados localmente, sem baixar nada)
export function Reflexos({ forca }) {
  const { gl, scene } = useThree();
  useLayoutEffect(() => {
    const pm = new THREE.PMREMGenerator(gl), alvo = pm.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = alvo.texture;
    return () => { scene.environment = null; alvo.dispose(); pm.dispose(); };
  }, [gl, scene]);
  useLayoutEffect(() => { scene.environmentIntensity = forca; }, [scene, forca]);
  return null;
}
