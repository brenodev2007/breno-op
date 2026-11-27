import { Component, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Html, Line, useTexture, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import Boneco, { celulaParaMundo, LuzViva, GRAVIDADE_PADRAO } from './Boneco.jsx';
import { CenarioPronto, bloqueiosDe } from './Presets.jsx';

export const METROS_POR_CASA = 1.5;

// Ambientes de luz. "forca" = sol/lua; "ceu" = luz geral; tochas brilham mais quanto mais escuro.
export const AMBIENTES = {
  dia: { nome: 'Dia', sol: '#fff2d9', forca: 2.2, ceu: 0.75, fundo: '#1b1d20', solPos: [0.4, 1, 0.3] },
  interior: { nome: 'Interior', sol: '#ffe2b8', forca: 0.9, ceu: 0.55, fundo: '#120d09', solPos: [0.25, 1, 0.45] },
  entardecer: { nome: 'Entardecer', sol: '#ff9a52', forca: 1.5, ceu: 0.4, fundo: '#1d1512', solPos: [1, 0.35, 0.2] },
  noite: { nome: 'Noite', sol: '#8fa7d6', forca: 0.45, ceu: 0.14, fundo: '#0b0e14', solPos: [-0.3, 1, -0.4] },
  masmorra: { nome: 'Masmorra', sol: '#ffffff', forca: 0.03, ceu: 0.04, fundo: '#050505', solPos: [0, 1, 0] },
  sobrenatural: { nome: 'Sobrenatural', sol: '#9b7bff', forca: 0.55, ceu: 0.16, fundo: '#0c0812', solPos: [-0.6, 0.8, 0.4] }
};

function LinhasGrid({ cols, rows, escuro }) {
  const geo = useMemo(() => {
    const pts = [];
    for (let i = 0; i <= cols; i++) { const x = i - cols / 2; pts.push(x, 0.002, -rows / 2, x, 0.002, rows / 2); }
    for (let j = 0; j <= rows; j++) { const z = j - rows / 2; pts.push(-cols / 2, 0.002, z, cols / 2, 0.002, z); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    return g;
  }, [cols, rows]);
  return <lineSegments geometry={geo}><lineBasicMaterial color={escuro ? '#c9b48a' : '#000'} transparent opacity={escuro ? 0.12 : 0.35} /></lineSegments>;
}

function ChaoMapa({ url, cols, rows }) {
  const tex = useTexture(url);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[cols, rows]} />
      <meshStandardMaterial map={tex} roughness={0.95} />
    </mesh>
  );
}

// Mapa 3D (.glb): centraliza, apoia no chão e escala para caber no grid
function Mapa3D({ url, cols, rows, escala = 1, giro = 0, altura = 0 }) {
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

function ChaoLiso({ cols, rows }) {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[cols, rows]} />
      <meshStandardMaterial color="#4a463c" roughness={1} />
    </mesh>
  );
}

// Tocha fixa no mapa: suporte, chama e luz tremulante
function Tocha({ luz, cols, rows, onClicar }) {
  const [x, z] = celulaParaMundo(luz.x, luz.z, cols, rows);
  const chama = useRef();
  const cor = luz.cor || '#ffb35c';
  return (
    <group position={[x, 0, z]} onPointerDown={(e) => { if (onClicar) { e.stopPropagation(); onClicar(luz.id); } }}>
      <mesh castShadow position={[0, 0.35, 0]}><cylinderGeometry args={[0.035, 0.05, 0.7, 8]} /><meshStandardMaterial color="#3b2a1c" roughness={0.9} /></mesh>
      <mesh ref={chama} position={[0, 0.76, 0]}><sphereGeometry args={[0.07, 10, 10]} /><meshBasicMaterial color={cor} toneMapped={false} /></mesh>
      <LuzViva raio={luz.raio || 5} cor={cor} altura={0.85} tremula={cor === '#ffb35c'} forca={1.2} />
    </group>
  );
}

// Deixa quem está fora do Canvas converter um ponto da tela (ex.: onde algo foi solto) em casa do tabuleiro
function Projetor({ telaRef, cols, rows }) {
  const { camera, gl } = useThree();
  useEffect(() => {
    if (!telaRef) return undefined;
    const ray = new THREE.Raycaster(), chao = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), p = new THREE.Vector3();
    telaRef.current = (cx, cy) => {
      const r = gl.domElement.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), camera);
      if (!ray.ray.intersectPlane(chao, p)) return null;
      const x = Math.floor(p.x + cols / 2), z = Math.floor(p.z + rows / 2);
      return x >= 0 && z >= 0 && x < cols && z < rows ? { x, z } : null;
    };
    return () => { telaRef.current = null; };
  }, [telaRef, camera, gl, cols, rows]);
  return null;
}

const digitando = () => { const a = document.activeElement; return a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)); };

// Teclado no PC: W/A/S/D move a câmera, Q/E gira, Shift acelera
function CameraTeclado({ limite }) {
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
  useFrame((_, dt) => {
    const t = teclas.current; if (!t.size || !controls) return;
    const vel = (t.has('shift') ? 16 : 7) * dt;
    camera.getWorldDirection(aux.f); aux.f.y = 0; aux.f.normalize();
    aux.d.crossVectors(aux.f, aux.up).normalize(); // direita
    const mov = new THREE.Vector3();
    if (t.has('w')) mov.add(aux.f); if (t.has('s')) mov.sub(aux.f);
    if (t.has('d')) mov.add(aux.d); if (t.has('a')) mov.sub(aux.d);
    if (mov.lengthSq()) {
      mov.normalize().multiplyScalar(vel);
      const alvo = controls.target.clone().add(mov);
      alvo.x = Math.max(-limite, Math.min(limite, alvo.x)); alvo.z = Math.max(-limite, Math.min(limite, alvo.z));
      const real = alvo.clone().sub(controls.target);
      controls.target.add(real); camera.position.add(real);
    }
    const giro = (t.has('q') ? 1 : 0) - (t.has('e') ? 1 : 0);
    if (giro) {
      aux.off.copy(camera.position).sub(controls.target).applyAxisAngle(aux.up, giro * dt * 1.6);
      camera.position.copy(controls.target).add(aux.off);
    }
    controls.update();
  });
  return null;
}

// Névoa de guerra: blocos escuros sobre as casas escondidas. Mestre vê translúcido; jogador vê opaco.
function Nevoa({ celulas, cols, rows, mestre }) {
  const ref = useRef();
  const lista = useMemo(() => (celulas || []).map((k) => k.split(',').map(Number)).filter(([x, z]) => x < cols && z < rows), [celulas, cols, rows]);
  useLayoutEffect(() => {
    const m = ref.current; if (!m) return;
    const o = new THREE.Object3D();
    lista.forEach(([x, z], i) => { const [wx, wz] = celulaParaMundo(x, z, cols, rows); o.position.set(wx, 1.4, wz); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    m.count = lista.length; m.instanceMatrix.needsUpdate = true;
  }, [lista, cols, rows]);
  if (!lista.length) return null;
  return (
    <instancedMesh ref={ref} args={[null, null, Math.max(1, cols * rows)]} raycast={() => null} renderOrder={5}>
      <boxGeometry args={[1.002, 2.8, 1.002]} />
      <meshBasicMaterial color={mestre ? '#1b1030' : '#030303'} transparent opacity={mestre ? 0.5 : 1} depthWrite={!mestre} />
    </instancedMesh>
  );
}

// Marcações de área (mestre): círculo, cone e seta
function Marcas({ marcas, cols, rows }) {
  return (marcas || []).map((m) => {
    const [x, z] = celulaParaMundo(m.x, m.z, cols, rows);
    const cor = m.cor || '#d9b46a';
    if (m.tipo === 'circulo') return (
      <group key={m.id} position={[x, 0.02, z]} rotation={[-Math.PI / 2, 0, 0]}>
        <mesh raycast={() => null}><circleGeometry args={[m.raio, 40]} /><meshBasicMaterial color={cor} transparent opacity={0.18} depthWrite={false} /></mesh>
        <mesh raycast={() => null}><ringGeometry args={[m.raio - 0.05, m.raio, 48]} /><meshBasicMaterial color={cor} transparent opacity={0.9} /></mesh>
      </group>
    );
    const [x2, z2] = celulaParaMundo(m.x2 ?? m.x, m.z2 ?? m.z, cols, rows);
    const dx = x2 - x, dz = z2 - z;
    if (m.tipo === 'cone') {
      const th = Math.atan2(-dz, dx), comp = Math.max(1, Math.hypot(dx, dz));
      return (
        <mesh key={m.id} position={[x, 0.02, z]} rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
          <circleGeometry args={[comp, 24, th - Math.PI / 6, Math.PI / 3]} />
          <meshBasicMaterial color={cor} transparent opacity={0.28} depthWrite={false} side={THREE.DoubleSide} />
        </mesh>
      );
    }
    const ang = Math.atan2(dx, dz);
    return (
      <group key={m.id}>
        <Line points={[[x, 0.05, z], [x2, 0.05, z2]]} color={cor} lineWidth={4} />
        <mesh position={[x2, 0.06, z2]} rotation={[Math.PI / 2, 0, -ang + Math.PI]} raycast={() => null}><coneGeometry args={[0.2, 0.45, 3]} /><meshBasicMaterial color={cor} /></mesh>
      </group>
    );
  });
}

// Ping: onda no chão para chamar atenção de todos
function Pings({ pings, cols, rows }) {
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
      <group key={p.id}>
        <group ref={(r) => { refs.current[p.id] = r; }} position={[x, 0.05, z]} rotation={[-Math.PI / 2, 0, 0]}>
          <mesh raycast={() => null}><ringGeometry args={[0.45, 0.55, 40]} /><meshBasicMaterial color={p.cor || '#ffd27a'} transparent toneMapped={false} /></mesh>
        </group>
        <Html position={[x, 0.6, z]} center style={{ pointerEvents: 'none' }}><div className="g-ping">{p.de || 'Ping'}</div></Html>
      </group>
    );
  });
}

// Cena do tabuleiro: chão, mapa 2D/3D, grid, luzes, bonecos (clicar ou arrastar), régua
export default function Cena({ tab, selecionado, podeMover, souDono, onSelecionar, onMover, onErroMapa, ferramenta, onCasa, onLuz, onPintar, onPing, pings = [], verNevoa = 'jogador', agiram, pendente, onGirar, onApagar, onVariar, telaRef }) {
  const { cols, rows } = tab;
  const [hover, setHover] = useState(null);
  const [arrasto, setArrasto] = useState(null); // { id, x, z } em coordenadas do mundo
  const sel = tab.tokens.find((t) => t.id === selecionado);
  const amb = AMBIENTES[tab.ambiente] || AMBIENTES.dia;
  const brilho = tab.brilho ?? 1;
  const escuro = amb.forca < 0.6;
  const maior = Math.max(cols, rows);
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
  const bloq = useMemo(() => bloqueiosDe(tab.preset), [tab.preset]);
  const livre = (id, c) => !bloq.has(c.x + ',' + c.z) && !tab.tokens.some((t) => t.id !== id && t.x === c.x && t.z === c.z);
  const pintando = useRef(null);
  const pintaveis = ferramenta === 'nevoa+' || ferramenta === 'nevoa-';
  useEffect(() => { const f = () => { pintando.current = null; }; window.addEventListener('pointerup', f); return () => window.removeEventListener('pointerup', f); }, []);

  // soltar o boneco arrastado (em qualquer lugar da tela)
  useEffect(() => {
    if (!arrasto) return undefined;
    const soltar = () => {
      const a = arrastoRef.current; if (!a) return;
      const c = celulaDe({ x: a.x, z: a.z });
      setArrasto(null);
      document.body.style.cursor = '';
      if (c && livre(a.id, c)) onMover(a.id, c.x, c.z);
    };
    window.addEventListener('pointerup', soltar);
    return () => window.removeEventListener('pointerup', soltar);
  }, [arrasto ? arrasto.id : null]); // eslint-disable-line react-hooks/exhaustive-deps

  const iniciarArraste = (id, e) => {
    if (ferramenta) return;
    const t = tab.tokens.find((k) => k.id === id); if (!t) return;
    const [x, z] = celulaParaMundo(t.x, t.z, cols, rows);
    setArrasto({ id, x, z, ox: e.point.x - x, oz: e.point.z - z });
    document.body.style.cursor = 'grabbing';
  };
  const mover = (e) => {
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
    if (e.delta > 6 || arrastoRef.current) return; // arrasto de câmera
    e.stopPropagation();
    const c = celulaDe(e.point); if (!c) return;
    if (pintaveis) return;
    if (ferramenta && onCasa) { onCasa(c); return; }
    if (sel && podeMover(sel)) { if (livre(sel.id, c)) onMover(sel.id, c.x, c.z); } else onSelecionar(null);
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
      if (e.key.toLowerCase() === 'v' && onVariar) { e.preventDefault(); onVariar(sel.id, e.shiftKey ? -1 : 1); return; }
      if (e.key.toLowerCase() === 'r' && onGirar) { e.preventDefault(); onGirar(sel.id, e.shiftKey ? Math.PI / 4 : -Math.PI / 4); return; }
      const d ={ ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
      if (!d) return;
      e.preventDefault();
      const c = { x: sel.x + d[0], z: sel.z + d[1] };
      if (c.x < 0 || c.z < 0 || c.x >= cols || c.z >= rows || !livre(sel.id, c)) return;
      onMover(sel.id, c.x, c.z);
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  });

  const origem = arrasto ? tab.tokens.find((t) => t.id === arrasto.id) : sel;
  const distancia = origem && hover ? Math.max(Math.abs(hover.x - origem.x), Math.abs(hover.z - origem.z)) : 0;
  const [hx, hz] = hover ? celulaParaMundo(hover.x, hover.z, cols, rows) : [0, 0];
  const [sx, sz] = origem ? celulaParaMundo(origem.x, origem.z, cols, rows) : [0, 0];
  const corCasa = ferramenta === 'nevoa+' ? '#6b4fb8' : ferramenta === 'nevoa-' ? '#7dff9b' : ferramenta === 'area' ? '#d9b46a' : ferramenta === 'luz' ? '#ffb35c' : arrasto ? (hover && livre(arrasto.id, hover) ? '#d9b46a' : '#c8644a') : sel && podeMover(sel) ? '#d9b46a' : '#ffffff';

  return (
    <Canvas key={(tab.cenaAtiva || 'base') + ':' + cols + 'x' + rows} shadows dpr={[1, 2]} camera={{ position: [0, maior * 0.48, maior * 0.62], fov: 40, near: 0.1, far: 400 }} gl={{ antialias: true }}
      onPointerMissed={() => { if (!ferramenta) onSelecionar(null); }}>
      <color attach="background" args={[amb.fundo]} />
      <fog attach="fog" args={[amb.fundo, maior * (escuro ? 0.9 : 1.2), maior * 3]} />
      <hemisphereLight args={['#d8d2c2', '#1a1816', amb.ceu * brilho]} />
      <directionalLight castShadow position={amb.solPos.map((v) => v * maior)} intensity={amb.forca * brilho} color={amb.sol}
        shadow-mapSize={[2048, 2048]} shadow-camera-left={-maior} shadow-camera-right={maior} shadow-camera-top={maior} shadow-camera-bottom={-maior} shadow-bias={-0.0005} />
      <ambientLight intensity={0.08 * brilho} />

      {/* chão: recebe cliques, movimento do cursor e o arrasto dos bonecos */}
      <group onClick={clicarChao} onPointerMove={mover} onPointerDown={apertar} onDoubleClick={(e) => { e.stopPropagation(); const c = celulaDe(e.point); if (c && onPing && !ferramenta) onPing(c); }} onPointerOut={() => { if (!arrasto) setHover(null); }}>
        {tab.mapa ? <Suspense fallback={<ChaoLiso cols={cols} rows={rows} />}><ChaoMapa url={tab.mapa} cols={cols} rows={rows} /></Suspense> : <ChaoLiso cols={cols} rows={rows} />}
        {/* área invisível maior que o tabuleiro: o arrasto não "escapa" pelas bordas */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.001, 0]} visible={false}><planeGeometry args={[cols * 3, rows * 3]} /><meshBasicMaterial /></mesh>
      </group>
      {tab.mapa3d && (
        <Protecao chave={tab.mapa3d} reserva={null} onErro={onErroMapa}>
          <Suspense fallback={null}>
            <Mapa3D url={tab.mapa3d} cols={cols} rows={rows} escala={tab.m3Escala || 1} giro={tab.m3Giro || 0} altura={tab.m3Altura || 0} />
          </Suspense>
        </Protecao>
      )}
      {tab.preset && <CenarioPronto preset={tab.preset} cols={cols} rows={rows} />}
      <Marcas marcas={tab.marcas} cols={cols} rows={rows} />
      <Pings pings={pings} cols={cols} rows={rows} />
      <Nevoa celulas={tab.nevoa} cols={cols} rows={rows} mestre={verNevoa === 'mestre'} />
      {tab.grade !== false && <LinhasGrid cols={cols} rows={rows} escuro={escuro} />}
      <mesh position={[0, -0.06, 0]} receiveShadow><boxGeometry args={[cols + 0.4, 0.1, rows + 0.4]} /><meshStandardMaterial color="#1d1a16" roughness={0.9} /></mesh>

      {(tab.luzes || []).slice(0, 10).map((l) => <Tocha key={l.id} luz={l} cols={cols} rows={rows} onClicar={ferramenta === 'luz' ? onLuz : null} />)}

      {hover && (
        <mesh position={[hx, 0.006, hz]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.96, 0.96]} />
          <meshBasicMaterial color={corCasa} transparent opacity={0.22} />
        </mesh>
      )}

      {pendente && hover && (
        <Line points={[[...celulaParaMundo(pendente.x, pendente.z, cols, rows)].flatMap((v, i) => (i === 0 ? [v, 0.05] : [v])), [hx, 0.05, hz]]} color="#d9b46a" lineWidth={2} dashed dashSize={0.2} gapSize={0.12} />
      )}
      {origem && hover && distancia > 0 && !ferramenta && (
        <>
          <Line points={[[sx, 0.03, sz], [hx, 0.03, hz]]} color="#d9b46a" lineWidth={2.5} dashed dashSize={0.25} gapSize={0.15} />
          <Html position={[hx, 0.4, hz]} center style={{ pointerEvents: 'none' }}>
            <div className="g-regua">{distancia} {distancia === 1 ? 'casa' : 'casas'} · {(distancia * METROS_POR_CASA).toLocaleString('pt-BR')} m</div>
          </Html>
        </>
      )}

      {tab.tokens.map((t) => (
        <Boneco key={t.id} token={t} cols={cols} rows={rows} selecionado={t.id === selecionado} meu={souDono(t)} podeMover={podeMover(t)}
          arrasto={arrasto && arrasto.id === t.id ? arrasto : null} agiu={!!(agiram && agiram.has(t.id))} onSelecionar={onSelecionar} onArrastar={iniciarArraste} onMenu={onApagar}
          gravidade={tab.gravidade ?? GRAVIDADE_PADRAO} cairAoEntrar={Date.now() - montadaEm.current > 1200} />
      ))}

      <CameraTeclado limite={maior * 0.75} />
      <Projetor telaRef={telaRef} cols={cols} rows={rows} />
      <OrbitControls makeDefault enabled={!arrasto} enableRotate={!pintaveis} target={[0, 0, 0]} maxPolarAngle={Math.PI / 2.25} minDistance={3} maxDistance={maior * 2.2} enableDamping dampingFactor={0.12} />
    </Canvas>
  );
}
