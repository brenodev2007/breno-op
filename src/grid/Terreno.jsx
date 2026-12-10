import { comVento } from './vento.js';
import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { LUZ } from './luzCeu.js';
import { foto } from './Kit.jsx';
import { acertar } from './relevo.js';
import { CLIMAS } from './clima.js';
import Fundido, { pedacos, sumirLonge } from './Fundir.jsx';
import { PANTANO } from './Pantano.jsx';
import { Arvores, ramo } from './Presets.jsx';
import { useArquivo } from './arquivoLocal.js';
import { sorteio } from './mapas.js';

const NATURAIS = ['mata', 'terra', 'folhas', 'grama', 'rocha', 'lama', 'cascalho', 'neve', 'penedo'];
export const natural = (p) => NATURAIS.includes(p);

// acrescenta ao material: rocha nas encostas, leito nos rios, neve e chão molhado
export function comClima(m, { leito = false, sumir = 0 } = {}) {
  const u = { tRo: { value: foto('penedo', 'c', 1, 1) }, tLe: { value: foto('leito', 'c', 1, 1) }, tNe: { value: foto('neve', 'c', 1, 1) }, uNeve: { value: 0 }, uMol: { value: 0 }, uSumir: { value: sumir } };
  m.userData.u = u;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; varying vec3 vNw; ${leito ? 'attribute float aLeito; attribute float aFora; varying float vL; varying float vF;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvW = (modelMatrix*vec4(position,1.)).xyz; vNw = normalize(mat3(modelMatrix)*normal); ${leito ? 'vL = aLeito; vF = aFora;' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; varying vec3 vNw; uniform sampler2D tRo, tLe, tNe; uniform float uNeve, uMol, uSumir; float qNeve; ${leito ? 'varying float vL; varying float vF;' : ''}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        ${leito ? `{ vec2 g = vMapUv; vec3 b1 = texture2D(map, vec2(g.x*.62-g.y*.71, g.x*.71+g.y*.62)*.83+.37).rgb; float mq = texture2D(tRo, vW.xz*.031).r*.6 + texture2D(tRo, vW.zx*.113).r*.4; diffuseColor.rgb = mix(diffuseColor.rgb, b1, smoothstep(.22,.42,mq)); }` : ''}
        float gr = fract(52.98*fract(dot(gl_FragCoord.xy, vec2(.0671,.00584))));
        ${leito ? `if (uSumir > 0. && vF > uSumir + gr*26.) discard;
        vec3 ro = mix(texture2D(tRo, vW.xz*.21).rgb, mix(texture2D(tRo, vW.xy*.19).rgb, texture2D(tRo, vW.zy*.19).rgb, step(abs(vNw.z), abs(vNw.x))), smoothstep(.85,.6,vNw.y));
        float macro = texture2D(tRo, vW.xz*.017).r;
        float m2 = texture2D(tRo, vW.zx*.0063+.4).r; diffuseColor.rgb *= .5 + macro*.7 + m2*.7;
        diffuseColor.rgb = mix(diffuseColor.rgb, ro*.8, smoothstep(.86, .68, vNw.y + (macro-.35)*.2));
        diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(tLe, vW.xz*.27).rgb*mix(1., .5, smoothstep(.5,1.,vL)), smoothstep(.16, .5, vL + (macro-.35)*.3));` : ''}
        qNeve = uNeve*smoothstep(.35, .8, vNw.y + (texture2D(tNe, vW.xz*.05).r-.6)*.5*(1.-uNeve));
        ${leito ? 'qNeve = max(qNeve, smoothstep(24., 38., vW.y + macro*14.)*smoothstep(.45,.7,vNw.y)); qNeve *= 1.-smoothstep(.2,.5,vL);' : ''}
        diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(tNe, vW.xz*.2).rgb*.95, qNeve);
        diffuseColor.rgb *= 1. - .38*uMol*(1.-qNeve);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, roughnessFactor*.42, uMol*(1.-qNeve)*smoothstep(.6,.95,vNw.y));');
  };
  m.customProgramCacheKey = () => 'clima' + leito;
  return m;
}
export function aplicarClima(m, clima) { const c = CLIMAS[clima] || CLIMAS.limpo, u = m.userData.u; if (u) { u.uNeve.value = c.neve; u.uMol.value = c.molhado; } }
export function materialChao(nome, opc, rx = 1 / 3) {
  const m = new THREE.MeshStandardMaterial({ map: foto(nome, 'c', rx, rx), normalMap: foto(nome, 'n', rx, rx), roughnessMap: foto(nome, 'r', rx, rx) });
  return comClima(m, opc);
}

const o23 = (l) => [['arvore_garra_longe', l[2]], ['arbusto_longe', l[3]]].map(([k, it]) => it.length > 0 && <Fundido key={k} k={k} Comp={PANTANO[k]} itens={it} sombra={false} />);
// valor que só acompanha depois que para de mudar (o capim não é replantado a cada pincelada)
function useAtrasado(v, ms) { const [a, setA] = useState(v); useEffect(() => { if (a === v) return undefined; const t = setTimeout(() => setA(v), ms); return () => clearTimeout(t); }, [v, ms]); return a; } // eslint-disable-line react-hooks/exhaustive-deps
const PERTO = 20;

// O chão inteiro é uma malha só: fina dentro do mapa, cada vez mais larga até o horizonte
export function Terreno({ H, cols, rows, piso, clima, sumir, ...eventos }) {
  const ant = useRef(null);
  const geo = useMemo(() => {
    // caverna: o chão acaba nas bordas do mapa (fora dele não há nada)
    const eixo = (n) => { const d = []; if (H.fechado) { for (let v = -n / 2; v <= n / 2 + 0.01; v += 0.5) d.push(v); return d; } for (let v = -n / 2 - 8; v <= n / 2 + 8.01; v += 0.5) d.push(v); const f = []; let p = 1, v = n / 2 + 8; while (v < 460) { v += p; p *= 1.115; f.push(v); } return [...f.map((k) => -k).reverse(), ...d, ...f]; };
    const X = eixo(cols), Z = eixo(rows), n = X.length * Z.length, P = new Float32Array(n * 3), U = new Float32Array(n * 2), L = new Float32Array(n), F = new Float32Array(n), I = new Uint32Array((X.length - 1) * (Z.length - 1) * 6);
    const v = ant.current && ant.current.k === H.longe ? ant.current : null;
    let i = 0; Z.forEach((z) => X.forEach((x) => { P[i * 3] = x; P[i * 3 + 1] = v && H.fora(x, z) > PERTO ? v.P[i * 3 + 1] : H.em(x, z); P[i * 3 + 2] = z; U[i * 2] = x; U[i * 2 + 1] = -z; L[i] = H.leito(x, z); F[i] = H.fora(x, z); i++; }));
    i = 0; for (let j = 0; j < Z.length - 1; j++) for (let k = 0; k < X.length - 1; k++) { const a = j * X.length + k; I[i++] = a; I[i++] = a + X.length; I[i++] = a + 1; I[i++] = a + 1; I[i++] = a + X.length; I[i++] = a + X.length + 1; }
    ant.current = { k: H.longe, P };
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('aLeito', new THREE.BufferAttribute(L, 1)); g.setAttribute('aFora', new THREE.BufferAttribute(F, 1)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeVertexNormals(); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1500);
    return g;
  }, [H, cols, rows]);
  useEffect(() => () => geo.dispose(), [geo]);
  const m = useMemo(() => materialChao(piso, { leito: true, sumir }), [piso, sumir]);
  useEffect(() => { aplicarClima(m, clima); }, [m, clima]);
  // clique: segue o relevo por conta (muito mais rápido que testar cada triângulo)
  const raio = useMemo(() => function raycast(rc, hits) { const t = acertar(H, rc.ray.origin, rc.ray.direction); if (t === null) return; hits.push({ distance: t, point: rc.ray.origin.clone().addScaledVector(rc.ray.direction, t), object: this }); }, [H]);
  return <mesh geometry={geo} material={m} receiveShadow raycast={raio} {...eventos} />;
}

// ---- céu ----
export function Ceu({ panorama, giro = 0 }) {
  const g = useRef(), { camera } = useThree();
  useFrame(() => { if (g.current) g.current.position.copy(camera.position); grad.uniforms.a.value.copy(LUZ.topo); grad.uniforms.b.value.copy(LUZ.fundo); });
  const grad = useMemo(() => new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() } }, vertexShader: 'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 v;uniform vec3 a,b;void main(){gl_FragColor=vec4(mix(b,a,smoothstep(-.04,.55,v.y)),1.);}' }), []);
  return <group ref={g}><mesh material={grad} renderOrder={-10} raycast={() => null} frustumCulled={false}><sphereGeometry args={[500, 32, 20]} /></mesh>{panorama && <Panorama key={panorama} url={panorama} giro={giro} />}</group>;
}
function Panorama({ url, giro }) {
  const pronto = useArquivo(url.startsWith('pano:') ? `${import.meta.env.BASE_URL}panoramas/${url.slice(5)}.webp` : url);
  const m = useMemo(() => new THREE.MeshBasicMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, visible: false }), []);
  useEffect(() => {
    if (!pronto) return undefined; let vivo = true;
    const t = new THREE.TextureLoader().load(pronto, (x) => { if (!vivo) return; x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; const i = x.image, p = i.width / i.height; m.userData.esf = p > 1.85; x.wrapS = THREE.MirroredRepeatWrapping; if (!m.userData.esf) x.repeat.x = Math.max(2, Math.round(9 / p / 2) * 2); else { x.wrapS = THREE.RepeatWrapping; x.repeat.x = -1; } m.map = x; m.visible = true; m.needsUpdate = true; if (ref.current) { ref.current.children[0].visible = m.userData.esf; ref.current.children[1].visible = !m.userData.esf; } });
    return () => { vivo = false; t.dispose(); };
  }, [pronto, m]);
  const ref = useRef();
  useFrame(() => { m.color.copy(LUZ.tinta); });
  // foto 360° vira esfera; foto comum vira uma faixa que dá a volta no horizonte
  return <group ref={ref} rotation={[0, giro, 0]}><mesh material={m} renderOrder={-9} raycast={() => null} frustumCulled={false}><sphereGeometry args={[480, 60, 40]} /></mesh><mesh material={m} renderOrder={-9} visible={false} position={[0, 60, 0]} raycast={() => null} frustumCulled={false}><cylinderGeometry args={[470, 470, 330, 64, 1, true]} /></mesh></group>;
}

// ---- árvores e capim espalhados (modelos escaneados, desenhados em lote) ----
const url = (k) => `${import.meta.env.BASE_URL}pecas/${k}.glb`;
const CLARO = /capim|grama|mato|urtiga|arbusto|moita|vinca|celandina|fern|frondosa|shrub/;
// divide o mapa em pedaços: o que está fora da tela nem é enviado para a placa de vídeo
export function Lote(props) { const p = useMemo(() => pedacos(props.itens, (i) => i.p), [props.itens]); return p.map(([q, l]) => <LoteUm key={q} {...props} itens={l} />); }
const alvoR = new THREE.Vector3();
function LoteUm({ k, itens, sombra = true, clima, receber = true, ralo }) { // itens: { p, r, s }
  const { scene } = useGLTF(url(k));
  const partes = useMemo(() => { if (scene.userData.lote) return scene.userData.lote; const l = []; scene.updateWorldMatrix(true, true); scene.traverse((o) => { if (o.isMesh) { const m = o.material.clone(); m.side = THREE.DoubleSide; if (m.map && (m.transparent || m.alphaTest)) { m.transparent = false; m.alphaTest = 0.4; m.depthWrite = true; } if (CLARO.test(k) && m.color) m.color.multiplyScalar(1.7); comClima(m); l.push({ g: o.geometry, m, w: o.matrixWorld.clone() }); } }); return (scene.userData.lote = l); }, [scene]);
  useEffect(() => { partes.forEach(({ m }) => aplicarClima(m, clima)); }, [partes, clima]);
  // vento: capim e moitas vergam mais; árvores só balançam a copa
  useMemo(() => { partes.forEach(({ g, m }) => { if (!g.boundingBox) g.computeBoundingBox(); comVento(m, { alt: Math.max(0.05, g.boundingBox.max.y), amp: CLARO.test(k) ? 0.14 : 0.035 }); }); }, [partes, k]);
  const refs = useRef([]);
  useLayoutEffect(() => {
    const o = new THREE.Object3D(), t = new THREE.Matrix4();
    partes.forEach(({ w }, j) => { const im = refs.current[j]; if (!im) return; itens.forEach((it, i) => { o.position.set(...it.p); o.rotation.set(0, it.r || 0, 0); o.scale.setScalar(it.s || 1); o.updateMatrix(); im.setMatrixAt(i, t.multiplyMatrices(o.matrix, w)); }); im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); });
  }, [itens, partes]);
  // capim: longe da câmera desenha menos tufos (a diferença não aparece a essa distância)
  const raios = useMemo(() => partes.map(({ g, w }) => { if (!g.boundingSphere) g.computeBoundingSphere(); return g.boundingSphere.radius * w.getMaxScaleOnAxis() * Math.max(0, ...itens.map((i) => i.s || 1)); }), [partes, itens]);
  useFrame(({ camera }) => { refs.current.forEach((im, j) => sumirLonge(im, camera, raios[j] || 1)); if (!ralo) return; refs.current.forEach((im) => { if (!im || !im.boundingSphere) return; const d = Math.max(0, camera.position.distanceTo(alvoR.copy(im.boundingSphere.center)) - im.boundingSphere.radius * 0.6); im.count = Math.ceil(itens.length * Math.max(0.3, Math.min(1, 1.25 - d / 70))); }); });
  if (!itens.length) return null;
  return partes.map(({ g, m }, j) => <instancedMesh key={j + ':' + itens.length} ref={(r) => { refs.current[j] = r; }} args={[g, m, itens.length]} castShadow={sombra} receiveShadow={receber} raycast={() => null} />);
}
// mata em volta do mapa
export const MataLonge = memo(function MataLonge({ H: H0, cols, rows, clima, dens = 1, tipo = 'mista' }) {
  const H = useAtrasado(H0, 450);
  useEffect(() => { aplicarClima(ramo(), clima); }, [clima]);
  const l = useMemo(() => {
    const r = sorteio(77), o = [[], [], [], []], max = Math.round(260 * dens), alc = 52;
    for (let i = 0, n = 0; i < 6000 && n < max; i++) { const x = (r() - 0.5) * (cols + alc * 2), z = (r() - 0.5) * (rows + alc * 2), f = H.fora(x, z); if (f < 2.5 || r() < f / alc * 0.75) continue; const y = H.em(x, z), inc = Math.abs(H.em(x + 1, z) - y) + Math.abs(H.em(x, z + 1) - y); if (inc > 1.5 || H.leito(x, z) > 0.1 || y < -1.2) continue; const q = r(), it = { id: i, p: [x, y - 0.12, z], r: r() * 6.28, s: 1 + r() * 0.9 }; const naAgua = H.alagado && y < -0.12; if (naAgua && q > 0.5) continue; if (tipo === 'retorcida') { if (q < 0.3 || naAgua) o[2].push({ ...it, s: 0.9 + r() * 0.9 }); else o[3].push({ ...it, s: 0.9 + r() * 1.1 }); } else if (tipo === 'frondosa' ? q < 0.15 : tipo === 'coniferas' || q < 0.8) o[0].push([x, z, y - 0.1, 0.85 + r() * 0.7]); else o[1].push(it); n++; }
    return o;
  }, [H, cols, rows, dens, tipo]);
  return <>{o23(l)}<Arvores key={l[0].length} itens={l[0]} sombra={false} alta={1.25} /><Lote k="frondosa_longe" itens={l[1]} clima={clima} sombra={false} receber={false} /></>;
});
// capim e plantinhas no chão natural, desviando de pisos, água, paredes e elementos
export const Rasteira = memo(function Rasteira({ H: H0, cols, rows, pisos, agua, clima, dens = 1, bloq: b0 }) {
  const H = useAtrasado(H0, 350), bloq = useAtrasado(b0, 350);
  const l = useMemo(() => {
    const r = sorteio(19), o = { capim_alto: [], capim: [], celandina: [], vinca: [], cascas: [] }, n = Math.round(Math.min(4200, cols * rows * 1.5) * dens), fora = 10;
    const livre = (k) => !(pisos || {})[k] && !(agua || {})[k] && !bloq.has(k);
    for (let i = 0; i < n; i++) {
      const x = (r() - 0.5) * (cols + fora * 2), z = (r() - 0.5) * (rows + fora * 2), k = Math.floor(x + cols / 2) + ',' + Math.floor(z + rows / 2);
      const man = Math.sin(x * 0.31) * Math.cos(z * 0.27 + x * 0.1); if (man < -0.35 + r() * 0.5 - 0.35 || !livre(k) || H.leito(x, z) > 0.28 || (H.alagado && H.fora(x, z) > 0)) continue;
      const q = r(), t = q < 0.5 ? 'capim_alto' : q < 0.93 ? 'capim' : q < 0.96 ? 'celandina' : q < 0.985 ? 'vinca' : 'cascas';
      o[t].push({ p: [x, H.em(x, z) - 0.02, z], r: r() * 6.28, s: ({ capim_alto: 3.6, capim: 3.2, celandina: 1, vinca: 1, cascas: 0.5 })[t] * (0.6 + r() * 0.8) });
    }
    return Object.entries(o);
  }, [H, cols, rows, dens, pisos, agua, bloq]);
  return l.map(([k, itens]) => <Lote key={k} k={k} itens={itens} clima={clima} sombra={false} ralo />);
});
