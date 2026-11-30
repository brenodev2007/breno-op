import { useMemo } from 'react';
import * as THREE from 'three';
import { Bloco, Cil, Copias, Esfera, Fogo, Torno, brilho, liso, mat, matPuro } from './Kit.jsx';
import { sorteio } from './mapas.js';

// Aldeia: casas de palha, celeiro, poço, cercas e objetos rurais, com materiais fotografados
export const pau = () => mat('madeira', 0.6, 1.2, { color: '#8d7862' });
export const escura = () => mat('madeira', 1, 1, { color: '#6a5646' });
export const barro = () => mat('reboco', 0.8, 0.6, { color: '#8d7d68' });
export const pedra = () => mat('rocha', 0.7, 0.5, { color: '#9a978e' });
export const palha = () => mat('palha', 0.45, 0.45, { color: '#b3a488' });
export const ferro = () => liso('#1b1a1a', { metalness: 0.8, roughness: 0.45 });

// água de telhado: placa irregular com beiral desfiado
const telhas = {};
function geoTelhado(w, l) {
  const k = w + '/' + l; if (telhas[k]) return telhas[k];
  const g = new THREE.PlaneGeometry(w, l, Math.ceil(w * 5), Math.ceil(l * 5)), p = g.attributes.position, uv = g.attributes.uv, r = sorteio(Math.round(w * 100 + l * 10) + 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), beira = y < -l / 2 + 0.02, lado = Math.abs(x) > w / 2 - 0.02;
    uv.setXY(i, x, y);
    p.setZ(i, Math.sin(x * 1.7) * 0.03 + Math.sin(x * 5.1 + y * 3) * 0.018 + (r() - 0.5) * 0.035 - (beira ? 0.1 : 0) + Math.cos((y / l) * 3) * 0.05);
    if (beira) p.setY(i, y - r() * 0.16); if (lado) p.setX(i, x + Math.sign(x) * r() * 0.07);
  }
  g.computeVertexNormals(); return (telhas[k] = g);
}
const fiapo = (() => { const g = new THREE.PlaneGeometry(0.026, 0.4, 1, 2).translate(0, -0.15, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (1 + p.getY(i) * 1.2)); return g; })();
export function Telhado({ w, d, h, y, beiral = 0.5, varas = true }) {
  const l = Math.hypot(d / 2 + beiral, h * (1 + beiral / (d / 2))), a = Math.atan2(h, d / 2), W = w + 0.7, n = Math.max(3, Math.round(W / 1.1));
  const fiapos = useMemo(() => { const r = sorteio(Math.round(w * 37)), o = []; for (let i = 0; i < W * 58; i++) { const x = (r() - 0.5) * W, up = r() < 0.7 ? 0 : r() * l * 0.95; o.push({ p: [x, -l / 2 + up + 0.04, 0.04 + (up ? 0.04 : 0)], r: [up ? -0.12 : 0.25 + r() * 0.35, 0, (r() - 0.5) * 0.5], s: [0.7 + r(), up ? 0.6 : 0.6 + r() * 0.6, 1], cor: ['#6d5f47', '#574a36', '#7d6d50', '#463c2d'][Math.floor(r() * 4)] }); } return o; }, [w, W, l]);
  const palhaF = liso('#ffffff', { roughness: 1, side: THREE.DoubleSide });
  return (
    <group position={[0, y + h, 0]}>
      {[1, -1].map((s) => (
        <group key={s} rotation={[0, s > 0 ? 0 : Math.PI, 0]}><group position={[0, -Math.sin(a) * l / 2, Math.cos(a) * l / 2]} rotation={[a - Math.PI / 2, 0, 0]}>
          <mesh geometry={geoTelhado(W, l)} material={palha()} position={[0, 0, 0.16]} castShadow receiveShadow />
          <Bloco p={[0, 0.02, 0.03]} s={[W - 0.06, l - 0.06, 0.2]} m={mat('palha', 1, 1, { color: '#6d6252' })} />
          <Copias geo={fiapo} m={palhaF} itens={fiapos} sombra={false} />
          {varas && Array.from({ length: n }, (_, i) => <Cil key={i} p={[-W / 2 + 0.4 + (i * (W - 0.8)) / (n - 1), 0.24, 0.31]} rot={[0, 0, (i % 3 - 1) * 0.03]} a={[0.028, 0.04, l + 0.55, 8]} m={pau()} />)}
          {varas && [-0.3, 0.12].map((k) => <Cil key={k} p={[0, l * k, 0.35]} rot={[0, 0, Math.PI / 2 + 0.01]} a={[0.026, 0.03, W + 0.3, 8]} m={pau()} />)}
        </group></group>
      ))}
      <Cil p={[0, 0.13, 0]} rot={[0, 0, Math.PI / 2]} a={[0.17, 0.17, W, 14]} m={palha()} />
    </group>
  );
}
export function Empena({ d, h, m }) { const g = useMemo(() => { const s = new THREE.Shape(); s.moveTo(-d / 2, 0); s.lineTo(d / 2, 0); s.lineTo(0, h); const e = new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: false }); e.translate(0, 0, -0.07); e.rotateY(Math.PI / 2); return e; }, [d, h]); return <mesh geometry={g} material={m} castShadow receiveShadow />; }
const Janelinha = ({ p, r = 0, acesa = true }) => <group position={p} rotation={[0, r, 0]}><mesh material={acesa ? brilho('#ff8a3a', 1.1) : liso('#15120f')}><planeGeometry args={[0.5, 0.5]} /></mesh>{[-0.25, 0, 0.25].map((x) => <Bloco key={x} p={[x, 0, 0.02]} s={[0.05, 0.58, 0.05]} m={escura()} />)}{[-0.27, 0.27].map((y) => <Bloco key={y} p={[0, y, 0.02]} s={[0.62, 0.06, 0.06]} m={escura()} />)}<Bloco p={[-0.46, 0, 0.1]} rot={[0, -0.7, 0]} s={[0.3, 0.54, 0.04]} m={pau()} /></group>;
const Porta = ({ p, r = 0, aberta }) => <group position={p} rotation={[0, r, 0]}><mesh position={[0, 0.72, 0]} material={aberta ? brilho('#ff7a2c', 0.8) : escura()}><planeGeometry args={[0.8, 1.44]} /></mesh><group position={[-0.4, 0.72, 0.03]} rotation={[0, aberta ? -1.1 : 0, 0]}>{[0, 1, 2, 3].map((i) => <Bloco key={i} p={[0.1 + i * 0.2, 0, 0]} s={[0.185, 1.42, 0.05]} m={pau()} />)}{[-0.45, 0.45].map((y) => <Bloco key={y} p={[0.4, y, 0.04]} s={[0.76, 0.09, 0.03]} m={escura()} />)}</group>{[-0.48, 0.48].map((x) => <Bloco key={x} p={[x, 0.76, 0.03]} s={[0.13, 1.6, 0.14]} m={escura()} />)}<Bloco p={[0, 1.54, 0.03]} s={[1.2, 0.14, 0.16]} m={escura()} /></group>;
function Casa({ w, d, h = 1.65, th = 1.9, chamine, tabuas }) {
  const m = tabuas ? pau() : barro(), x = Math.round(w / 1.3), z = Math.round(d / 1.3);
  return (
    <group>
      <Bloco p={[0, 0.02, 0]} s={[w + 0.3, 0.5, d + 0.3]} m={pedra()} b={0.06} />
      <Bloco p={[0, h / 2 + 0.1, 0]} s={[w, h, d]} m={m} />
      {[-1, 1].map((s) => <group key={s}>
        {Array.from({ length: x + 1 }, (_, i) => <Bloco key={i} p={[-w / 2 + (i * w) / x, h / 2 + 0.15, s * d / 2]} rot={[0, 0, (i % 3 - 1) * 0.015]} s={[0.15, h, 0.15]} m={escura()} />)}
        {Array.from({ length: z - 1 }, (_, i) => <Bloco key={i} p={[s * w / 2, h / 2 + 0.15, -d / 2 + ((i + 1) * d) / z]} s={[0.15, h, 0.15]} m={escura()} />)}
        {[0.95, h + 0.08].map((y) => <group key={y}><Bloco p={[0, y, s * d / 2]} s={[w + 0.2, 0.13, 0.17]} m={escura()} /><Bloco p={[s * w / 2, y, 0]} s={[0.17, 0.13, d]} m={escura()} /></group>)}
        <Bloco p={[s * (w / 2 - w / x / 2), 0.55, d / 2 + 0.02]} rot={[0, 0, s * 0.9]} s={[0.11, 1.1, 0.1]} m={escura()} />
        <group position={[s * (w / 2 - 0.08), h + 0.1, 0]}><Empena d={d} h={th * 0.97} m={m} /><Bloco p={[s * 0.08, th * 0.42, 0]} s={[0.12, th * 0.84, 0.13]} m={escura()} /></group>
      </group>)}
      <Porta p={[-w * 0.16, 0.1, d / 2 + 0.06]} aberta /><Janelinha p={[w * 0.27, 1.12, d / 2 + 0.08]} /><Janelinha p={[w / 2 + 0.08, 1.1, 0]} r={Math.PI / 2} /><Janelinha p={[-w / 2 - 0.08, 1.1, d * 0.1]} r={-Math.PI / 2} acesa={false} /><Janelinha p={[0, 1.12, -d / 2 - 0.08]} r={Math.PI} acesa={false} />
      <Telhado w={w} d={d} h={th} y={h + 0.08} />
      {chamine && <group position={[w * 0.28, 0, -d * 0.16]}><Bloco p={[0, (h + th + 0.7) / 2, 0]} s={[0.62, h + th + 0.7, 0.62]} m={pedra()} b={0.05} /><Bloco p={[0, h + th + 0.72, 0]} s={[0.76, 0.14, 0.76]} m={pedra()} /></group>}
    </group>
  );
}
const Celeiro = () => <group><Bloco p={[0, 0.02, 0]} s={[5.8, 0.24, 4.2]} m={pedra()} />{[-2.6, -0.9, 0.9, 2.6].flatMap((x) => [-1.8, 1.8].map((z) => <Cil key={x + '' + z} p={[x, 1.1, z]} a={[0.11, 0.14, 2.2, 10]} m={escura()} />))}<Bloco p={[0, 1, -1.8]} s={[5.3, 2, 0.1]} m={pau()} />{[-2.65, 2.65].map((x) => <Bloco key={x} p={[x, 0.75, 0]} s={[0.1, 1.4, 3.6]} m={pau()} />)}{[-1.8, 1.8].map((z) => <Bloco key={z} p={[0, 2.2, z]} s={[5.6, 0.16, 0.18]} m={escura()} />)}<Telhado w={5.4} d={4} h={1.9} y={2.2} /><group position={[-1.5, 0.12, -0.8]}><Feno /></group><group position={[1.4, 0.1, -1]}><Lenha /></group></group>;
const Feno = () => { const l = useMemo(() => { const r = sorteio(5), o = []; for (let i = 0; i < 260; i++) { const a = r() * 6.28, y = r(), q = 0.75 * Math.sqrt(1 - y * 0.85); o.push({ p: [Math.cos(a) * q, y * 1.2 + 0.1, Math.sin(a) * q], r: [r() - 0.5, r() * 6, r() - 0.5], s: [1, 0.9, 1], cor: ['#a08a55', '#8a7648', '#b59c62'][i % 3] }); } return o; }, []); return <group><Torno p={[0, 0, 0]} perfil={[[0, 0], [0.72, 0], [0.74, 0.3], [0.6, 0.75], [0.35, 1.1], [0, 1.28]]} m={palha()} /><Copias geo={fiapo} m={liso('#ffffff', { roughness: 1, side: THREE.DoubleSide })} itens={l} /></group>; };
const Lenha = () => <group>{Array.from({ length: 21 }, (_, i) => { const f = i < 8 ? 0 : i < 15 ? 1 : 2, c = i - [0, 8, 15][f]; return <Cil key={i} p={[-0.8 + c * 0.22 + f * 0.11, 0.11 + f * 0.19, ((i * 7) % 5) * 0.02]} rot={[Math.PI / 2, 0, 0]} a={[0.1, 0.105, 0.8, 10]} m={mat('casca', 1, 1)} />; })}{[-1, 0.95].map((x) => <Cil key={x} p={[x, 0.45, 0]} a={[0.04, 0.05, 0.9, 8]} m={pau()} />)}</group>;
const Poco = () => <group>{Array.from({ length: 14 }, (_, i) => { const a = i * 0.449; return [0, 1, 2].map((k) => <Bloco key={i + '' + k} p={[Math.cos(a + k * 0.22) * 0.62, 0.14 + k * 0.23, Math.sin(a + k * 0.22) * 0.62]} rot={[0, -a - k * 0.22, 0]} s={[0.26, 0.23, 0.29]} m={pedra()} b={0.05} />); })}<mesh position={[0, 0.45, 0]} rotation={[-Math.PI / 2, 0, 0]} material={liso('#0a1214', { roughness: 0.05 })}><circleGeometry args={[0.52, 24]} /></mesh>{[-0.72, 0.72].map((x) => <Cil key={x} p={[x, 0.95, 0]} a={[0.06, 0.07, 1.9, 8]} m={escura()} />)}<Cil p={[0, 1.45, 0]} rot={[0, 0, Math.PI / 2]} a={[0.07, 0.07, 1.5, 10]} m={pau()} /><Cil p={[0, 1.1, 0]} a={[0.012, 0.012, 0.7, 5]} m={liso('#7a6a4c')} /><Torno p={[0, 0.6, 0]} perfil={[[0, 0], [0.12, 0], [0.15, 0.24], [0.13, 0.24], [0.11, 0.03]]} m={pau()} /><group scale={0.5}><Telhado w={2.7} d={2.5} h={1.1} y={3.4} beiral={0.3} varas={false} /></group></group>;
const Cerca = () => <group>{[-0.9, 0, 0.9].map((x, i) => <Cil key={x} p={[x, 0.42, 0]} rot={[0.03 * (i - 1), 0, 0.04]} a={[0.045, 0.06, 0.95, 8]} m={pau()} />)}{[0.28, 0.6].map((y, i) => <Cil key={y} p={[0, y, 0.05]} rot={[0, 0, Math.PI / 2 + (i ? 0.03 : -0.02)]} a={[0.03, 0.04, 2.1, 8]} m={pau()} />)}</group>;
const vime = new THREE.TorusGeometry(0.5, 0.018, 5, 10, Math.PI);
const CercaVime = () => { const l = useMemo(() => { const o = []; for (let y = 0; y < 9; y++) for (let i = 0; i < 4; i++) o.push({ p: [-0.75 + i * 0.5, 0.12 + y * 0.075, 0], r: [Math.PI / 2 + ((i + y) % 2 ? Math.PI : 0), 0, 0], s: [0.5, 0.11, 1] }); return o; }, []); return <group>{Array.from({ length: 5 }, (_, i) => <Cil key={i} p={[-1 + i * 0.5, 0.42, 0]} rot={[0, 0, (i % 3 - 1) * 0.04]} a={[0.026, 0.035, 0.88, 7]} m={pau()} />)}<Copias geo={vime} m={pau()} itens={l} /></group>; };
const Roda = ({ p, r = 0.42 }) => <group position={p}><mesh material={escura()} castShadow><torusGeometry args={[r, 0.045, 8, 28]} /></mesh><Cil p={[0, 0, 0]} rot={[Math.PI / 2, 0, 0]} a={[0.08, 0.08, 0.16, 12]} m={escura()} />{[0, 1, 2, 3].map((i) => <Bloco key={i} p={[0, 0, 0]} rot={[0, 0, (i * Math.PI) / 4]} s={[r * 2, 0.045, 0.045]} m={pau()} />)}</group>;
const Carroca = () => <group rotation={[0, 0, 0.1]}><Roda p={[0, 0.44, 0.62]} /><Roda p={[0, 0.44, -0.62]} /><Cil p={[0, 0.44, 0]} rot={[Math.PI / 2, 0, 0]} a={[0.04, 0.04, 1.3, 8]} m={ferro()} /><Bloco p={[0, 0.6, 0]} s={[1.7, 0.07, 1]} m={pau()} />{[-0.5, 0.5].map((z) => <group key={z}><Bloco p={[0, 0.82, z]} s={[1.7, 0.3, 0.05]} m={pau()} /><Cil p={[1.4, 0.56, z * 0.75]} rot={[0, 0, Math.PI / 2 + 0.06]} a={[0.03, 0.04, 1.4, 8]} m={pau()} /></group>)}<Bloco p={[-0.84, 0.82, 0]} s={[0.05, 0.3, 1]} m={pau()} /><group position={[-0.1, 0.6, 0]} scale={[0.75, 0.4, 0.5]}><Feno /></group></group>;
const lona = (() => { const g = new THREE.PlaneGeometry(2.4, 1.7, 24, 12), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, -Math.cos((p.getX(i) / 2.4) * Math.PI) * 0.16 + Math.sin(p.getX(i) * 5) * 0.015); g.computeVertexNormals(); return g; })();
const Barraca = () => <group>{[[-1.1, 0.7, 1.45], [1.1, 0.7, 1.45], [-1.1, -0.7, 1.95], [1.1, -0.7, 1.95]].map(([x, z, h], i) => <Cil key={i} p={[x, h / 2, z]} rot={[0, 0, 0.02 * (i - 1)]} a={[0.045, 0.055, h, 8]} m={pau()} />)}<mesh geometry={lona} position={[0, 1.74, 0]} rotation={[-Math.PI / 2 + 0.34, 0, 0]} material={mat('tecido', 2, 2, { color: '#a08c6c', side: THREE.DoubleSide })} castShadow receiveShadow /><Bloco p={[0, 0.74, 0.35]} s={[2.1, 0.06, 0.6]} m={pau()} />{[-0.95, 0.95].map((x) => <Bloco key={x} p={[x, 0.37, 0.35]} s={[0.08, 0.74, 0.5]} m={escura()} />)}{[[-0.7, '#7a3b24'], [-0.2, '#8a7a34'], [0.35, '#59672f']].map(([x, c]) => <group key={x} position={[x, 0.78, 0.35]}><Torno p={[0, 0, 0]} perfil={[[0, 0], [0.16, 0], [0.2, 0.14], [0.17, 0.14], [0, 0.06]]} m={pau()} />{[[0, 0], [0.08, 0.05], [-0.07, 0.06], [0.02, -0.08]].map(([a, b], i) => <Esfera key={i} p={[a, 0.13, b]} r={0.06} m={liso(c)} />)}</group>)}</group>;
const Degraus = () => <group>{Array.from({ length: 8 }, (_, i) => <group key={i} position={[0, i * 0.02, 1.75 - i * 0.5]}><Cil p={[0, 0.05, 0.22]} rot={[0, (i % 3 - 1) * 0.04, Math.PI / 2]} a={[0.075, 0.085, 1.9, 10]} m={pau()} /><Bloco p={[0, 0.01, 0]} s={[1.75, 0.1, 0.42]} m={matPuro('folhas', 0.6, 0.3)} b={0.04} />{[-0.95, 0.95].map((x) => <Cil key={x} p={[x, 0.08, 0.25]} a={[0.035, 0.035, 0.3, 6]} m={escura()} />)}</group>)}</group>;
const Torre = () => <group>{[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z], i) => <Cil key={i} p={[x * 0.85, 1.9, z * 0.85]} rot={[-z * 0.06, 0, x * 0.06]} a={[0.09, 0.12, 3.9, 10]} m={escura()} />)}{[0.8, 2.1].map((y) => [0, 1, 2, 3].map((i) => <group key={y + '' + i} rotation={[0, (i * Math.PI) / 2, 0]}><Bloco p={[0, y, 0.9]} rot={[0, 0, 0.55]} s={[2.1, 0.09, 0.08]} m={pau()} /></group>))}<Bloco p={[0, 3, 0]} s={[2.2, 0.12, 2.2]} m={pau()} />{[0, 1, 2, 3].map((i) => <group key={i} rotation={[0, (i * Math.PI) / 2, 0]}>{[3.35, 3.65].map((y) => <Cil key={y} p={[0, y, 1.02]} rot={[0, 0, Math.PI / 2]} a={[0.035, 0.035, 2.1, 8]} m={pau()} />)}</group>)}{[-0.22, 0.22].map((x) => <Cil key={x} p={[x, 1.5, 1.15]} rot={[0.06, 0, 0]} a={[0.035, 0.035, 3.1, 8]} m={pau()} />)}{Array.from({ length: 8 }, (_, i) => <Cil key={i} p={[0, 0.3 + i * 0.36, 1.23 - i * 0.02]} rot={[0, 0, Math.PI / 2]} a={[0.025, 0.025, 0.5, 6]} m={pau()} />)}<Telhado w={2.1} d={2.1} h={1.1} y={4.1} /></group>;
const Forja = () => <group><Bloco p={[0, 0.4, 0]} s={[1.6, 0.8, 1]} m={pedra()} b={0.07} /><Bloco p={[0, 1.5, -0.3]} s={[1, 1.5, 0.5]} m={pedra()} b={0.06} /><mesh position={[0, 0.82, 0.12]} rotation={[-Math.PI / 2, 0, 0]} material={brilho('#ff5210', 1.8)}><circleGeometry args={[0.36, 20]} /></mesh><Fogo p={[0, 1.18, 0.12]} s={0.8} /><Fogo p={[0.14, 1.06, 0.2]} s={0.5} /><group position={[1.35, 0, 0.35]}><Cil p={[0, 0.24, 0]} a={[0.22, 0.25, 0.48, 14]} m={mat('casca', 1, 1)} /><Bloco p={[0, 0.56, 0]} s={[0.5, 0.12, 0.18]} m={ferro()} /><Bloco p={[0, 0.5, 0]} s={[0.2, 0.1, 0.14]} m={ferro()} /></group></group>;
const Tenda = () => <group>{[-1, 1].map((s) => <mesh key={s} position={[0, 0.72, s * 0.52]} rotation={[s > 0 ? -0.62 : 0.62, 0, 0]} material={mat('tecido', 2, 2, { color: '#8a7a5e', side: THREE.DoubleSide })} castShadow receiveShadow><planeGeometry args={[2.4, 1.8, 8, 8]} /></mesh>)}{[-1.15, 1.15].map((x) => <group key={x}>{[0.4, -0.4].map((a) => <Cil key={a} p={[x, 0.72, a * 1.1]} rot={[a > 0 ? -0.6 : 0.6, 0, 0]} a={[0.03, 0.04, 1.9, 8]} m={pau()} />)}</group>)}<Cil p={[0, 1.45, 0]} rot={[0, 0, Math.PI / 2]} a={[0.03, 0.03, 2.7, 8]} m={pau()} /></group>;
const Monolito = () => <group rotation={[0.04, 0, 0.06]}><mesh position={[0, 1, 0]} material={matPuro('penedo', 0.5, 0.6)} castShadow receiveShadow><cylinderGeometry args={[0.32, 0.55, 2.1, 7, 5]} /></mesh></group>;

export const ALDEIA = {
  cabana: () => <Casa w={3.9} d={3.1} th={1.8} tabuas />, casa_palha: () => <Casa w={5.6} d={4} th={2.4} chamine />, casa_grande: () => <Casa w={8} d={4.9} h={1.9} th={2.9} chamine />, celeiro: Celeiro, barraca: Barraca, forja: Forja, torre: Torre, tenda: Tenda, poco: Poco,
  cerca: Cerca, cerca_vime: CercaVime, carroca: Carroca, feno: Feno, lenha: Lenha, degraus: Degraus, monolito: Monolito
};
