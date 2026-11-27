import { useMemo } from 'react';
import * as THREE from 'three';
import { LuzViva } from './Boneco.jsx';

// Cenário pronto: taverna (16×12 casas). Tudo é geometria simples + texturas desenhadas em canvas.
// A parede da frente (sul) é baixa, estilo maquete, para a câmera enxergar o interior.

function texturaTabuas() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  const cores = ['#6b4a2e', '#5e3f26', '#734f31', '#654428', '#5a3c24'];
  for (let i = 0; i < 8; i++) {
    g.fillStyle = cores[i % cores.length]; g.fillRect(0, i * 64, 512, 64);
    for (let k = 0; k < 40; k++) { // veios da madeira
      g.strokeStyle = `rgba(30,18,8,${0.08 + Math.random() * 0.12})`; g.lineWidth = 1 + Math.random() * 1.5;
      const y = i * 64 + Math.random() * 64; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(170, y + 4 - Math.random() * 8, 340, y + 4 - Math.random() * 8, 512, y); g.stroke();
    }
    g.fillStyle = 'rgba(15,8,3,.85)'; g.fillRect(0, i * 64, 512, 3); // junta entre tábuas
    const corte = (i * 173) % 512; g.fillRect(corte, i * 64, 3, 64);
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}

function texturaPedra() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#2a2622'; g.fillRect(0, 0, 512, 256);
  for (let y = 0; y < 256; y += 42) {
    for (let x = (y / 42) % 2 ? -40 : 0; x < 512; x += 80) {
      const v = 70 + Math.floor(Math.random() * 30);
      g.fillStyle = `rgb(${v},${v - 6},${v - 12})`;
      g.fillRect(x + 3, y + 3, 74, 36);
    }
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const Caixa = ({ p, s, cor, r = 0.85, sombra = true, ...m }) => (
  <mesh position={p} castShadow={sombra} receiveShadow><boxGeometry args={s} /><meshStandardMaterial color={cor} roughness={r} {...m} /></mesh>
);
const Cilindro = ({ p, a, cor, r = 0.8, rot, ...m }) => (
  <mesh position={p} rotation={rot} castShadow receiveShadow><cylinderGeometry args={a} /><meshStandardMaterial color={cor} roughness={r} {...m} /></mesh>
);

function Mesa({ x, z }) {
  return (
    <group position={[x, 0, z]}>
      <Cilindro p={[0, 0.72, 0]} a={[0.55, 0.55, 0.07, 20]} cor="#7a5233" />
      <Cilindro p={[0, 0.36, 0]} a={[0.07, 0.12, 0.72, 10]} cor="#4a3020" />
      <Cilindro p={[0.18, 0.82, 0.1]} a={[0.06, 0.05, 0.14, 10]} cor="#8a8f94" r={0.4} metalness={0.6} />
      <Cilindro p={[-0.2, 0.82, -0.12]} a={[0.06, 0.05, 0.14, 10]} cor="#b08a3e" r={0.4} metalness={0.5} />
      {[[0.85, 0, 0], [-0.85, 0, Math.PI], [0, 0.85, -Math.PI / 2], [0, -0.85, Math.PI / 2]].map(([dx, dz, ry], i) => (
        <group key={i} position={[dx, 0, dz]} rotation={[0, ry, 0]}>
          <Caixa p={[0, 0.45, 0]} s={[0.42, 0.06, 0.42]} cor="#5e3f26" />
          <Caixa p={[0.19, 0.75, 0]} s={[0.05, 0.6, 0.42]} cor="#5e3f26" />
          {[[-0.17, -0.17], [-0.17, 0.17], [0.17, -0.17], [0.17, 0.17]].map(([a, b], k) => <Caixa key={k} p={[a, 0.22, b]} s={[0.05, 0.44, 0.05]} cor="#3f2a1a" />)}
        </group>
      ))}
    </group>
  );
}

function Barril({ p, deitado }) {
  return (
    <group position={p} rotation={deitado ? [0, 0, Math.PI / 2] : [0, 0, 0]}>
      <Cilindro p={[0, 0, 0]} a={[0.32, 0.32, 0.8, 16]} cor="#6b4528" />
      <Cilindro p={[0, 0.25, 0]} a={[0.335, 0.335, 0.05, 16]} cor="#2b2b2b" r={0.5} metalness={0.5} />
      <Cilindro p={[0, -0.25, 0]} a={[0.335, 0.335, 0.05, 16]} cor="#2b2b2b" r={0.5} metalness={0.5} />
    </group>
  );
}

function Lampiao({ x, z, altura = 2.3 }) {
  return (
    <group position={[x, 0, z]}>
      <Cilindro p={[0, altura + 0.35, 0]} a={[0.01, 0.01, 0.7, 4]} cor="#222" />
      <Caixa p={[0, altura + 0.13, 0]} s={[0.2, 0.03, 0.2]} cor="#1f1a16" />
      <Caixa p={[0, altura - 0.13, 0]} s={[0.2, 0.03, 0.2]} cor="#1f1a16" />
      {[[-0.09, -0.09], [-0.09, 0.09], [0.09, -0.09], [0.09, 0.09]].map(([a, b], i) => <Caixa key={i} p={[a, altura, b]} s={[0.02, 0.26, 0.02]} cor="#1f1a16" sombra={false} />)}
      <mesh position={[0, altura, 0]}><sphereGeometry args={[0.06, 10, 10]} /><meshBasicMaterial color="#ffd894" toneMapped={false} /></mesh>
      <LuzViva raio={6} cor="#ffb35c" altura={altura} forca={0.9} />
    </group>
  );
}

export default function Taverna({ cols = 16, rows = 12 }) {
  const tabuas = useMemo(() => { const t = texturaTabuas(); t.repeat.set(cols / 4, rows / 4); return t; }, [cols, rows]);
  const pedra = useMemo(() => texturaPedra(), []);
  const W = cols / 2, D = rows / 2, H = 2.6;
  const garrafas = useMemo(() => Array.from({ length: 18 }, (_, i) => ({ x: -1.5 + (i % 9) * 0.38, y: i < 9 ? 1.48 : 1.98, cor: ['#2f5d3a', '#6b2a1e', '#a8752f', '#3b4f6b'][i % 4] })), []);

  return (
    <group>
      {/* piso de tábuas (por cima do chão do tabuleiro) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]} receiveShadow>
        <planeGeometry args={[cols, rows]} />
        <meshStandardMaterial map={tabuas} roughness={0.9} />
      </mesh>

      {/* paredes: norte, oeste e leste altas; sul baixa (maquete) com porta */}
      <mesh position={[0, H / 2, -D - 0.1]} castShadow receiveShadow><boxGeometry args={[cols + 0.4, H, 0.2]} /><meshStandardMaterial map={pedra} roughness={0.95} /></mesh>
      <mesh position={[-W - 0.1, H / 2, 0]} castShadow receiveShadow><boxGeometry args={[0.2, H, rows]} /><meshStandardMaterial map={pedra} roughness={0.95} /></mesh>
      <mesh position={[W + 0.1, H / 2, 0]} castShadow receiveShadow><boxGeometry args={[0.2, H, rows]} /><meshStandardMaterial map={pedra} roughness={0.95} /></mesh>
      <Caixa p={[-W / 2 - 1, 0.3, D + 0.1]} s={[W - 2, 0.6, 0.2]} cor="#4a3a2c" />
      <Caixa p={[W / 2 + 1, 0.3, D + 0.1]} s={[W - 2, 0.6, 0.2]} cor="#4a3a2c" />
      {/* vigas de madeira no topo das paredes */}
      <Caixa p={[0, H + 0.05, -D - 0.1]} s={[cols + 0.6, 0.14, 0.3]} cor="#3a2616" />
      <Caixa p={[-W - 0.1, H + 0.05, 0]} s={[0.3, 0.14, rows]} cor="#3a2616" />
      <Caixa p={[W + 0.1, H + 0.05, 0]} s={[0.3, 0.14, rows]} cor="#3a2616" />

      {/* balcão (nordeste) com banquetas */}
      <Caixa p={[W - 4, 0.55, -D + 2.2]} s={[5.6, 1.1, 0.7]} cor="#5a3a22" />
      <Caixa p={[W - 4, 1.13, -D + 2.2]} s={[5.8, 0.07, 0.85]} cor="#7d5434" />
      <Caixa p={[W - 1.15, 0.55, -D + 1.1]} s={[0.7, 1.1, 2.2]} cor="#5a3a22" />
      {[-6.2, -5.2, -4.2, -3.2, -2.2].map((dx, i) => (
        <group key={i} position={[W + dx + 1.4, 0, -D + 2.95]}>
          <Cilindro p={[0, 0.72, 0]} a={[0.2, 0.2, 0.06, 14]} cor="#6b4528" />
          <Cilindro p={[0, 0.36, 0]} a={[0.04, 0.06, 0.72, 8]} cor="#3f2a1a" />
        </group>
      ))}
      {/* prateleira de garrafas atrás do balcão */}
      <group position={[W - 4, 0, -D + 0.3]}>
        <Caixa p={[0, 1.4, 0]} s={[3.8, 0.05, 0.3]} cor="#4a3020" />
        <Caixa p={[0, 1.9, 0]} s={[3.8, 0.05, 0.3]} cor="#4a3020" />
        {garrafas.map((g, i) => (
          <Cilindro key={i} p={[g.x, g.y, 0]} a={[0.05, 0.06, 0.2, 8]} cor={g.cor} r={0.2} transparent opacity={0.85} />
        ))}
      </group>

      {/* lareira (parede oeste) */}
      <group position={[-W + 0.45, 0, -0.5]}>
        <mesh position={[0, 1.1, 0]} castShadow receiveShadow><boxGeometry args={[0.7, 2.2, 2.2]} /><meshStandardMaterial map={pedra} roughness={0.95} /></mesh>
        <Caixa p={[0.36, 0.45, 0]} s={[0.05, 0.9, 1.1]} cor="#0d0b09" sombra={false} />
        <Caixa p={[0.4, 1.05, 0]} s={[0.2, 0.12, 2.3]} cor="#3a2616" />
        {[[-0.25, 0], [0.25, 0.1], [0, -0.2]].map(([dz, dy], i) => (
          <mesh key={i} position={[0.5, 0.25 + dy * 0.5, dz]}><coneGeometry args={[0.13, 0.42 + dy, 8]} /><meshBasicMaterial color={i === 1 ? '#ffd27a' : '#ff8a2a'} toneMapped={false} /></mesh>
        ))}
        <group position={[0.7, 0, 0]}><LuzViva raio={8} cor="#ff9a3c" altura={0.6} forca={1.6} /></group>
      </group>

      {/* tapete e mesas */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-1, 0.006, 1.2]} receiveShadow><planeGeometry args={[5, 3.4]} /><meshStandardMaterial color="#6b2a24" roughness={1} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[-1, 0.007, 1.2]}><ringGeometry args={[1.35, 1.45, 4, 1]} /><meshStandardMaterial color="#b08a3e" roughness={1} /></mesh>
      <Mesa x={-3.5} z={2.5} />
      <Mesa x={0.5} z={0.5} />
      <Mesa x={-2.5} z={-2.5} />
      <Mesa x={3.5} z={3} />

      {/* barris no canto */}
      <Barril p={[W - 0.6, 0.4, D - 0.8]} />
      <Barril p={[W - 1.3, 0.4, D - 0.8]} />
      <Barril p={[W - 0.95, 0.4, D - 1.5]} />
      <Barril p={[W - 0.95, 1.12, D - 1.15]} deitado />

      {/* lampiões pendurados */}
      <Lampiao x={-1.5} z={1} />
      <Lampiao x={3} z={1.5} />
    </group>
  );
}

// NPCs que já vêm com a taverna (posições em casas)
export const NPCS_TAVERNA = [
  { nome: 'Taverneiro', cor: '#7a5233', pele: 2, cabelo: '#8e8e8e', porte: 1.25, x: 12, z: 0, olhar: 0 },
  { nome: 'Bardo', cor: '#6b4f8a', pele: 0, cabelo: '#c9a15a', x: 2, z: 8, olhar: 2.3 },
  { nome: 'Mercenário', cor: '#5a5a5a', pele: 3, cabelo: '#141414', altura: 1.08, porte: 1.2, x: 13, z: 9, olhar: -2.4 },
  { nome: 'Cliente bêbado', cor: '#a8752f', pele: 1, cabelo: '#6b4423', x: 6, z: 7, olhar: 0.8 }
];
