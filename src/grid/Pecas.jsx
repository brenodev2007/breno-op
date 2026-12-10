import { Component, Suspense, memo, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF, useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { LUZ } from './luzCeu.js';
import { CATALOGO } from './catalogo.js';
import { ESCALA_M, casasInternas, centroDaPeca, textoDaPlaca } from './construcao.js';
import { celulaParaMundo } from './Boneco.jsx';
import Agua from './Agua.jsx';
import { Arvores } from './Presets.jsx';
import { Lote, aplicarClima, materialChao, natural } from './Terreno.jsx';
import { ELEMENTOS as EL } from './Elementos.jsx';
import { ALDEIA } from './Aldeia.jsx';
import { LUZ_NUVEM, PANTANO, TextoPlaca, VIVOS_PANTANO } from './Pantano.jsx';
import { BREJO } from './Brejo.jsx';
import { CRUACHAN, VIVOS_CRUACHAN } from './Cruachan.jsx';
import { CASAS, fogosDe, moveisDe } from './Casas.jsx';
import { Fogo, Relogio, foto, matPuro } from './Kit.jsx';
import Fundido from './Fundir.jsx';
import { Fagulhas, Luzes } from './Fogos.jsx';
import { ANIMAIS, Animal } from './Animais.jsx';
import { useArquivo } from './arquivoLocal.js';
import { ehRuna } from './runas.js';

const ELEMENTOS = { ...EL, ...ALDEIA, ...PANTANO, ...BREJO, ...CRUACHAN, ...CASAS };
// estes se mexem ou usam linhas/brilhos: continuam um a um
const VIVOS = new Set([...VIVOS_PANTANO, ...VIVOS_CRUACHAN, 'fogo_fatuo', 'nevoa_baixa', 'nevoa_toxica', 'tentaculos', 'casulo', 'olhos', 'portal', 'teia', 'ritual_sangue', 'ritual_brilho', 'ritual_velas']);
// nomes que mudaram: mapas já salvos mostram a peça de hoje
const ANTIGAS = { arvore: 'conifera', arvore_grito: 'arvore_gigante', arvore_lamento: 'arvore_figueira', arvore_pendurados: 'arvore_cipos' };
const CONIFERA = { conifera: [1, 0], conifera_alta: [1.5, 0], conifera_jovem: [0.55, 0], conifera_esguia: [1.2, 1] };

// Piso, paredes e elementos dos mapas montados pelo mestre

class Reserva extends Component {
  constructor(p) { super(p); this.state = { erro: false }; }
  static getDerivedStateFromError() { return { erro: true }; }
  render() { return this.state.erro ? null : this.props.children; }
}
const urlPeca = (k) => `${import.meta.env.BASE_URL}pecas/${k}.glb`;
const esc = (k) => ESCALA_M * ((CATALOGO[k] || {}).e || 1);

function Modelo({ url }) {
  const { scene } = useGLTF(url);
  const { obj, s, p } = useMemo(() => {
    const m = scene.clone(true);
    m.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    const c = new THREE.Box3().setFromObject(m), t = c.getSize(new THREE.Vector3()), centro = c.getCenter(new THREE.Vector3());
    const maior = Math.max(t.x, t.y, t.z) || 1;
    // modelo importado com unidade estranha (cm, polegadas): normaliza para ~1,5 casa
    const e = maior > 0.05 && maior < 8 ? ESCALA_M : 1.5 / maior;
    return { obj: m, s: e, p: [-centro.x * e, -c.min.y * e, -centro.z * e] };
  }, [scene]);
  return <primitive object={obj} scale={s} position={p} />;
}
// todos os elementos iguais são desenhados de uma vez
function Grupo({ k, pecas, pos, clima }) {
  const { scene } = useGLTF(urlPeca(k));
  const c = useMemo(() => { const b = new THREE.Box3().setFromObject(scene), m = b.getCenter(new THREE.Vector3()); return [m.x, b.min.y < -0.3 && (CATALOGO[k] || {}).alto ? 0 : b.min.y, m.z]; }, [scene, k]);
  const itens = useMemo(() => pecas.map((p) => { const [x, y, z] = pos(p), s = esc(k) * (p.s || 1), r = p.r || 0, a = -c[0] * s, b = -c[2] * s; return { p: [x + a * Math.cos(r) + b * Math.sin(r), y - c[1] * s, z - a * Math.sin(r) + b * Math.cos(r)], r, s }; }), [pecas, pos, c, k]);
  return <Lote k={k} itens={itens} clima={clima} />;
}
function Importado({ url }) { const u = useArquivo(url); return u ? <Modelo url={u} /> : null; }
// recorte 2D dentro do cenário 3D: em pé, no chão ou na parede, recebendo luz e fazendo sombra
function Recorte2D({ url, modo }) {
  const tex = useTexture(url);
  const { w, h, prof } = useMemo(() => {
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const i = tex.image || { width: 1, height: 1 }, p = i.width / i.height;
    return { w: p > 1 ? 1.6 : 1.6 * p, h: p > 1 ? 1.6 / p : 1.6, prof: new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.4 }) };
  }, [tex]);
  const chao = modo === 'chao';
  return <mesh rotation={chao ? [-Math.PI / 2, 0, 0] : [0, 0, 0]} position={[0, chao ? 0.015 : h / 2, 0]} castShadow={!chao} receiveShadow customDepthMaterial={prof}><planeGeometry args={[w, h]} /><meshStandardMaterial map={tex} alphaTest={0.4} side={THREE.DoubleSide} roughness={0.9} /></mesh>;
}

// entre as caixas sob o cursor vale a menor: dá para pegar a cadeira dentro da casa
const menor = (e) => e.intersections.filter((i) => i.object.userData.peca).sort((a, b) => a.object.userData.vol - b.object.userData.vol)[0].object.userData.peca;
function Peca({ p, pos, sel, onPegar, onTirar }) {
  const [sobre, setSobre] = useState(false);
  useEffect(() => () => { document.body.style.cursor = ''; }, []);
  const [x, y, z] = pos(p), c = CATALOGO[p.k];
  if (!c && p.k !== 'img' && p.k !== 'glb') return null;
  const gerado = ELEMENTOS[p.k], w = c ? Math.max(0.55, c.w * ESCALA_M) : 1, d = c ? Math.max(0.55, c.d * ESCALA_M) : 1, h = c ? Math.max(0.5, gerado ? (c.tipo === 'casas' ? 3.4 : 1.4) : c.h * ESCALA_M) : 1.4, cai = c && c.alto && c.y < -0.3;
  return (
    <group position={[x, y, z]} rotation={[0, p.r || 0, 0]} scale={p.s || 1}>
      <Reserva key={p.url || p.k}><Suspense fallback={null}>{p.k === 'img' ? <Recorte2D url={p.url} modo={p.modo} /> : p.k === 'glb' ? <Importado url={p.url} /> : gerado && VIVOS.has(p.k) ? <Gerado k={p.k} /> : null}</Suspense></Reserva>
      {c && c.luz && c.luz[3] === 2 && <><Fogo p={[0, 0.55, 0]} s={1.2} /><Fogo p={[0.12, 0.45, 0.1]} s={0.8} /></>}
      {c && c.luz && c.luz[3] === 1 && <Fogo p={[0, c.luz[2] + 0.06, 0]} s={0.16} />}
      {/* caixa invisível: fácil de acertar com o clique, mesmo em coisas finas */}
      {onPegar && <mesh userData={{ peca: p.id, vol: w * h * d * (p.s || 1) ** 3 }} visible={false} position={[0, cai ? -h / 2 : h / 2, 0]} onPointerDown={(e) => { if (e.button !== 0) return; e.stopPropagation(); onPegar(menor(e), e); }} onClick={(e) => e.stopPropagation()} onContextMenu={(e) => { if (!onTirar || e.delta > 6 || e.nativeEvent.pointerType === 'touch') return; e.stopPropagation(); onTirar(menor(e)); }} onPointerMove={(e) => { const eu = menor(e) === p.id; if (eu !== sobre) setSobre(eu); if (eu) document.body.style.cursor = 'grab'; }} onPointerOut={() => { setSobre(false); document.body.style.cursor = ''; }}><boxGeometry args={[w, h, d]} /><meshBasicMaterial /></mesh>}
      {(sel || (sobre && onPegar)) && <lineSegments position={[0, cai ? -h / 2 : h / 2, 0]} raycast={() => null}><edgesGeometry args={[new THREE.BoxGeometry(w + 0.1, h + 0.1, d + 0.1)]} /><lineBasicMaterial color={sel ? '#ffd27a' : '#ffffff'} transparent opacity={sel ? 1 : 0.55} depthTest={false} /></lineSegments>}
    </group>
  );
}
function Gerado({ k }) { const C = ELEMENTOS[k]; return <C />; }

const FOGO = /painel_runico|fogueira|pira|oferendas|ermo|lanterna_chao|velas|poste_medieval|chandelier|totem|cabana|casa_|forja|tocha|braseiro|vela|altar|estaca|lustre_roda|fire|candle|diya|oil_lamp|Lantern/;
function fontesDe(pecas, pos) {
  return pecas.filter((p) => CATALOGO[p.k] && CATALOGO[p.k].luz).map((p) => {
    const l = CATALOGO[p.k].luz, [x, y, z] = pos(p), casa = CATALOGO[p.k].tipo === 'casas' && p.k !== 'forja', frente = casa && !CATALOGO[p.k].oco ? CATALOGO[p.k].d * ESCALA_M * 0.5 + 0.35 : 0, s = p.s || 1, r = p.r || 0, dx = p.k === 'poste_moderno' ? 0.9 : p.k === 'poste_medieval' ? 0.58 : 0;
    return { id: p.id, v: new THREE.Vector3(x + Math.cos(r) * dx * s + Math.sin(r) * frente, y + (l[2] + 0.15) * s, z - Math.sin(r) * dx * s + Math.cos(r) * frente), cor: l[0], raio: l[1] * Math.sqrt(s), forca: l[3] === 2 ? 3.2 : l[1] >= 20 ? 11 : l[1] >= 12 ? 2.8 : 2.1, fogo: FOGO.test(p.k) && !/poste_moderno|poste_duplo/.test(p.k), lampada: /poste|lamp|Lantern|lantern|candle|vela|diya|lustre|estaca|totem|altar|oferendas|ermo|entalhada/.test(p.k) };
  });
}

// paredes de 0,36 casa: um pilar por casa e braços até as vizinhas, com a textura contínua
function geoMuros(casas, todas, cols, rows, altura, H) {
  const v = [], n = [], uv = [], ix = [], e = 0.18, T = 3;
  const face = (p, nn, uvs) => { const i = v.length / 3; p.forEach((q) => v.push(...q)); for (let k = 0; k < 4; k++) n.push(...nn); uvs.forEach((q) => uv.push(q[0] / T, q[1] / T)); ix.push(i, i + 1, i + 2, i, i + 2, i + 3); };
  let base = 0, alt = 0;
  const caixa = (x, z, X, Z) => {
    face([[x, base, Z], [X, base, Z], [X, alt, Z], [x, alt, Z]], [0, 0, 1], [[x, base], [X, base], [X, alt], [x, alt]]);
    face([[X, base, z], [x, base, z], [x, alt, z], [X, alt, z]], [0, 0, -1], [[-X, base], [-x, base], [-x, alt], [-X, alt]]);
    face([[X, base, Z], [X, base, z], [X, alt, z], [X, alt, Z]], [1, 0, 0], [[-Z, base], [-z, base], [-z, alt], [-Z, alt]]);
    face([[x, base, z], [x, base, Z], [x, alt, Z], [x, alt, z]], [-1, 0, 0], [[z, base], [Z, base], [Z, alt], [z, alt]]);
    face([[x, alt, Z], [X, alt, Z], [X, alt, z], [x, alt, z]], [0, 1, 0], [[x, -Z], [X, -Z], [X, -z], [x, -z]]);
  };
  casas.forEach((k) => {
    const [cx, cz] = k.split(',').map(Number), x = cx - cols / 2 + 0.5, z = cz - rows / 2 + 0.5, tem = (a, b) => todas[(cx + a) + ',' + (cz + b)];
    const y = H.em(x, z); base = y - 0.8; alt = y + altura;
    caixa(x - e, z - e, x + e, z + e);
    if (tem(1, 0)) caixa(x + e, z - e, x + 0.5, z + e);
    if (tem(-1, 0)) caixa(x - 0.5, z - e, x - e, z + e);
    if (tem(0, 1)) caixa(x - e, z + e, x + e, z + 0.5);
    if (tem(0, -1)) caixa(x - e, z - 0.5, x + e, z - e);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
  return g;
}
const porMaterial = (o) => { const r = {}; Object.entries(o || {}).forEach(([k, m]) => { (r[m] = r[m] || []).push(k); }); return Object.entries(r); };
function Muros({ muros, cols, rows, alt, H }) {
  const l = useMemo(() => porMaterial(muros).map(([m, cs]) => [m, geoMuros(cs, muros, cols, rows, alt, H)]), [muros, cols, rows, alt, H]);
  return l.map(([m, g]) => <mesh key={m} geometry={g} material={matPuro(m, 1, 1)} castShadow receiveShadow />);
}
// pisos acompanham o relevo; os naturais se misturam ao chão pelas bordas
const mascPiso = (casas, cols, rows) => { const d = new Uint8Array((cols + 2) * (rows + 2)); casas.forEach((k) => { const [x, z] = k.split(',').map(Number); if (x >= 0 && z >= 0 && x < cols && z < rows) d[(z + 1) * (cols + 2) + x + 1] = 255; }); const t = new THREE.DataTexture(d, cols + 2, rows + 2, THREE.RedFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
function Piso({ nome, casas, j, cols, rows, H, clima }) {
  const mole = natural(nome) || nome === 'pedra';
  const geo = useMemo(() => {
    const set = new Set(casas); if (mole) casas.forEach((k) => { const [x, z] = k.split(',').map(Number); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (x + a >= 0 && z + b >= 0 && x + a < cols && z + b < rows) set.add((x + a) + ',' + (z + b)); });
    const V = [], U = [], I = [], id = new Map(), y = 0.014 + j * 0.003;
    const pt = (a, b) => { const k = a + '/' + b; if (id.has(k)) return id.get(k); const x = a / 2 - cols / 2, z = b / 2 - rows / 2; V.push(x, H.em(x, z) + y, z); U.push(x, -z); id.set(k, V.length / 3 - 1); return V.length / 3 - 1; };
    set.forEach((k) => { const [x, z] = k.split(',').map(Number); for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) { const p = pt(x * 2 + a, z * 2 + b), q = pt(x * 2 + a, z * 2 + b + 1), r = pt(x * 2 + a + 1, z * 2 + b), s = pt(x * 2 + a + 1, z * 2 + b + 1); I.push(p, q, r, r, q, s); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
  }, [casas, cols, rows, H, j, mole]);
  const m = useMemo(() => {
    const x = materialChao(nome, {}); if (!mole) return x;
    x.transparent = true; x.depthWrite = false; const antes = x.onBeforeCompile; x.userData.m = { tM: { value: null }, tR: { value: foto('penedo', 'c', 1, 1) }, tam: { value: new THREE.Vector2(cols, rows) } };
    x.onBeforeCompile = (s) => { antes(s); Object.assign(s.uniforms, x.userData.m); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tM, tR; uniform vec2 tam;').replace('#include <alphamap_fragment>', '#include <alphamap_fragment>\nfloat am = texture2D(tM, vec2(vW.x+tam.x*.5+1., vW.z+tam.y*.5+1.)/(tam+2.)).r + (texture2D(tR, vW.xz*.13).r-.35)*.75 + (texture2D(tR, vW.xz*.6).r-.35)*.35; diffuseColor.a *= smoothstep(.2,.5,am);'); };
    x.customProgramCacheKey = () => 'pisomole'; return x;
  }, [nome, mole, cols, rows]);
  useEffect(() => { if (!mole) return undefined; const t = mascPiso(casas, cols, rows); m.userData.m.tM.value = t; return () => t.dispose(); }, [casas, cols, rows, m, mole]);
  useEffect(() => { aplicarClima(m, clima); }, [m, clima]);
  useEffect(() => () => geo.dispose(), [geo]);
  return <mesh geometry={geo} material={m} receiveShadow raycast={() => null} />;
}
function Pisos({ pisos, ...p }) { const l = useMemo(() => porMaterial(pisos), [pisos]); return l.map(([m, cs], j) => <Piso key={m} nome={m} casas={cs} j={j} {...p} />); }

const INVISIVEL = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
const telhaGeo = new THREE.BoxGeometry(1, 0.1, 1);
function Telha({ c }) { const k = CATALOGO[c.k], w = k.w * ESCALA_M, d = k.d * ESCALA_M; return <mesh geometry={telhaGeo} material={INVISIVEL} position={[c.p[0], c.p[1] + k.oco.h + 0.2, c.p[2]]} rotation={[0, c.r, 0]} scale={[w, 1, d]} castShadow raycast={() => null} />; }
// câmera do mestre perto de uma casa: abre o telhado
function Espia({ tab, set }) {
  const t = useRef(0);
  useFrame((s, dt) => { t.current -= dt; if (t.current > 0 || !s.controls) return; t.current = 0.25; const a = s.controls.target, p = s.camera.position.distanceTo(a) < 13 ? casasInternas(tab).get(Math.floor(a.x + tab.cols / 2) + ',' + Math.floor(a.z + tab.rows / 2)) : null; set(p ? p.id : null); });
  return null;
}
function Construcao({ tab, H, pecaSel, onPegar, escondidas, movendo, abertas = '', espia, onTirar, leve }) {
  const [vista, setVista] = useState(null);
  const { cols, rows } = tab, clima = tab.clima;
  const muros = useMemo(() => (escondidas && tab.muros ? Object.fromEntries(Object.entries(tab.muros).filter(([k]) => !escondidas.has(k))) : tab.muros), [tab.muros, escondidas]);
  // o que está na fumaça nem é desenhado para o jogador; o elemento arrastado segue o cursor
  const vistas = useMemo(() => (tab.pecas || []).filter((p) => !(escondidas && escondidas.has(p.x + ',' + p.z)) && !(ehRuna(p) && (p.com || p.parede != null))).map((p) => ({ ...p, k: ANTIGAS[p.k] || p.k })), [tab.pecas, escondidas]);
  const pecas = useMemo(() => (movendo ? vistas.map((p) => (p.id === movendo.id ? { ...p, x: movendo.x, z: movendo.z } : p)) : vistas), [vistas, movendo]);
  const pos = useMemo(() => (p) => { if (p._p) return p._p; const c = CATALOGO[p.k], [x, z] = celulaParaMundo(...centroDaPeca(p), cols, rows); return [x, (c && c.ponte ? H.solo(x, z) : H.em(x, z)) + (p.y || 0), z]; }, [H, cols, rows]);
  const grupos = useMemo(() => { const g = {}; pecas.forEach((p) => { if (CATALOGO[p.k] && !ELEMENTOS[p.k] && !CONIFERA[p.k] && !ANIMAIS[p.k]) (g[p.k] = g[p.k] || []).push(p); if (ELEMENTOS[p.k + '_topo']) moveisDe(p, pos(p)).forEach((q) => (g[q.k] = g[q.k] || []).push(q)); }); return Object.entries(g); }, [pecas, pos]);
  useFrame(() => { LUZ_NUVEM.value = 0.85 - 0.45 * LUZ.escuro; });
  const fundidos = useMemo(() => { const g = {}; pecas.forEach((p) => { if (ELEMENTOS[p.k] && !VIVOS.has(p.k) && !ehRuna(p)) (g[p.k] = g[p.k] || []).push({ id: p.id, p: pos(p), r: p.r || 0, s: p.s || 1 }); }); return Object.entries(g); }, [pecas, pos]);
  const topos = useMemo(() => { const ab = new Set(abertas.split(' ')), g = {}; pecas.forEach((p) => { if (ELEMENTOS[p.k + '_topo'] && !ab.has(p.id) && p.id !== vista) (g[p.k + '_topo'] = g[p.k + '_topo'] || []).push({ id: p.id, p: pos(p), r: p.r || 0, s: p.s || 1 }); }); return Object.entries(g); }, [pecas, pos, abertas, vista]);
  // aberto, o telhado some mas continua tapando o sol: quem ilumina o cômodo é o fogo e a lanterna
  const sombras = useMemo(() => { const ab = new Set(abertas.split(' ')); return pecas.filter((p) => ELEMENTOS[p.k + '_topo'] && (ab.has(p.id) || p.id === vista)).map((p) => ({ id: p.id, k: p.k, p: pos(p), r: p.r || 0, s: p.s || 1 })); }, [pecas, pos, abertas, vista]);
  const bichos = useMemo(() => pecas.filter((p) => ANIMAIS[p.k]), [pecas]);
  const temCasa = useMemo(() => pecas.some((p) => ELEMENTOS[p.k + '_topo']), [pecas]);
  const coniferas = useMemo(() => Object.keys(CONIFERA).map((k) => [k, pecas.filter((p) => p.k === k).map((p) => { const [x, y, z] = pos(p); return [x, z, y - 0.06, p.s || 1]; })]).filter(([, l]) => l.length), [pecas, pos]);
  const fontes = useMemo(() => [...fontesDe(pecas.filter((p) => !ELEMENTOS[p.k + '_topo']), pos), ...pecas.flatMap((p) => (ELEMENTOS[p.k + '_topo'] ? fogosDe(p, pos(p)).map((f, i) => ({ id: p.id + 'f' + i, v: new THREE.Vector3(...f.p), cor: f.cor, raio: f.raio, forca: f.forca, fogo: f.fogo, lampada: 1, semAr: 1 })) : []))], [pecas, pos]);
  return (
    <group>
      <Relogio />
      <Luzes fontes={fontes} sombras={!leve} />
      <Fagulhas fontes={fontes} leve={leve} />
      {bichos.map((b) => <Animal key={b.id} p={b} tab={tab} H={H} parado={!!onPegar} />)}
      <Agua agua={tab.agua} H={H} cols={cols} rows={rows} entorno={tab.entorno} />
      {tab.pisos && <Pisos pisos={tab.pisos} cols={cols} rows={rows} H={H} clima={clima} />}
      {muros && <Muros muros={muros} cols={cols} rows={rows} alt={tab.muroAlt || 2} H={H} />}
      {fundidos.map(([k, l]) => <Reserva key={k}><Fundido k={k} Comp={ELEMENTOS[k]} itens={l} /></Reserva>)}
      {topos.map(([k, l]) => <Reserva key={k}><Fundido k={k} Comp={ELEMENTOS[k]} itens={l} /></Reserva>)}
      {sombras.map((c) => <Telha key={c.id} c={c} />)}
      {espia && temCasa && <Espia tab={tab} set={setVista} />}
      {pecas.map((p) => { const x = p.k === 'placa' && textoDaPlaca(p, tab); return x ? <group key={'t' + p.id} position={pos(p)} rotation={[0, p.r || 0, 0]} scale={p.s || 1}><TextoPlaca texto={x} /></group> : null; })}
      {coniferas.map(([k, l]) => <Arvores key={k + l.length} itens={l} alta={CONIFERA[k][0]} esguia={CONIFERA[k][1]} />)}
      {grupos.map(([k, l]) => <Reserva key={k}><Suspense fallback={null}><Grupo k={k} pecas={l} pos={pos} clima={clima} /></Suspense></Reserva>)}
      {pecas.map((p) => (onPegar || VIVOS.has(p.k) || p.k === 'img' || p.k === 'glb' || ((CATALOGO[p.k] || {}).luz || [])[3] > 0 ? <Peca key={p.id} p={p} pos={pos} sel={p.id === pecaSel} onPegar={onPegar} onTirar={onTirar} /> : null))}
    </group>
  );
}
// passar o mouse ou mover um boneco não redesenha o cenário: só se algo dele mudou
const CAMPOS = ['cols', 'rows', 'clima', 'muros', 'pecas', 'pisos', 'agua', 'entorno', 'muroAlt'];
export default memo(Construcao, (a, b) => ['H', 'pecaSel', 'escondidas', 'movendo', 'abertas', 'espia', 'leve'].every((k) => a[k] === b[k]) && !!a.onPegar === !!b.onPegar && CAMPOS.every((k) => a.tab[k] === b.tab[k]));
