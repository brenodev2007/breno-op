import { Suspense, useMemo, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Html, Line, useTexture, useGLTF } from '@react-three/drei';
import { Component } from 'react';
import * as THREE from 'three';
import Boneco, { celulaParaMundo } from './Boneco.jsx';

export const METROS_POR_CASA = 1.5;

function LinhasGrid({ cols, rows }) {
  const geo = useMemo(() => {
    const pts = [];
    for (let i = 0; i <= cols; i++) { const x = i - cols / 2; pts.push(x, 0.002, -rows / 2, x, 0.002, rows / 2); }
    for (let j = 0; j <= rows; j++) { const z = j - rows / 2; pts.push(-cols / 2, 0.002, z, cols / 2, 0.002, z); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    return g;
  }, [cols, rows]);
  return <lineSegments geometry={geo}><lineBasicMaterial color="#000" transparent opacity={0.35} /></lineSegments>;
}

function ChaoMapa({ url, cols, rows }) {
  const tex = useTexture(url);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow position={[0, 0, 0]}>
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

// Se o modelo 3D falhar ao carregar, mostra o chão liso em vez de quebrar a tela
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

// Cena do tabuleiro: chão (com mapa opcional), grid, bonecos, régua de distância
export default function Cena({ tab, selecionado, podeMover, souDono, onSelecionar, onMover, onErroMapa }) {
  const { cols, rows } = tab;
  const [hover, setHover] = useState(null);
  const sel = tab.tokens.find((t) => t.id === selecionado);

  const celulaDe = (p) => {
    const x = Math.floor(p.x + cols / 2), z = Math.floor(p.z + rows / 2);
    return x >= 0 && z >= 0 && x < cols && z < rows ? { x, z } : null;
  };
  const clicarChao = (e) => {
    if (e.delta > 6) return; // foi arrasto de câmera, não clique
    e.stopPropagation();
    const c = celulaDe(e.point); if (!c) return;
    if (sel && podeMover(sel)) {
      const ocupado = tab.tokens.some((t) => t.id !== sel.id && t.x === c.x && t.z === c.z);
      if (!ocupado) onMover(sel.id, c.x, c.z);
    } else onSelecionar(null);
  };

  const distancia = sel && hover ? Math.max(Math.abs(hover.x - sel.x), Math.abs(hover.z - sel.z)) : 0;
  const [hx, hz] = hover ? celulaParaMundo(hover.x, hover.z, cols, rows) : [0, 0];
  const [sx, sz] = sel ? celulaParaMundo(sel.x, sel.z, cols, rows) : [0, 0];
  const maior = Math.max(cols, rows);

  return (
    <Canvas shadows dpr={[1, 2]} camera={{ position: [0, maior * 0.48, maior * 0.62], fov: 40, near: 0.1, far: 400 }} gl={{ antialias: true }}
      onPointerMissed={() => onSelecionar(null)}>
      <color attach="background" args={['#101112']} />
      <fog attach="fog" args={['#101112', maior * 1.2, maior * 3]} />
      <hemisphereLight args={['#d8d2c2', '#1a1816', 0.55]} />
      <directionalLight castShadow position={[maior * 0.4, maior * 0.9, maior * 0.3]} intensity={1.6} color="#ffe9c4"
        shadow-mapSize={[2048, 2048]} shadow-camera-left={-maior} shadow-camera-right={maior} shadow-camera-top={maior} shadow-camera-bottom={-maior} shadow-bias={-0.0005} />
      <ambientLight intensity={0.15} />

      <group onClick={clicarChao} onPointerMove={(e) => { const c = celulaDe(e.point); setHover((h) => (h && c && h.x === c.x && h.z === c.z ? h : c)); }} onPointerOut={() => setHover(null)}>
        {tab.mapa ? <Suspense fallback={<ChaoLiso cols={cols} rows={rows} />}><ChaoMapa url={tab.mapa} cols={cols} rows={rows} /></Suspense> : <ChaoLiso cols={cols} rows={rows} />}
      </group>
      {tab.mapa3d && (
        <Protecao chave={tab.mapa3d} reserva={null} onErro={onErroMapa}>
          <Suspense fallback={null}>
            <Mapa3D url={tab.mapa3d} cols={cols} rows={rows} escala={tab.m3Escala || 1} giro={tab.m3Giro || 0} altura={tab.m3Altura || 0} />
          </Suspense>
        </Protecao>
      )}
      {tab.grade !== false && <LinhasGrid cols={cols} rows={rows} />}
      {/* moldura em volta do tabuleiro */}
      <mesh position={[0, -0.06, 0]} receiveShadow><boxGeometry args={[cols + 0.4, 0.1, rows + 0.4]} /><meshStandardMaterial color="#1d1a16" roughness={0.9} /></mesh>

      {/* casa sob o cursor */}
      {hover && (
        <mesh position={[hx, 0.006, hz]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.96, 0.96]} />
          <meshBasicMaterial color={sel && podeMover(sel) ? '#d9b46a' : '#ffffff'} transparent opacity={0.18} />
        </mesh>
      )}

      {/* régua: do boneco selecionado até a casa sob o cursor */}
      {sel && hover && distancia > 0 && (
        <>
          <Line points={[[sx, 0.03, sz], [hx, 0.03, hz]]} color="#d9b46a" lineWidth={2.5} dashed dashSize={0.25} gapSize={0.15} />
          <Html position={[hx, 0.4, hz]} center style={{ pointerEvents: 'none' }}>
            <div className="g-regua">{distancia} {distancia === 1 ? 'casa' : 'casas'} · {(distancia * METROS_POR_CASA).toLocaleString('pt-BR')} m</div>
          </Html>
        </>
      )}

      {tab.tokens.map((t) => (
        <Boneco key={t.id} token={t} cols={cols} rows={rows} selecionado={t.id === selecionado} meu={souDono(t)} podeMover={podeMover(t)} onSelecionar={onSelecionar} />
      ))}

      <OrbitControls makeDefault target={[0, 0, 0]} maxPolarAngle={Math.PI / 2.25} minDistance={3} maxDistance={maior * 2.2} enableDamping dampingFactor={0.12} />
    </Canvas>
  );
}
