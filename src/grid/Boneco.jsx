import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';

// Converte célula do grid → posição no mundo (centro da célula)
export const celulaParaMundo = (x, z, cols, rows) => [x - cols / 2 + 0.5, z - rows / 2 + 0.5];

const PELES = ['#f1c9a5', '#d9a77c', '#b07a52', '#7b4f32', '#4f3222'];
const escurecer = (hex, f) => { const c = new THREE.Color(hex); c.multiplyScalar(f); return '#' + c.getHexString(); };

// Miniatura humana procedural: anda, vira para onde vai, respira parada e cai quando chega a 0 PV.
export default function Boneco({ token, cols, rows, selecionado, meu, podeMover, onSelecionar }) {
  const raiz = useRef();
  const corpo = useRef();
  const pernaE = useRef(), pernaD = useRef(), bracoE = useRef(), bracoD = useRef();
  const fase = useRef(0);
  const [alvoX, alvoZ] = celulaParaMundo(token.x, token.z, cols, rows);
  const inicial = useRef(null);
  if (!inicial.current) inicial.current = [alvoX, alvoZ];

  const escala = token.altura || 1;
  const largura = token.porte || 1;
  const caido = token.pvMax > 0 && token.pv <= 0;

  const cores = useMemo(() => ({
    roupa: token.cor || '#8a3b2e',
    calca: escurecer(token.cor || '#8a3b2e', 0.45),
    pele: PELES[(token.pele ?? 1) % PELES.length],
    cabelo: token.cabelo || '#2b2118'
  }), [token.cor, token.pele, token.cabelo]);

  const brilho = selecionado ? 0.18 : 0;

  useFrame((estado, dt) => {
    const r = raiz.current; if (!r) return;
    const dx = alvoX - r.position.x, dz = alvoZ - r.position.z;
    const dist = Math.hypot(dx, dz);
    const andando = dist > 0.02 && !caido;
    if (andando) {
      const passo = Math.min(dist, dt * 2.6);
      r.position.x += (dx / dist) * passo;
      r.position.z += (dz / dist) * passo;
      const alvoRot = Math.atan2(dx, dz);
      let diff = alvoRot - r.rotation.y;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      r.rotation.y += diff * Math.min(1, dt * 12);
      fase.current += dt * 11;
    } else {
      r.position.x = alvoX; r.position.z = alvoZ;
      fase.current *= 0.85; // volta à postura
    }
    const s = Math.sin(fase.current) * (andando ? 0.7 : 0);
    if (pernaE.current) pernaE.current.rotation.x = s;
    if (pernaD.current) pernaD.current.rotation.x = -s;
    if (bracoE.current) bracoE.current.rotation.x = -s * 0.8;
    if (bracoD.current) bracoD.current.rotation.x = s * 0.8;
    // respiração / balanço do passo
    if (corpo.current) {
      const t = estado.clock.elapsedTime;
      corpo.current.position.y = andando ? Math.abs(Math.sin(fase.current)) * 0.03 : Math.sin(t * 1.6 + token.x) * 0.006;
      // cair ao chegar a 0 PV
      const alvoQueda = caido ? -Math.PI / 2 : 0;
      corpo.current.rotation.x += (alvoQueda - corpo.current.rotation.x) * Math.min(1, dt * 5);
    }
  });

  const clicar = (e) => { e.stopPropagation(); onSelecionar(token.id); };
  const mat = (cor, extra = {}) => <meshStandardMaterial color={cor} roughness={0.75} emissive={selecionado ? '#d9b46a' : '#000'} emissiveIntensity={brilho} {...extra} />;

  return (
    <group ref={raiz} position={[inicial.current[0], 0, inicial.current[1]]} rotation={[0, token.olhar || 0, 0]}
      onClick={clicar} onPointerOver={(e) => { e.stopPropagation(); document.body.style.cursor = podeMover ? 'pointer' : 'help'; }} onPointerOut={() => { document.body.style.cursor = ''; }}>
      <group ref={corpo} scale={[escala * largura, escala, escala * largura]}>
        {/* pernas (pivô no quadril) */}
        <group ref={pernaE} position={[-0.075, 0.52, 0]}>
          <mesh castShadow position={[0, -0.24, 0]}><capsuleGeometry args={[0.062, 0.36, 4, 10]} />{mat(cores.calca)}</mesh>
          <mesh castShadow position={[0, -0.5, 0.04]}><boxGeometry args={[0.1, 0.06, 0.18]} />{mat('#1f1a16')}</mesh>
        </group>
        <group ref={pernaD} position={[0.075, 0.52, 0]}>
          <mesh castShadow position={[0, -0.24, 0]}><capsuleGeometry args={[0.062, 0.36, 4, 10]} />{mat(cores.calca)}</mesh>
          <mesh castShadow position={[0, -0.5, 0.04]}><boxGeometry args={[0.1, 0.06, 0.18]} />{mat('#1f1a16')}</mesh>
        </group>
        {/* tronco */}
        <mesh castShadow position={[0, 0.77, 0]} scale={[1, 1, 0.72]}><capsuleGeometry args={[0.145, 0.3, 4, 14]} />{mat(cores.roupa)}</mesh>
        {/* cinto */}
        <mesh position={[0, 0.58, 0]} scale={[1, 1, 0.75]}><cylinderGeometry args={[0.15, 0.15, 0.05, 14]} />{mat('#2a211a')}</mesh>
        {/* braços (pivô no ombro) */}
        <group ref={bracoE} position={[-0.205, 0.94, 0]} rotation={[0, 0, 0.08]}>
          <mesh castShadow position={[0, -0.2, 0]}><capsuleGeometry args={[0.048, 0.32, 4, 10]} />{mat(cores.roupa)}</mesh>
          <mesh castShadow position={[0, -0.41, 0]}><sphereGeometry args={[0.05, 10, 10]} />{mat(cores.pele)}</mesh>
        </group>
        <group ref={bracoD} position={[0.205, 0.94, 0]} rotation={[0, 0, -0.08]}>
          <mesh castShadow position={[0, -0.2, 0]}><capsuleGeometry args={[0.048, 0.32, 4, 10]} />{mat(cores.roupa)}</mesh>
          <mesh castShadow position={[0, -0.41, 0]}><sphereGeometry args={[0.05, 10, 10]} />{mat(cores.pele)}</mesh>
        </group>
        {/* pescoço e cabeça */}
        <mesh position={[0, 1.04, 0]}><cylinderGeometry args={[0.045, 0.05, 0.08, 10]} />{mat(cores.pele)}</mesh>
        <mesh castShadow position={[0, 1.16, 0]}><sphereGeometry args={[0.12, 18, 16]} />{mat(cores.pele)}</mesh>
        {/* cabelo */}
        <mesh position={[0, 1.2, -0.015]} scale={[1.04, 0.85, 1.06]}><sphereGeometry args={[0.12, 16, 12, 0, Math.PI * 2, 0, Math.PI / 1.9]} />{mat(cores.cabelo)}</mesh>
        {/* olhos: mostram para onde o boneco olha */}
        <mesh position={[-0.042, 1.17, 0.108]}><sphereGeometry args={[0.016, 8, 8]} /><meshBasicMaterial color="#111" /></mesh>
        <mesh position={[0.042, 1.17, 0.108]}><sphereGeometry args={[0.016, 8, 8]} /><meshBasicMaterial color="#111" /></mesh>
      </group>

      {/* marcador de seleção flutuando acima da cabeça */}
      {selecionado && (
        <mesh position={[0, 1.55 * escala, 0]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.08, 0.16, 4]} />
          <meshBasicMaterial color="#d9b46a" />
        </mesh>
      )}

      {/* nome e PV */}
      <Html position={[0, (caido ? 0.5 : 1.45 * escala), 0]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
        <div className={'g-rotulo' + (meu ? ' meu' : '') + (token.tipo === 'npc' ? ' npc' : '') + (caido ? ' caido' : '')}>
          <span>{token.nome}</span>
          {token.pvMax > 0 && <i><b style={{ width: Math.max(0, Math.min(100, (token.pv / token.pvMax) * 100)) + '%' }} /></i>}
        </div>
      </Html>
    </group>
  );
}
