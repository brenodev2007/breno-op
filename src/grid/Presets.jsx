import { useMemo } from 'react';
import * as THREE from 'three';
import { LuzViva, celulaParaMundo } from './Boneco.jsx';
import Taverna, { NPCS_TAVERNA } from './Taverna.jsx';

// Mapas prontos: geometria simples + texturas desenhadas em canvas (não ocupam armazenamento).
// Cada um informa as casas bloqueadas (árvores, paredes, móveis) para a colisão dos bonecos.

const Caixa = ({ p, s, cor, r = 0.85, sombra = true, ...m }) => (
  <mesh position={p} castShadow={sombra} receiveShadow><boxGeometry args={s} /><meshStandardMaterial color={cor} roughness={r} {...m} /></mesh>
);
const Cil = ({ p, a, cor, r = 0.8, rot, ...m }) => (
  <mesh position={p} rotation={rot} castShadow receiveShadow><cylinderGeometry args={a} /><meshStandardMaterial color={cor} roughness={r} {...m} /></mesh>
);
// sorteio estável (o mesmo mapa sempre igual para todos)
function sorteio(semente) { let s = semente; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

function textura(desenhar, w = 512, h = 512, repetir = [1, 1]) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  desenhar(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repetir); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
const Piso = ({ cols, rows, map, cor = '#fff', r = 0.95 }) => (
  <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]} receiveShadow><planeGeometry args={[cols, rows]} /><meshStandardMaterial map={map} color={cor} roughness={r} /></mesh>
);
const naCasa = (x, z, cols, rows) => celulaParaMundo(x, z, cols, rows);

// ---------------- Floresta ----------------
const ARVORES = [[1, 1], [3, 0], [6, 1], [9, 0], [13, 1], [16, 0], [0, 4], [2, 6], [15, 4], [17, 6], [1, 10], [4, 12], [8, 13], [12, 12], [16, 11], [14, 9], [5, 3], [11, 4]];
const PEDRAS = [[7, 6], [12, 8], [3, 9]];
function Floresta({ cols = 18, rows = 14 }) {
  const grama = useMemo(() => textura((g, w, h) => {
    g.fillStyle = '#2f3d22'; g.fillRect(0, 0, w, h);
    const r = sorteio(7);
    for (let i = 0; i < 9000; i++) { const v = 40 + r() * 40; g.fillStyle = `rgb(${v * 0.7},${v + 20},${v * 0.5})`; g.fillRect(r() * w, r() * h, 2, 3 + r() * 4); }
  }, 512, 512, [cols / 6, rows / 6]), [cols, rows]);
  const r = useMemo(() => sorteio(11), []);
  const arvores = useMemo(() => ARVORES.map(([x, z]) => ({ x, z, h: 2.2 + r() * 1.6, l: 0.8 + r() * 0.4, tom: r() })), [r]);
  return (
    <group>
      <Piso cols={cols} rows={rows} map={grama} />
      {/* trilha de terra */}
      <mesh rotation={[-Math.PI / 2, 0, 0.3]} position={[0.5, 0.004, 0.5]} receiveShadow><planeGeometry args={[2.2, rows * 1.3]} /><meshStandardMaterial color="#5a4630" roughness={1} /></mesh>
      {arvores.map((a, i) => {
        const [x, z] = naCasa(a.x, a.z, cols, rows);
        const folha = a.tom > 0.5 ? '#2e4a24' : '#3a5a2a';
        return (
          <group key={i} position={[x, 0, z]}>
            <Cil p={[0, a.h * 0.3, 0]} a={[0.12, 0.2, a.h * 0.6, 8]} cor="#4a3522" />
            <mesh position={[0, a.h * 0.62, 0]} castShadow><coneGeometry args={[a.l, a.h * 0.55, 9]} /><meshStandardMaterial color={folha} roughness={0.95} /></mesh>
            <mesh position={[0, a.h * 0.88, 0]} castShadow><coneGeometry args={[a.l * 0.7, a.h * 0.42, 9]} /><meshStandardMaterial color={folha} roughness={0.95} /></mesh>
          </group>
        );
      })}
      {PEDRAS.map(([px, pz], i) => { const [x, z] = naCasa(px, pz, cols, rows); return <mesh key={i} position={[x, 0.25, z]} castShadow receiveShadow scale={[1, 0.6, 0.8]}><dodecahedronGeometry args={[0.45, 0]} /><meshStandardMaterial color="#6b6b66" roughness={1} /></mesh>; })}
      {/* fogueira */}
      {(() => { const [x, z] = naCasa(9, 7, cols, rows); return (
        <group position={[x, 0, z]}>
          {[0, 1, 2, 3, 4, 5].map((i) => <Cil key={i} p={[Math.cos(i) * 0.35, 0.06, Math.sin(i) * 0.35]} a={[0.08, 0.08, 0.12, 6]} cor="#55524c" />)}
          <Cil p={[0, 0.08, 0]} a={[0.05, 0.05, 0.6, 6]} rot={[0, 0, Math.PI / 2]} cor="#3b2a1c" />
          <mesh position={[0, 0.22, 0]}><coneGeometry args={[0.18, 0.4, 7]} /><meshBasicMaterial color="#ff9a3c" toneMapped={false} /></mesh>
          <LuzViva raio={7} cor="#ff9a3c" altura={0.5} forca={1.4} />
        </group>
      ); })()}
      {/* troncos para sentar */}
      {[[7, 8, 0.4], [11, 6, -0.8]].map(([px, pz, rot], i) => { const [x, z] = naCasa(px, pz, cols, rows); return <Cil key={i} p={[x, 0.18, z]} a={[0.18, 0.18, 1.2, 10]} rot={[0, rot, Math.PI / 2]} cor="#5a3f28" />; })}
    </group>
  );
}

// ---------------- Rua da cidade à noite ----------------
function Rua({ cols = 16, rows = 12 }) {
  const paralelepipedo = useMemo(() => textura((g, w, h) => {
    g.fillStyle = '#1c1d1f'; g.fillRect(0, 0, w, h);
    const r = sorteio(5);
    for (let y = 0; y < h; y += 32) for (let x = (y / 32) % 2 ? -16 : 0; x < w; x += 32) { const v = 45 + r() * 25; g.fillStyle = `rgb(${v},${v},${v + 4})`; g.beginPath(); g.roundRect(x + 2, y + 2, 28, 28, 6); g.fill(); }
  }, 512, 512, [cols / 4, rows / 4]), [cols, rows]);
  const r = useMemo(() => sorteio(3), []);
  const predios = useMemo(() => Array.from({ length: 4 }, (_, i) => ({ x: -cols / 2 + 2 + i * 4, h: 3.5 + r() * 2.5, cor: ['#3a2f2a', '#2e3238', '#3b3326', '#2a2a30'][i] })), [cols, r]);
  return (
    <group>
      <Piso cols={cols} rows={rows} map={paralelepipedo} />
      {/* calçadas */}
      <Caixa p={[0, 0.08, -rows / 2 + 1.5]} s={[cols, 0.16, 3]} cor="#4a4a48" />
      <Caixa p={[0, 0.08, rows / 2 - 1]} s={[cols, 0.16, 2]} cor="#4a4a48" />
      {/* faixa central */}
      {Array.from({ length: Math.floor(cols / 2) }, (_, i) => <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[-cols / 2 + 1 + i * 2, 0.006, 0.5]}><planeGeometry args={[0.9, 0.1]} /><meshBasicMaterial color="#b8a35a" /></mesh>)}
      {/* prédios ao norte (casas z = 0) com janelas acesas */}
      {predios.map((p, i) => (
        <group key={i} position={[p.x, 0, -rows / 2 - 0.5]}>
          <Caixa p={[0, p.h / 2, 0]} s={[3.8, p.h, 1]} cor={p.cor} />
          {Array.from({ length: 6 }, (_, k) => {
            const acesa = (i * 7 + k * 3) % 4 !== 0;
            return <mesh key={k} position={[-1.2 + (k % 3) * 1.2, 1.4 + Math.floor(k / 3) * 1.4, 0.51]}><planeGeometry args={[0.6, 0.8]} /><meshStandardMaterial color={acesa ? '#ffd27a' : '#151820'} emissive={acesa ? '#ffb347' : '#000'} emissiveIntensity={acesa ? 0.9 : 0} /></mesh>;
          })}
          <Caixa p={[0, 0.9, 0.52]} s={[0.9, 1.8, 0.05]} cor="#24160d" />
        </group>
      ))}
      {/* postes de luz */}
      {[[2, 1], [10, 1], [6, 11], [14, 11]].map(([px, pz], i) => { const [x, z] = naCasa(px, pz, cols, rows); return (
        <group key={i} position={[x, 0, z]}>
          <Cil p={[0, 1.6, 0]} a={[0.05, 0.07, 3.2, 8]} cor="#1a1a1a" r={0.4} metalness={0.6} />
          <mesh position={[0, 3.2, 0]}><sphereGeometry args={[0.14, 10, 10]} /><meshBasicMaterial color="#fff1c9" toneMapped={false} /></mesh>
          <LuzViva raio={6} cor="#ffe6b0" altura={3.1} tremula={false} forca={1.3} />
        </group>
      ); })}
      {/* carro estacionado */}
      {(() => { const [x, z] = naCasa(5, 3, cols, rows); return (
        <group position={[x + 0.5, 0, z]}>
          <Caixa p={[0, 0.45, 0]} s={[2.6, 0.55, 1.2]} cor="#5a1f1f" r={0.4} metalness={0.4} />
          <Caixa p={[-0.15, 0.9, 0]} s={[1.4, 0.45, 1.1]} cor="#4a1a1a" r={0.4} metalness={0.4} />
          {[[-0.85, 0.6], [0.85, 0.6], [-0.85, -0.6], [0.85, -0.6]].map(([a, b], i) => <Cil key={i} p={[a, 0.22, b]} a={[0.22, 0.22, 0.15, 14]} rot={[Math.PI / 2, 0, 0]} cor="#111" />)}
        </group>
      ); })()}
      {/* lixeiras e caixas no beco */}
      {[[13, 2], [14, 2]].map(([px, pz], i) => { const [x, z] = naCasa(px, pz, cols, rows); return <Cil key={i} p={[x, 0.45, z]} a={[0.3, 0.26, 0.9, 12]} cor="#2b3a2b" r={0.6} />; })}
      {/* poças */}
      {[[4, 6], [11, 7], [8, 5]].map(([px, pz], i) => { const [x, z] = naCasa(px, pz, cols, rows); return <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.008, z]}><circleGeometry args={[0.6 + i * 0.15, 20]} /><meshStandardMaterial color="#3a4658" roughness={0.08} metalness={0.15} transparent opacity={0.45} /></mesh>; })}
    </group>
  );
}

// ---------------- Mansão abandonada (cômodos com paredes de uma casa) ----------------
const PAREDES_MANSAO = (() => {
  const c = [];
  for (let z = 0; z < 12; z++) if (z !== 5 && z !== 6) c.push([7, z]);   // parede vertical com porta
  for (let x = 0; x < 7; x++) if (x !== 3) c.push([x, 6]);               // parede horizontal com porta
  for (let x = 8; x < 16; x++) if (x !== 11 && x !== 12) c.push([x, 4]); // corredor norte
  return c;
})();
function Mansao({ cols = 16, rows = 12 }) {
  const piso = useMemo(() => textura((g, w, h) => {
    g.fillStyle = '#2e2218'; g.fillRect(0, 0, w, h);
    const r = sorteio(9);
    for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#35281c' : '#2a1f16'; g.fillRect(0, i * 32, w, 31); }
    for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(200,190,170,${r() * 0.06})`; g.fillRect(r() * w, r() * h, 6 + r() * 30, 2); } // poeira
  }, 512, 512, [cols / 4, rows / 4]), [cols, rows]);
  const papel = '#6a4d58';
  return (
    <group>
      <Piso cols={cols} rows={rows} map={piso} />
      {PAREDES_MANSAO.map(([px, pz], i) => { const [x, z] = naCasa(px, pz, cols, rows); return <group key={i}><Caixa p={[x, 0.75, z]} s={[1, 1.5, 1]} cor={papel} r={0.95} /><Caixa p={[x, 1.52, z]} s={[1.04, 0.06, 1.04]} cor="#2a1a10" /></group>; })}
      {/* paredes externas (norte, oeste, leste) */}
      <Caixa p={[0, 1.4, -rows / 2 - 0.1]} s={[cols + 0.4, 2.8, 0.2]} cor="#2a1d24" />
      <Caixa p={[-cols / 2 - 0.1, 1.4, 0]} s={[0.2, 2.8, rows]} cor="#2a1d24" />
      <Caixa p={[cols / 2 + 0.1, 1.4, 0]} s={[0.2, 2.8, rows]} cor="#2a1d24" />
      {/* sala: sofá coberto, piano, estante */}
      {(() => { const [x, z] = naCasa(2, 2, cols, rows); return <group position={[x + 0.5, 0, z]}><Caixa p={[0, 0.4, 0]} s={[2, 0.8, 0.9]} cor="#d8d2c4" r={1} /><Caixa p={[0, 0.85, -0.35]} s={[2, 0.5, 0.2]} cor="#cfc8b8" r={1} /></group>; })()}
      {(() => { const [x, z] = naCasa(5, 1, cols, rows); return <group position={[x, 0, z]}><Caixa p={[0, 0.5, 0]} s={[1.6, 1, 0.9]} cor="#111" r={0.3} /><Caixa p={[0, 1.02, 0.35]} s={[1.5, 0.05, 0.2]} cor="#e8e2d0" /></group>; })()}
      {[[0, 3], [0, 4]].map(([px, pz], i) => { const [x, z] = naCasa(px, pz, cols, rows); return <group key={i} position={[x - 0.2, 0, z]}><Caixa p={[0, 1.1, 0]} s={[0.5, 2.2, 0.95]} cor="#3a2616" />{[0.4, 0.9, 1.4, 1.9].map((y, k) => <Caixa key={k} p={[0.2, y, 0]} s={[0.15, 0.3, 0.8]} cor={['#5a2a22', '#2a3a4a', '#4a4a22', '#3a2a4a'][k]} />)}</group>; })}
      {/* quarto: cama e baú */}
      {(() => { const [x, z] = naCasa(2, 9, cols, rows); return <group position={[x + 0.5, 0, z]}><Caixa p={[0, 0.35, 0]} s={[2, 0.5, 1.4]} cor="#5a2a2a" /><Caixa p={[-0.95, 0.7, 0]} s={[0.12, 1.1, 1.4]} cor="#2a1a10" /></group>; })()}
      {(() => { const [x, z] = naCasa(5, 10, cols, rows); return <Caixa p={[x, 0.3, z]} s={[0.9, 0.6, 0.6]} cor="#4a3220" />; })()}
      {/* salão: mesa de jantar longa com candelabros */}
      {(() => { const [x, z] = naCasa(11, 8, cols, rows); return (
        <group position={[x + 0.5, 0, z]}>
          <Caixa p={[0, 0.75, 0]} s={[4, 0.08, 1.2]} cor="#3a2616" />
          {[-1.8, 1.8].map((a, i) => <Caixa key={i} p={[a, 0.37, 0]} s={[0.1, 0.74, 1]} cor="#2a1a10" />)}
          {[-1, 1].map((a, i) => (
            <group key={i} position={[a, 0.79, 0]}>
              <Cil p={[0, 0.15, 0]} a={[0.03, 0.06, 0.3, 8]} cor="#8a7340" metalness={0.7} r={0.3} />
              <mesh position={[0, 0.36, 0]}><sphereGeometry args={[0.035, 8, 8]} /><meshBasicMaterial color="#ffd27a" toneMapped={false} /></mesh>
              <LuzViva raio={4} cor="#ffc070" altura={0.4} forca={0.8} />
            </group>
          ))}
        </group>
      ); })()}
      {/* escada para o andar de cima (canto nordeste) */}
      {(() => { const [x, z] = naCasa(14, 1, cols, rows); return <group position={[x, 0, z]}>{[0, 1, 2, 3, 4, 5].map((i) => <Caixa key={i} p={[0, 0.15 + i * 0.3, 0.6 - i * 0.25]} s={[1.6, 0.3, 0.3]} cor="#2e2016" />)}</group>; })()}
    </group>
  );
}

// ---------------- Laboratório da Ordem ----------------
function Laboratorio({ cols = 16, rows = 12 }) {
  const ladrilho = useMemo(() => textura((g, w, h) => {
    for (let y = 0; y < h; y += 64) for (let x = 0; x < w; x += 64) { g.fillStyle = (x + y) % 128 ? '#c9ccd0' : '#b8bcc1'; g.fillRect(x, y, 64, 64); g.strokeStyle = '#8f949a'; g.strokeRect(x, y, 64, 64); }
  }, 512, 512, [cols / 4, rows / 4]), [cols, rows]);
  const simbolo = useMemo(() => textura((g, w, h) => {
    g.clearRect(0, 0, w, h); g.strokeStyle = '#b28cff'; g.lineWidth = 8; g.shadowColor = '#b28cff'; g.shadowBlur = 20;
    g.beginPath(); g.arc(w / 2, h / 2, w * 0.42, 0, 7); g.stroke();
    g.beginPath(); g.arc(w / 2, h / 2, w * 0.3, 0, 7); g.stroke();
    for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * (Math.PI * 4 / 5), b = -Math.PI / 2 + (i + 1) * (Math.PI * 4 / 5); g.beginPath(); g.moveTo(w / 2 + Math.cos(a) * w * 0.3, h / 2 + Math.sin(a) * h * 0.3); g.lineTo(w / 2 + Math.cos(b) * w * 0.3, h / 2 + Math.sin(b) * h * 0.3); g.stroke(); }
  }, 512, 512), []);
  return (
    <group>
      <Piso cols={cols} rows={rows} map={ladrilho} r={0.5} />
      <Caixa p={[0, 1.5, -rows / 2 - 0.1]} s={[cols + 0.4, 3, 0.2]} cor="#5b636b" />
      <Caixa p={[-cols / 2 - 0.1, 1.5, 0]} s={[0.2, 3, rows]} cor="#5b636b" />
      <Caixa p={[cols / 2 + 0.1, 1.5, 0]} s={[0.2, 3, rows]} cor="#5b636b" />
      {/* bancadas com computadores */}
      {[[2, 2], [2, 5], [2, 8]].map(([px, pz], i) => { const [x, z] = naCasa(px, pz, cols, rows); return (
        <group key={i} position={[x + 0.5, 0, z]}>
          <Caixa p={[0, 0.85, 0]} s={[2, 0.06, 0.9]} cor="#d9dde0" r={0.3} metalness={0.3} />
          <Caixa p={[0, 0.42, 0]} s={[1.9, 0.84, 0.8]} cor="#7d858c" r={0.5} />
          <Caixa p={[-0.4, 1.15, -0.2]} s={[0.6, 0.4, 0.05]} cor="#111" />
          <mesh position={[-0.4, 1.15, -0.17]}><planeGeometry args={[0.55, 0.35]} /><meshStandardMaterial color="#5fd0ff" emissive="#2fa8e0" emissiveIntensity={1.2} /></mesh>
          {[0.3, 0.5].map((a, k) => <Cil key={k} p={[a, 1.0, 0.15]} a={[0.05, 0.05, 0.25, 10]} cor={k ? '#7dff9b' : '#ff6b6b'} r={0.1} transparent opacity={0.8} />)}
        </group>
      ); })}
      {/* estantes de arquivos */}
      {[[15, 2], [15, 3], [15, 4]].map(([px, pz], i) => { const [x, z] = naCasa(px, pz, cols, rows); return <Caixa key={i} p={[x + 0.2, 1, z]} s={[0.6, 2, 0.95]} cor="#4a5058" r={0.4} metalness={0.4} />; })}
      {/* círculo de contenção paranormal */}
      {(() => { const [x, z] = naCasa(10, 6, cols, rows); return (
        <group position={[x, 0, z]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 0]}><planeGeometry args={[4, 4]} /><meshBasicMaterial map={simbolo} transparent toneMapped={false} /></mesh>
          <LuzViva raio={6} cor="#9b7bff" altura={0.6} forca={1.2} />
        </group>
      ); })()}
      {/* luzes frias no teto */}
      {[[4, 3], [4, 8], [12, 3], [12, 9]].map(([px, pz], i) => { const [x, z] = naCasa(px, pz, cols, rows); return (
        <group key={i} position={[x, 0, z]}>
          <Caixa p={[0, 2.9, 0]} s={[1.2, 0.06, 0.25]} cor="#e8f6ff" sombra={false} emissive="#cfeeff" emissiveIntensity={1} />
          <LuzViva raio={6} cor="#cfeeff" altura={2.8} tremula={false} forca={0.8} />
        </group>
      ); })}
    </group>
  );
}

// casas ocupadas por móveis/paredes em cada mapa (colisão)
const BLOQ = {
  taverna: [[4, 8], [8, 6], [5, 3], [11, 8], [11, 9], [9, 1], [10, 1], [11, 1], [12, 1], [13, 1], [14, 1], [14, 0], [0, 4], [0, 5], [0, 6], [14, 10], [15, 10], [14, 9], [15, 9]],
  floresta: [...ARVORES, ...PEDRAS, [9, 7]],
  rua: [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [5, 0], [6, 0], [7, 0], [8, 0], [9, 0], [10, 0], [11, 0], [12, 0], [13, 0], [14, 0], [15, 0], [5, 3], [6, 3], [13, 2], [14, 2], [2, 1], [10, 1], [6, 11], [14, 11]],
  mansao: [...PAREDES_MANSAO, [1, 2], [2, 2], [3, 2], [5, 1], [0, 3], [0, 4], [1, 9], [2, 9], [3, 9], [5, 10], [10, 8], [11, 8], [12, 8], [13, 8], [14, 1], [14, 2]],
  laboratorio: [[1, 2], [2, 2], [3, 2], [1, 5], [2, 5], [3, 5], [1, 8], [2, 8], [3, 8], [15, 2], [15, 3], [15, 4]]
};
export const bloqueiosDe = (preset) => new Set((BLOQ[preset] || []).map(([x, z]) => x + ',' + z));

const npc = (nome, cor, x, z, extra = {}) => ({ nome, cor, x, z, pele: Math.floor(Math.random() * 5), ...extra });
export const PRESETS = {
  taverna: { nome: 'Taverna do Corvo', desc: 'Balcão, lareira, mesas e barris', cols: 16, rows: 12, ambiente: 'interior', som: 'taverna', Comp: Taverna, npcs: NPCS_TAVERNA, entrada: [7, 11] },
  floresta: { nome: 'Clareira na floresta', desc: 'Árvores, pedras, trilha e fogueira', cols: 18, rows: 14, ambiente: 'entardecer', som: 'floresta', Comp: Floresta, npcs: [npc('Caçador', '#3f6b51', 10, 8, { olhar: 2.5 }), npc('Lobo?', '#5a5a5a', 15, 2, { altura: 0.7, porte: 1.3 })], entrada: [9, 13] },
  rua: { nome: 'Rua à noite', desc: 'Prédios, postes, carro e beco', cols: 16, rows: 12, ambiente: 'noite', som: 'chuva', Comp: Rua, npcs: [npc('Policial', '#2f5d7c', 9, 2, { olhar: Math.PI }), npc('Figura suspeita', '#141414', 14, 3, { olhar: -1.2, cabelo: '#141414' })], entrada: [3, 10] },
  mansao: { nome: 'Mansão abandonada', desc: 'Cômodos com portas, móveis cobertos, escada', cols: 16, rows: 12, ambiente: 'noite', som: 'vento', Comp: Mansao, brilho: 1.4, npcs: [npc('Mordomo', '#1f1f1f', 11, 10, { altura: 1.1, cabelo: '#8e8e8e' })], entrada: [3, 11], luzes: [{ x: 3, z: 7 }, { x: 9, z: 1 }, { x: 4, z: 3 }, { x: 13, z: 6 }] },
  laboratorio: { nome: 'Laboratório da Ordem', desc: 'Bancadas, arquivos e círculo de contenção', cols: 16, rows: 12, ambiente: 'interior', som: 'zumbido', Comp: Laboratorio, npcs: [npc('Pesquisadora', '#e8e2d0', 4, 3, { cabelo: '#c9a15a', olhar: -1.5 }), npc('Agente da Ordem', '#2a2a30', 8, 9)], entrada: [7, 11] }
};

export function CenarioPronto({ preset, cols, rows }) {
  const p = PRESETS[preset]; if (!p) return null;
  const C = p.Comp;
  return <C cols={cols} rows={rows} />;
}
