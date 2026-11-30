import { useLayoutEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Uma casa tem dezenas de peças (vigas, tábuas, palha). Aqui elas viram uma malha por material,
// e todas as casas iguais são desenhadas juntas: centenas de objetos passam a ser meia dúzia.
const prontos = {};
const limpa = (g0, cor) => {
  let g = g0.index ? g0.toNonIndexed() : g0.clone();
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  Object.keys(g.attributes).forEach((k) => { if (!['position', 'normal', 'uv', cor ? 'color' : ''].includes(k)) g.deleteAttribute(k); });
  const b = new THREE.BufferGeometry(); ['position', 'normal', 'uv', ...(cor ? ['color'] : [])].forEach((k) => { const a = g.attributes[k], f = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) f[i * a.itemSize + c] = a.getComponent(i, c); b.setAttribute(k, new THREE.BufferAttribute(f, a.itemSize)); });
  return b;
};
function fundir(raiz) {
  raiz.updateWorldMatrix(true, true);
  const inv = raiz.matrixWorld.clone().invert(), por = new Map(), soltos = [], m = new THREE.Matrix4(), im = new THREE.Matrix4(), cor = new THREE.Color();
  const poe = (mat, sombra, colorido, g) => { const k = mat.uuid + sombra + colorido; if (!por.has(k)) por.set(k, { mat, sombra, colorido, gs: [] }); por.get(k).gs.push(g); };
  raiz.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    m.multiplyMatrices(inv, o.matrixWorld);
    // fogo e afins giram para a câmera no shader: continuam separados
    if (o.material.isShaderMaterial) { soltos.push({ geo: o.geometry, mat: o.material, m: m.clone() }); return; }
    if (o.isInstancedMesh) {
      const base = limpa(o.geometry), n = base.attributes.position.count, col = !!o.instanceColor;
      for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, im); const g = base.clone().applyMatrix4(im.premultiply(m)); if (col) { o.getColorAt(i, cor); const c = new Float32Array(n * 3); for (let k = 0; k < n; k++) cor.toArray(c, k * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); } poe(o.material, o.castShadow, col, g); }
    } else { const c = !!(o.material.vertexColors && o.geometry.attributes.color); poe(o.material, o.castShadow, c, limpa(o.geometry, c).applyMatrix4(m)); }
  });
  const partes = [...por.values()].map(({ mat, sombra, colorido, gs }) => { let mt = mat; if (colorido && !mat.vertexColors) { mt = mat.clone(); mt.vertexColors = true; } return { geo: mergeGeometries(gs), mat: mt, sombra }; });
  return { partes, soltos: soltos.map((s) => { const p = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Vector3(); s.m.decompose(p, q, e); return { geo: s.geo, mat: s.mat, p, s: e.x }; }) };
}
function Instancias({ geo, mat, sombra, itens }) {
  const ref = useRef();
  useLayoutEffect(() => { const o = new THREE.Object3D(); itens.forEach((it, i) => { o.position.set(...it.p); o.rotation.set(0, it.r, 0); o.scale.setScalar(it.s); o.updateMatrix(); ref.current.setMatrixAt(i, o.matrix); }); ref.current.instanceMatrix.needsUpdate = true; ref.current.computeBoundingSphere(); }, [itens]);
  return <instancedMesh ref={ref} args={[geo, mat, itens.length]} castShadow={sombra} receiveShadow raycast={() => null} />;
}
// itens: { id, p: [x, y, z], r, s }
export default function Fundido({ k, Comp, itens }) {
  const g = useRef(), [pronto, setPronto] = useState(prontos[k] || null);
  useLayoutEffect(() => { if (!pronto && g.current) setPronto((prontos[k] = prontos[k] || fundir(g.current))); }, [k, pronto]);
  if (!pronto) return <group ref={g} position={[0, -500, 0]}><Comp /></group>;
  return (
    <>
      {pronto.partes.map((x, i) => <Instancias key={i + ':' + itens.length} {...x} itens={itens} />)}
      {pronto.soltos.length > 0 && itens.map((it) => <group key={it.id} position={it.p} rotation={[0, it.r, 0]} scale={it.s}>{pronto.soltos.map((s, i) => <mesh key={i} geometry={s.geo} material={s.mat} position={s.p} scale={s.s} raycast={() => null} />)}</group>)}
    </>
  );
}
