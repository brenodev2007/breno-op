import { Component, Suspense, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html, useGLTF, useTexture, useAnimations } from '@react-three/drei';
import * as THREE from 'three';
import { clone as clonarComEsqueleto } from 'three/examples/jsm/utils/SkeletonUtils.js';

// Converte célula do grid → posição no mundo (centro da célula)
export const celulaParaMundo = (x, z, cols, rows) => [x - cols / 2 + 0.5, z - rows / 2 + 0.5];

const PELES = ['#f1c9a5', '#d9a77c', '#b07a52', '#7b4f32', '#4f3222'];
const ALTURA_BASE = 1.3; // altura de uma pessoa, em casas
export const GRAVIDADE_PADRAO = 9.8; // casas/s² (≈ Terra, já que 1 casa ≈ 1,5 m)
const ALTURA_QUEDA = 3;   // de onde um boneco novo cai, em casas
const QUIQUE = 0.32;      // quanto da velocidade volta no quique
const escurecer = (hex, f) => { const c = new THREE.Color(hex); c.multiplyScalar(f); return '#' + c.getHexString(); };

// Se a imagem/modelo do token falhar, volta para o boneco padrão
class Reserva extends Component {
  constructor(p) { super(p); this.state = { erro: false }; }
  static getDerivedStateFromError() { return { erro: true }; }
  componentDidUpdate(prev) { if (prev.chave !== this.props.chave && this.state.erro) this.setState({ erro: false }); }
  render() { return this.state.erro ? this.props.reserva : this.props.children; }
}

// Miniatura no tabuleiro: anda, vira, pode ser arrastada, cai a 0 PV e pode carregar luz.
// Aparência: boneco humano (padrão), imagem recortada em pé (token) ou modelo 3D (.glb).
export default function Boneco({ token, cols, rows, selecionado, meu, podeMover, arrasto, agiu, onSelecionar, onArrastar, onMenu, gravidade = GRAVIDADE_PADRAO, cairAoEntrar = false }) {
  const raiz = useRef();
  const mov = useRef({ andando: false, fase: 0 }); // lido pelas aparências para animar
  const [alvoX, alvoZ] = celulaParaMundo(token.x, token.z, cols, rows);
  const inicial = useRef(null);
  if (!inicial.current) inicial.current = [alvoX, alvoZ, cairAoEntrar && gravidade > 0 ? ALTURA_QUEDA : 0];
  const olhar0 = useRef(token.olhar || 0); // só a rotação inicial; depois o useFrame cuida do giro
  const vy = useRef(0); // velocidade vertical (queda)
  const escala = token.altura || 1;
  const caido = token.pvMax > 0 && token.pv <= 0;

  useFrame((_, dt) => {
    const r = raiz.current; if (!r) return;
    dt = Math.min(dt, 0.05); // aba em segundo plano não faz o boneco atravessar o chão
    if (arrasto) { // segue o cursor erguido; ao soltar, cai com a gravidade da mesa
      r.position.x = arrasto.x; r.position.z = arrasto.z;
      r.position.y += ((gravidade > 0 ? 0.7 : 0.18) - r.position.y) * Math.min(1, dt * 14);
      vy.current = 0;
      mov.current.andando = false;
      return;
    }
    if (gravidade > 0) {
      // queda livre + quique amortecido
      if (r.position.y > 0 || vy.current !== 0) {
        vy.current -= gravidade * dt;
        r.position.y += vy.current * dt;
        if (r.position.y <= 0) {
          r.position.y = 0;
          vy.current = vy.current < -0.9 ? -vy.current * QUIQUE : 0;
        }
      }
    } else r.position.y += (0 - r.position.y) * Math.min(1, dt * 14);
    const dx = alvoX - r.position.x, dz = alvoZ - r.position.z;
    const dist = Math.hypot(dx, dz);
    const andando = dist > 0.02 && !caido;
    if (andando) {
      const passo = Math.min(dist, dt * 2.6);
      r.position.x += (dx / dist) * passo;
      r.position.z += (dz / dist) * passo;
      let diff = Math.atan2(dx, dz) - r.rotation.y;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      r.rotation.y += diff * Math.min(1, dt * 12);
      mov.current.fase += dt * 11;
    } else {
      r.position.x = alvoX; r.position.z = alvoZ; mov.current.fase *= 0.85;
      // parado: vira com calma para onde o boneco deve olhar (pelo caminho mais curto)
      let diff = (token.olhar || 0) - r.rotation.y;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      if (Math.abs(diff) > 0.001) r.rotation.y += diff * Math.min(1, dt * 9);
    }
    mov.current.andando = andando;
  });

  const baixar = (e) => {
    e.stopPropagation();
    onSelecionar(token.id);
    if (e.button === 0 && podeMover && onArrastar) onArrastar(token.id, e); // botão direito só seleciona
  };
  const padrao = <CorpoHumano token={token} mov={mov} selecionado={selecionado} caido={caido} />;

  return (
    <group ref={raiz} position={[inicial.current[0], inicial.current[2], inicial.current[1]]} rotation={[0, olhar0.current, 0]}
      onPointerDown={baixar}
      onContextMenu={(e) => { e.stopPropagation(); if (e.nativeEvent) e.nativeEvent.preventDefault(); if (onMenu && !(e.delta > 6)) onMenu(token.id); }}
      onClick={(e) => e.stopPropagation()}
      onPointerOver={(e) => { e.stopPropagation(); document.body.style.cursor = podeMover ? 'grab' : 'help'; }}
      onPointerOut={() => { document.body.style.cursor = ''; }}>
      <group scale={escala}>
        {token.modelo ? (
          <Reserva chave={token.modelo} reserva={padrao}><Suspense fallback={padrao}><CorpoModelo url={token.modelo} mov={mov} caido={caido} selecionado={selecionado} /></Suspense></Reserva>
        ) : token.imagem ? (
          <Reserva chave={token.imagem} reserva={padrao}><Suspense fallback={padrao}><CorpoImagem url={token.imagem} mov={mov} caido={caido} selecionado={selecionado} /></Suspense></Reserva>
        ) : padrao}
      </group>

      {/* luz carregada (tocha, lanterna) */}
      {token.luz > 0 && <LuzViva raio={token.luz} cor={token.luzCor || '#ffb35c'} altura={1.1 * escala} tremula={(token.luzCor || '#ffb35c') === '#ffb35c'} />}

      {selecionado && (
        <mesh position={[0, (ALTURA_BASE + 0.28) * escala, 0]} rotation={[Math.PI, 0, 0]}>
          <coneGeometry args={[0.08, 0.16, 4]} />
          <meshBasicMaterial color="#d9b46a" />
        </mesh>
      )}

      <Html position={[0, caido ? 0.5 : (ALTURA_BASE + 0.15) * escala, 0]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
        <div className={'g-rotulo' + (meu ? ' meu' : '') + (token.tipo === 'npc' ? ' npc' : '') + (caido ? ' caido' : '') + (agiu ? ' agiu' : '')}>
          <span>{token.nome}{agiu ? ' · agiu' : ''}</span>
          {token.pvMax > 0 && <i><b style={{ width: Math.max(0, Math.min(100, (token.pv / token.pvMax) * 100)) + '%' }} /></i>}
        </div>
      </Html>
    </group>
  );
}

// Luz pontual que pode tremular como fogo
export function LuzViva({ raio = 4, cor = '#ffb35c', altura = 1, tremula = true, forca = 1 }) {
  const luz = useRef();
  const semente = useMemo(() => Math.random() * 100, []);
  useFrame((st) => {
    if (!luz.current || !tremula) return;
    const t = st.clock.elapsedTime * 9 + semente;
    luz.current.intensity = forca * 6 * (0.88 + Math.sin(t) * 0.05 + Math.sin(t * 2.3) * 0.04 + Math.random() * 0.03);
  });
  return <pointLight ref={luz} position={[0, altura, 0]} color={cor} intensity={forca * 6} distance={raio * 1.6} decay={1.6} />;
}

// ---------- Aparência 1: boneco humano procedural ----------
function CorpoHumano({ token, mov, selecionado, caido }) {
  const corpo = useRef();
  const pernaE = useRef(), pernaD = useRef(), bracoE = useRef(), bracoD = useRef();
  const largura = token.porte || 1;
  const cores = useMemo(() => ({
    roupa: token.cor || '#8a3b2e',
    calca: escurecer(token.cor || '#8a3b2e', 0.45),
    pele: PELES[(token.pele ?? 1) % PELES.length],
    cabelo: token.cabelo || '#2b2118'
  }), [token.cor, token.pele, token.cabelo]);

  useFrame((st, dt) => {
    const { andando, fase } = mov.current;
    const s = Math.sin(fase) * (andando ? 0.7 : 0);
    if (pernaE.current) pernaE.current.rotation.x = s;
    if (pernaD.current) pernaD.current.rotation.x = -s;
    if (bracoE.current) bracoE.current.rotation.x = -s * 0.8;
    if (bracoD.current) bracoD.current.rotation.x = s * 0.8;
    if (corpo.current) {
      corpo.current.position.y = andando ? Math.abs(Math.sin(fase)) * 0.03 : Math.sin(st.clock.elapsedTime * 1.6 + token.x) * 0.006;
      const alvo = caido ? -Math.PI / 2 : 0;
      corpo.current.rotation.x += (alvo - corpo.current.rotation.x) * Math.min(1, dt * 5);
    }
  });

  const mat = (cor) => <meshStandardMaterial color={cor} roughness={0.75} emissive={selecionado ? '#d9b46a' : '#000'} emissiveIntensity={selecionado ? 0.18 : 0} />;
  return (
    <group ref={corpo} scale={[largura, 1, largura]}>
      <group ref={pernaE} position={[-0.075, 0.52, 0]}>
        <mesh castShadow position={[0, -0.24, 0]}><capsuleGeometry args={[0.062, 0.36, 4, 10]} />{mat(cores.calca)}</mesh>
        <mesh castShadow position={[0, -0.5, 0.04]}><boxGeometry args={[0.1, 0.06, 0.18]} />{mat('#1f1a16')}</mesh>
      </group>
      <group ref={pernaD} position={[0.075, 0.52, 0]}>
        <mesh castShadow position={[0, -0.24, 0]}><capsuleGeometry args={[0.062, 0.36, 4, 10]} />{mat(cores.calca)}</mesh>
        <mesh castShadow position={[0, -0.5, 0.04]}><boxGeometry args={[0.1, 0.06, 0.18]} />{mat('#1f1a16')}</mesh>
      </group>
      <mesh castShadow position={[0, 0.77, 0]} scale={[1, 1, 0.72]}><capsuleGeometry args={[0.145, 0.3, 4, 14]} />{mat(cores.roupa)}</mesh>
      <mesh position={[0, 0.58, 0]} scale={[1, 1, 0.75]}><cylinderGeometry args={[0.15, 0.15, 0.05, 14]} />{mat('#2a211a')}</mesh>
      <group ref={bracoE} position={[-0.205, 0.94, 0]} rotation={[0, 0, 0.08]}>
        <mesh castShadow position={[0, -0.2, 0]}><capsuleGeometry args={[0.048, 0.32, 4, 10]} />{mat(cores.roupa)}</mesh>
        <mesh castShadow position={[0, -0.41, 0]}><sphereGeometry args={[0.05, 10, 10]} />{mat(cores.pele)}</mesh>
      </group>
      <group ref={bracoD} position={[0.205, 0.94, 0]} rotation={[0, 0, -0.08]}>
        <mesh castShadow position={[0, -0.2, 0]}><capsuleGeometry args={[0.048, 0.32, 4, 10]} />{mat(cores.roupa)}</mesh>
        <mesh castShadow position={[0, -0.41, 0]}><sphereGeometry args={[0.05, 10, 10]} />{mat(cores.pele)}</mesh>
      </group>
      <mesh position={[0, 1.04, 0]}><cylinderGeometry args={[0.045, 0.05, 0.08, 10]} />{mat(cores.pele)}</mesh>
      <mesh castShadow position={[0, 1.16, 0]}><sphereGeometry args={[0.12, 18, 16]} />{mat(cores.pele)}</mesh>
      <mesh position={[0, 1.2, -0.015]} scale={[1.04, 0.85, 1.06]}><sphereGeometry args={[0.12, 16, 12, 0, Math.PI * 2, 0, Math.PI / 1.9]} />{mat(cores.cabelo)}</mesh>
      <mesh position={[-0.042, 1.17, 0.108]}><sphereGeometry args={[0.016, 8, 8]} /><meshBasicMaterial color="#111" /></mesh>
      <mesh position={[0.042, 1.17, 0.108]}><sphereGeometry args={[0.016, 8, 8]} /><meshBasicMaterial color="#111" /></mesh>
    </group>
  );
}

// ---------- Aparência 2: imagem do token em pé (miniatura de papel), sempre virada para a câmera ----------
function CorpoImagem({ url, mov, caido, selecionado }) {
  const tex = useTexture(url);
  const placa = useRef();
  const grupo = useRef();
  const { largura, altura } = useMemo(() => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const img = tex.image || { width: 1, height: 1 };
    const prop = (img.width || 1) / (img.height || 1);
    const h = ALTURA_BASE * 0.98;
    return { largura: Math.min(1.4, h * prop), altura: h };
  }, [tex]);
  // sombra com o recorte da figura (não um retângulo)
  const profundidade = useMemo(() => new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.5 }), [tex]);
  const aux = useMemo(() => ({ v: new THREE.Vector3(), q: new THREE.Quaternion(), e: new THREE.Euler() }), []);

  useFrame((st, dt) => {
    const g = grupo.current; if (!g) return;
    // vira a figura para a câmera, compensando a rotação do boneco
    g.getWorldPosition(aux.v);
    const yawPai = g.parent ? aux.e.setFromQuaternion(g.parent.getWorldQuaternion(aux.q), 'YXZ').y : 0;
    g.rotation.y = Math.atan2(st.camera.position.x - aux.v.x, st.camera.position.z - aux.v.z) - yawPai;
    const { andando, fase } = mov.current;
    if (placa.current) {
      placa.current.position.y = altura / 2 + (andando ? Math.abs(Math.sin(fase)) * 0.05 : 0);
      placa.current.rotation.z = andando ? Math.sin(fase) * 0.06 : 0;
    }
    const alvo = caido ? -Math.PI / 2 : 0;
    g.rotation.x += (alvo - g.rotation.x) * Math.min(1, dt * 5);
  });

  return (
    <group ref={grupo}>
      <mesh ref={placa} castShadow customDepthMaterial={profundidade} position={[0, altura / 2, 0]}>
        <planeGeometry args={[largura, altura]} />
        <meshStandardMaterial map={tex} alphaTest={0.5} transparent side={THREE.DoubleSide} roughness={0.8}
          emissive={selecionado ? '#d9b46a' : '#000'} emissiveIntensity={selecionado ? 0.15 : 0} />
      </mesh>
      {/* pezinho discreto para a figura ficar em pé (não é base redonda) */}
      <mesh position={[0, 0.015, 0]} castShadow><boxGeometry args={[largura * 0.5, 0.03, 0.12]} /><meshStandardMaterial color="#1d1a16" roughness={0.9} /></mesh>
    </group>
  );
}

// ---------- Aparência 3: modelo 3D (.glb) do personagem ----------
function CorpoModelo({ url, mov, caido, selecionado }) {
  const gltf = useGLTF(url);
  const grupo = useRef();
  const { cena, escala, base } = useMemo(() => {
    const c = clonarComEsqueleto(gltf.scene);
    c.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; if (o.material) o.material = o.material.clone(); } });
    const caixa = new THREE.Box3().setFromObject(c);
    const tam = caixa.getSize(new THREE.Vector3());
    const e = ALTURA_BASE / (tam.y || 1);
    return { cena: c, escala: e, base: caixa.min.y };
  }, [gltf.scene]);
  const { actions, names } = useAnimations(gltf.animations, grupo);
  const parado = names.find((n) => /idle|parad|stand|breath/i.test(n)) || names[0];
  const andar = names.find((n) => /walk|andar|run|corr/i.test(n));
  const atual = useRef(null);

  useEffect(() => {
    cena.traverse((o) => { if (o.isMesh && o.material && 'emissive' in o.material) { o.material.emissive = new THREE.Color(selecionado ? '#d9b46a' : '#000'); o.material.emissiveIntensity = selecionado ? 0.15 : 0; } });
  }, [selecionado, cena]);

  useFrame((_, dt) => {
    const { andando, fase } = mov.current;
    const quer = andando && andar ? andar : parado;
    if (quer && atual.current !== quer && actions[quer]) {
      if (atual.current && actions[atual.current]) actions[atual.current].fadeOut(0.2);
      actions[quer].reset().fadeIn(0.2).play();
      atual.current = quer;
    }
    const g = grupo.current; if (!g) return;
    if (!andar) g.position.y = andando ? Math.abs(Math.sin(fase)) * 0.04 : 0; // sem animação de andar: só balança
    const alvo = caido ? -Math.PI / 2 : 0;
    g.rotation.x += (alvo - g.rotation.x) * Math.min(1, dt * 5);
  });

  return (
    <group ref={grupo}>
      <primitive object={cena} scale={escala} position={[0, -base * escala, 0]} />
    </group>
  );
}
