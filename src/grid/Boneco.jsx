import { emitirPasso } from './Rastros.jsx';
import { Component, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Html, useGLTF, useTexture, useAnimations } from '@react-three/drei';
import * as THREE from 'three';
import { clone as clonarComEsqueleto } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { caminho } from './mapas.js';
import { acesa } from './lanterna.js';
import { poseDeitada } from './relevo.js';
import { useArquivo } from './arquivoLocal.js';
import { RITMO } from './vento.js';
import { LuzMovel } from './LuzesMao.jsx';
import { ChamaTocha, CorpoTocha } from './ChamaTocha.jsx';

// Converte célula do grid → posição no mundo (centro da célula)
export const celulaParaMundo = (x, z, cols, rows) => [x - cols / 2 + 0.5, z - rows / 2 + 0.5];
// onde cada boneco está agora (já animado): quem carrega algo na mão segue o corpo, não a casa
export const ONDE = new Map();

const PELES = ['#f1c9a5', '#d9a77c', '#b07a52', '#7b4f32', '#4f3222'];
const ALTURA_BASE = 1.3; // altura de uma pessoa, em casas
export const GRAVIDADE_PADRAO = 6.5; // casas/s² (9,8 m/s² ÷ 1,5 m por casa = Terra)
const ALTURA_QUEDA = 3;   // de onde um boneco novo cai, em casas
const QUIQUE = 0.28;      // quanto da velocidade volta no quique
const VEL_MAX = 14;       // velocidade máxima de queda (resistência do ar), casas/s
const escurecer = (hex, f) => { const c = new THREE.Color(hex); c.multiplyScalar(f); return '#' + c.getHexString(); };

// Deita o boneco acompanhando a inclinação do terreno e o ergue até nada ficar enterrado.
// Na água, o corpo boia na superfície. O meio do corpo fica no centro da casa.
function deitarNoChao(raiz, inc, dei, f, chao, alt, grossura) {
  if (!f) { if (dei.rotation.x) { dei.rotation.x = 0; dei.position.z = 0; inc.rotation.set(0, 0, 0); inc.position.y = 0; } return; }
  const L = alt / 2, { a, b, base } = poseDeitada(raiz.position.x, raiz.position.z, raiz.rotation.y, chao.sup || chao, alt);
  dei.rotation.x = (-Math.PI / 2) * f; dei.position.z = L * f;
  inc.rotation.set(Math.atan(a) * f, 0, Math.atan(b) * f);
  inc.position.y = (base - raiz.position.y + grossura) * f;
}

// Se a imagem/modelo do token falhar, volta para o boneco padrão
class Reserva extends Component {
  constructor(p) { super(p); this.state = { erro: false }; }
  static getDerivedStateFromError() { return { erro: true }; }
  componentDidUpdate(prev) { if (prev.chave !== this.props.chave && this.state.erro) this.setState({ erro: false }); }
  render() { return this.state.erro ? this.props.reserva : this.props.children; }
}

// Miniatura no tabuleiro: anda, vira, pode ser arrastada, cai a 0 PV e pode carregar luz.
// Aparência: boneco humano (padrão), imagem recortada em pé (token) ou modelo 3D (.glb).
export default function Boneco({ token, cols, rows, selecionado, meu, podeMover, arrasto, agiu, onSelecionar, onArrastar, gravidade = GRAVIDADE_PADRAO, cairAoEntrar = false, mapa, posRef, chao = () => 0, verNome = false }) {
  const raiz = useRef();
  useEffect(() => () => { ONDE.delete(token.id); }, [token.id]);
  const mov = useRef({ andando: false, fase: 0 }); // lido pelas aparências para animar
  const [alvoX, alvoZ] = celulaParaMundo(token.x, token.z, cols, rows);
  const inicial = useRef(null);
  if (!inicial.current) inicial.current = [alvoX, alvoZ, chao(alvoX, alvoZ) + (cairAoEntrar && gravidade > 0 ? ALTURA_QUEDA : 0)];
  const pisoAntes = useRef(null);
  const olhar0 = useRef(token.olhar || 0); // só a rotação inicial; depois o useFrame cuida do giro
  // contorna paredes e móveis em vez de atravessar
  const rota = useRef([]);
  const casa = useRef({ x: token.x, z: token.z });
  useEffect(() => {
    const c = casa.current; if (c.x === token.x && c.z === token.z) return;
    // objeto de cenário não anda: é levado em linha reta (sem procurar caminho)
    rota.current = arrastou.current || token.tipo === 'objeto' ? [] : (caminho(mapa, c, token) || []).slice(0, -1);
    leva.current = null;
    arrastou.current = false;
    casa.current = { x: token.x, z: token.z };
  }, [token.x, token.z]); // eslint-disable-line react-hooks/exhaustive-deps
  const arrastou = useRef(false);
  const leva = useRef(null); // objeto sendo levado: de onde saiu, há quanto tempo e quanto vai demorar
  const vel = useRef(0);
  const andou = useRef(0), pe = useRef(1); // distância desde a última pisada / qual pé // velocidade de caminhada (acelera/desacelera)
  const vy = useRef(0); // velocidade vertical (queda)
  const impacto = useRef(0), mola = useRef();
  const inclina = useRef(), deita = useRef(), tombo = useRef(null); // deitado: 0 = em pé, 1 = no chão
  const peito = useRef(), folego = useRef(Math.random() * 6.28);
  const escala = token.altura || 1;
  const caido = !!token.deitado || (token.pvMax > 0 && token.pv <= 0); // deitado à mão (cena de morrendo) ou sem PV

  useFrame((_, dt) => {
    const r = raiz.current; if (!r) return;
    dt = Math.min(dt, 0.05); // aba em segundo plano não faz o boneco atravessar o chão
    if (tombo.current === null) tombo.current = caido ? 1 : 0;
    const quer = caido && !arrasto ? 1 : 0; tombo.current += (quer - tombo.current) * Math.min(1, dt * 6); if (Math.abs(quer - tombo.current) < 0.002) tombo.current = quer;
    if (deita.current) deitarNoChao(r, inclina.current, deita.current, tombo.current, chao, (mov.current.alt || ALTURA_BASE) * escala, (mov.current.grossura || 0.17) * escala);
    const piso = chao(r.position.x, r.position.z);
    // andando, o pé acompanha a subida e a descida do terreno
    if (pisoAntes.current !== null && vy.current === 0 && !arrasto && Math.abs(r.position.y - pisoAntes.current) < 0.05) r.position.y = piso;
    pisoAntes.current = piso;
    if (arrasto) { // segue o cursor erguido; ao soltar, cai com a gravidade da mesa
      r.position.x = arrasto.x; r.position.z = arrasto.z; arrastou.current = true; rota.current = [];
      r.position.y += (chao(arrasto.x, arrasto.z) + (gravidade > 0 ? 0.7 : 0.18) - r.position.y) * Math.min(1, dt * 14);
      vy.current = 0;
      mov.current.andando = false;
      return;
    }
    if (gravidade > 0) {
      // queda livre + quique amortecido
      if (r.position.y > piso + 0.001 || vy.current !== 0) {
        vy.current = Math.max(-VEL_MAX, vy.current - gravidade * dt);
        r.position.y += vy.current * dt;
        if (r.position.y <= piso) {
          r.position.y = piso;
          impacto.current = Math.max(impacto.current, Math.min(0.22, -vy.current * 0.025)); // achata no pouso
          vy.current = vy.current < -1.2 ? -vy.current * QUIQUE : 0;
        }
      } else if (r.position.y < piso) r.position.y = piso;
    } else r.position.y += (piso - r.position.y) * Math.min(1, dt * 14);
    // mola do pouso: achata e volta, sem mudar o volume
    if (mola.current) {
      impacto.current *= Math.max(0, 1 - dt * 9);
      const s = impacto.current * Math.cos(performance.now() / 45);
      mola.current.scale.set(1 + s * 0.5, 1 - s, 1 + s * 0.5);
    }
    // respiração: o corpo enche e esvazia a partir dos pés. Ferido ou andando respira mais rápido; caído, devagar e fundo
    if (peito.current && token.tipo !== 'objeto') { const ferido = token.pvMax > 0 && token.pv > 0 ? 1 - token.pv / token.pvMax : 0, morto = token.pvMax > 0 && token.pv <= 0; folego.current += dt * (morto ? 0.7 : caido ? 1.1 : 1.65 + ferido * 1.7 + (mov.current.andando ? 1.6 : 0)) * RITMO.respira; const s = Math.sin(folego.current), q = s * 0.5 + Math.sin(folego.current - 0.9) * 0.5, f = morto ? 0.4 : 1 + ferido * 0.6; mov.current.sopro = q * f; peito.current.scale.set(1 + q * 0.011 * f, 1 + q * 0.013 * f, 1 + q * 0.018 * f); peito.current.rotation.z = mov.current.andando || caido ? 0 : Math.sin(folego.current * 0.31) * 0.012; }
    if (posRef) posRef.current = r.position;
    ONDE.set(token.id, r);
    let ax = alvoX, az = alvoZ;
    if (rota.current.length) {
      [ax, az] = celulaParaMundo(rota.current[0].x, rota.current[0].z, cols, rows);
      if (Math.hypot(ax - r.position.x, az - r.position.z) < 0.08) { rota.current.shift(); if (rota.current.length) [ax, az] = celulaParaMundo(rota.current[0].x, rota.current[0].z, cols, rows); else { ax = alvoX; az = alvoZ; } }
    }
    const dx = ax - r.position.x, dz = az - r.position.z;
    const dist = Math.hypot(dx, dz);
    if (token.tipo === 'objeto') { // elemento 3D: alguém o ergue, leva reto sem girar e pousa (com um baque leve)
      if (dist > 0.02) {
        if (!leva.current) leva.current = { x0: r.position.x, z0: r.position.z, y0: r.position.y, t: 0, dur: 0.3 + Math.min(0.9, dist * 0.09) };
        const L = leva.current; L.t = Math.min(1, L.t + dt / L.dur);
        const k = L.t < 0.5 ? 2 * L.t * L.t : 1 - Math.pow(-2 * L.t + 2, 2) / 2; // sai devagar, acelera e freia
        r.position.x = L.x0 + (alvoX - L.x0) * k; r.position.z = L.z0 + (alvoZ - L.z0) * k;
        const arco = Math.min(0.5, 0.15 + Math.hypot(alvoX - L.x0, alvoZ - L.z0) * 0.04);
        r.position.y = L.y0 + (chao(r.position.x, r.position.z) - L.y0) * k + arco * Math.sin(Math.PI * k);
        vy.current = 0;
        if (L.t >= 1) { r.position.x = alvoX; r.position.z = alvoZ; leva.current = null; impacto.current = Math.max(impacto.current, 0.05); }
      } else { r.position.x = alvoX; r.position.z = alvoZ; leva.current = null; }
      let diff = (token.olhar || 0) - r.rotation.y; diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      if (Math.abs(diff) > 0.001) r.rotation.y += diff * Math.min(1, dt * 9);
      mov.current.andando = false; mov.current.fase = 0; vel.current = 0;
      return;
    }
    const andando = dist > 0.02 && !caido;
    if (andando) {
      // acelera na saída e freia na chegada ao fim do caminho
      const resto = dist + rota.current.length;
      vel.current = Math.min(3.6, vel.current + dt * 9);
      // seguindo (WASD) não freia a cada casa: o próximo passo emenda no anterior
      const passo = Math.min(dist, dt * Math.max(0.6, posRef ? vel.current : Math.min(vel.current, resto * 3)));
      r.position.x += (dx / dist) * passo;
      r.position.z += (dz / dist) * passo;
      // pisadas: a cada meio passo, um pé (esquerdo e direito) marca o chão
      andou.current += passo;
      if (andou.current > 0.42 && token.tipo !== 'objeto' && !arrasto) {
        andou.current = 0; pe.current = -pe.current;
        const o = Math.atan2(dx, dz), lx = Math.cos(o) * 0.09 * pe.current, lz = -Math.sin(o) * 0.09 * pe.current;
        emitirPasso({ x: r.position.x + lx, z: r.position.z + lz, olhar: o, seguido: !!posRef, corrida: vel.current > 3 && resto > 3 });
      }
      let diff = Math.atan2(dx, dz) - r.rotation.y;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      r.rotation.y += diff * Math.min(1, dt * 12);
      mov.current.fase += dt * 11;
    } else {
      r.position.x = alvoX; r.position.z = alvoZ; mov.current.fase *= 0.85; vel.current = Math.max(0, vel.current - dt * 14); // perde o embalo aos poucos
      // parado: vira com calma para onde o boneco deve olhar (pelo caminho mais curto)
      let diff = (token.olhar || 0) - r.rotation.y;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      if (Math.abs(diff) > 0.001) r.rotation.y += diff * Math.min(1, dt * 9);
    }
    mov.current.andando = andando;
  });

  const baixar = (e) => {
    if (e.button !== 0) return; // o botão direito serve para soltar o boneco
    e.stopPropagation();
    onSelecionar(token.id);
    if (podeMover && onArrastar) onArrastar(token.id, e);
  };
  const padrao = <CorpoHumano token={token} mov={mov} caido={caido} />;

  return (
    <group ref={raiz} position={[inicial.current[0], inicial.current[2], inicial.current[1]]} rotation={[0, olhar0.current, 0]}
      onPointerDown={baixar}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => { e.stopPropagation(); const r = raiz.current; window.dispatchEvent(new CustomEvent('rpg:retrato', { detail: { x: r.position.x, y: r.position.y, z: r.position.z, olhar: r.rotation.y, alt: (mov.current.alt || ALTURA_BASE) * escala } })); }}
      onPointerOver={(e) => { e.stopPropagation(); document.body.style.cursor = podeMover ? 'grab' : 'help'; }}
      onPointerOut={() => { document.body.style.cursor = ''; }}>
      <group ref={mola}><group ref={inclina}><group ref={deita}><group scale={escala}><group ref={peito}>
        {token.modelo ? (
          <Reserva chave={token.modelo} reserva={padrao}><Suspense fallback={padrao}><CorpoModelo url={token.modelo} mov={mov} caido={caido} /></Suspense></Reserva>
        ) : token.imagem ? (
          <Reserva chave={token.imagem} reserva={padrao}><Suspense fallback={padrao}><CorpoImagem url={token.imagem} mov={mov} caido={caido} cor={token.cor} /></Suspense></Reserva>
        ) : padrao}
      </group></group></group></group></group>

      {token.oculto && <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]} raycast={() => null}><ringGeometry args={[0.4, 0.47, 6]} /><meshBasicMaterial color="#b78cff" transparent opacity={0.9} depthWrite={false} toneMapped={false} /></mesh>}
      {/* o círculo é a única marca de que o boneco está em uso */}
      {selecionado && <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.045, 0]} raycast={() => null}><ringGeometry args={[0.38, 0.43, 48]} /><meshBasicMaterial color="#ffd27a" transparent opacity={0.95} depthWrite={false} toneMapped={false} /></mesh>}

      {token.lanterna && !caido && <Suspense fallback={null}><LanternaNaMao token={token} escala={escala} /></Suspense>}

      {/* luz carregada (tocha, lanterna) */}
      {token.luz > 0 && <LuzMovel raio={token.luz} cor={token.luzCor || '#ffb35c'} p={[0, 1.1 * escala, 0]} tremula={(token.luzCor || '#ffb35c') === '#ffb35c'} />}

      {verNome && token.tipo !== 'objeto' && <Html position={[0, caido ? 0.5 : (ALTURA_BASE + 0.15) * escala, 0]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
        <div className={'g-rotulo' + (meu ? ' meu' : '') + (token.tipo === 'npc' ? ' npc' : '') + (caido ? ' caido' : '') + (agiu ? ' agiu' : '') + (token.oculto ? ' oculto' : '')}>
          <span>{token.nome}{agiu ? ' · agiu' : ''}</span>
          {token.pvMax > 0 && <i><b style={{ width: Math.max(0, Math.min(100, (token.pv / token.pvMax) * 100)) + '%' }} /></i>}
        </div>
      </Html>}
    </group>
  );
}

// Tocha, lampião ou lanterna na mão do boneco
const PECA = { lampiao: ['vintage_oil_lamp', 0.5], lanterna: ['vintage_flashlight', 0.74] };
function LanternaNaMao({ token, escala }) {
  const l = acesa(token), tipo = token.lanterna.tipo;
  return (
    <group scale={escala}>
      {tipo === 'tocha' ? (
        <group position={[0.3, 0.62, 0.14]} rotation={[0.25, 0, -0.12]}>
          {/* a mesma tocha do chão, menor: cabo, anel de ferro, pano com piche e o fogo animado */}
          <group position={[0, -0.15, 0]} scale={0.75}>
            <CorpoTocha h={0.8} acesa={!!l} />
            {l && <ChamaTocha p={[0, 0.79, 0]} s={0.55} />}
          </group>
        </group>
      ) : <NaMao k={PECA[tipo][0]} s={PECA[tipo][1]} tipo={tipo} />}
      {l && !l.cone && <LuzMovel key="p" p={[0.3, l.altura + 0.15, 0.15]} raio={l.alcance * 1.5} cor={l.cor} forca={l.forca * 6} tremula={tipo === 'tocha'} />}
      {l && l.cone && <><LuzMovel key="f" p={[0.28, 0.72, 0.3]} cor={l.cor} forca={l.forca} cone={l.cone} raio={l.alcance} tremula={false} /><mesh position={[0.28, 0.6, 0.3]}><sphereGeometry args={[0.03, 10, 8]} /><meshBasicMaterial color="#ffffff" /></mesh></>}
    </group>
  );
}
function NaMao({ k, s, tipo, sempre }) {
  const { scene } = useGLTF(import.meta.env.BASE_URL + 'pecas/' + k + '.glb');
  const o = useMemo(() => { const c = scene.clone(true); c.traverse((m) => { if (m.isMesh) { m.castShadow = true; if (sempre) m.frustumCulled = false; } }); return c; }, [scene, sempre]);
  return <primitive object={o} scale={s} position={tipo === 'lampiao' ? [0.3, 0.16, 0.12] : [0.28, 0.55, 0.16]} />;
}

// os modelos das lanternas são preparados em segundo plano, depois que a mesa abriu: acender não espera nada
// e quem entra não espera por eles
export function AquecerLanternas() {
  const [vez, setVez] = useState(false);
  useEffect(() => { let t = 0; const f = (e) => { if (e.detail) t = setTimeout(() => setVez(true), 600); }; window.addEventListener('rpg:cena', f); return () => { clearTimeout(t); window.removeEventListener('rpg:cena', f); }; }, []);
  return vez ? <Suspense fallback={null}><Morno /></Suspense> : null;
}
function Morno() {
  const g = useRef(), { gl, scene, camera } = useThree();
  useEffect(() => {
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }), antes = gl.getRenderTarget(), o = g.current; let vivo = true; // mesmas condições do desenho de verdade
    o.visible = true; gl.setRenderTarget(rt); const p = gl.compileAsync(o, camera, scene); gl.setRenderTarget(antes); o.visible = false; p.catch(() => {}).then(() => { if (vivo && g.current) g.current.visible = true; rt.dispose(); });
    return () => { vivo = false; };
  }, [gl, scene, camera]);
  return <group ref={g} visible={false} position={[0, -60, 0]} scale={0.001}><NaMao k={PECA.lampiao[0]} s={1} tipo="lampiao" sempre /><NaMao k={PECA.lanterna[0]} s={1} tipo="lanterna" sempre /></group>;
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
function CorpoHumano({ token, mov, caido }) {
  const corpo = useRef();
  const pernaE = useRef(), pernaD = useRef(), bracoE = useRef(), bracoD = useRef();
  const tronco = useRef(), ombros = useRef(), cabeca = useRef();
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
    if (tronco.current) { const q = mov.current.sopro || 0; tronco.current.scale.set(1 + q * 0.03, 1, 0.68 * (1 + q * 0.06)); ombros.current && (ombros.current.position.y = q * 0.007); }
    if (cabeca.current) { const t = st.clock.elapsedTime + token.x * 3 + token.z; cabeca.current.rotation.y = Math.sin(t * 0.37) * Math.sin(t * 0.21) * 0.32 * (andando ? 0.2 : 1); cabeca.current.rotation.x = (mov.current.sopro || 0) * -0.025; }
    if (corpo.current) {
      corpo.current.position.y = andando ? Math.abs(Math.sin(fase)) * 0.03 : Math.sin(st.clock.elapsedTime * 1.6 + token.x) * 0.006;
      mov.current.alt = 1.35; mov.current.grossura = 0.19;
    }
  });

  const mat = (cor, r = 0.8) => <meshStandardMaterial color={cor} roughness={r} />;
  const couro = '#2a1e15';
  const perna = (ref, x) => (
    <group ref={ref} position={[x, 0.63, 0]}>
      <mesh castShadow position={[0, -0.14, 0]}><capsuleGeometry args={[0.072, 0.2, 6, 14]} />{mat(cores.calca)}</mesh>
      <mesh castShadow position={[0, -0.36, 0]}><capsuleGeometry args={[0.057, 0.22, 6, 14]} />{mat(cores.calca)}</mesh>
      <mesh castShadow position={[0, -0.46, 0]}><cylinderGeometry args={[0.076, 0.062, 0.22, 16]} />{mat(couro, 0.55)}</mesh>
      <mesh castShadow position={[0, -0.585, 0.05]} scale={[1, 0.62, 1.75]}><sphereGeometry args={[0.07, 14, 10]} />{mat(couro, 0.55)}</mesh>
    </group>
  );
  const braco = (ref, x) => (
    <group ref={ref} position={[x, 0.985, 0]} rotation={[0, 0, x > 0 ? 0.16 : -0.16]}>
      <mesh castShadow><sphereGeometry args={[0.06, 16, 12]} />{mat(cores.roupa)}</mesh>
      <mesh castShadow position={[0, -0.14, 0]}><capsuleGeometry args={[0.052, 0.17, 6, 12]} />{mat(cores.roupa)}</mesh>
      <mesh castShadow position={[0, -0.31, 0.025]} rotation={[-0.16, 0, 0]}><capsuleGeometry args={[0.043, 0.15, 6, 12]} />{mat(cores.roupa)}</mesh>
      <mesh position={[0, -0.39, 0.04]}><cylinderGeometry args={[0.049, 0.046, 0.06, 14]} />{mat(couro, 0.5)}</mesh>
      <mesh castShadow position={[0, -0.45, 0.05]} scale={[0.75, 1.15, 0.95]}><sphereGeometry args={[0.046, 12, 10]} />{mat(cores.pele, 0.6)}</mesh>
      <mesh position={[x > 0 ? -0.03 : 0.03, -0.44, 0.075]} rotation={[0.4, 0, 0]}><capsuleGeometry args={[0.012, 0.035, 4, 8]} />{mat(cores.pele, 0.6)}</mesh>
    </group>
  );
  return (
    <group ref={corpo} scale={[largura, 1, largura]}>
      {perna(pernaE, -0.085)}{perna(pernaD, 0.085)}
      {/* tronco, saia do casaco, lapelas e cinto */}
      <mesh ref={tronco} castShadow scale={[1, 1, 0.68]}><latheGeometry args={[PERFIL_TRONCO, 28]} />{mat(cores.roupa)}</mesh>
      <mesh castShadow position={[0, 0.55, 0]} scale={[1, 1, 0.75]}><cylinderGeometry args={[0.165, 0.225, 0.28, 24, 1, true, 0.22, Math.PI * 2 - 0.44]} /><meshStandardMaterial color={cores.roupa} roughness={0.85} side={THREE.DoubleSide} /></mesh>
      <mesh position={[0, 0.84, 0.108]} rotation={[-0.06, 0, 0]}><boxGeometry args={[0.05, 0.34, 0.03]} />{mat('#d2c5aa')}</mesh>
      {[-1, 1].map((l) => <mesh key={l} castShadow position={[l * 0.06, 0.95, 0.118]} rotation={[-0.15, 0, l * 0.28]}><boxGeometry args={[0.055, 0.2, 0.02]} />{mat(cores.calca)}</mesh>)}
      <mesh position={[0, 0.69, 0]} scale={[1, 1, 0.72]}><cylinderGeometry args={[0.172, 0.176, 0.055, 24]} />{mat(couro, 0.5)}</mesh>
      <mesh position={[0, 0.69, 0.128]}><boxGeometry args={[0.055, 0.045, 0.015]} /><meshStandardMaterial color="#b08d45" metalness={0.8} roughness={0.3} /></mesh>
      <mesh castShadow position={[0.15, 0.65, 0.05]}><boxGeometry args={[0.07, 0.09, 0.09]} />{mat(couro, 0.6)}</mesh>
      <mesh position={[0, 1.075, 0]} scale={[1, 1, 0.9]}><cylinderGeometry args={[0.075, 0.12, 0.07, 18, 1, true]} /><meshStandardMaterial color={cores.calca} roughness={0.8} side={THREE.DoubleSide} /></mesh>
      <group ref={ombros}>{braco(bracoE, -0.188)}{braco(bracoD, 0.188)}</group>
      <mesh position={[0, 1.1, 0]}><cylinderGeometry args={[0.046, 0.054, 0.11, 14]} />{mat(cores.pele, 0.6)}</mesh>
      {/* cabeça: crânio, queixo, rosto e cabelo */}
      <group ref={cabeca} position={[0, 1.23, 0]}>
        <mesh castShadow scale={[0.88, 1.08, 0.97]}><sphereGeometry args={[0.112, 26, 22]} />{mat(cores.pele, 0.6)}</mesh>
        <mesh position={[0, -0.067, 0.022]} scale={[0.84, 0.7, 0.9]}><sphereGeometry args={[0.083, 18, 14]} />{mat(cores.pele, 0.6)}</mesh>
        <mesh position={[0, -0.012, 0.112]} rotation={[-0.3, 0, 0]}><coneGeometry args={[0.016, 0.05, 8]} />{mat(cores.pele, 0.6)}</mesh>
        {[-1, 1].map((l) => (
          <group key={l}>
            <mesh position={[l * 0.038, 0.012, 0.092]} scale={[1.2, 0.8, 0.7]}><sphereGeometry args={[0.018, 12, 10]} /><meshStandardMaterial color="#efe9df" roughness={0.25} /></mesh>
            <mesh position={[l * 0.037, 0.011, 0.104]}><sphereGeometry args={[0.009, 10, 8]} /><meshStandardMaterial color="#1f140d" roughness={0.1} /></mesh>
            <mesh position={[l * 0.038, 0.037, 0.1]} rotation={[0, l * 0.3, l * -0.12]}><boxGeometry args={[0.044, 0.009, 0.014]} />{mat(cores.cabelo)}</mesh>
            <mesh position={[l * 0.099, 0, 0]} scale={[0.4, 1, 0.75]}><sphereGeometry args={[0.028, 10, 8]} />{mat(cores.pele, 0.6)}</mesh>
          </group>
        ))}
        <mesh position={[0, -0.058, 0.096]}><boxGeometry args={[0.04, 0.007, 0.01]} />{mat('#7a4038')}</mesh>
        <mesh castShadow position={[0, 0.02, -0.017]} rotation={[-0.42, 0, 0]} scale={[0.95, 1.12, 1.03]}><sphereGeometry args={[0.118, 24, 16, 0, Math.PI * 2, 0, Math.PI / 1.95]} /><meshStandardMaterial color={cores.cabelo} roughness={0.9} side={THREE.DoubleSide} /></mesh>
        <mesh castShadow position={[0, -0.02, -0.052]} scale={[0.98, 1.05, 0.7]}><sphereGeometry args={[0.104, 18, 14]} />{mat(cores.cabelo, 0.9)}</mesh>
        {[-1, 1].map((l) => <mesh key={l} position={[l * 0.04, 0.085, 0.068]} rotation={[0.75, 0, l * 0.75]} scale={[1, 1, 0.45]}><capsuleGeometry args={[0.03, 0.075, 8, 14]} />{mat(cores.cabelo, 0.9)}</mesh>)}
      </group>
    </group>
  );
}
const PERFIL_TRONCO = [[0, 0.5], [0.165, 0.56], [0.172, 0.66], [0.155, 0.76], [0.178, 0.88], [0.195, 0.98], [0.165, 1.04], [0.08, 1.08], [0, 1.09]].map(([x, y]) => new THREE.Vector2(x, y));

// ---------- Aparência 2: imagem do token em pé (miniatura de papel), sempre virada para a câmera ----------
function CorpoImagem({ url, mov, caido, cor }) {
  const tex = useTexture(url);
  const placa = useRef();
  const grupo = useRef();
  const { largura, altura } = useMemo(() => {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    const img = tex.image || { width: 1, height: 1 };
    // corta as bordas transparentes: os pés desenhados ficam colados no chão
    let w = img.width || 1, h0 = img.height || 1;
    try {
      const W = Math.min(256, w), Hh = Math.max(1, Math.round((h0 / w) * W));
      const cv = document.createElement('canvas'); cv.width = W; cv.height = Hh;
      const cx = cv.getContext('2d', { willReadFrequently: true }); cx.drawImage(img, 0, 0, W, Hh);
      const d = cx.getImageData(0, 0, W, Hh).data;
      let x0 = W, x1 = -1, y0 = Hh, y1 = -1;
      for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 127) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      if (x1 >= x0 && y1 >= y0) {
        const rw = (x1 - x0 + 1) / W, rh = (y1 - y0 + 1) / Hh;
        tex.repeat.set(rw, rh); tex.offset.set(x0 / W, 1 - (y1 + 1) / Hh);
        w *= rw; h0 *= rh;
      }
    } catch { /* imagem de outro domínio sem permissão: usa inteira */ }
    tex.needsUpdate = true;
    const prop = w / h0;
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
    // deitada, a figura fica parada no chão (não acompanha a câmera)
    if (caido) { const q = Math.atan2(Math.sin(g.rotation.y), Math.cos(g.rotation.y)); g.rotation.y = q * Math.max(0, 1 - dt * 9); }
    else g.rotation.y = Math.atan2(st.camera.position.x - aux.v.x, st.camera.position.z - aux.v.z) - yawPai;
    mov.current.alt = altura; mov.current.grossura = 0.035;
    const { andando, fase } = mov.current;
    if (placa.current) {
      placa.current.position.y = altura / 2 + (andando ? Math.abs(Math.sin(fase)) * 0.05 : 0);
      placa.current.rotation.z = andando ? Math.sin(fase) * 0.06 : 0;
    }
  });

  return (
    <group ref={grupo}>
      <mesh ref={placa} castShadow customDepthMaterial={profundidade} position={[0, altura / 2, 0]}>
        <planeGeometry args={[largura, altura]} />
        <meshStandardMaterial map={tex} alphaTest={0.5} transparent side={THREE.DoubleSide} roughness={0.8} />
      </mesh>
      {!caido && <><mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]} raycast={() => null}><circleGeometry args={[largura * 0.42, 32]} /><meshBasicMaterial color="#000" transparent opacity={0.35} depthWrite={false} /></mesh>
      {/* disco fino translúcido na cor do token */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.016, 0]} raycast={() => null}><ringGeometry args={[largura * 0.3, largura * 0.4, 40]} /><meshBasicMaterial color={cor || '#c9a227'} transparent opacity={0.55} depthWrite={false} /></mesh></>}
    </group>
  );
}

// ---------- Aparência 3: modelo 3D (.glb) do personagem ----------
function CorpoModelo({ url, ...p }) { const u = useArquivo(url); return u ? <ModeloPronto url={u} {...p} /> : null; }
function ModeloPronto({ url, mov, caido }) {
  const gltf = useGLTF(url);
  const grupo = useRef();
  const { cena, escala, base, fundo } = useMemo(() => {
    const c = clonarComEsqueleto(gltf.scene);
    c.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; if (o.material) o.material = o.material.clone(); } });
    const caixa = new THREE.Box3().setFromObject(c);
    const tam = caixa.getSize(new THREE.Vector3());
    const e = ALTURA_BASE / (tam.y || 1);
    return { cena: c, escala: e, base: caixa.min.y, fundo: Math.min(0.6, Math.max(0.02, -caixa.min.z * e)) + 0.02 };
  }, [gltf.scene]);
  const { actions, names } = useAnimations(gltf.animations, grupo);
  const parado = names.find((n) => /idle|parad|stand|breath/i.test(n)) || names[0];
  const andar = names.find((n) => /walk|andar|run|corr/i.test(n));
  const atual = useRef(null);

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
    mov.current.alt = ALTURA_BASE; mov.current.grossura = fundo;
  });

  return (
    <group ref={grupo}>
      <primitive object={cena} scale={escala} position={[0, -base * escala, 0]} />
    </group>
  );
}
