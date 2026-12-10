import Runas from './Runas.jsx';
import { temRunas } from './runas.js';
import { Component, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Html, Line, PerformanceMonitor, useTexture, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import Boneco, { celulaParaMundo, AquecerLanternas, GRAVIDADE_PADRAO } from './Boneco.jsx';
import { LuzMovel, LuzesMao } from './LuzesMao.jsx';
import { CenarioPronto } from './Presets.jsx';
import Construcao from './Pecas.jsx';
import Fumaca from './Fumaca.jsx';
import { useArquivo } from './arquivoLocal.js';
import { bloqueios, caminho, alcance } from './mapas.js';
import { casasDaPeca, casasDePonte, casasInternas, centroDaPeca } from './construcao.js';
import { criarAltura, acertar, sobe } from './relevo.js';
import { criarTopos } from './topos.js';
import PontosInteresse from './PontosInteresse.jsx';
import { CATALOGO } from './catalogo.js';
import { CLIMAS } from './clima.js';
import Clima from './Clima.jsx';
import { iniciarLeve, preferenciaLeve } from './leve.js';
import { CINE, criarTrilho, suave } from './cinema.js';
import { Vento } from './vento.js';
import { Apontador, Setas } from './Apontar.jsx';
import { ACESAS } from './Fogos.jsx';
import { somPerto } from './somAmbiente.js';
import { Rastros } from './Rastros.jsx';
import { usePrefsMesa, lerPrefs } from './prefsMesa.js';
import './luzRapida.js';
import { fumacaViva } from './lanterna.js';
import { falhaLuz, forcaHorror } from './horror.js';
import { Ceu, MataLonge, Rasteira, Terreno, natural } from './Terreno.jsx';
import { Fogo } from './Kit.jsx';
import { ChamaTocha, CorpoTocha } from './ChamaTocha.jsx';
import { ReflexoCeu } from './Fogos.jsx';
import { LUZ, abrirLuz, andarLuz } from './luzCeu.js';

export const METROS_POR_CASA = 1.5;

// Ambientes de luz. "forca" = sol/lua; "ceu" = luz geral; tochas brilham mais quanto mais escuro.
export const AMBIENTES = {
  dia: { nome: 'Dia', sol: '#ffeccb', forca: 3.9, ceu: 0.42, ganho: 0.45, hemi: '#bfd4ea', hemiBaixo: '#6a6046', fundo: '#a9b7bd', topo: '#4f7fa8', chao: '#8d9468', reflexo: 0.45, solPos: [0.6, 0.72, -0.28] },
  interior: { nome: 'Interior', sol: '#ffe2b8', forca: 0.75, ceu: 0.42, hemi: '#c9b79a', hemiBaixo: '#2a2018', fundo: '#17110c', topo: '#0a0806', chao: '#2b211a', reflexo: 0.28, solPos: [0.25, 1, 0.45] },
  entardecer: { nome: 'Entardecer', sol: '#ffcb9a', forca: 6.2, ceu: 0.8, ganho: 0.85, hemi: '#8ea6d8', hemiBaixo: '#5d5546', fundo: '#c8a78c', topo: '#3f4d78', chao: '#7a6748', reflexo: 0.42, solPos: [0.85, 0.42, -0.42] },
  noite: { nome: 'Noite', sol: '#9db4e6', forca: 0.55, ceu: 0.13, hemi: '#5c78b4', hemiBaixo: '#15171d', fundo: '#1a2436', topo: '#070a14', chao: '#3c4557', reflexo: 0.16, solPos: [-0.3, 1, -0.4] },
  masmorra: { nome: 'Masmorra', sol: '#ffffff', forca: 0.03, ceu: 0.04, fundo: '#050505', topo: '#020202', chao: '#1a1918', reflexo: 0.04, solPos: [0, 1, 0] },
  sobrenatural: { nome: 'Sobrenatural', sol: '#9b7bff', forca: 0.55, ceu: 0.16, fundo: '#2a1640', topo: '#0b0515', chao: '#3d2c52', reflexo: 0.16, solPos: [-0.6, 0.8, 0.4] },
  pantano: { nome: 'Pântano', sol: '#a8efe4', forca: 1.0, ceu: 0.55, hemi: '#6fbfba', hemiBaixo: '#141f16', fundo: '#4aa3a0', topo: '#0e3f4c', chao: '#2c4a42', reflexo: 0.22, solPos: [-0.35, 0.75, -0.55] }
};

// Neutral (Khronos) mantém o tom das cores e segura chama e céu sem estourar nem puxar tudo para o laranja;
// a exposição devolve o brilho que o ACES dava
const EXPOSICAO = 1.25;
const GRADE_NOITE = new THREE.Color('#c9b48a');
function LinhasGrid({ cols, rows, H }) {
  const geo = useMemo(() => {
    const pts = [], p = (x, z) => pts.push(x, H.em(x, z) + 0.035, z);
    for (let i = 0; i <= cols; i++) { const x = i - cols / 2; for (let j = 0; j < rows * 2; j++) { p(x, j / 2 - rows / 2); p(x, (j + 1) / 2 - rows / 2); } }
    for (let j = 0; j <= rows; j++) { const z = j - rows / 2; for (let i = 0; i < cols * 2; i++) { p(i / 2 - cols / 2, z); p((i + 1) / 2 - cols / 2, z); } }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    return g;
  }, [cols, rows, H]);
  useEffect(() => () => geo.dispose(), [geo]);
  const m = useRef();
  useFrame(() => { if (m.current) { m.current.color.set('#000').lerp(GRADE_NOITE, LUZ.escuro); m.current.opacity = 0.16 - 0.06 * LUZ.escuro; } });
  return <lineSegments geometry={geo} raycast={() => null}><lineBasicMaterial ref={m} transparent depthWrite={false} /></lineSegments>;
}

function ChaoMapa({ url, cols, rows, H }) {
  const tex = useTexture(url);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const geo = useMemo(() => { const g = new THREE.PlaneGeometry(cols, rows, cols * 2, rows * 2).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, H.em(p.getX(i), p.getZ(i)) + 0.02); g.computeVertexNormals(); return g; }, [cols, rows, H]);
  return <mesh geometry={geo} receiveShadow raycast={() => null}><meshStandardMaterial map={tex} roughness={0.95} /></mesh>;
}

// botão Centralizar: volta a câmera para o mapa (ou para o boneco selecionado)
function Centralizar({ maior, rows, alvo }) {
  const { camera, controls } = useThree();
  useEffect(() => { const f = () => { if (!controls) return; if (alvo) { controls.target.set(...alvo); camera.position.set(alvo[0] + 1.5, alvo[1] + 6, alvo[2] + 9); } else { controls.target.set(0, 0, 0); camera.position.set(maior * 0.08, maior * 0.42, rows * 0.82); } controls.update(); }; window.addEventListener('rpg:centro', f); return () => window.removeEventListener('rpg:centro', f); }, [camera, controls, maior, rows, alvo]);
  return null;
}
// as sombras não precisam ser refeitas a cada quadro
const SOMBRA = { ate: 0 };
const pedirSombra = (ms = 1200) => { SOMBRA.ate = Math.max(SOMBRA.ate, performance.now() + ms); };
function SombrasLeves() { const n = useRef(0), gl = useThree((s) => s.gl); useEffect(() => { gl.shadowMap.autoUpdate = false; return () => { gl.shadowMap.autoUpdate = true; }; }, [gl]); useFrame(() => { if (n.current++ % (SOMBRA.ate > performance.now() ? 2 : 24) === 0) gl.shadowMap.needsUpdate = true; }); return null; }
// sol, céu e luz geral. A passagem aos poucos só acontece quando o mestre pede
function LuzDoDia({ amb, nome, brilho, cl, chave, passagem, maior, sombra }) {
  const sol = useRef(), hemi = useRef(), geral = useRef(), prox = useRef(0);
  const passo = () => {
    const l = andarLuz(amb, nome, brilho, chave, passagem, performance.now());
    if (sol.current) { sol.current.position.copy(l.solPos).multiplyScalar(maior); sol.current.color.copy(l.sol); sol.current.intensity = l.forca * l.brilho * cl.sol; }
    if (hemi.current) { hemi.current.color.copy(l.hemi); hemi.current.groundColor.copy(l.hemiBaixo); hemi.current.intensity = l.ceu * l.brilho * cl.ceu; }
    if (geral.current) geral.current.intensity = 0.08 * l.brilho;
  };
  useLayoutEffect(() => { abrirLuz(nome, chave); passo(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // a sombra do sol cobre só o que a câmera vê: de perto, a mesma resolução fica bem mais nítida
  const foco = useRef({ x: NaN, z: NaN, r: 0 });
  const seguir = (s) => {
    const l = sol.current; if (!l) return;
    const alvo = s.controls ? s.controls.target : s.camera.position, todo = maior * 0.65;
    // raio em degraus, para não refazer a sombra a cada giro da roda
    const r = Math.min(todo, Math.max(12, 2 ** Math.ceil(Math.log2(s.camera.position.distanceTo(alvo) * 1.5))));
    const px = (2 * r) / sombra, lim = todo - r; // cada casa da sombra: o centro anda de casa em casa, sem a borda tremer
    const x = Math.round(Math.max(-lim, Math.min(lim, alvo.x)) / px) * px, z = Math.round(Math.max(-lim, Math.min(lim, alvo.z)) / px) * px, f = foco.current;
    if (r !== f.r) { const c = l.shadow.camera; c.left = c.bottom = -r; c.right = c.top = r; c.updateProjectionMatrix(); }
    if (x !== f.x || z !== f.z || r !== f.r) { f.x = x; f.z = z; f.r = r; l.target.position.set(x, 0, z); l.target.updateMatrixWorld(); pedirSombra(60); }
    l.position.x += x; l.position.z += z;
  };
  useEffect(() => { foco.current.r = 0; }, [sombra, maior]); // a luz foi refeita: monta a câmera da sombra de novo
  useFrame((s) => {
    const { scene } = s;
    passo(); seguir(s);
    if (scene.background && scene.background.isColor) scene.background.copy(LUZ.fundo);
    if (LUZ.k < 1 && performance.now() > prox.current) { prox.current = performance.now() + 160; pedirSombra(40); } // a sombra acompanha o sol
  }, -1);
  return <>
    <hemisphereLight ref={hemi} />
    <directionalLight ref={sol} castShadow
      key={sombra + ':' + maior} shadow-mapSize={[sombra, sombra]} shadow-normalBias={0.04} shadow-camera-near={1} shadow-camera-far={maior * 3} shadow-camera-left={-maior * 0.65} shadow-camera-right={maior * 0.65} shadow-camera-top={maior * 0.65} shadow-camera-bottom={-maior * 0.65} shadow-bias={-0.0003} />
    <ambientLight ref={geral} />
  </>;
}
// efeitos de horror na própria cena: a câmera treme e todas as luzes falham
const CALMO = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion:reduce)').matches ? 0.3 : 1;
function Abalo() {
  const antes = useRef(new Map()), d = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera, scene }) => {
    const f = forcaHorror('tremor'); if (f > 0) { const t = performance.now() / 1000, a = 0.22 * f * CALMO; d.set((Math.sin(t * 61) + Math.sin(t * 37)) * a * 0.5, (Math.sin(t * 73) + Math.sin(t * 41)) * a * 0.4, Math.sin(t * 53) * a * 0.5); camera.position.add(d); }
    const p = forcaHorror('piscar');
    if (p > 0) { const k = falhaLuz(p); scene.traverse((o) => { if (o.isLight && !o.isPointLight && !o.isSpotLight) { if (!antes.current.has(o)) antes.current.set(o, o.intensity); o.intensity = antes.current.get(o) * k; } }); } else if (antes.current.size) { antes.current.forEach((v, o) => { o.intensity = v; }); antes.current.clear(); }
  }, -0.5);
  useFrame(({ camera }) => { camera.position.sub(d); d.set(0, 0, 0); }, -2);
  return null;
}
// a câmera não entra embaixo da terra
function CameraNoChao({ H }) { useFrame(({ camera }) => { const y = H.em(camera.position.x, camera.position.z) + 0.45; if (camera.position.y < y) camera.position.y = y; }); return null; }

// Mapa 3D (.glb): centraliza, apoia no chão e escala para caber no grid
function Mapa3D({ url, ...p }) { const u = useArquivo(url); return u ? <Mapa3DPronto url={u} {...p} /> : null; }
function Mapa3DPronto({ url, cols, rows, escala = 1, giro = 0, altura = 0 }) {
  const { scene } = useGLTF(url);
  const pronto = useMemo(() => {
    const m = scene.clone(true);
    m.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    const caixa = new THREE.Box3().setFromObject(m);
    const tam = caixa.getSize(new THREE.Vector3());
    const centro = caixa.getCenter(new THREE.Vector3());
    const s = Math.min(cols / (tam.x || 1), rows / (tam.z || 1));
    return { m, s, centro, base: caixa.min.y };
  }, [scene, cols, rows]);
  const s = pronto.s * escala;
  return (
    <group rotation={[0, giro, 0]} position={[0, altura, 0]}>
      <primitive object={pronto.m} scale={s} position={[-pronto.centro.x * s, -pronto.base * s, -pronto.centro.z * s]} />
    </group>
  );
}

// Se o modelo 3D falhar ao carregar, segue sem ele em vez de quebrar a tela
class Protecao extends Component {
  constructor(p) { super(p); this.state = { erro: false }; }
  static getDerivedStateFromError() { return { erro: true }; }
  componentDidCatch(e) { if (this.props.onErro) this.props.onErro(e); }
  componentDidUpdate(prev) { if (prev.chave !== this.props.chave && this.state.erro) this.setState({ erro: false }); }
  render() { return this.state.erro ? this.props.reserva : this.props.children; }
}

// Tocha fixa no mapa: suporte, chama e luz tremulante
function Tocha({ luz, cols, rows, H, onClicar }) {
  const [x, z] = celulaParaMundo(luz.x, luz.z, cols, rows);
  const cor = luz.cor || '#ffb35c';
  return (
    <group position={[x, H.em(x, z), z]} onPointerDown={(e) => { if (onClicar) { e.stopPropagation(); onClicar(luz.id); } }}>
      <CorpoTocha h={0.8} />
      <ChamaTocha p={[0, 0.79, 0]} s={0.55} />
      <LuzMovel raio={luz.raio || 5} cor={cor} p={[0, 0.85, 0]} tremula={cor === '#ffb35c'} forca={7.2} />
    </group>
  );
}

// Deixa quem está fora do Canvas converter um ponto da tela (ex.: onde algo foi solto) em casa do tabuleiro
function Projetor({ telaRef, cols, rows, H }) {
  const { camera, gl } = useThree();
  useEffect(() => {
    if (!telaRef) return undefined;
    const ray = new THREE.Raycaster();
    telaRef.current = (cx, cy) => {
      const r = gl.domElement.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), camera);
      const { origin: o, direction: d } = ray.ray, t = acertar(H, o, d); if (t === null) return null;
      const x = Math.floor(o.x + d.x * t + cols / 2), z = Math.floor(o.z + d.z * t + rows / 2);
      return x >= 0 && z >= 0 && x < cols && z < rows ? { x, z } : null;
    };
    return () => { telaRef.current = null; };
  }, [telaRef, camera, gl, cols, rows, H]);
  return null;
}

const digitando = () => { const a = document.activeElement; return a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)); };

// Teclado no PC: W/A/S/D move a câmera, Q/E gira, Shift acelera
// Direção de câmera: voos suaves entre planos e, no modo cinema, uma leve respiração da câmera.
// onPose (mestre no cinema): manda a posição da câmera para os jogadores acompanharem.
function Direcao({ onPose, cinema, retrato }) {
  const { camera, controls } = useThree();
  const voo = useRef(null), ult = useRef(''), quando = useRef(0), deriva = useRef(0), trilho = useMemo(criarTrilho, []), corte = useRef(null), v0 = useMemo(() => new THREE.Vector3(), []);
  const tk = useRef(null), aux = useMemo(() => ({ o: new THREE.Vector3(), f: new THREE.Vector3(), d: new THREE.Vector3(), u: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0) }), []); // tk: o movimento de câmera em andamento (giro, travelling, grua…)
  useEffect(() => {
    const f = (e) => { if (!controls) return; const d = e.detail || {}; if (!d.p || !d.a) return; voo.current = { p0: camera.position.clone(), a0: controls.target.clone(), p1: new THREE.Vector3(...d.p), a1: new THREE.Vector3(...d.a), t: 0, dur: Math.max(0.05, d.dur || 1.5) }; };
    const pose = (e) => { if (!controls) return; e.detail.pose = { p: camera.position.toArray().map((v) => +v.toFixed(3)), a: controls.target.toArray().map((v) => +v.toFixed(3)) }; };
    const chega = (e) => { const c = e.detail; trilho.por(+c.t || c.em, c.p, c.a, performance.timeOrigin + performance.now()); CINE.tomboAlvo = Number.isFinite(+c.r) ? +c.r : 0; };
    // movimentos de cinema pedidos pelo painel do mestre
    const take = (e) => { const d = e.detail || {}; if (d.tipo === 'tombar') { CINE.tomboAlvo = Math.max(-0.6, Math.min(0.6, +d.valor || 0)); return; } if (d.tipo === 'parar') { if (tk.current && tk.current.parando === undefined) tk.current.parando = 0; return; } /* parar: freia aos poucos */ if (!controls) return; voo.current = null; tk.current = { ...d, t: 0, p0: camera.position.clone(), a0: controls.target.clone() }; };
    const fim = () => trilho.limpar();
    // corte pela névoa: o véu cobre a tela, a câmera muda de lugar e o véu abre
    const cortar = (e) => { corte.current = { ...e.detail, t: 0, feito: false }; voo.current = null; };
    // plano próximo: de frente para o rosto, um pouco de lado e na altura dos olhos
    const perto = (e) => { if (!controls || !retrato || CINE.guiado) return; const { x, y, z, olhar, alt } = e.detail, g = olhar + 0.5, d = Math.max(1.9, alt * 1.55), a = new THREE.Vector3(x, y + alt * 0.76, z), p = new THREE.Vector3(x + Math.sin(g) * d, y + alt * 0.84, z + Math.cos(g) * d); if (camera.position.distanceTo(p) > 26) corte.current = { p: p.toArray(), a: a.toArray(), t: 0, feito: false }; else voo.current = { p0: camera.position.clone(), a0: controls.target.clone(), p1: p, a1: a, t: 0, dur: 2.2 }; };
    const l = [['rpg:irPara', f], ['rpg:pose', pose], ['rpg:trilho', chega], ['rpg:trilhoFim', fim], ['rpg:corte', cortar], ['rpg:retrato', perto], ['rpg:take', take]];
    l.forEach(([k, g]) => window.addEventListener(k, g)); return () => l.forEach(([k, g]) => window.removeEventListener(k, g));
  }, [camera, controls, trilho, retrato]);
  useEffect(() => { if (!cinema) { trilho.limpar(); corte.current = null; tk.current = null; CINE.tomboAlvo = 0; } }, [cinema, trilho]);
  useEffect(() => () => { CINE.filme = 0; CINE.veu = 0; CINE.guiado = false; CINE.tombo = 0; CINE.tomboAlvo = 0; }, []);
  // câmera tombada (plano holandês): o giro em volta do olhar entra só na hora de desenhar e sai no começo do quadro seguinte,
  // então a órbita, o teclado e o seguir nunca veem a câmera torta (mexer em camera.up entortava a órbita inteira)
  const tombada = useRef(0);
  useFrame(({ camera: c }) => { if (tombada.current) { c.rotateZ(-tombada.current); tombada.current = 0; } }, -3);
  useFrame(({ camera: c }) => { if (CINE.tombo) { c.rotateZ(CINE.tombo); tombada.current = CINE.tombo; c.updateMatrixWorld(); } }, 0.9);
  useFrame((st, dt) => {
    if (!controls) return; dt = Math.min(dt, 0.1);
    CINE.filme += ((cinema ? 1 : 0) - CINE.filme) * suave(cinema ? 1.6 : 3.2, dt); if (CINE.filme < 0.002) CINE.filme = 0;
    const fov = 45 - 8 * CINE.filme; if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
    const k = corte.current;
    if (k) {
      k.t += dt; CINE.veu = k.t < 0.75 ? k.t / 0.75 : Math.max(0, 1 - (k.t - 0.95) / 1.5);
      if (k.t >= 0.8 && !k.feito) { k.feito = true; trilho.limpar(); camera.position.set(...k.p); controls.target.set(...k.a); controls.update(); }
      if (k.t > 2.45) { corte.current = null; CINE.veu = 0; }
    } else CINE.veu = Math.max(0, CINE.veu - dt);
    const v = voo.current, q = cinema && !onPose && !v && (!k || k.feito) ? trilho.em(performance.timeOrigin + performance.now()) : null;
    if (CINE.guiado !== !!q) { CINE.guiado = !!q; controls.enabled = !q; }
    if (q) { // acompanhando o mestre: a curva já é contínua; o filtro só tira o último tremor
      const s = suave(18, dt); if (camera.position.distanceTo(v0.set(...q.p)) > 14) { camera.position.copy(v0); controls.target.set(...q.a); } else { camera.position.lerp(v0, s); controls.target.lerp(v0.set(...q.a), s); }
      camera.lookAt(controls.target);
    } else if (v) {
      v.t += dt / v.dur; const x = Math.min(1, v.t), e = x * x * x * (x * (x * 6 - 15) + 10); // acelera e freia sem tranco
      camera.position.lerpVectors(v.p0, v.p1, e); controls.target.lerpVectors(v.a0, v.a1, e); controls.update();
      if (x >= 1) voo.current = null;
    } else if (cinema && tk.current) { // giro, travelling, grua e câmera baixa: suaves, sem tranco
      const T = tk.current, o = aux.o; let f = 1; if (T.parando !== undefined) { T.parando += dt; const x = Math.min(1, T.parando / 1.4); f = 1 - x * x * (3 - 2 * x); if (f < 0.002) tk.current = null; } T.t += dt * f; const ease = (dur) => { const x = Math.min(1, T.t / dur); return [x * x * (3 - 2 * x), x >= 1]; };
      if (T.tipo === 'giro') { o.copy(camera.position).sub(controls.target).applyAxisAngle(aux.up, (T.valor || 1) * 0.2 * dt * f * (T.t < 1.5 ? (T.t / 1.5) * (T.t / 1.5) * (3 - 2 * T.t / 1.5) : 1)); camera.position.copy(controls.target).add(o); }
      else if (T.tipo === 'aproximar' || T.tipo === 'afastar') { const [e, fim] = ease(6); o.copy(T.p0).sub(T.a0).multiplyScalar(1 + ((T.tipo === 'aproximar' ? 0.4 : 2.1) - 1) * e); camera.position.copy(controls.target).add(o); if (fim) tk.current = null; }
      else if (T.tipo === 'grua' || T.tipo === 'descer') { const [e, fim] = ease(7), alvo = T.tipo === 'grua' ? T.p0.y + 6 : Math.max(T.a0.y + 0.4, T.p0.y - 6); camera.position.y = T.p0.y + (alvo - T.p0.y) * e; if (fim) tk.current = null; }
      else if (T.tipo === 'baixa') { const [e, fim] = ease(4.5); controls.target.y = T.a0.y + 1.3 * e; o.copy(T.p0).sub(T.a0); o.y = 0; const d0 = o.length() || 1; if (o.lengthSq() < 1e-6) o.set(0, 0, 1); o.setLength(d0 + (Math.max(2.2, Math.min(d0, 7)) - d0) * e); camera.position.set(T.a0.x + o.x, T.p0.y + (T.a0.y + 0.35 - T.p0.y) * e, T.a0.z + o.z); if (fim) tk.current = null; }
      else tk.current = null;
      controls.update();
    } else if (cinema) { // câmera "na mão": um balanço quase imperceptível
      deriva.current += dt; const w = deriva.current;
      camera.position.x += Math.cos(w * 0.31) * dt * 0.035; camera.position.y += Math.cos(w * 0.23 + 1) * dt * 0.02;
    }
    // câmera tombada (plano holandês): gira em volta do eixo do olhar, só no cinema
    CINE.tombo += ((cinema ? CINE.tomboAlvo : 0) - CINE.tombo) * suave(2.4, dt); if (Math.abs(CINE.tombo) < 1e-4) CINE.tombo = 0;
    // ângulo máximo da órbita: no cinema dá para filmar de baixo; ao sair, volta aos poucos (sem pulo)
    { const mp = cinema ? Math.PI * 0.6 : Math.PI / 2.06; controls.maxPolarAngle = controls.maxPolarAngle > 3 ? mp : controls.maxPolarAngle + (mp - controls.maxPolarAngle) * suave(1.5, dt); }
    CINE.foco += (camera.position.distanceTo(controls.target) - CINE.foco) * suave(5, dt);
    const agora = performance.now();
    if (onPose && agora - quando.current > 88 && !(k && !k.feito)) {
      quando.current = agora;
      const p = camera.position.toArray().map((x) => +x.toFixed(3)), a = controls.target.toArray().map((x) => +x.toFixed(3)), r = +CINE.tombo.toFixed(3), c = p.join() + a.join() + r;
      if (c !== ult.current) { ult.current = c; onPose({ p, a, r, t: Math.round(performance.timeOrigin + agora) }); }
    }
  });
  return null;
}
function CameraTeclado({ limite, semAndar, onPasso, filme }) {
  const { camera, controls } = useThree();
  const teclas = useRef(new Set());
  useEffect(() => {
    const baixar = (e) => {
      if (digitando() || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if ('wasdqe'.includes(k) && k.length === 1) { teclas.current.add(k); e.preventDefault(); }
      if (k === 'shift') teclas.current.add('shift');
    };
    const soltar = (e) => { teclas.current.delete(e.key.toLowerCase()); };
    const limpar = () => teclas.current.clear();
    window.addEventListener('keydown', baixar); window.addEventListener('keyup', soltar); window.addEventListener('blur', limpar);
    return () => { window.removeEventListener('keydown', baixar); window.removeEventListener('keyup', soltar); window.removeEventListener('blur', limpar); };
  }, []);
  const aux = useMemo(() => ({ f: new THREE.Vector3(), d: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0), off: new THREE.Vector3() }), []);
  const espera = useRef(0);
  const inercia = useMemo(() => new THREE.Vector3(), []), giroV = useRef(0);
  useFrame((_, dt) => {
    const t = teclas.current; if (!controls || CINE.guiado) { inercia.set(0, 0, 0); return; } dt = Math.min(dt, 0.1);
    if (!t.size && inercia.lengthSq() < 1e-4 && Math.abs(giroV.current) < 1e-3) return;
    const pf = lerPrefs(), k = suave(filme ? 2.1 : 11 / pf.suave, dt), vel = (t.has('shift') ? 16 : 7) * pf.velCam * (filme ? 0.5 : 1);
    camera.getWorldDirection(aux.f); aux.f.y = 0; aux.f.normalize();
    aux.d.crossVectors(aux.f, aux.up).normalize(); // direita
    const mov = new THREE.Vector3();
    if (t.has('w')) mov.add(aux.f); if (t.has('s')) mov.sub(aux.f);
    if (t.has('d')) mov.add(aux.d); if (t.has('a')) mov.sub(aux.d);
    if (semAndar) { // seguindo: WASD anda com o boneco
      espera.current -= dt;
      if (mov.lengthSq() && espera.current <= 0) { mov.normalize(); const px = Math.abs(mov.x) > 0.38 ? Math.sign(mov.x) : 0, pz = Math.abs(mov.z) > 0.38 ? Math.sign(mov.z) : 0; espera.current = px && pz ? 0.4 : 0.29; onPasso(px, pz); } // diagonal é mais longa: espera mais para não atropelar
      inercia.set(0, 0, 0);
    } else {
      if (mov.lengthSq()) mov.normalize().multiplyScalar(vel);
      inercia.lerp(mov, k); mov.copy(inercia).multiplyScalar(dt);
      const alvo = controls.target.clone().add(mov);
      alvo.x = Math.max(-limite, Math.min(limite, alvo.x)); alvo.z = Math.max(-limite, Math.min(limite, alvo.z));
      const real = alvo.clone().sub(controls.target);
      controls.target.add(real); camera.position.add(real);
    }
    const giro = (t.has('q') ? 1 : 0) - (t.has('e') ? 1 : 0);
    giroV.current += (giro * (filme ? 0.6 : 1.6) - giroV.current) * k;
    if (Math.abs(giroV.current) > 1e-3) {
      aux.off.copy(camera.position).sub(controls.target).applyAxisAngle(aux.up, giroV.current * dt);
      camera.position.copy(controls.target).add(aux.off);
    }
    controls.update();
  });
  return null;
}

// Câmera que acompanha um boneco: arrastar ainda gira em volta dele
function Seguir({ posRef, ativo, filme }) {
  const { camera, controls } = useThree();
  const aux = useMemo(() => new THREE.Vector3(), []);
  const perto = useRef(false);
  useEffect(() => { perto.current = false; }, [ativo]);
  useFrame((_, dt) => {
    if (!ativo || !controls || !posRef.current || CINE.guiado) return;
    const p = posRef.current;
    if (!perto.current) { // aproxima ao ligar
      perto.current = true;
      const d = camera.position.clone().sub(controls.target); d.y = 0; d.normalize().multiplyScalar(4.6);
      controls.target.set(p.x, p.y + 1, p.z); camera.position.set(p.x + d.x, p.y + 2.7, p.z + d.z); controls.update(); return;
    }
    aux.set(p.x, p.y + 1, p.z).sub(controls.target).multiplyScalar(suave(filme ? 2.6 : 7, dt));
    controls.target.add(aux); camera.position.add(aux);
  });
  return null;
}

// Marcações de área (mestre): círculo, cone e seta
function Marcas({ marcas, cols, rows, chao }) {
  return (marcas || []).map((m) => {
    const [x, z] = celulaParaMundo(m.x, m.z, cols, rows);
    const cor = m.cor || '#d9b46a';
    if (m.tipo === 'circulo') return (
      <group key={m.id} position={[x, chao(x, z) + 0.06, z]} rotation={[-Math.PI / 2, 0, 0]}>
        <mesh raycast={() => null}><circleGeometry args={[m.raio, 40]} /><meshBasicMaterial color={cor} transparent opacity={0.18} depthWrite={false} /></mesh>
        <mesh raycast={() => null}><ringGeometry args={[m.raio - 0.05, m.raio, 48]} /><meshBasicMaterial color={cor} transparent opacity={0.9} /></mesh>
      </group>
    );
    const [x2, z2] = celulaParaMundo(m.x2 ?? m.x, m.z2 ?? m.z, cols, rows);
    const dx = x2 - x, dz = z2 - z;
    if (m.tipo === 'cone') {
      const th = Math.atan2(-dz, dx), comp = Math.max(1, Math.hypot(dx, dz));
      return (
        <mesh key={m.id} position={[x, chao(x, z) + 0.06, z]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
          <circleGeometry args={[comp, 24, th - Math.PI / 6, Math.PI / 3]} />
          <meshBasicMaterial color={cor} transparent opacity={0.28} depthWrite={false} side={THREE.DoubleSide} />
        </mesh>
      );
    }
    const ang = Math.atan2(dx, dz);
    return (
      <group key={m.id} position={[0, Math.max(chao(x, z), chao(x2, z2)) + 0.04, 0]}>
        <Line points={[[x, 0.05, z], [x2, 0.05, z2]]} color={cor} lineWidth={4} />
        <mesh position={[x2, 0.06, z2]} rotation={[Math.PI / 2, 0, -ang + Math.PI]} raycast={() => null}><coneGeometry args={[0.2, 0.45, 3]} /><meshBasicMaterial color={cor} /></mesh>
      </group>
    );
  });
}

// Ping: onda no chão para chamar atenção de todos
function Pings({ pings, cols, rows, chao }) {
  const refs = useRef({});
  useFrame(() => {
    const agora = Date.now();
    pings.forEach((p) => {
      const g = refs.current[p.id]; if (!g) return;
      const t = Math.min(1, (agora - p.recebido) / 1600);
      const s = 0.3 + ((t * 2.2) % 1.1) * 1.6;
      g.scale.set(s, s, s);
      g.children.forEach((c) => { if (c.material) c.material.opacity = 1 - t; });
    });
  });
  return pings.map((p) => {
    const [x, z] = celulaParaMundo(p.x, p.z, cols, rows);
    return (
      <group key={p.id} position={[0, chao(x, z), 0]}>
        <group ref={(r) => { refs.current[p.id] = r; }} position={[x, 0.05, z]} rotation={[-Math.PI / 2, 0, 0]}>
          <mesh raycast={() => null}><ringGeometry args={[0.45, 0.55, 40]} /><meshBasicMaterial color={p.cor || '#ffd27a'} transparent toneMapped={false} /></mesh>
        </group>
        <Html position={[x, 0.6, z]} center style={{ pointerEvents: 'none' }}><div className="g-ping">{p.de || 'Ping'}</div></Html>
      </group>
    );
  });
}

// o que se ouve de perto: o estalo do fogo, a água do rio e o abafado de estar dentro de casa
function OuvidoPerto({ tab, internas, cols, rows }) {
  const t = useRef(0), rios = useMemo(() => Object.entries(tab.agua || {}).filter(([, v]) => v === 'rio').map(([k]) => { const [x, z] = k.split(',').map(Number); return celulaParaMundo(x, z, cols, rows); }), [tab.agua, cols, rows]);
  useFrame(({ camera, controls }, dt) => {
    t.current -= dt; if (t.current > 0 || !controls) return; t.current = 0.35;
    const a = controls.target, cam = camera.position, zoom = cam.distanceTo(a), k = 1 / (1 + (zoom / 9) ** 2); let f = 0, r = 999;
    ACESAS.forEach((l) => { if (l.forca > 1) { const d = Math.min(l.v.distanceTo(cam), l.v.distanceTo(a) + zoom * 0.35); f = Math.max(f, Math.min(1, l.forca / 22) / (1 + (d / 3.2) ** 2)); } });
    for (const [x, z] of rios) { const d = Math.hypot(x - a.x, z - a.z); if (d < r) r = d; }
    somPerto({ fogo: Math.min(1, f * 2.2), rio: r < 22 ? k / (1 + (r / 5) ** 2) : 0, dentro: zoom < 12 && internas.has(Math.floor(a.x + cols / 2) + ',' + Math.floor(a.z + rows / 2)) });
  });
  return null;
}

// casas cobertas agora. O que a fumaça volta a cobrir só deixa de ser desenhado depois que ela fechou de verdade
function useCobertas(fechadas) {
  const [v, setV] = useState(fechadas);
  useEffect(() => {
    if (v === fechadas) return undefined;
    const resta = new Set([...v].filter((k) => fechadas.has(k)));
    if (resta.size < v.size) { setV(resta.size === fechadas.size ? fechadas : resta); return undefined; }
    const t = setTimeout(() => setV(fechadas), 1500); return () => clearTimeout(t);
  }, [v, fechadas]);
  return v;
}
// espera o mapa da sessão ser escolhido: antes a cena era montada duas vezes (a do mapa vazio e a certa)
const baixar = (tab) => new Set((tab.pecas || []).map((q) => q.k)).forEach((k) => { if (CATALOGO[k] && !CATALOGO[k].ger && CATALOGO[k].tipo !== 'animais' && CATALOGO[k].tipo !== 'casas') useGLTF.preload(`${import.meta.env.BASE_URL}pecas/${k}.glb`); });
export default function Cena(p) { const [ok, setOk] = useState(false), r = useRef(); r.current = p.tab; useEffect(() => { const t = setTimeout(() => { baixar(r.current); setOk(true); }, 150); return () => clearTimeout(t); }, []); return ok ? <CenaPronta {...p} /> : null; }
// ao trocar de mapa a placa de vídeo é mantida (com tudo que ela já preparou); só a câmera vai para o mapa novo
function CameraDoMapa({ maior, rows }) {
  const { camera, controls } = useThree(), antes = useRef(maior + 'x' + rows);
  useEffect(() => { if (antes.current === maior + 'x' + rows || !controls) return; antes.current = maior + 'x' + rows; camera.position.set(maior * 0.08, maior * 0.33, rows * 0.8); controls.target.set(0, 0, 0); controls.update(); }, [camera, controls, maior, rows]);
  return null;
}

// Cena do tabuleiro: chão, mapa 2D/3D, grid, luzes, bonecos (clicar ou arrastar), régua
function CenaPronta({ tab, selecionado, podeMover, souDono, onSelecionar, onMover, onErroMapa, ferramenta, onCasa, onLuz, onPintar, onPing, pings = [], verNevoa = 'jogador', agiram, pendente, onGirar, onApagar, onVariar, telaRef, seguirId, pecaSel, onPeca, onMoverPeca, onTirarPeca, onGirarPeca, onLanterna, obra, verCasas = true, verNomes = false, limpo = false, filme = false, setas = [], onApontar, marcos, espia = false, abertas = '' , onPose, runas }) {
  const prefs = usePrefsMesa();
  const { cols, rows } = tab;
  const [dpr, setDpr] = useState(1.5); // cai sozinho em computadores mais fracos
  const [sombra, setSombra] = useState(2048); // cai para 1024 se o computador não aguentar
  // modo leve: celular fraco começa nele; no automático, entra sozinho se a mesa continuar travando
  const [leve, setLeve] = useState(iniciarLeve);
  const quedas = useRef(0), subidas = useRef(0), trocas = useRef(0), desde = useRef(Date.now());
  // automático: volta ao completo se ficar folgado por um tempo (no máximo 2 idas e voltas, para não ficar piscando)
  const mudarLeve = (v) => { if (preferenciaLeve() !== 'auto' || trocas.current >= 4) return; trocas.current++; quedas.current = 0; subidas.current = 0; desde.current = Date.now(); setLeve(v); };
  useEffect(() => { document.body.classList.toggle('modo-leve', leve); return () => document.body.classList.remove('modo-leve'); }, [leve]);
  const [hover, setHover] = useState(null);
  const [movendo, setMovendo] = useState(null); // elemento do cenário sendo arrastado
  const movRef = useRef(null); movRef.current = movendo;
  const H = useMemo(() => criarAltura(tab), [tab.relevo, tab.agua, tab.entorno, tab.entAlt, cols, rows]); // eslint-disable-line react-hooks/exhaustive-deps
  const pontes = useMemo(() => casasDePonte(tab), [tab.pecas]); // eslint-disable-line react-hooks/exhaustive-deps
  const internas = useMemo(() => casasInternas(tab), [tab.pecas]); // eslint-disable-line react-hooks/exhaustive-deps
  const topos = useMemo(() => criarTopos(tab.pecas, H, cols, rows), [tab.pecas, H, cols, rows]); // eslint-disable-line react-hooks/exhaustive-deps
  const chao = useMemo(() => { const f = (x, z) => { const k = Math.floor(x + cols / 2) + ',' + Math.floor(z + rows / 2), casa = internas.get(k); if (casa) { const [cx, cz] = celulaParaMundo(...centroDaPeca(casa), cols, rows); return H.em(cx, cz) + 0.09; } const b = pontes.has(k) ? H.solo(x, z) + 0.12 : Math.max(H.em(x, z), H.leito(x, z) > 0.2 ? H.solo(x, z) - 0.55 : -99); return topos ? Math.max(b, topos(x, z)) : b; }; f.sup = (x, z) => (H.leito(x, z) > 0.2 ? Math.max(H.solo(x, z) - 0.12, f(x, z)) : f(x, z)); return f; }, [H, pontes, internas, topos, cols, rows]); // na água funda, o boneco vadeia com água na cintura
  const Hr = useMemo(() => ({ ...H, chao }), [H, chao]); // as pedras soltas pousam no mesmo chão dos bonecos
  const cl = CLIMAS[tab.clima] || CLIMAS.limpo;
  useEffect(() => { pedirSombra(2500); }, [tab.tokens, tab.pecas, tab.muros, tab.ambiente, movendo]);
  const [arrasto, setArrasto] = useState(null); // { id, x, z } em coordenadas do mundo
  const sel = tab.tokens.find((t) => t.id === selecionado);
  const amb = AMBIENTES[tab.ambiente] || AMBIENTES.dia;
  const brilho = tab.brilho ?? 1;
  const escuro = amb.forca < 0.6;
  const maior = Math.max(cols, rows);
  const posSeguir = useRef(null);
  const arrastoRef = useRef(null); arrastoRef.current = arrasto;
  // bonecos que já estavam no mapa ao abrir não caem; só os que entram depois
  const montadaEm = useRef(Date.now());
  const chaveCena = (tab.cenaAtiva || 'base') + ':' + cols + 'x' + rows;
  const ultimaCena = useRef(chaveCena);
  if (ultimaCena.current !== chaveCena) { ultimaCena.current = chaveCena; montadaEm.current = Date.now(); }

  const celulaDe = (p) => {
    const x = Math.floor(p.x + cols / 2), z = Math.floor(p.z + rows / 2);
    return x >= 0 && z >= 0 && x < cols && z < rows ? { x, z } : null;
  };
  const bloq = useMemo(() => bloqueios(tab), [tab.preset, tab.muros, tab.pecas, tab.agua, tab.aguaAndar]); // eslint-disable-line react-hooks/exhaustive-deps
  const semMato = useMemo(() => (internas.size ? new Set([...bloq, ...internas.keys()]) : bloq), [bloq, internas]);
  const cobertas = useCobertas(fumacaViva(tab).fechadas), escondidas = verNevoa === 'mestre' ? null : cobertas;
  const seguido = tab.tokens.find((t) => t.id === seguirId);
  const passo = (dx, dz) => {
    if (!seguido || !podeMover(seguido)) return;
    const tenta = (x, z) => { const c = { x: seguido.x + x, z: seguido.z + z }; return (x || z) && c.x >= 0 && c.z >= 0 && c.x < cols && c.z < rows && livre(seguido.id, c) && sobe(tab, seguido.x, seguido.z, c.x, c.z) ? c : null; };
    const c = (!dx || !dz || (tenta(dx, 0) && tenta(0, dz)) ? tenta(dx, dz) : null) || tenta(dx, 0) || tenta(0, dz);
    if (c) onMover(seguido.id, c.x, c.z);
  };
  // casas alcançáveis do boneco selecionado (6 casas = 9 m)
  const alcancaveis = useMemo(() => (verCasas && !limpo && sel && sel.tipo !== 'objeto' && !ferramenta && !seguirId && podeMover(sel) ? alcance(tab, sel, sel.deslocamento || 6) : []), [verCasas, limpo, sel && sel.id, sel && sel.x, sel && sel.z, ferramenta, tab.tokens, cols, rows]); // eslint-disable-line react-hooks/exhaustive-deps
  // sem arrastar, o boneco só vai aonde existe caminho
  const alcanca = (t, c) => !!caminho(tab, t, c);
  const livre = (id, c) => !bloq.has(c.x + ',' + c.z) && !tab.tokens.some((t) => t.id !== id && t.x === c.x && t.z === c.z);
  const pintando = useRef(null);
  const pintaveis = /^(nevoa|muro|piso|agua|relevo)[+\-=]$/.test(ferramenta || '');
  useEffect(() => { const f = () => { pintando.current = null; }; window.addEventListener('pointerup', f); return () => window.removeEventListener('pointerup', f); }, []);

  // botão direito ou Esc no meio do arrasto: devolve o boneco ao lugar
  useEffect(() => {
    const f = (e) => { if (e.type === 'keydown' ? e.key === 'Escape' : e.button === 2) { if (movRef.current) { movRef.current = null; setMovendo(null); document.body.style.cursor = ''; } if (arrastoRef.current) { arrastoRef.current = null; setArrasto(null); document.body.style.cursor = ''; } } };
    window.addEventListener('mousedown', f, true); window.addEventListener('keydown', f);
    return () => { window.removeEventListener('mousedown', f, true); window.removeEventListener('keydown', f); };
  }, []);
  // soltar o boneco arrastado (em qualquer lugar da tela)
  useEffect(() => {
    if (!arrasto) return undefined;
    const soltar = () => {
      const a = arrastoRef.current; if (!a) return;
      const c = celulaDe({ x: a.x, z: a.z });
      setArrasto(null);
      document.body.style.cursor = '';
      const t = tab.tokens.find((k) => k.id === a.id);
      // o mestre pode pôr em qualquer casa livre; o jogador não atravessa paredes
      if (c && t && livre(a.id, c) && (verNevoa === 'mestre' || alcanca(t, c))) onMover(a.id, c.x, c.z);
    };
    window.addEventListener('pointerup', soltar);
    return () => window.removeEventListener('pointerup', soltar);
  }, [arrasto ? arrasto.id : null]); // eslint-disable-line react-hooks/exhaustive-deps

  // arrastar um elemento do cenário
  useEffect(() => {
    if (!movendo) return undefined;
    const f = () => { const m = movRef.current; if (!m) return; movRef.current = null; setMovendo(null); document.body.style.cursor = ''; if ((m.x !== m.x0 || m.z !== m.z0) && onMoverPeca) onMoverPeca(m.id, m.x, m.z); };
    window.addEventListener('pointerup', f); return () => window.removeEventListener('pointerup', f);
  }, [movendo ? movendo.id : null]); // eslint-disable-line react-hooks/exhaustive-deps
  const pegarPeca = (id, e) => {
    onPeca(id); if (ferramenta) return;
    const p = (tab.pecas || []).find((k) => k.id === id); if (!p) return;
    // onde o cursor toca o chão (e não a altura em que pegou o elemento)
    const t = acertar(H, e.ray.origin, e.ray.direction), c = t === null ? null : celulaDe(e.ray.origin.clone().addScaledVector(e.ray.direction, t));
    setMovendo({ id, x: p.x, z: p.z, x0: p.x, z0: p.z, ox: c ? c.x - p.x : 0, oz: c ? c.z - p.z : 0 }); document.body.style.cursor = 'grabbing';
  };
  // referência fixa: o cenário não é redesenhado quando só o cursor muda de casa
  const pegarRef = useRef(null); pegarRef.current = pegarPeca;
  const pegar = useMemo(() => (id, e) => pegarRef.current(id, e), []);
  const tirarRef = useRef(null); tirarRef.current = onTirarPeca;
  const tirarP = useMemo(() => (id) => tirarRef.current && tirarRef.current(id), []);
  // segurando um elemento, a roda do mouse gira
  useEffect(() => {
    if (!movendo) return undefined;
    const f = (e) => { if (!movRef.current || !onGirarPeca) return; e.preventDefault(); e.stopPropagation(); onGirarPeca(movRef.current.id, (e.deltaY > 0 ? -1 : 1) * Math.PI / 8); };
    window.addEventListener('wheel', f, { capture: true, passive: false }); return () => window.removeEventListener('wheel', f, { capture: true });
  }, [movendo ? movendo.id : null]); // eslint-disable-line react-hooks/exhaustive-deps
  const soWasd = (id) => !!seguirId && (verNevoa !== 'mestre' || id === seguirId); // no modo seguir, o mouse só olha em volta
  const iniciarArraste = (id, e) => {
    if (ferramenta || soWasd(id)) return;
    const t = tab.tokens.find((k) => k.id === id); if (!t) return;
    const [x, z] = celulaParaMundo(t.x, t.z, cols, rows);
    setArrasto({ id, x, z, ox: e.point.x - x, oz: e.point.z - z });
    document.body.style.cursor = 'grabbing';
  };
  const mover = (e) => {
    if (movRef.current) { const c = celulaDe(e.point), m = movRef.current; if (c) { const x = Math.max(0, Math.min(cols - 1, c.x - m.ox)), z = Math.max(0, Math.min(rows - 1, c.z - m.oz)); if (x !== m.x || z !== m.z) setMovendo({ ...m, x, z }); } return; }
    if (arrastoRef.current) {
      const a = arrastoRef.current;
      setArrasto({ ...a, x: e.point.x - a.ox, z: e.point.z - a.oz });
      const c = celulaDe({ x: e.point.x - a.ox, z: e.point.z - a.oz });
      setHover((h) => (h && c && h.x === c.x && h.z === c.z ? h : c));
      return;
    }
    const c = celulaDe(e.point);
    setHover((h) => (h && c && h.x === c.x && h.z === c.z ? h : c));
    if (pintando.current && c && pintando.current !== c.x + ',' + c.z) { pintando.current = c.x + ',' + c.z; onPintar && onPintar(c); }
  };
  const apertar = (e) => {
    if (!pintaveis || e.button !== 0) return;
    e.stopPropagation();
    const c = celulaDe(e.point); if (!c) return;
    pintando.current = c.x + ',' + c.z; onPintar && onPintar(c);
  };
  const clicarChao = (e) => {
    if (e.delta > 6 || arrastoRef.current || movRef.current) return; // arrasto de câmera
    e.stopPropagation();
    const c = celulaDe(e.point); if (!c) return;
    if (pintaveis) return;
    if ((ferramenta || pecaSel) && onCasa) { onCasa(c); return; }
    if (sel && soWasd(sel.id)) return;
    if (sel && podeMover(sel)) { if (livre(sel.id, c) && alcanca(sel, c)) onMover(sel.id, c.x, c.z); } else onSelecionar(null);
  };

  useEffect(() => {
    const tecla = (e) => {
      if (digitando() || !sel || e.ctrlKey || e.metaKey || e.altKey) return;
      // Delete/Backspace: o mestre tira o monstro/NPC selecionado
      if ((e.key === 'Delete' || e.key === 'Backspace') && onApagar) { e.preventDefault(); onApagar(sel.id); return; }
      if (!podeMover(sel)) return;
      // R gira para a direita, Shift+R para a esquerda (45° por vez)
      // V troca para a próxima variação (Shift+V volta)
      // 1–9 escolhem a variação direto (1 = primeira imagem do NPC)
      if (/^[1-9]$/.test(e.key) && onVariar) { e.preventDefault(); onVariar(sel.id, 0, +e.key - 1); return; }
      if (e.key.toLowerCase() === 'l' && onLanterna && sel.lanterna) { e.preventDefault(); onLanterna(sel.id, sel.lanterna.tipo, !sel.lanterna.ligada); return; }
      if (e.key.toLowerCase() === 'v' && onVariar) { e.preventDefault(); onVariar(sel.id, e.shiftKey ? -1 : 1); return; }
      if (e.key.toLowerCase() === 'r' && onGirar) { e.preventDefault(); onGirar(sel.id, e.shiftKey ? Math.PI / 4 : -Math.PI / 4); return; }
      const d ={ ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
      if (!d || soWasd(sel.id)) return;
      e.preventDefault();
      const c = { x: sel.x + d[0], z: sel.z + d[1] };
      if (c.x < 0 || c.z < 0 || c.x >= cols || c.z >= rows || !livre(sel.id, c) || !sobe(tab, sel.x, sel.z, c.x, c.z)) return;
      onMover(sel.id, c.x, c.z);
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  });

  if (arrasto) pedirSombra();
  const origem = arrasto ? tab.tokens.find((t) => t.id === arrasto.id) : sel;
  const distancia = origem && hover ? Math.max(Math.abs(hover.x - origem.x), Math.abs(hover.z - origem.z)) : 0;
  const [hx, hz] = hover ? celulaParaMundo(hover.x, hover.z, cols, rows) : [0, 0];
  const [sx, sz] = origem ? celulaParaMundo(origem.x, origem.z, cols, rows) : [0, 0];
  // ao colocar um elemento ou usar um pincel, o realce mostra a área inteira
  const pegada = useMemo(() => { if (ferramenta === 'peca' && obra) { const l = casasDaPeca({ k: obra.k, x: 0, z: 0, r: 0, s: 1 }); if (l.length > 1) { const X = l.map((c) => c[0]), Z = l.map((c) => c[1]), a = Math.min(...X), b = Math.max(...X), c = Math.min(...Z), d = Math.max(...Z); return [b - a + 1, d - c + 1, (a + b) / 2, (c + d) / 2]; } } if (/^relevo/.test(ferramenta || '') && obra) { const n = (obra.raio ?? 2) * 2 + 1; return [n, n, 0, 0]; } return null; }, [ferramenta, obra]);
  const corCasa = ferramenta === 'nevoa+' ? '#6b4fb8' : ferramenta === 'nevoa-' ? '#7dff9b' : ferramenta === 'area' ? '#d9b46a' : ferramenta === 'luz' ? '#ffb35c' : arrasto ? (hover && livre(arrasto.id, hover) ? '#d9b46a' : '#c8644a') : sel && podeMover(sel) ? '#d9b46a' : '#ffffff';

  return (
    <Canvas key={leve ? 'L' : 'C'} shadows={!leve} dpr={Math.min(leve ? Math.min(dpr, 1) : dpr, window.devicePixelRatio || 1)} camera={{ position: [maior * 0.08, maior * 0.33, rows * 0.8], fov: 45, near: 0.1, far: 1200 }} gl={{ antialias: !leve, powerPreference: 'high-performance' }} onCreated={({ gl }) => { gl.debug.checkShaderErrors = import.meta.env.DEV; gl.toneMapping = THREE.NeutralToneMapping; gl.toneMappingExposure = EXPOSICAO; }}
      onPointerMissed={() => { if (!ferramenta) onSelecionar(null); }}>
      <color attach="background" args={[amb.fundo]} />
      <LuzDoDia amb={amb} nome={AMBIENTES[tab.ambiente] ? tab.ambiente : 'dia'} brilho={brilho} cl={cl} chave={chaveCena} passagem={tab.passagem} maior={maior} sombra={sombra} />
      <ReflexoCeu leve={leve} />
      <Ceu panorama={tab.panorama} giro={tab.panoGiro || 0} />
      <CameraDoMapa maior={maior} rows={rows} />
      {!tab.preset && <Suspense key={chaveCena} fallback={null}>{natural(tab.piso || 'folhas') && <Rasteira H={H} cols={cols} rows={rows} pisos={tab.pisos} agua={tab.agua} clima={tab.clima} dens={(tab.vegeta ?? 1) * (leve ? 0.3 : 1)} bloq={semMato} />}{(tab.mataDens ?? 1) > 0 && natural(tab.piso || 'folhas') && <MataLonge H={H} cols={cols} rows={rows} clima={tab.clima} dens={(tab.mataDens ?? 1) * (leve ? 0.4 : 1)} tipo={tab.mataTipo} />}</Suspense>}
      <Vento clima={tab.clima} forca={tab.vento ?? 1} vel={tab.ventoVel ?? 1} respira={tab.respira ?? 1} />
      <Clima tipo={tab.clima} H={H} cols={cols} rows={rows} escuro={escuro} leve={leve} />
      <PerformanceMonitor bounds={() => [38, 56]} flipflops={4} onDecline={() => { setDpr((d) => Math.max(0.7, d - 0.2)); setSombra(1024); subidas.current = 0; if (!leve && ++quedas.current >= 3) mudarLeve(true); }} onIncline={() => { setDpr((d) => Math.min(1.5, d + 0.2)); quedas.current = 0; if (leve && ++subidas.current >= 4 && Date.now() - desde.current > 45000) mudarLeve(false); }} />
      {!leve && <SombrasLeves />}
      <Centralizar maior={maior} rows={rows} alvo={sel ? [celulaParaMundo(sel.x, sel.z, cols, rows)[0], chao(...celulaParaMundo(sel.x, sel.z, cols, rows)) + 1, celulaParaMundo(sel.x, sel.z, cols, rows)[1]] : null} />
      <CameraNoChao H={H} />
      <OuvidoPerto tab={tab} internas={internas} cols={cols} rows={rows} />
      <Abalo />

      {/* chão: recebe cliques, movimento do cursor e o arrasto dos bonecos */}
      <Terreno key={'t' + chaveCena} H={H} cols={cols} rows={rows} piso={tab.preset ? 'folhas' : tab.piso || 'folhas'} clima={tab.clima} sumir={tab.panorama && (tab.entorno || 'plano') === 'plano' ? 26 : 0} position={[0, tab.preset ? -0.08 : 0, 0]}
        onClick={clicarChao} onPointerMove={mover} onPointerDown={apertar} onDoubleClick={(e) => { e.stopPropagation(); const c = celulaDe(e.point); if (c && onPing && !ferramenta) onPing(c); }} onPointerOut={() => { if (!arrasto) setHover(null); }} />
      {tab.mapa && <Suspense fallback={null}><ChaoMapa url={tab.mapa} cols={cols} rows={rows} H={H} /></Suspense>}
      {tab.mapa3d && (
        <Protecao chave={tab.mapa3d} reserva={null} onErro={onErroMapa}>
          <Suspense fallback={null}>
            <Mapa3D url={tab.mapa3d} cols={cols} rows={rows} escala={tab.m3Escala || 1} giro={tab.m3Giro || 0} altura={tab.m3Altura || 0} />
          </Suspense>
        </Protecao>
      )}
      {tab.preset && <CenarioPronto preset={tab.preset} cols={cols} rows={rows} />}
      {(marcos || []).map((m) => { const [x, z] = celulaParaMundo(m.x, m.z, cols, rows); return <group key={m.id} position={[x, chao(x, z) + 0.06, z]}><mesh rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}><ringGeometry args={[0.3, 0.46, 32]} /><meshBasicMaterial color="#7fd3ff" transparent opacity={0.8} depthWrite={false} /></mesh><Html position={[0, 0.3, 0]} center zIndexRange={[19, 0]} style={{ pointerEvents: 'none' }}><div className="g-marco">{m.nome}</div></Html></group>; })}
      <Marcas marcas={limpo ? null : tab.marcas} cols={cols} rows={rows} chao={chao} />
      {espia && !limpo && !filme && <PontosInteresse pecas={tab.pecas} cols={cols} rows={rows} chao={chao} />}
      <Pings pings={pings} cols={cols} rows={rows} chao={chao} />
      <LuzesMao leve={leve} />
      <AquecerLanternas />
      <Rastros key={'r' + chaveCena} tab={tab} H={H} cols={cols} rows={rows} chao={chao} leve={leve} />
      <Construcao key={'c' + chaveCena} tab={tab} H={H} pecaSel={pecaSel} onPegar={onPeca && !ferramenta ? pegar : null} onTirar={onTirarPeca && !ferramenta ? tirarP : null} escondidas={escondidas} movendo={movendo} abertas={abertas} espia={espia} leve={leve} />
      {temRunas(tab) && <Runas key={'ru' + chaveCena} tab={tab} H={Hr} ator={runas && runas.ator} escolhida={runas && runas.escolhida} onPedir={runas ? runas.pedir : () => {}} limpo={!!limpo} editando={!!onPeca} movendo={movendo} escondidas={escondidas} />}
      <Fumaca tab={tab} H={H} mestre={verNevoa === 'mestre'} leve={leve} chave={chaveCena} />
      {tab.grade !== false && !limpo && <LinhasGrid cols={cols} rows={rows} H={H} />}

      {(tab.luzes || []).slice(0, 10).map((l) => <Tocha key={l.id} luz={l} cols={cols} rows={rows} H={H} onClicar={ferramenta === 'luz' ? onLuz : null} />)}

      {hover && !limpo && !onApontar && !(seguirId && verNevoa !== 'mestre') && (
        <mesh position={[hx + (pegada ? pegada[2] : 0), chao(hx, hz) + 0.06, hz + (pegada ? pegada[3] : 0)]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={pegada ? [pegada[0] - 0.04, pegada[1] - 0.04] : [0.96, 0.96]} />
          <meshBasicMaterial color={corCasa} transparent opacity={0.22} />
        </mesh>
      )}

      {pendente && hover && (
        <Line points={[[...celulaParaMundo(pendente.x, pendente.z, cols, rows)].flatMap((v, i) => (i === 0 ? [v, H.topo + 0.1] : [v])), [hx, H.topo + 0.1, hz]]} color="#d9b46a" lineWidth={2} dashed dashSize={0.2} gapSize={0.12} />
      )}
      {origem && hover && distancia > 0 && !ferramenta && !limpo && !soWasd(origem.id) && (
        <>
          <Line points={Array.from({ length: 13 }, (_, i) => { const x = sx + ((hx - sx) * i) / 12, z = sz + ((hz - sz) * i) / 12; return [x, chao(x, z) + 0.07, z]; })} color="#d9b46a" lineWidth={2.5} dashed dashSize={0.25} gapSize={0.15} />
          <Html position={[hx, chao(hx, hz) + 0.4, hz]} center style={{ pointerEvents: 'none' }}>
            <div className="g-regua">{distancia} {distancia === 1 ? 'casa' : 'casas'} · {(distancia * METROS_POR_CASA).toLocaleString('pt-BR')} m</div>
          </Html>
        </>
      )}

      {alcancaveis.map((c) => { const [x, z] = celulaParaMundo(c.x, c.z, cols, rows); return (
        <mesh key={c.x + ',' + c.z} position={[x, chao(x, z) + 0.05, z]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
          <planeGeometry args={[0.86, 0.86]} /><meshBasicMaterial color="#5f9fc9" transparent opacity={0.09} depthWrite={false} />
        </mesh>); })}
      {tab.tokens.map((t) => (
        <Boneco key={chaveCena + ':' + t.id} token={t} cols={cols} rows={rows} selecionado={!limpo && t.id === selecionado} meu={souDono(t)} podeMover={podeMover(t)}
          arrasto={arrasto && arrasto.id === t.id ? arrasto : null} verNome={verNomes && !limpo} agiu={!!(agiram && agiram.has(t.id))} onSelecionar={ferramenta ? () => {} : onSelecionar} onArrastar={iniciarArraste} mapa={tab} chao={chao} posRef={t.id === seguirId ? posSeguir : null}
          gravidade={tab.gravidade ?? GRAVIDADE_PADRAO} cairAoEntrar={Date.now() - montadaEm.current > 1200} />
      ))}

      <Apontador ativo={!!onApontar} onApontar={onApontar} H={H} tab={tab} chao={chao} />
      <Setas lista={setas} limpo={limpo} />
      <Direcao onPose={onPose} cinema={!!filme} retrato={verNevoa === 'mestre' || !!onPose || !!limpo} />
      <CameraTeclado filme={!!filme} limite={maior * 0.75} semAndar={!!seguido} onPasso={passo} />
      <Seguir posRef={posSeguir} ativo={!!seguido} filme={!!filme} />
      <Projetor telaRef={telaRef} cols={cols} rows={rows} H={H} />
      <OrbitControls makeDefault enabled={!arrasto && !movendo} enableRotate={!pintaveis && !onApontar} target={[0, 0, 0]} enablePan={!seguido} screenSpacePanning={false} minDistance={1.8} maxDistance={maior * 1.7} enableDamping rotateSpeed={prefs.girar * (filme ? 0.4 : 1)} zoomSpeed={prefs.zoom * (filme ? 0.45 : 1)} panSpeed={prefs.arrastar * (filme ? 0.45 : 1)} dampingFactor={filme ? 0.04 : Math.min(0.3, 0.12 / prefs.suave)} />
    </Canvas>
  );
}
