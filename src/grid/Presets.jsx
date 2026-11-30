import { comVento } from './vento.js';
import { useMemo } from 'react';
import * as THREE from 'three';
import { LuzViva, celulaParaMundo } from './Boneco.jsx';
import Taverna from './Taverna.jsx';
import { comClima } from './Terreno.jsx';
import { FLO, RUA, MAN, LAB, sorteio } from './mapas.js';
import { Bloco, Cil, Esfera, Torno, Piso, Copias, Sala, Janela, Quadro, Fogo, Vela, Relogio, Particulas, amassada, mat, liso, brilho, MADEIRA, MADEIRA_ESC } from './Kit.jsx';

// Cenários prontos em 3D. As posições e a colisão vêm de mapas.js.

const ferro = () => liso('#1b1c1e', { metalness: 0.75, roughness: 0.4 });
const ouro = () => liso('#9a7a38', { metalness: 0.85, roughness: 0.3 });
const tecido = (cor) => liso(cor, { roughness: 1 });

// ---- vegetação (instanciada: centenas de árvores em poucas chamadas) ----
const galhoFoto = (() => { const g = new THREE.PlaneGeometry(1, 0.42, 4, 1); g.translate(-0.5, 0, 0); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getX(i) * p.getX(i) * -0.22); g.rotateX(-Math.PI / 2); g.computeVertexNormals(); const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, p.getX(i) * 0.5, 0.85, 0); return g; })();
let matRamo;
export const ramo = () => { if (!matRamo) { const t = new THREE.TextureLoader().load(import.meta.env.BASE_URL + 'texturas/ramo.webp'); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; matRamo = new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.34, side: THREE.DoubleSide, roughness: 0.95 }); comClima(matRamo); } return matRamo; };
const rocha = amassada(0.5, 2, 0.17, 7);
const tronco = new THREE.CylinderGeometry(0.02, 0.24, 1, 10);
const folhaGrama = (() => { const g = new THREE.PlaneGeometry(0.07, 0.36, 1, 2); g.translate(0, 0.18, 0); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) * (1 - y * 2.4)); p.setZ(i, y * y * 0.7); } g.computeVertexNormals(); return g; })();

// itens: [x, z, y?, tamanho?] no mundo
export function Arvores({ itens, alta = 1, sombra = true, esguia = 0 }) {
  const d = useMemo(() => {
    const r = sorteio(itens.length * 31 + 7), T = [], R = [];
    itens.forEach(([x, z, y0 = 0, e = 1]) => {
      const h = (4.4 + r() * 2.2) * alta * e, l = (1.4 + r() * 0.35) * alta * e * (esguia ? 0.72 : 1), tom = new THREE.Color(['#8d9a80', '#7b8a70', '#97a083', '#848f74'][Math.floor(r() * 4)]);
      T.push({ p: [x, y0 + h / 2, z], s: [0.85 * e, h, 0.85 * e], r: [(r() - 0.5) * 0.05, r() * 6, (r() - 0.5) * 0.05] });
      const niveis = 15, ini = esguia ? 0.34 : 0.13;
      for (let n = 0; n < niveis; n++) { const k = n / (niveis - 1), y = h * (ini + (0.97 - ini) * k), c = l * Math.pow(1 - k, 0.8) + 0.2 * e, q = Math.round(9 - k * 4); for (let i = 0; i < q; i++) R.push({ p: [x, y0 + y + (r() - 0.5) * 0.16 * e, z], r: [(r() - 0.5) * 0.5, n * 0.77 + (i * 6.283) / q + r() * 0.5, 0.32 - k * 0.8 + (r() - 0.5) * 0.22], s: [c * (0.8 + r() * 0.35), 1, c * 1.35], cor: tom.clone().multiplyScalar(0.55 + k * 0.5 + r() * 0.15) }); }
      for (let i = 0; i < 4; i++) R.push({ p: [x, y0 + h * 0.985, z], r: [0, i * 1.57, -1.15], s: [0.4 * e, 1, 0.4 * e], cor: tom });
    });
    return { T, R };
  }, [itens, alta, esguia]);
  if (!itens.length) return null;
  return <><Copias geo={tronco} m={mat('casca', 1, 2, { color: '#5a4c40' })} itens={d.T} sombra={sombra} /><Copias geo={galhoFoto} m={comVento(ramo(), { alt: 0.6, amp: 0.12 })} itens={d.R} sombra={sombra} /></>;
}
function Capim({ cols, rows, n, evita, area = [0, 0, 1, 1] }) {
  const itens = useMemo(() => {
    const r = sorteio(17), l = [];
    for (let i = 0; i < n; i++) { const x = (area[0] + r() * (area[2] - area[0])) * cols, z = (area[1] + r() * (area[3] - area[1])) * rows; if (evita && evita(x, z)) continue; for (let k = 0; k < 3; k++) l.push({ p: [x - cols / 2 + r() * 0.2, 0, z - rows / 2 + r() * 0.2], r: [0, r() * 6.28, 0], s: 0.5 + r() * 0.7, cor: ['#4a6129', '#5e7433', '#3c5226', '#746f36'][Math.floor(r() * 4)] }); }
    return l;
  }, [cols, rows, n]); // eslint-disable-line react-hooks/exhaustive-deps
  return <Copias geo={folhaGrama} m={comVento(liso('#ffffff', { side: THREE.DoubleSide, roughness: 1 }), { alt: 0.36, amp: 0.3 })} itens={itens} sombra={false} />;
}
// faixa que segue uma curva (trilha, rio)
function Faixa({ f, rows, cols, larg, y, m }) {
  const g = useMemo(() => {
    const v = [], uv = [], ix = [], n = 70;
    for (let i = 0; i <= n; i++) { const z = (i / n) * rows, x = f(z); v.push(x - cols / 2 - larg / 2, y, z - rows / 2, x - cols / 2 + larg / 2, y, z - rows / 2); uv.push(0, z / 3, larg / 3, z / 3); if (i < n) { const a = i * 2; ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
    const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); b.setIndex(ix); b.computeVertexNormals(); return b;
  }, [rows, cols, larg, y]); // eslint-disable-line react-hooks/exhaustive-deps
  return <mesh geometry={g} material={m} receiveShadow />;
}

function Floresta({ cols, rows }) {
  const pos = (x, z) => celulaParaMundo(x, z, cols, rows);
  const trilha = (z) => 20.5 + Math.sin(z * 0.2) * 3, rio = (z) => 34.5 + Math.sin(z * 0.28) * 2.2;
  const arv = useMemo(() => FLO.arvores.map(([x, z]) => pos(x, z)), []); // eslint-disable-line react-hooks/exhaustive-deps
  const longe = useMemo(() => { const r = sorteio(77), l = []; while (l.length < 150) { const x = (r() - 0.5) * (cols + 36), z = (r() - 0.5) * (rows + 36); if (Math.abs(x) > cols / 2 + 2 || Math.abs(z) > rows / 2 + 2) l.push([x, z]); } return l; }, [cols, rows]);
  const pedras = useMemo(() => { const r = sorteio(8), l = FLO.pedras.map(([x, z]) => ({ p: [pos(x, z)[0], 0.2, pos(x, z)[1]], s: [1, 0.8, 1], r: [r(), r() * 6, 0] })); for (let i = 0; i < 90; i++) { const z = r() * rows, lado = i % 2 ? 1 : -1; l.push({ p: [rio(z) - cols / 2 + lado * (1.75 + r() * 0.3), 0.04, z - rows / 2], s: 0.25 + r() * 0.4, r: [r() * 6, r() * 6, 0] }); } return l; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [fx, fz] = pos(...FLO.fogueira), ponte = pos(FLO.rioX(17), 17);
  return (
    <group>
      <Piso w={cols} d={rows} m={mat('mata', cols / 4, rows / 4)} />
      <Faixa f={trilha} rows={rows} cols={cols} larg={2.6} y={0.008} m={mat('terra', 1, 1, { roughness: 1 })} />
      <Piso w={14} d={2} p={[5, 0.004, 0]} m={mat('terra', 4, 1, { roughness: 1 })} />
      <Faixa f={rio} rows={rows} cols={cols} larg={4.2} y={0.01} m={mat('terra', 1, 1, { color: '#8a7a66' })} />
      <Faixa f={rio} rows={rows} cols={cols} larg={3.3} y={0.016} m={liso('#1f4650', { roughness: 0.06, metalness: 0.35, transparent: true, opacity: 0.9 })} />
      <Arvores itens={arv} /><Arvores itens={longe} alta={1.5} />
      <Copias geo={rocha} m={mat('pedra-128-126-118', 1, 1, { normalMap: null })} itens={pedras} />
      <Capim cols={cols} rows={rows} n={5200} evita={(x, z) => Math.abs(x - trilha(z)) < 1.4 || Math.abs(x - rio(z)) < 2 || Math.hypot(x - 20.5, z - 17.5) < 2.2 || (Math.abs(z - 17) < 1.1 && x > 20)} />
      {/* ponte arqueada */}
      <group position={[ponte[0], 0, ponte[1]]}>
        {Array.from({ length: 17 }, (_, i) => { const t = (i - 8) / 8; return <Bloco key={i} p={[t * 2.6, 0.05 + (1 - t * t) * 0.12, 0]} s={[0.29, 0.07, 3]} m={MADEIRA()} />; })}
        {[-1.5, 1.5].map((z) => <group key={z}>{[-2.4, -1.2, 0, 1.2, 2.4].map((x) => <Cil key={x} p={[x, 0.5, z]} a={[0.06, 0.08, 1, 8]} m={mat('casca', 1, 1)} />)}<Bloco p={[0, 0.95, z]} s={[5.2, 0.09, 0.1]} m={MADEIRA()} /></group>)}
      </group>
      {/* ruínas */}
      {FLO.ruinas.map(([x, z], i) => { const [a, b] = pos(x, z), h = 0.7 + (i * 37 % 5) * 0.4; return <group key={i} position={[a, 0, b]}><Bloco p={[0, h / 2, 0]} s={[0.96, h, 0.9]} m={mat('pedra', 0.5, 0.5)} /><Bloco p={[0.1, h + 0.12, 0.05]} rot={[0, 0.4, 0.1]} s={[0.6, 0.26, 0.6]} m={mat('pedra', 0.3, 0.2)} /></group>; })}
      {/* fogueira, troncos e barraca */}
      <group position={[fx, 0, fz]}>
        {Array.from({ length: 11 }, (_, i) => <mesh key={i} geometry={rocha} material={liso('#5c5954')} position={[Math.cos(i * 0.571) * 0.55, 0.07, Math.sin(i * 0.571) * 0.55]} rotation={[i, i, 0]} scale={0.3} castShadow />)}
        {[0, 1, 2, 3].map((i) => <Cil key={i} p={[0, 0.22, 0]} rot={[0.9, i * 1.57, 0]} a={[0.05, 0.06, 0.8, 8]} m={mat('casca', 1, 1)} />)}
        <Fogo p={[0, 0.6, 0]} s={1.15} /><Fogo p={[0.12, 0.48, 0.1]} s={0.8} /><LuzViva raio={14} cor="#ff8d3a" altura={0.9} forca={3.4} />
      </group>
      {FLO.troncos.map(([x, z], i) => { const [a, b] = pos(x, z); return <Cil key={i} p={[a, 0.22, b]} rot={[0, i * 1.1 + 0.4, Math.PI / 2]} a={[0.2, 0.23, 1.3, 14]} m={mat('casca', 1, 1)} />; })}
      <Particulas cols={cols} rows={rows} tipo="vagalume" n={150} />
    </group>
  );
}

// ---------------- Rua ----------------
function Predio({ larg, h, m, i }) {
  const andares = Math.floor(h / 2.6), vaos = Math.floor(larg / 2.2);
  return (
    <group>
      <mesh position={[0, h / 2, 0]} material={m(larg / 4, h / 4)} castShadow receiveShadow><boxGeometry args={[larg - 0.2, h, 4.8]} /></mesh>
      <Bloco p={[0, h + 0.1, 0]} s={[larg + 0.2, 0.35, 5.2]} m={liso('#4b4742')} /><Bloco p={[0, 2.75, 2.45]} s={[larg, 0.2, 0.35]} m={liso('#55504a')} />
      {[-1, 1].map((k) => <Bloco key={k} p={[k * (larg / 2 - 0.25), h / 2, 2.42]} s={[0.4, h, 0.2]} m={liso('#4b4742')} />)}
      <group position={[0, h, 0]}><Bloco p={[1.5, 0.7, -0.6]} s={[0.8, 1.4, 0.8]} m={mat('tijolo', 0.4, 0.5)} /><Cil p={[-2, 0.8, 0.4]} a={[0.6, 0.6, 1.3, 18]} m={MADEIRA_ESC()} /></group>
      {Array.from({ length: vaos * (andares - 1) }, (_, k) => { const x = (k % vaos - (vaos - 1) / 2) * 2.2, y = 4.3 + Math.floor(k / vaos) * 2.6, acesa = (i * 7 + k * 5) % 3 === 0; return <group key={k} position={[0, 0, 2.26]}><Janela x={x} y={y} w={1.1} h={1.6} luz={acesa ? '#ffbf6b' : '#243249'} forca={acesa ? 1.4 : 0.35} /><Bloco p={[x, y - 0.9, 0.3]} s={[1.4, 0.1, 0.3]} m={liso('#6a655e')} /></group>; })}
      {/* térreo: porta, vitrine e toldo */}
      <Bloco p={[-larg / 4, 1.15, 2.42]} s={[1.3, 2.3, 0.12]} m={MADEIRA()} /><Esfera p={[-larg / 4 + 0.45, 1.1, 2.52]} r={0.05} m={ouro()} />
      <mesh position={[larg / 6, 1.35, 2.44]} material={brilho(i % 2 ? '#ffca84' : '#7fa4c4', 0.9)}><planeGeometry args={[larg * 0.42, 1.7]} /></mesh>
      {[-0.5, 0, 0.5].map((k) => <Bloco key={k} p={[larg / 6 + k * larg * 0.42, 1.35, 2.48]} s={[0.08, 1.8, 0.1]} m={ferro()} />)}
      <Bloco p={[larg / 6, 2.4, 2.95]} rot={[0.42, 0, 0]} s={[larg * 0.48, 0.05, 1.2]} m={tecido(['#5d2424', '#24485a', '#4b5127', '#4a2d55'][i])} />
    </group>
  );
}
function Carro({ cor }) {
  const forma = useMemo(() => { const s = new THREE.Shape(); s.moveTo(-1.8, 0.35); s.lineTo(1.8, 0.35); s.quadraticCurveTo(1.9, 0.72, 1.65, 0.78); s.lineTo(0.95, 0.86); s.quadraticCurveTo(0.55, 1.32, 0.15, 1.34); s.lineTo(-0.75, 1.34); s.quadraticCurveTo(-1.25, 1.28, -1.4, 0.88); s.quadraticCurveTo(-1.9, 0.86, -1.8, 0.35); return new THREE.ExtrudeGeometry(s, { depth: 1.5, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.08, bevelSegments: 4, curveSegments: 14 }); }, []);
  const vidro = liso('#10161c', { roughness: 0.05, metalness: 0.7 });
  return (
    <group>
      <mesh geometry={forma} position={[0, 0, -0.75]} material={liso(cor, { metalness: 0.65, roughness: 0.25 })} castShadow receiveShadow />
      {[-0.84, 0.84].map((z) => <group key={z}><Bloco p={[-0.72, 1.07, z]} s={[0.75, 0.34, 0.02]} m={vidro} /><Bloco p={[0.12, 1.07, z]} s={[0.75, 0.34, 0.02]} m={vidro} /><Bloco p={[-0.3, 0.8, z]} s={[0.16, 0.03, 0.03]} m={ouro()} /></group>)}
      <Bloco p={[0.66, 1.12, 0]} rot={[0, 0, -0.68]} s={[0.02, 0.52, 1.4]} m={vidro} /><Bloco p={[-1.24, 1.12, 0]} rot={[0, 0, 0.45]} s={[0.02, 0.45, 1.4]} m={vidro} />
      {[[1.1, 0.78], [-1.1, 0.78], [1.1, -0.78], [-1.1, -0.78]].map(([x, z], i) => <group key={i} position={[x, 0.33, z]}><Cil p={[0, 0, 0]} rot={[Math.PI / 2, 0, 0]} a={[0.33, 0.33, 0.22, 28]} m={liso('#0c0c0d', { roughness: 0.95 })} /><Cil p={[0, 0, 0]} rot={[Math.PI / 2, 0, 0]} a={[0.18, 0.18, 0.24, 18]} m={liso('#9aa0a5', { metalness: 0.9, roughness: 0.25 })} /></group>)}
      {[-0.55, 0.55].map((z) => <group key={z}><Esfera p={[1.83, 0.62, z]} r={0.1} m={brilho('#ffe9bd', 1.4)} /><Bloco p={[-1.86, 0.65, z]} s={[0.05, 0.13, 0.28]} m={brilho('#b01818', 1)} /></group>)}
      {[-1.88, 1.9].map((x) => <Bloco key={x} p={[x, 0.42, 0]} s={[0.1, 0.12, 1.6]} m={liso('#9aa0a5', { metalness: 0.9, roughness: 0.25 })} />)}
    </group>
  );
}
function Rua({ cols, rows }) {
  const pos = (x, z) => celulaParaMundo(x, z, cols, rows), D = rows / 2;
  const arv = useMemo(() => RUA.arvores.map(([x, z]) => pos(x, z)), []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <group>
      <Piso w={cols} d={10} p={[0, 0, -D + 14.5]} m={mat('calcamento', cols / 4, 2.5, { roughness: 0.42, metalness: 0.15 })} />
      <Piso w={cols} d={9.5} p={[0, 0, -D + 4.75]} m={mat('ladrilho', cols / 4, 2.4, { color: '#777b80' })} />
      <Piso w={cols} d={3.5} p={[0, 0, -D + 21.2]} m={mat('ladrilho', cols / 4, 1, { color: '#777b80' })} />
      <Piso w={cols} d={7.1} p={[0, 0, D - 3.5]} m={mat('grama', cols / 5, 1.4, { roughness: 1 })} />
      <Capim cols={cols} rows={rows} n={1700} area={[0, 0.78, 1, 1]} />
      {[9.5, 19.5].map((z) => <Bloco key={z} p={[0, 0.03, -D + z]} s={[cols, 0.08, 0.18]} m={liso('#77736c')} />)}
      {Array.from({ length: 11 }, (_, i) => <Piso key={i} w={2} d={0.14} p={[-cols / 2 + 2 + i * 4, 0.004, -D + 14.5]} m={liso('#a8985c')} />)}
      {RUA.predios.map(([a, b], i) => <group key={i} position={[(a + b + 1) / 2 - cols / 2, 0, -D + 2.5]}><Predio i={i} larg={b - a + 1} h={[8.2, 10.8, 7, 9.4][i]} m={(x, y) => mat(i % 2 ? 'reboco' : 'tijolo', x, y, i % 2 ? { color: '#8c8276' } : {})} /></group>)}
      {RUA.postes.map(([x, z], i) => { const [a, b] = pos(x, z); return (
        <group key={i} position={[a, 0, b]}>
          <Torno p={[0, 0, 0]} perfil={[[0, 0], [0.22, 0], [0.2, 0.15], [0.1, 0.28], [0.08, 0.5], [0.055, 0.6], [0.045, 3.3], [0.09, 3.36], [0, 3.4]]} m={ferro()} />
          <Torno p={[0, 3.4, 0]} perfil={[[0, 0], [0.12, 0], [0.2, 0.4], [0, 0.4]]} m={brilho('#ffd999', 2.4)} /><Torno p={[0, 3.8, 0]} perfil={[[0.25, 0], [0.05, 0.22], [0, 0.32]]} m={ferro()} />
          <LuzViva raio={11} cor="#ffd9a0" altura={3.3} tremula={false} forca={3} />
        </group>); })}
      {RUA.carros.map(([x, z], i) => { const [a, b] = pos(x, z); return <group key={i} position={[a + 1.5, 0, b + 0.5]} rotation={[0, i ? Math.PI : 0, 0]}><Carro cor={i ? '#26343f' : '#5f1b1b'} /></group>; })}
      <Arvores itens={arv} />
      {RUA.bancos.map(([x, z], i) => { const [a, b] = pos(x, z); return <group key={i} position={[a, 0, b]}>{[-0.16, 0, 0.16].map((k) => <Bloco key={k} p={[0, 0.45, k]} s={[1.7, 0.05, 0.13]} m={MADEIRA()} />)}{[0.65, 0.85].map((k) => <Bloco key={k} p={[0, k, 0.26]} s={[1.7, 0.13, 0.05]} m={MADEIRA()} />)}{[-0.7, 0.7].map((k) => <Bloco key={k} p={[k, 0.24, 0]} s={[0.07, 0.48, 0.5]} m={ferro()} />)}</group>; })}
      {RUA.lixeiras.map(([x, z], i) => { const [a, b] = pos(x, z); return <Torno key={i} p={[a, 0, b]} perfil={[[0, 0], [0.28, 0], [0.34, 0.8], [0.37, 0.82], [0.37, 0.88], [0.1, 0.98], [0, 0.99]]} m={liso('#39443c', { metalness: 0.6, roughness: 0.45 })} />; })}
      {[[-14, 2, 1.3], [-2, 0.5, 0.9], [9, 3, 1.6], [17, -2, 1.1]].map(([x, z, r], i) => <mesh key={i} rotation={[-Math.PI / 2, 0, i]} scale={[1.5, 1, 1]} position={[x, 0.012, z]} material={liso('#202b38', { roughness: 0.03, metalness: 0.7, transparent: true, opacity: 0.65 })}><circleGeometry args={[r, 30]} /></mesh>)}
      <Particulas cols={cols} rows={rows} tipo="chuva" n={900} />
    </group>
  );
}

// ---------------- Mansão ----------------
function Muros({ casas, cols, rows, h, m, topo }) {
  const itens = useMemo(() => casas.map(([x, z]) => { const [a, b] = celulaParaMundo(x, z, cols, rows); return { p: [a, h / 2, b], s: [1, h, 1] }; }), [casas, cols, rows, h]);
  const caixa = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  return <><Copias geo={caixa} m={m} itens={itens} /><Copias geo={caixa} m={topo} itens={itens.map((k) => ({ p: [k.p[0], h + 0.06, k.p[2]], s: [1.1, 0.12, 1.1] }))} /><Copias geo={caixa} m={topo} itens={itens.map((k) => ({ p: [k.p[0], 0.15, k.p[2]], s: [1.07, 0.3, 1.07] }))} /></>;
}
const livros = new THREE.BoxGeometry(0.11, 0.36, 0.26);
function Estante({ semente }) {
  const l = useMemo(() => { const r = sorteio(semente + 3); return Array.from({ length: 56 }, (_, i) => ({ p: [-0.78 + (i % 14) * 0.12, 0.36 + Math.floor(i / 14) * 0.56, 0.06], s: [0.8 + r() * 0.2, 0.8 + r() * 0.35, 1], r: [0, 0, r() > 0.9 ? 0.15 : 0], cor: ['#5b241f', '#223a4c', '#3f4a25', '#4a2f55', '#7a5a2c', '#2f2a26'][Math.floor(r() * 6)] })); }, [semente]);
  return <group><Bloco p={[0, 1.2, -0.12]} s={[1.9, 2.4, 0.06]} m={MADEIRA_ESC()} />{[-0.93, 0.93].map((x) => <Bloco key={x} p={[x, 1.2, 0.03]} s={[0.08, 2.4, 0.42]} m={MADEIRA_ESC()} />)}{[0.1, 0.68, 1.24, 1.8, 2.38].map((y) => <Bloco key={y} p={[0, y, 0.03]} s={[1.94, 0.07, 0.44]} m={MADEIRA()} />)}<Copias geo={livros} m={liso('#ffffff')} itens={l} /></group>;
}
const Poltrona = ({ p, r = 0, cor = '#4a2226' }) => <group position={p} rotation={[0, r, 0]}><Bloco p={[0, 0.35, 0]} s={[0.8, 0.3, 0.8]} b={0.12} m={tecido(cor)} /><Bloco p={[0, 0.75, -0.34]} s={[0.8, 0.85, 0.2]} b={0.1} m={tecido(cor)} />{[-0.38, 0.38].map((x) => <Bloco key={x} p={[x, 0.5, 0]} s={[0.18, 0.4, 0.8]} b={0.08} m={tecido(cor)} />)}</group>;
const Candelabro = ({ p, luz = true }) => <group position={p}><Torno p={[0, 0, 0]} perfil={[[0, 0], [0.14, 0], [0.1, 0.04], [0.025, 0.1], [0.04, 0.2], [0.02, 0.3], [0.05, 0.36], [0, 0.37]]} m={ouro()} /><Vela p={[0, 0.36, 0]} />{[-0.18, 0.18].map((x) => <group key={x}><Bloco p={[x / 2, 0.25, 0]} s={[0.2, 0.03, 0.03]} m={ouro()} /><Vela p={[x, 0.26, 0]} /></group>)}{luz && <LuzViva raio={9} cor="#ffbb6e" altura={0.7} forca={2} />}</group>;

function Mansao({ cols, rows }) {
  const pos = (x, z, y = 0) => { const [a, b] = celulaParaMundo(x, z, cols, rows); return [a, y, b]; };
  return (
    <group>
      <Piso w={cols} d={rows} m={mat('tabuas-70-46-30', cols / 4, rows / 4, { roughness: 0.6 })} />
      <Piso w={11} d={rows} p={[0.5, 0.003, 0]} m={mat('xadrez', 2.75, rows / 4, { roughness: 0.3 })} />
      <Piso w={3.2} d={17} p={[0.5, 0.007, 4.4]} m={tecido('#541a20')} /><Piso w={2.7} d={17} p={[0.5, 0.01, 4.4]} m={tecido('#6f252a')} />
      <Sala cols={cols} rows={rows} h={4} m={(a, b) => mat('papel', a, b)} lambri={MADEIRA_ESC()} topo={MADEIRA_ESC()} porta={{ lado: 's', x: 0.5 }}
        enfeite={{ n: <>{[-14, -10].map((x) => <Janela key={x} x={x + 2} h={2} luz="#6e8fc4" forca={0.8} />)}<Quadro x={-2.2} y={2.6} w={1.3} h={1.6} cor="#3b2a30" /><Quadro x={3.2} y={2.6} w={1.3} h={1.6} cor="#2a3438" /></>, o: <>{[-9, -5, 3, 7].map((x) => <Janela key={x} x={x + 1.8} h={2} luz="#6e8fc4" forca={0.8} />)}</>, l: <>{[-9, -5].map((x) => <Janela key={x} x={x + 1.8} h={2} luz="#6e8fc4" forca={0.8} />)}</> }} />
      <Muros casas={MAN.paredes} cols={cols} rows={rows} h={2.1} m={mat('papel', 0.4, 0.8)} topo={MADEIRA_ESC()} />
      {MAN.colunas.map(([x, z], i) => <group key={i} position={pos(x, z)}><Bloco p={[0, 0.15, 0]} s={[0.8, 0.3, 0.8]} m={liso('#9c9284')} /><Torno p={[0, 0.3, 0]} perfil={[[0.32, 0], [0.34, 0.08], [0.27, 0.16], [0.25, 2], [0.22, 3.1], [0.32, 3.2], [0.36, 3.35], [0, 3.35]]} m={liso('#a89e90', { roughness: 0.5 })} /></group>)}
      {/* escadaria do salão */}
      <group position={pos(18, 3)}>{Array.from({ length: 10 }, (_, i) => <group key={i}><Bloco p={[0, 0.13 + i * 0.26, 2.2 - i * 0.48]} s={[5 - i * 0.12, 0.26, 0.5]} m={MADEIRA_ESC()} /><Bloco p={[0, 0.27 + i * 0.26, 2.2 - i * 0.48]} s={[2.4, 0.02, 0.5]} m={tecido('#6f252a')} /></group>)}{[-2.4, 2.4].map((x) => <group key={x}>{Array.from({ length: 10 }, (_, i) => <Torno key={i} p={[x * (1 - i * 0.024), 0.26 + i * 0.26, 2.2 - i * 0.48]} perfil={[[0.05, 0], [0.03, 0.15], [0.06, 0.35], [0.03, 0.6], [0.05, 0.8], [0, 0.8]]} m={MADEIRA()} seg={10} />)}<Torno p={[x, 0, 2.5]} perfil={[[0, 0], [0.16, 0], [0.12, 0.1], [0.1, 1.1], [0.15, 1.2], [0.1, 1.35], [0, 1.4]]} m={MADEIRA_ESC()} /></group>)}</group>
      {/* sala */}
      <Piso w={7} d={6} p={[pos(5, 5)[0], 0.006, pos(5, 5)[2]]} m={tecido('#2d3a37')} />
      <group position={pos(4, 4.5)}><Bloco p={[0, 0.35, 0]} s={[2.8, 0.35, 1]} b={0.14} m={tecido('#b9b0a0')} /><Bloco p={[0, 0.8, -0.42]} s={[2.8, 0.8, 0.24]} b={0.11} m={tecido('#c4bbab')} />{[-1.4, 1.4].map((x) => <Bloco key={x} p={[x, 0.52, 0]} s={[0.24, 0.5, 1]} b={0.1} m={tecido('#b9b0a0')} />)}</group>
      <group position={pos(9, 1.5)}><Bloco p={[0, 0.75, 0]} s={[2.4, 0.4, 1.5]} b={0.1} m={liso('#0d0c0c', { roughness: 0.12, metalness: 0.2 })} /><Bloco p={[0, 0.85, 0.85]} s={[2, 0.06, 0.3]} m={liso('#ece4d2', { roughness: 0.3 })} /><Bloco p={[0, 1.4, -0.45]} rot={[-0.8, 0, 0]} s={[2.4, 0.05, 1.4]} m={liso('#0d0c0c', { roughness: 0.12 })} />{[[-1, 0.5], [1, 0.5], [0, -0.5]].map(([x, z], i) => <Cil key={i} p={[x, 0.3, z]} a={[0.07, 0.05, 0.6, 12]} m={liso('#0d0c0c', { roughness: 0.2 })} />)}</group>
      {/* quarto */}
      <group position={pos(4, 18.5)}><Bloco p={[0, 0.35, 0]} s={[2.5, 0.4, 3.4]} m={MADEIRA_ESC()} /><Bloco p={[0, 0.65, 0.1]} s={[2.4, 0.34, 3.2]} b={0.12} m={tecido('#5b2028')} /><Bloco p={[0, 0.95, -1.7]} s={[2.6, 1.9, 0.14]} m={MADEIRA_ESC()} />{[-0.6, 0.6].map((x) => <Bloco key={x} p={[x, 0.88, -1.15]} s={[0.95, 0.22, 0.6]} b={0.1} m={tecido('#cfc6b4')} />)}{[[-1.2, -1.6], [1.2, -1.6], [-1.2, 1.6], [1.2, 1.6]].map(([x, z], i) => <Cil key={i} p={[x, 1.4, z]} a={[0.06, 0.08, 2.8, 12]} m={MADEIRA_ESC()} />)}</group>
      <group position={pos(9, 23)}><Bloco p={[0, 0.28, 0]} s={[0.95, 0.5, 0.65]} m={MADEIRA()} /><Cil p={[0, 0.53, 0]} rot={[0, 0, Math.PI / 2]} a={[0.32, 0.32, 0.95, 20]} m={MADEIRA_ESC()} />{[-0.3, 0.3].map((x) => <Bloco key={x} p={[x, 0.45, 0]} s={[0.07, 0.8, 0.68]} m={ferro()} />)}</group>
      {/* biblioteca */}
      {MAN.estantes.map(([x, z], i) => <group key={i} position={pos(x, z)} rotation={[0, x === 35 ? -Math.PI / 2 : 0, 0]}><Estante semente={i} /></group>)}
      <group position={pos(29.5, 6.5)}><Bloco p={[0, 0.8, 0]} s={[2, 0.09, 1.5]} m={MADEIRA()} />{[-0.75, 0.75].map((x) => <Bloco key={x} p={[x, 0.4, 0]} s={[0.35, 0.8, 1.3]} m={MADEIRA_ESC()} />)}<Bloco p={[-0.3, 0.88, 0.2]} rot={[0, 0.3, 0]} s={[0.45, 0.07, 0.32]} m={tecido('#cdbf9c')} /><Candelabro p={[0.5, 0.84, -0.3]} /></group>
      <Poltrona p={pos(27, 9)} r={2.4} /><Poltrona p={pos(32, 9)} r={-2.4} />
      {/* sala de jantar */}
      <group position={pos(30, 18.5)}><Bloco p={[0, 0.78, 0]} s={[5, 0.1, 1.8]} m={MADEIRA()} /><Bloco p={[0, 0.84, 0]} s={[4.2, 0.02, 0.7]} m={tecido('#6f252a')} />{[-2.1, 2.1].map((x) => <Torno key={x} p={[x, 0, 0]} perfil={[[0, 0], [0.4, 0], [0.35, 0.08], [0.12, 0.2], [0.18, 0.5], [0.1, 0.72], [0, 0.73]]} m={MADEIRA_ESC()} />)}{[-1.6, 0, 1.6].map((x) => [-0.6, 0.6].map((z) => <Cil key={x + '' + z} p={[x, 0.85, z]} a={[0.17, 0.12, 0.03, 24]} m={liso('#d6d0c2', { roughness: 0.25 })} />))}<Candelabro p={[0, 0.84, 0]} /></group>
      {/* lustre, candelabros */}
      <group position={pos(18, 14, 3.2)}>{[0.5, 0.9].map((r) => <mesh key={r} rotation={[Math.PI / 2, 0, 0]} position={[0, r === 0.5 ? 0.35 : 0, 0]} material={ouro()} castShadow><torusGeometry args={[r, 0.03, 8, 36]} /></mesh>)}{Array.from({ length: 10 }, (_, i) => <Vela key={i} p={[Math.cos(i * 0.628) * 0.9, 0.02, Math.sin(i * 0.628) * 0.9]} />)}<LuzViva raio={14} cor="#ffc27d" altura={0.2} forca={2.8} /></group>
      <group position={pos(1, 10)}><LuzViva raio={11} cor="#ffb36b" altura={2} forca={2} /><Torno p={[0, 0, 0]} perfil={[[0, 0], [0.25, 0], [0.04, 0.1], [0.03, 1.5], [0.1, 1.55], [0, 1.56]]} m={ouro()} /><Vela p={[0, 1.55, 0]} /></group>
      <group position={pos(1, 22)}><LuzViva raio={11} cor="#ffb36b" altura={2} forca={2} /><Torno p={[0, 0, 0]} perfil={[[0, 0], [0.25, 0], [0.04, 0.1], [0.03, 1.5], [0.1, 1.55], [0, 1.56]]} m={ouro()} /><Vela p={[0, 1.55, 0]} /></group>
      <Particulas cols={cols} rows={rows} n={300} />
    </group>
  );
}

// ---------------- Laboratório ----------------
function simbolo() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d');
  g.translate(512, 512); g.strokeStyle = '#b79bff'; g.lineCap = 'round';
  [[480, 8], [455, 3], [330, 6], [120, 4]].forEach(([r, w]) => { g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); });
  g.lineWidth = 5; for (let k = 0; k < 3; k++) { g.beginPath(); for (let i = 0; i <= 4; i++) { const a = i * Math.PI / 2 + k * Math.PI / 6; g.lineTo(Math.cos(a) * 330, Math.sin(a) * 330); } g.stroke(); }
  for (let i = 0; i < 24; i++) { g.save(); g.rotate(i * Math.PI / 12); g.translate(0, -392); g.beginPath(); g.moveTo(-14, 20); g.lineTo(0, -24); g.lineTo(14, 20); if (i % 2) g.lineTo(-14, 0); if (i % 3) { g.moveTo(0, 24); g.lineTo(0, -5); } g.stroke(); g.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function Laboratorio({ cols, rows }) {
  const pos = (x, z, y = 0) => { const [a, b] = celulaParaMundo(x, z, cols, rows); return [a, y, b]; };
  const simb = useMemo(simbolo, []);
  const aco = liso('#aeb6bc', { metalness: 0.85, roughness: 0.28 }), vidro = liso('#9fe0d0', { transparent: true, opacity: 0.24, roughness: 0.04, metalness: 0.2, depthWrite: false });
  return (
    <group>
      <Piso w={cols} d={rows} m={mat('ladrilho', cols / 4, rows / 4, { roughness: 0.28, metalness: 0.1, color: '#b9c0c6' })} />
      <Sala cols={cols} rows={rows} h={3.6} m={(a, b) => mat('metal', a, b, { metalness: 0.45, roughness: 0.5 })} topo={liso('#3b4349', { metalness: 0.6, roughness: 0.4 })} porta={{ lado: 's', x: 0.5 }} enfeite={{ o: <>{[-6, 2].map((x) => <Janela key={x} x={x + 2} luz="#8fd8ff" forca={0.7} w={2.4} />)}</>, n: <><Quadro x={-8} w={2.6} h={1.3} cor="#dfe6ea" /></> }} />
      <Muros casas={LAB.paredes} cols={cols} rows={rows} h={1.1} m={mat('metal', 1, 1, { metalness: 0.4, roughness: 0.5 })} topo={liso('#3b4349', { metalness: 0.6, roughness: 0.4 })} />
      {LAB.paredes.map(([x, z], i) => <mesh key={i} position={pos(x, z, 1.85)} material={vidro}><boxGeometry args={[1, 1.4, 0.06]} /></mesh>)}
      {LAB.bancadas.map(([x, z], i) => (
        <group key={i} position={pos(x, z)}>
          <Bloco p={[0, 0.42, 0]} s={[2.8, 0.84, 0.7]} m={liso('#59646c', { roughness: 0.5, metalness: 0.3 })} /><Bloco p={[0, 0.88, 0]} s={[3, 0.07, 0.94]} m={aco} />
          {[-0.95, 0, 0.95].map((k) => <Bloco key={k} p={[k, 0.45, 0.36]} s={[0.84, 0.7, 0.03]} m={liso('#75828b', { roughness: 0.4 })} />)}
          <Bloco p={[-0.8, 1.25, -0.15]} s={[0.85, 0.52, 0.05]} m={liso('#0c0d0f')} /><mesh position={[-0.8, 1.25, -0.12]} material={brilho('#4fb9e8', 0.9)}><planeGeometry args={[0.77, 0.44]} /></mesh><Bloco p={[-0.8, 0.95, -0.15]} s={[0.1, 0.12, 0.1]} m={aco} /><Bloco p={[-0.8, 0.93, 0.2]} s={[0.6, 0.03, 0.2]} m={liso('#1a1c1e')} />
          {[0.15, 0.45, 0.75, 1.1].map((k, j) => <group key={k} position={[k, 0.92, 0.1 * (j % 2)]}><Torno p={[0, 0, 0]} perfil={[[0, 0], [0.11, 0], [0.11, 0.04], [0.04, 0.17], [0.035, 0.28]]} m={liso('#dff', { transparent: true, opacity: 0.4, roughness: 0.03, side: THREE.DoubleSide })} /><Torno p={[0, 0.01, 0]} perfil={[[0, 0], [0.1, 0], [0.07, 0.07], [0, 0.07]]} m={brilho(['#7dff9b', '#ff7878', '#ffc45c', '#b48cff'][(j + i) % 4], 0.8)} /></group>)}
        </group>
      ))}
      {LAB.servidores.map(([x, z], i) => <group key={i} position={pos(x, z)}><Bloco p={[0, 1.2, 0]} s={[0.94, 2.4, 0.85]} m={liso('#1a1e22', { metalness: 0.6, roughness: 0.4 })} />{Array.from({ length: 10 }, (_, k) => <group key={k} position={[0, 0.25 + k * 0.22, 0.43]}><Bloco p={[0, 0, 0]} s={[0.82, 0.17, 0.02]} m={liso('#2f363c', { metalness: 0.6, roughness: 0.4 })} />{[0.2, 0.28, 0.36].map((a, j) => <mesh key={a} position={[a, 0, 0.015]} material={brilho((i + k + j) % 4 ? '#3fdc8a' : '#ffb03f', 1.6)}><planeGeometry args={[0.03, 0.03]} /></mesh>)}</group>)}</group>)}
      {LAB.tanques.map(([x, z], i) => <group key={i} position={pos(x, z)}><Cil p={[0, 0.2, 0]} a={[0.52, 0.56, 0.4, 32]} m={aco} /><Cil p={[0, 2.5, 0]} a={[0.52, 0.5, 0.35, 32]} m={aco} /><mesh position={[0, 1.36, 0]} material={liso('#58ffb4', { transparent: true, opacity: 0.22, emissive: '#1f9a68', emissiveIntensity: 0.6, depthWrite: false })}><cylinderGeometry args={[0.41, 0.41, 1.9, 32]} /></mesh><mesh position={[0, 1.36, 0]} material={vidro}><cylinderGeometry args={[0.47, 0.47, 1.95, 32, 1, true]} /></mesh><Esfera p={[0, 1.65, 0]} r={0.15} m={liso('#4c7360')} /><Esfera p={[0, 1.25, 0]} r={0.2} s={[0.8, 1.5, 0.7]} m={liso('#456a58')} />{[0, 2].includes(i) && <LuzViva raio={6} cor="#55ffb0" altura={1.4} tremula={false} forca={1.1} />}</group>)}
      {LAB.pilares.map(([x, z], i) => <group key={i} position={pos(x, z)}><Bloco p={[0, 1.8, 0]} s={[0.5, 3.6, 0.5]} m={liso('#424c53', { metalness: 0.5, roughness: 0.45 })} />{[-0.26, 0.26].map((k) => <Bloco key={k} p={[0, 1.9, k]} s={[0.08, 2.6, 0.02]} m={brilho('#9b7bff', 1.3)} />)}</group>)}
      <group position={pos(...LAB.circulo)}><mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]} raycast={() => null}><planeGeometry args={[7, 7]} /><meshBasicMaterial map={simb} transparent toneMapped={false} depthWrite={false} /></mesh><mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]} material={aco}><ringGeometry args={[3.5, 3.65, 64]} /></mesh><LuzViva raio={9} cor="#9b7bff" altura={0.8} forca={2} /></group>
      {[[8, 4], [26, 5], [8, 18], [27, 18]].map(([x, z], i) => <group key={i} position={pos(x, z)}><Bloco p={[0, 3.45, 0]} s={[2.2, 0.08, 0.4]} m={liso('#d8dee2')} /><Bloco p={[0, 3.4, 0]} s={[2, 0.04, 0.3]} m={brilho('#dff3ff', 1.6)} /><LuzViva raio={13} cor="#d8efff" altura={3.2} tremula={false} forca={1.8} /></group>)}
      <Particulas cols={cols} rows={rows} n={140} />
    </group>
  );
}

const COMP = { taverna: Taverna, floresta: Floresta, rua: Rua, mansao: Mansao, laboratorio: Laboratorio };
export function CenarioPronto({ preset, cols, rows }) {
  const C = COMP[preset];
  return C ? <><Relogio /><C cols={cols} rows={rows} /></> : null;
}
