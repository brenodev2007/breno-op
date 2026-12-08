import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Uma casa tem dezenas de peças (vigas, tábuas, palha). Aqui elas viram uma malha por material,
// e todas as casas iguais são desenhadas juntas: centenas de objetos passam a ser meia dúzia.
const prontos = {};
// agrupa por pedaço do mapa (poucas cópias ficam juntas)
const LADO = 30;
export function pedacos(itens, pos, peso = 1e9) { if (itens.length < 6 || itens.length * peso < 25000) return [['0', itens]]; const g = {}; itens.forEach((it) => { const [x, , z] = pos(it), k = Math.floor(x / LADO) + '/' + Math.floor(z / LADO); (g[k] = g[k] || []).push(it); }); return Object.entries(g); }
const limpa = (g0, cor) => {
  const g = g0.clone();
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  Object.keys(g.attributes).forEach((k) => { if (!['position', 'normal', 'uv', cor ? 'color' : ''].includes(k)) g.deleteAttribute(k); });
  const b = new THREE.BufferGeometry(); ['position', 'normal', 'uv', ...(cor ? ['color'] : [])].forEach((k) => { const a = g.attributes[k], puro = a.array instanceof Float32Array && !a.isInterleavedBufferAttribute, f = puro ? a.array.slice(0, a.count * a.itemSize) : new Float32Array(a.count * a.itemSize); if (!puro) for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) f[i * a.itemSize + c] = a.getComponent(i, c); b.setAttribute(k, new THREE.BufferAttribute(f, a.itemSize)); });
  const n = b.attributes.position.count; b.setIndex(new THREE.BufferAttribute(g.index ? Uint32Array.from(g.index.array) : Uint32Array.from({ length: n }, (_, i) => i), 1)); // com índice, cada vértice é calculado uma vez só
  return b;
};
function fundir(raiz) {
  raiz.updateWorldMatrix(true, true);
  const inv = raiz.matrixWorld.clone().invert(), por = new Map(), soltos = [], m = new THREE.Matrix4(), im = new THREE.Matrix4(), cor = new THREE.Color();
  const poe = (mat, sombra, colorido, g, recebe = true) => { const k = mat.uuid + sombra + colorido + recebe; if (!por.has(k)) por.set(k, { mat, sombra, colorido, recebe, gs: [] }); por.get(k).gs.push(g); }; // recebe: sombra por cima (pontas finas ficam sem, senão a sombra das tochas serrilha)
  raiz.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    m.multiplyMatrices(inv, o.matrixWorld);
    // fogo e afins giram para a câmera no shader: continuam separados
    if (o.material.isShaderMaterial) { soltos.push({ geo: o.geometry, mat: o.material, m: m.clone() }); return; }
    if (o.isInstancedMesh) {
      const base = limpa(o.geometry), n = base.attributes.position.count, col = !!o.instanceColor;
      for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, im); const g = base.clone().applyMatrix4(im.premultiply(m)); if (col) { o.getColorAt(i, cor); const c = new Float32Array(n * 3); for (let k = 0; k < n; k++) cor.toArray(c, k * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); } poe(o.material, o.castShadow, col, g); }
    } else { const c = !!(o.material.vertexColors && o.geometry.attributes.color); poe(o.material, o.castShadow, c, limpa(o.geometry, c).applyMatrix4(m), !o.userData.semSombra); }
  });
  const partes = [...por.values()].map(({ mat, sombra, colorido, recebe, gs }) => { let mt = mat; if (colorido && !mat.vertexColors) { mt = mat.clone(); mt.vertexColors = true; if (mat.userData.vento) { mt.onBeforeCompile = mat.onBeforeCompile; mt.customProgramCacheKey = mat.customProgramCacheKey; } } return { geo: mergeGeometries(gs), mat: mt, sombra, recebe }; });
  return { partes, soltos: soltos.map((s) => { const p = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Vector3(); s.m.decompose(p, q, e); return { geo: s.geo, mat: s.mat, p, s: e.x }; }) };
}
const pronto0 = (k) => (prontos[k] ? prontos[k].partes.reduce((s, x) => s + x.geo.index.count / 3, 0) : 1e9);
// coisa pequena e longe ocuparia poucos pixels: não é desenhada
const centro = new THREE.Vector3();
export function sumirLonge(im, camera, raio) { if (!im || !im.boundingSphere) return; const d = camera.position.distanceTo(centro.copy(im.boundingSphere.center)) - im.boundingSphere.radius; im.visible = d < 12 || raio / d > (im.visible ? 0.011 : 0.0125); }
function Instancias({ geo, mat, sombra, recebe = true, itens }) {
  const ref = useRef(), cabe = Math.ceil(itens.length / 16) * 16; // folga: mudar a quantidade não recria o lote
  const raio = useMemo(() => { if (!geo.boundingSphere) geo.computeBoundingSphere(); return geo.boundingSphere.radius * Math.max(...itens.map((i) => i.s)); }, [geo, itens]);
  useFrame(({ camera }) => sumirLonge(ref.current, camera, raio));
  useLayoutEffect(() => { const o = new THREE.Object3D(); itens.forEach((it, i) => { o.position.set(...it.p); o.rotation.set(0, it.r, 0); o.scale.setScalar(it.s); o.updateMatrix(); ref.current.setMatrixAt(i, o.matrix); }); ref.current.count = itens.length; ref.current.instanceMatrix.needsUpdate = true; ref.current.computeBoundingSphere(); }, [itens, cabe]);
  return <instancedMesh ref={ref} args={[geo, mat, cabe]} castShadow={sombra} receiveShadow={recebe} raycast={() => null} />;
}
// itens: { id, p: [x, y, z], r, s }
export default function Fundido({ k, Comp, itens, sombra = true }) {
  const peso = pronto0(k), grupos = useMemo(() => pedacos(itens, (i) => i.p, peso), [itens, peso]);
  const g = useRef(), [pronto, setPronto] = useState(prontos[k] || null);
  useLayoutEffect(() => { if (!pronto && g.current) setPronto((prontos[k] = prontos[k] || fundir(g.current))); }, [k, pronto]);
  if (!pronto) return <group ref={g} position={[0, -500, 0]}><Comp /></group>;
  return (
    <>
      {grupos.map(([q, l]) => pronto.partes.map((x, i) => <Instancias key={q + ':' + i + ':' + Math.ceil(l.length / 16)} {...x} sombra={sombra && x.sombra} itens={l} />))}
      {pronto.soltos.length > 0 && itens.map((it) => <group key={it.id} position={it.p} rotation={[0, it.r, 0]} scale={it.s}>{pronto.soltos.map((s, i) => <mesh key={i} geometry={s.geo} material={s.mat} position={s.p} scale={s.s} raycast={() => null} />)}</group>)}
    </>
  );
}
