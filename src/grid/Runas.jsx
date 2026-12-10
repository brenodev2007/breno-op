import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { centroDaPeca } from './construcao.js';
import { ONDE, celulaParaMundo } from './Boneco.jsx';
import { ParedeAcesa, PedraRunica, texRunaLuz, RUNA_A, RUNA_L } from './Cruachan.jsx';
import { NICHOS, acoesPerto, carregador, naParede, nomeRuna, paredesDe, runasDe, situacao, tipoDe } from './runas.js';
import { lerPrefs } from './prefsMesa.js';

// As pedras rúnicas vivas: no chão (escondidas pelos cantos), na mão de quem achou, ou encaixadas nos nichos.
// Voam de um lugar para o outro, brilham quando dá para pegar, e a parede acende quando a ordem está certa.

const V = () => new THREE.Vector3();
const EM_NICHO = 1.4; // a pedra no nicho é maior do que a da mão: enche a boca do nicho, como na pintura

// ---------- sons (sintetizados: um toque de pedra e um sino baixo) ----------
let ctx = null;
const audio = () => { try { if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); return ctx; } catch { return null; } };
function tom(c, f, t0, dur, vol, tipo = 'sine') { const o = c.createOscillator(), g = c.createGain(); o.type = tipo; o.frequency.setValueAtTime(f, t0); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur); o.connect(g).connect(c.destination); o.start(t0); o.stop(t0 + dur + 0.05); }
function batida(c, t0, vol) { const n = c.sampleRate * 0.25, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 6); const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); f.type = 'lowpass'; f.frequency.value = 700; g.gain.value = vol; s.buffer = b; s.connect(f).connect(g).connect(c.destination); s.start(t0); }
export function somRuna(tipo) {
  const c = audio(); if (!c) return; const v = Math.max(0, Math.min(1, lerPrefs().volEfeitos ?? 1)) * 0.5, t = c.currentTime + 0.02; if (!v) return;
  if (tipo === 'pegar') { tom(c, 880, t, 0.9, 0.06 * v); tom(c, 1320, t + 0.06, 0.8, 0.035 * v); }
  if (tipo === 'por') { batida(c, t, 0.9 * v); tom(c, 196, t, 0.5, 0.1 * v, 'triangle'); tom(c, 660, t + 0.12, 1.2, 0.05 * v); }
  if (tipo === 'certo') { [392, 494, 587, 784, 988].forEach((f, i) => tom(c, f, t + i * 0.16, 2.6, 0.05 * v)); tom(c, 55, t, 3.5, 0.18 * v, 'triangle'); batida(c, t + 0.1, 0.6 * v); }
  if (tipo === 'errado') { tom(c, 110, t, 1.1, 0.12 * v, 'sawtooth'); tom(c, 116.5, t, 1.1, 0.1 * v, 'sawtooth'); }
}

// ---------- brilho em volta (uma mancha redonda e suave) ----------
const texMancha = (() => { let t = null; return () => { if (t) return t; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); t = new THREE.CanvasTexture(c); return t; }; })();
const COR = { perto: new THREE.Color('#9fe9ff'), mao: new THREE.Color('#7fe0ff'), certo: new THREE.Color('#ffc24a'), errado: new THREE.Color('#ff3a2a'), parado: new THREE.Color('#8fd8ff') };

// onde e como cada pedra deve estar agora
function alvoDe(p, tab, H, movendo, ordem, out) {
  const { cols, rows } = tab, dono = carregador(tab, p), w = !dono && naParede(tab, p);
  if (dono) {
    const raiz = ONDE.get(dono.id), [cx, cz] = celulaParaMundo(dono.x, dono.z, cols, rows), base = raiz ? raiz.position : out.pos.set(cx, H.em(cx, cz), cz);
    const o = (dono.olhar || 0) + 1.25 + ordem * 0.85, t = performance.now() / 1000;
    out.pos.set(base.x + Math.sin(o) * 0.5, base.y + 1.02 + Math.sin(t * 2.1 + ordem) * 0.05, base.z + Math.cos(o) * 0.5);
    out.giro = t * 0.9 + ordem; out.tomba = 0; out.esc = 0.8; out.onde = 'mao'; return out;
  }
  if (w) {
    const [cx, cz] = centroDaPeca(w), [wx, wz] = celulaParaMundo(cx, cz, cols, rows), s = w.s || 1, r = w.r || 0, n = NICHOS[p.nicho], g = n.giro + r, c = Math.cos(r), sn = Math.sin(r);
    const nx = wx + (n.x * c + n.z * sn) * s, nz = wz + (-n.x * sn + n.z * c) * s, ny = H.em(wx, wz) + (w.y || 0) + n.y * s, fundo = 0.035 * s;
    out.pos.set(nx + Math.sin(g) * fundo, ny - 0.372 * s, nz + Math.cos(g) * fundo); out.giro = g; out.tomba = 0; out.esc = EM_NICHO * s; out.onde = 'nicho'; return out;
  }
  const q = movendo && movendo.id === p.id ? { ...p, x: movendo.x, z: movendo.z } : p, [cx, cz] = centroDaPeca(q), [x, z] = celulaParaMundo(cx, cz, cols, rows);
  out.pos.set(x, (H.chao ? H.chao(x, z) : H.em(x, z)) + (p.y || 0) + 0.07, z); out.giro = p.r || 0; out.tomba = -1.32; out.esc = 1; out.onde = 'chao'; return out;
}

function Pedra({ p, tab, H, movendo, ordem, ativa, dica, onPedir, mostrar, aceso, errado }) {
  const g = useRef(), gira = useRef(), luz = useRef(), mancha = useRef(), alvo = useRef({ pos: V() }), voo = useRef(null), chave = useRef(null), ultimo = useRef(null);
  const tipo = tipoDe(p), [sobre, setSobre] = useState(false);
  const matLuz = useMemo(() => new THREE.MeshBasicMaterial({ map: texRunaLuz(tipo), color: '#8fd8ff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), [tipo]);
  const matMancha = useMemo(() => new THREE.SpriteMaterial({ map: texMancha(), color: '#bfefff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), []);
  useEffect(() => () => { matLuz.dispose(); matMancha.dispose(); }, [matLuz, matMancha]);
  const k = (p.com || '') + '|' + (p.parede || '') + '|' + (p.nicho ?? '') + '|' + p.x + ',' + p.z;
  useFrame((st, dt) => {
    const o = g.current; if (!o) return;
    const a = alvoDe(p, tab, H, movendo, ordem, alvo.current);
    if (chave.current === null) { chave.current = k; ultimo.current = a.onde; o.position.copy(a.pos); }
    else if (chave.current !== k) { // mudou de lugar: voa num arco até o novo
      chave.current = k; voo.current = { de: o.position.clone(), giro0: o.rotation.y, tomba0: gira.current.rotation.x, esc0: o.scale.x, t: 0, dur: a.onde === 'chao' ? 0.45 : 0.8 };
      if (a.onde !== ultimo.current) somRuna(a.onde === 'nicho' ? 'por' : a.onde === 'mao' ? 'pegar' : 'por');
      ultimo.current = a.onde;
    }
    const v = voo.current;
    if (v) {
      v.t = Math.min(1, v.t + dt / v.dur); const e = v.t < 0.5 ? 2 * v.t * v.t : 1 - Math.pow(-2 * v.t + 2, 2) / 2;
      o.position.lerpVectors(v.de, a.pos, e); o.position.y += Math.sin(v.t * Math.PI) * Math.min(1.2, 0.35 + v.de.distanceTo(a.pos) * 0.15);
      o.rotation.y = v.giro0 + (a.giro - v.giro0) * e; gira.current.rotation.x = v.tomba0 + (a.tomba - v.tomba0) * e; o.scale.setScalar(v.esc0 + (a.esc - v.esc0) * e);
      if (v.t >= 1) voo.current = null;
    } else { o.position.copy(a.pos); o.rotation.y = a.giro; gira.current.rotation.x = a.tomba; o.scale.setScalar(a.esc); }
    // brilho da runa: perto de quem procura, na mão, e dourado com a parede acesa
    const t = st.clock.elapsedTime, alvoBrilho = errado ? (Math.sin(t * 14) > 0 ? 0.9 : 0.15) : aceso ? 1 : a.onde === 'mao' ? 0.55 : ativa ? 0.45 + 0.25 * Math.sin(t * 4) + (sobre ? 0.35 : 0) : mostrar * (0.12 + 0.22 * Math.max(0, Math.sin(t * 2.3 + ordem * 1.7)));
    matLuz.opacity += (Math.min(1, alvoBrilho) - matLuz.opacity) * Math.min(1, dt * 6);
    matLuz.color.lerp(errado ? COR.errado : aceso ? COR.certo : a.onde === 'mao' ? COR.mao : COR.perto, Math.min(1, dt * 5));
    // o reflexo que chama a atenção de longe (só no chão, para quem está procurando)
    const m = a.onde === 'chao' ? mostrar * (0.35 + 0.65 * Math.pow(Math.max(0, Math.sin(t * 1.6 + ordem * 2.1)), 8)) : a.onde === 'mao' ? 0.25 : aceso ? 0.5 : 0;
    matMancha.opacity += (m - matMancha.opacity) * Math.min(1, dt * 5); matMancha.color.copy(matLuz.color);
    if (mancha.current) mancha.current.scale.setScalar(0.55 + matMancha.opacity * 0.5);
  });
  const pegar = (e) => { e.stopPropagation(); if (ativa) onPedir({ acao: 'pegar', peca: p.id }); };
  return <group ref={g}>
    <group ref={gira}>
      <PedraRunica tipo={tipo} />
      <mesh ref={luz} position={[0, RUNA_A * 0.46, 0.066]} material={matLuz} raycast={() => null}><planeGeometry args={[RUNA_L * 0.8, RUNA_L * 0.8]} /></mesh>
      {ativa && <mesh position={[0, RUNA_A / 2, 0]} visible={false} onClick={pegar} onPointerOver={(e) => { e.stopPropagation(); setSobre(true); document.body.style.cursor = 'pointer'; }} onPointerOut={() => { setSobre(false); document.body.style.cursor = ''; }}><boxGeometry args={[0.75, 0.75, 0.75]} /><meshBasicMaterial /></mesh>}
    </group>
    <sprite ref={mancha} material={matMancha} position={[0, 0.22, 0]} raycast={() => null} />
    {dica && <Html position={[0, 0.75, 0]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}><div className="runa-dica"><kbd>T</kbd> {dica}</div></Html>}
  </group>;
}

// boca de nicho vazio que pede a pedra: um contorno que pulsa, e a área de clique
function NichoVazio({ w, i, tab, H, dica, onClick }) {
  const g = useRef(), m = useMemo(() => new THREE.MeshBasicMaterial({ map: texMancha(), color: '#ffd27a', transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), []);
  const [sobre, setSobre] = useState(false);
  useEffect(() => () => m.dispose(), [m]);
  const { cols, rows } = tab, [cx, cz] = centroDaPeca(w), [wx, wz] = celulaParaMundo(cx, cz, cols, rows), s = w.s || 1, r = w.r || 0, n = NICHOS[i], c = Math.cos(r), sn = Math.sin(r);
  const pos = [wx + (n.x * c + n.z * sn) * s, H.em(wx, wz) + (w.y || 0) + n.y * s, wz + (-n.x * sn + n.z * c) * s];
  useFrame((st) => { m.opacity = (sobre ? 0.75 : 0.3) + 0.15 * Math.sin(st.clock.elapsedTime * 3 + i); });
  return <group ref={g} position={pos} rotation={[0, n.giro + r, 0]} scale={s}>
    <mesh position={[0, 0, 0.05]} material={m} raycast={() => null}><planeGeometry args={[0.95, 1.15]} /></mesh>
    <mesh position={[0, 0, 0.15]} visible={false} onClick={(e) => { e.stopPropagation(); onClick(); }} onPointerOver={(e) => { e.stopPropagation(); setSobre(true); document.body.style.cursor = 'pointer'; }} onPointerOut={() => { setSobre(false); document.body.style.cursor = ''; }}><boxGeometry args={[0.7, 0.9, 0.35]} /><meshBasicMaterial /></mesh>
    {dica && <Html position={[0, 0.65, 0.2]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}><div className="runa-dica"><kbd>T</kbd> {dica}</div></Html>}
  </group>;
}

// poeira dourada que sobe da parede quando ela acende
function Poeira({ f }) {
  const n = 70, geo = useMemo(() => { const g = new THREE.BufferGeometry(), p = new Float32Array(n * 3); for (let i = 0; i < n; i++) p.set([(Math.random() - 0.5) * 8, Math.random() * 5, 0.3 + Math.random() * 2], i * 3); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); return g; }, []);
  const m = useMemo(() => new THREE.PointsMaterial({ map: texMancha(), color: '#ffcf6a', size: 0.12, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), []);
  useEffect(() => () => { geo.dispose(); m.dispose(); }, [geo, m]);
  useFrame((st, dt) => { m.opacity = f.current * 0.9; if (!f.current) return; const a = geo.attributes.position; for (let i = 0; i < n; i++) { let y = a.getY(i) + dt * (0.25 + (i % 5) * 0.06); if (y > 5.5) y = 0; a.setY(i, y); a.setX(i, a.getX(i) + Math.sin(st.clock.elapsedTime + i) * dt * 0.05); } a.needsUpdate = true; });
  return <points geometry={geo} material={m} raycast={() => null} />;
}
function Parede({ w, tab, H, certo }) {
  const { cols, rows } = tab, [cx, cz] = centroDaPeca(w), [wx, wz] = celulaParaMundo(cx, cz, cols, rows), f = useRef(certo ? 1 : 0), [v, setV] = useState(f.current), antes = useRef(certo);
  useEffect(() => { if (certo && !antes.current) somRuna('certo'); antes.current = certo; }, [certo]);
  useFrame((st, dt) => { const n = Math.max(0, Math.min(1, f.current + (certo ? dt / 2.6 : -dt / 1.2))); if (n !== f.current) { f.current = n; const q = Math.round(n * 40) / 40; if (q !== v) setV(q); } });
  if (!v && !certo) return null;
  return <group position={[wx, H.em(wx, wz) + (w.y || 0), wz]} rotation={[0, w.r || 0, 0]} scale={w.s || 1}><ParedeAcesa f={v} /><Poeira f={f} /></group>;
}

function Runas({ tab, H, ator, escolhida, onPedir, limpo, editando, movendo, escondidas }) {
  const runas = runasDe(tab), paredes = paredesDe(tab), tok = ator ? (tab.tokens || []).find((t) => t.id === ator) : null;
  const acoes = useMemo(() => (tok && !editando ? acoesPerto(tab, tok, escolhida) : []), [tab, tok, escolhida, editando]);
  const primeira = acoes[0] || null, ref = useRef(null); ref.current = limpo ? null : primeira;
  // T: pega a pedra mais perto, ou encaixa a da mão no nicho vazio mais perto
  useEffect(() => {
    const f = (e) => { if (e.key.toLowerCase() !== 't' || e.ctrlKey || e.metaKey || e.altKey || e.repeat || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) || document.activeElement.isContentEditable || document.querySelector('.overlay')) return; if (ref.current) { e.preventDefault(); onPedir(ref.current); } };
    window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f);
  }, [onPedir]);
  const sit = useMemo(() => Object.fromEntries(paredes.map((w) => [w.id, situacao(tab, w)])), [tab, paredes]);
  // ficou cheia na ordem errada: as pedras piscam vermelho por um instante
  const [errada, setErrada] = useState({}); const cheia = useRef({});
  useEffect(() => { paredes.forEach((w) => { const s = sit[w.id], era = cheia.current[w.id]; cheia.current[w.id] = s.cheio; if (s.cheio && !s.certo && era === false) { somRuna('errado'); setErrada((m) => ({ ...m, [w.id]: true })); setTimeout(() => setErrada((m) => ({ ...m, [w.id]: false })), 1400); } }); }, [sit]); // eslint-disable-line react-hooks/exhaustive-deps
  const perto = (p) => { if (!tok) return 0; const [x, z] = centroDaPeca(p), d = Math.hypot(x - tok.x, z - tok.z); return d > 6 ? 0 : Math.min(1, (6 - d) / 3.5); };
  const naMao = {}; let ordemMao = 0;
  const dicaDe = (a) => (a && !limpo ? (a.acao === 'pegar' ? (runas.find((p) => p.id === a.peca) || {}).parede ? 'Tirar a pedra do nicho' : 'Pegar a pedra' : 'Encaixar a ' + nomeRuna(tipoDe(runas.find((p) => p.id === a.peca) || { k: 'runa_sol' }))) : null);
  return <group>
    {runas.map((p) => {
      if (escondidas && !p.com && p.parede == null && escondidas.has(p.x + ',' + p.z)) return null;
      const o = p.com ? (naMao[p.com] = (naMao[p.com] || 0) + 1) - 1 : ordemMao++, w = naParede(tab, p), s = w && sit[w.id];
      const ativa = acoes.some((a) => a.acao === 'pegar' && a.peca === p.id) && !limpo;
      return <Pedra key={p.id} p={p} tab={tab} H={H} movendo={movendo} ordem={o} ativa={ativa} dica={primeira && primeira.acao === 'pegar' && primeira.peca === p.id ? dicaDe(primeira) : null} onPedir={onPedir}
        mostrar={!p.com && !w ? perto(p) : 0} aceso={!!(s && s.certo)} errado={!!(w && errada[w.id])} />;
    })}
    {paredes.map((w) => <Parede key={w.id} w={w} tab={tab} H={H} certo={sit[w.id].certo} />)}
    {!limpo && acoes.filter((a) => a.acao === 'por').filter((a, i, l) => l.findIndex((b) => b.parede === a.parede && b.nicho === a.nicho) === i).map((a) => { const w = paredes.find((q) => q.id === a.parede); return <NichoVazio key={a.parede + a.nicho} w={w} i={a.nicho} tab={tab} H={H} dica={primeira === a ? dicaDe(a) : null} onClick={() => onPedir(a)} />; })}
  </group>;
}
export default memo(Runas);
