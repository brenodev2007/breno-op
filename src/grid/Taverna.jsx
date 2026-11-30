import * as THREE from 'three';
import { LuzViva, celulaParaMundo } from './Boneco.jsx';
import { TAV } from './mapas.js';
import { Bloco, Cil, Copias, Torno, Piso, Sala, Janela, Quadro, Barril, Fogo, Vela, Particulas, mat, liso, MADEIRA, MADEIRA_ESC } from './Kit.jsx';

const metal = () => liso('#8d9296', { metalness: 0.85, roughness: 0.3 });
const ferro = () => liso('#1d1b1a', { metalness: 0.7, roughness: 0.45 });
const garrafa = new THREE.LatheGeometry([[0, 0], [0.07, 0], [0.075, 0.18], [0.03, 0.26], [0.028, 0.36], [0.035, 0.38], [0, 0.38]].map((v) => new THREE.Vector2(...v)), 12);

function Mesa({ x, z, giro }) {
  return (
    <group position={[x, 0, z]} rotation={[0, giro, 0]}>
      <Torno p={[0, 0, 0]} perfil={[[0, 0], [0.34, 0], [0.34, 0.05], [0.12, 0.12], [0.09, 0.3], [0.14, 0.42], [0.08, 0.6], [0.18, 0.7], [0, 0.7]]} m={MADEIRA_ESC()} />
      <Cil p={[0, 0.735, 0]} a={[0.68, 0.66, 0.07, 36]} m={MADEIRA()} />
      {[[0.3, 0.1], [-0.25, -0.3], [0.05, 0.4]].map(([a, b], i) => <group key={i} position={[a, 0.77, b]}><Cil p={[0, 0.09, 0]} a={[0.065, 0.055, 0.18, 16]} m={i ? metal() : MADEIRA()} /><mesh position={[0.08, 0.09, 0]} material={metal()}><torusGeometry args={[0.045, 0.012, 8, 14]} /></mesh></group>)}
      <Cil p={[-0.28, 0.785, 0.2]} a={[0.15, 0.1, 0.025, 20]} m={liso('#a58a64')} />
      <Vela p={[0, 0.77, 0]} />
      {[0, 1, 2, 3].map((i) => (
        <group key={i} rotation={[0, i * Math.PI / 2 + 0.2, 0]}><group position={[0.98, 0, 0]}>
          <Bloco p={[0, 0.45, 0]} s={[0.42, 0.06, 0.42]} m={MADEIRA()} />
          {[-0.14, 0, 0.14].map((k) => <Bloco key={k} p={[0.21, 0.76, k]} rot={[0, 0, -0.09]} s={[0.04, 0.56, 0.07]} m={MADEIRA_ESC()} />)}
          <Bloco p={[0.235, 1.03, 0]} s={[0.06, 0.12, 0.44]} m={MADEIRA()} />
          {[[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([a, b]) => <Cil key={a + '' + b} p={[a * 0.16, 0.22, b * 0.16]} rot={[b * 0.06, 0, -a * 0.06]} a={[0.025, 0.02, 0.44, 8]} m={MADEIRA_ESC()} />)}
        </group></group>
      ))}
    </group>
  );
}

export default function Taverna({ cols = 32, rows = 24 }) {
  const pos = (x, z) => celulaParaMundo(x, z, cols, rows);
  const D = rows / 2;
  const [bx, bz] = pos(24, 4), [lx, lz] = pos(0, 12), [ex, ez] = pos(29, 10);
  return (
    <group>
      <Piso w={cols} d={rows} m={mat('tabuas', cols / 4, rows / 4, { roughness: 0.62 })} />
      <Sala cols={cols} rows={rows} m={(a, b) => mat('pedra', a, b)} lambri={MADEIRA_ESC()} topo={MADEIRA_ESC()} porta={{ lado: 's', x: -0.5 }}
        enfeite={{ n: <>{[-12, -8, -4, 0].map((x) => <Janela key={x} x={x + 1.9} />)}</>, l: <>{[-6, 2, 6].map((x) => <Quadro key={x} x={x + 1.5} cor={x > 2 ? '#3a2f46' : '#2f4038'} />)}</>, o: <>{[-8, 7].map((x) => <Janela key={x} x={x + 1.8} />)}</> }} />

      {TAV.mesas.map(([x, z], i) => { const [a, b] = pos(x, z); return <Mesa key={i} x={a} z={b} giro={i * 0.7} />; })}

      {/* tapete */}
      <Piso w={9} d={5.6} p={[-1, 0.006, 1]} m={liso('#5c211d', { roughness: 1 })} /><Piso w={8.4} d={5} p={[-1, 0.009, 1]} m={liso('#97763a', { roughness: 1 })} /><Piso w={8.1} d={4.7} p={[-1, 0.012, 1]} m={liso('#4b1917', { roughness: 1 })} />

      {/* pilares com vigas e mãos-francesas */}
      {TAV.pilares.map(([x, z], i) => { const [a, b] = pos(x, z); return (
        <group key={i} position={[a, 0, b]}>
          <Bloco p={[0, 0.18, 0]} s={[0.62, 0.36, 0.62]} m={mat('pedra', 0.3, 0.2)} /><Bloco p={[0, 1.95, 0]} s={[0.36, 3.4, 0.36]} m={MADEIRA_ESC()} />
          {[0, 1, 2, 3].map((k) => <group key={k} rotation={[0, k * Math.PI / 2, 0]}><Bloco p={[0.4, 3.15, 0]} rot={[0, 0, -0.75]} s={[0.14, 1, 0.14]} m={MADEIRA_ESC()} /></group>)}
        </group>); })}
      {[10, 17].map((z) => <Bloco key={z} p={[0, 3.7, pos(0, z)[1]]} s={[cols, 0.26, 0.28]} m={MADEIRA_ESC()} />)}

      {/* balcão com painéis, banquetas e prateleiras */}
      <group position={[bx, 0, bz]}>
        <Bloco p={[0, 0.53, 0]} s={[11, 1.06, 0.7]} m={MADEIRA_ESC()} /><Bloco p={[0, 1.1, 0.04]} s={[11.2, 0.09, 0.95]} m={MADEIRA()} /><Bloco p={[-5.1, 0.53, -1.4]} s={[0.7, 1.06, 2.2]} m={MADEIRA_ESC()} /><Bloco p={[-5.1, 1.1, -1.4]} s={[0.9, 0.09, 2.2]} m={MADEIRA()} />
        {Array.from({ length: 9 }, (_, i) => <Bloco key={i} p={[-4.8 + i * 1.2, 0.56, 0.36]} s={[0.95, 0.7, 0.05]} m={MADEIRA()} />)}
        {[-4, -2, 0, 2, 4].map((x) => <group key={x} position={[x, 0, 0.98]}><Torno p={[0, 0, 0]} perfil={[[0, 0], [0.2, 0], [0.18, 0.04], [0.05, 0.1], [0.04, 0.66], [0.2, 0.7], [0.21, 0.77], [0, 0.78]]} m={MADEIRA()} /></group>)}
        {[-3, 0.6, 3.4].map((x) => <Cil key={x} p={[x, 1.23, 0.1]} a={[0.065, 0.055, 0.18, 16]} m={metal()} />)}
      </group>
      <group position={[bx, 0, -D + 0.3]}>
        {[1.5, 2.05, 2.6].map((y) => <Bloco key={y} p={[0, y, 0]} s={[7.4, 0.06, 0.36]} m={MADEIRA()} />)}
        {[-3.6, 0, 3.6].map((x) => <Bloco key={x} p={[x, 1.5, 0]} s={[0.1, 3, 0.36]} m={MADEIRA_ESC()} />)}
        <Copias geo={garrafa} m={liso('#ffffff', { roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.88 })} itens={Array.from({ length: 54 }, (_, i) => ({ p: [-3.35 + (i % 18) * 0.39 + (i % 18 > 8 ? 0.1 : 0), 1.53 + Math.floor(i / 18) * 0.55, (i * 7 % 5) * 0.02], s: 0.85 + (i * 13 % 7) * 0.04, cor: ['#274f33', '#5e2218', '#9b6a28', '#31445e', '#49311c'][(i * 3) % 5] }))} />
      </group>

      {/* lareira */}
      <group position={[lx - 0.5, 0, lz]}>
        {[-1.5, 1.5].map((z) => <Bloco key={z} p={[0.5, 0.75, z]} s={[1, 1.5, 0.7]} m={mat('pedra', 0.5, 0.4)} />)}
        <Bloco p={[0.5, 2.45, 0]} s={[1, 1.9, 3.7]} m={mat('pedra', 1, 0.5)} /><Bloco p={[0.62, 1.52, 0]} s={[1.3, 0.16, 4]} m={MADEIRA_ESC()} />
        <Bloco p={[0.06, 0.75, 0]} s={[0.1, 1.5, 2.3]} m={liso('#0b0908')} /><Bloco p={[0.9, 0.05, 0]} s={[1.9, 0.1, 3.8]} m={mat('pedra', 0.6, 1)} />
        {[[0.5, 0.2, 0.2], [0.65, 0.2, -0.15], [0.55, 0.36, 0]].map((p, i) => <Cil key={i} p={p} rot={[Math.PI / 2, 0, 0.3 * (i - 1)]} a={[0.1, 0.12, 1.4, 10]} m={mat('casca', 1, 1)} />)}
        <Fogo p={[0.6, 0.75, 0]} s={1.2} /><Fogo p={[0.6, 0.62, 0.4]} s={0.8} /><Fogo p={[0.6, 0.62, -0.4]} s={0.8} />
        <group position={[1.2, 0, 0]}><LuzViva raio={12} cor="#ff8b35" altura={0.9} forca={3} /></group>
        {[-1.2, 0.2, 1.1].map((z) => <Vela key={z} p={[0.9, 1.6, z]} />)}
      </group>

      {/* escada com corrimão */}
      <group position={[ex + 0.5, 0, ez]}>
        {Array.from({ length: 12 }, (_, i) => <Bloco key={i} p={[0, 0.14 + i * 0.28, 2.2 - i * 0.4]} s={[2.4, 0.28, 0.44]} m={MADEIRA()} />)}
        {Array.from({ length: 12 }, (_, i) => <Cil key={i} p={[-1.15, 0.7 + i * 0.28, 2.2 - i * 0.4]} a={[0.035, 0.035, 0.9, 8]} m={MADEIRA_ESC()} />)}
        <Bloco p={[-1.15, 2.72, 0]} rot={[0.611, 0, 0]} s={[0.09, 0.09, 5.5]} m={MADEIRA_ESC()} />
      </group>
      {TAV.barris.map(([x, z], i) => { const [a, b] = pos(x, z); return <Barril key={i} p={[a, 0, b]} />; })}

      {/* lustres de roda */}
      {[[-8, -3], [5, -2], [-2, 5], [10, 5]].map(([x, z], i) => (
        <group key={i} position={[x, 2.95, z]}>
          <mesh rotation={[Math.PI / 2, 0, 0]} material={MADEIRA_ESC()} castShadow><torusGeometry args={[0.7, 0.05, 8, 32]} /></mesh>
          <Cil p={[0, 0.4, 0]} a={[0.015, 0.015, 0.8, 6]} m={ferro()} /><Bloco p={[0, 0, 0]} s={[1.4, 0.05, 0.07]} m={MADEIRA_ESC()} /><Bloco p={[0, 0, 0]} s={[0.07, 0.05, 1.4]} m={MADEIRA_ESC()} />
          {[0, 1, 2, 3, 4, 5].map((k) => <Vela key={k} p={[Math.cos(k * 1.047) * 0.7, 0.04, Math.sin(k * 1.047) * 0.7]} />)}
          <LuzViva raio={11} cor="#ffb766" altura={0.1} forca={2.1} />
        </group>
      ))}
      <Particulas cols={cols} rows={rows} n={240} />
    </group>
  );
}
