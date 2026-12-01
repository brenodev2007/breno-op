// Som ambiente gerado no navegador (Web Audio), sem arquivos: nada para baixar nem armazenar.
export const SONS = {
  nenhum: 'Silêncio',
  taverna: 'Taverna (murmúrio e lareira)',
  chuva: 'Chuva',
  floresta: 'Floresta (vento e pássaros)',
  vento: 'Vento sinistro',
  zumbido: 'Zumbido elétrico',
  pantano: 'Pântano (sapos, gotas e sussurros)'
};

import { lerPrefs } from './prefsMesa.js';

let geral = null, efeitos = null;
// volumes de cada pessoa (Configurações da mesa)
export function aplicarVolumes() { if (!ctx) return; const p = lerPrefs(); geral.gain.setTargetAtTime(p.volGeral, ctx.currentTime, 0.1); efeitos.gain.setTargetAtTime(p.volEfeitos, ctx.currentTime, 0.1); }
if (typeof window !== 'undefined') window.addEventListener('rpg:prefs', () => { aplicarVolumes(); if (ctx && atual && ultimoVol !== null) tocarAmbiente(atual, ultimoVol); });
let ultimoVol = null;
let ctx = null, saida = null, atual = null, timers = [], fontes = [];

function contexto() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    ctx = new AC(); geral = ctx.createGain(); geral.connect(ctx.destination); efeitos = ctx.createGain(); efeitos.connect(geral); saida = ctx.createGain(); saida.gain.value = 0; saida.connect(geral); aplicarVolumes();
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

function ruido(tipo = 'branco', seg = 4) {
  const n = ctx.sampleRate * seg, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  let ultimo = 0;
  for (let i = 0; i < n; i++) {
    const w = Math.random() * 2 - 1;
    if (tipo === 'marrom') { ultimo = (ultimo + 0.02 * w) / 1.02; d[i] = ultimo * 3.5; } else d[i] = w;
  }
  const f = ctx.createBufferSource(); f.buffer = b; f.loop = true; f.start(); fontes.push(f);
  return f;
}
const filtro = (tipo, freq, q = 0.7) => { const f = ctx.createBiquadFilter(); f.type = tipo; f.frequency.value = freq; f.Q.value = q; return f; };
const ganho = (v) => { const g = ctx.createGain(); g.gain.value = v; return g; };
function lfo(alvo, freq, prof, base) {
  const o = ctx.createOscillator(), g = ganho(prof); o.frequency.value = freq; o.connect(g); g.connect(alvo); alvo.value = base; o.start(); fontes.push(o);
}
function repetir(fn, min, max) {
  const passo = () => { fn(); timers.push(setTimeout(passo, min + Math.random() * (max - min))); };
  timers.push(setTimeout(passo, min));
}
function bip(freq, dur, vol, tipo = 'sine', ate = null) {
  const o = ctx.createOscillator(), g = ganho(0), t = ctx.currentTime;
  o.type = tipo; o.frequency.setValueAtTime(freq, t); if (ate) o.frequency.exponentialRampToValueAtTime(ate, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(saida); o.start(t); o.stop(t + dur + 0.05);
}
function estalo(vol) { // estalo de lenha
  const n = ctx.sampleRate * 0.03, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3;
  const f = ctx.createBufferSource(), g = ganho(vol), hp = filtro('highpass', 1500); f.buffer = b; f.connect(hp); hp.connect(g); g.connect(saida); f.start();
}

const CENAS = {
  taverna() {
    const m = ruido('marrom'), lp = filtro('lowpass', 520), g = ganho(0.55); m.connect(lp); lp.connect(g); g.connect(saida);
    lfo(g.gain, 0.13, 0.15, 0.5);
    repetir(() => estalo(0.25 + Math.random() * 0.3), 120, 700);
    repetir(() => bip(1800 + Math.random() * 900, 0.25, 0.05, 'triangle'), 2500, 7000); // canecas
  },
  chuva() {
    const w = ruido('branco'), hp = filtro('highpass', 900), lp = filtro('lowpass', 7000), g = ganho(0.35);
    w.connect(hp); hp.connect(lp); lp.connect(g); g.connect(saida);
    const m = ruido('marrom'), lp2 = filtro('lowpass', 300), g2 = ganho(0.3); m.connect(lp2); lp2.connect(g2); g2.connect(saida);
    repetir(() => bip(2400 + Math.random() * 1600, 0.06, 0.03), 80, 400);
  },
  floresta() {
    const m = ruido('marrom'), bp = filtro('bandpass', 400, 0.5), g = ganho(0.35); m.connect(bp); bp.connect(g); g.connect(saida);
    lfo(g.gain, 0.08, 0.2, 0.3);
    repetir(() => { const f = 2500 + Math.random() * 2000; bip(f, 0.12, 0.05, 'sine', f * 1.4); timers.push(setTimeout(() => bip(f * 1.1, 0.1, 0.04, 'sine', f * 1.5), 150)); }, 1500, 6000);
  },
  vento() {
    const w = ruido('branco'), bp = filtro('bandpass', 500, 4), g = ganho(0.5); w.connect(bp); bp.connect(g); g.connect(saida);
    lfo(bp.frequency, 0.07, 260, 500); lfo(g.gain, 0.11, 0.3, 0.35);
    repetir(() => bip(70 + Math.random() * 30, 3, 0.05, 'sine', 50), 8000, 16000); // rangido grave
  },
  pantano() {
    const m = ruido('marrom'), lp = filtro('lowpass', 260), g = ganho(0.5); m.connect(lp); lp.connect(g); g.connect(saida); lfo(g.gain, 0.06, 0.18, 0.42);
    const w = ruido('branco'), bp = filtro('bandpass', 4600, 9), g2 = ganho(0.018); w.connect(bp); bp.connect(g2); g2.connect(saida); lfo(g2.gain, 7, 0.014, 0.016); // insetos
    repetir(() => { const f = 150 + Math.random() * 120; for (let i = 0; i < 3; i++) timers.push(setTimeout(() => bip(f, 0.13, 0.06, 'sawtooth', f * 0.7), i * 190)); }, 2200, 7500); // sapos
    repetir(() => bip(900 + Math.random() * 700, 0.09, 0.07, 'sine', 420), 900, 4200); // gotas e bolhas
    repetir(() => bip(52 + Math.random() * 18, 5, 0.1, 'triangle', 40), 9000, 18000); // gemido grave
  },
  zumbido() {
    const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 60; o.start(); fontes.push(o);
    const lp = filtro('lowpass', 240), g = ganho(0.12); o.connect(lp); lp.connect(g); g.connect(saida);
    const w = ruido('branco'), hp = filtro('highpass', 6000), g2 = ganho(0.03); w.connect(hp); hp.connect(g2); g2.connect(saida);
    repetir(() => bip(120, 0.15, 0.06, 'square'), 4000, 11000); // estalo de lâmpada
  }
};

function parar() {
  timers.forEach(clearTimeout); timers = [];
  fontes.forEach((f) => { try { f.stop(); } catch { /* já parou */ } }); fontes = [];
  atual = null;
}

// Toca (ou troca) o som ambiente. volume 0..1. Precisa de um clique do usuário antes (regra dos navegadores).
export function tocarAmbiente(tipo, volume = 0.5) {
  if (!contexto()) return;
  ultimoVol = volume;
  const v = tipo && tipo !== 'nenhum' ? Math.max(0, Math.min(1, volume)) * 0.6 * lerPrefs().volAmbiente : 0;
  saida.gain.setTargetAtTime(v, ctx.currentTime, 0.4);
  if (tipo === atual) return;
  parar();
  if (tipo && CENAS[tipo]) { CENAS[tipo](); atual = tipo; }
}
export function pararAmbiente() { if (ctx && saida) saida.gain.setTargetAtTime(0, ctx.currentTime, 0.2); parar(); }
export const audioLiberado = () => !!ctx && ctx.state === 'running';
export function liberarAudio() { contexto(); }

// efeitos de horror (curtos, tocam por cima do ambiente; respeitam o silenciar da mesa)
export function somHorror(tipo) {
  try { if (localStorage.getItem('rpgfichas:somMesa') === 'off') return; } catch { /* ok */ }
  const c = contexto(); if (!c) return;
  const t = c.currentTime, g = c.createGain(); g.connect(efeitos);
  const chiado = (seg, freq, q, tipoF = 'bandpass') => { const b = c.createBuffer(1, c.sampleRate * seg, c.sampleRate), d = b.getChannelData(0); let u = 0; for (let i = 0; i < d.length; i++) { u = (u + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = tipoF === 'lowpass' ? u * 3.5 : Math.random() * 2 - 1; } const s = c.createBufferSource(); s.buffer = b; const f = c.createBiquadFilter(); f.type = tipoF; f.frequency.value = freq; f.Q.value = q; s.connect(f); s.start(t); return f; };
  const env = (pts) => { g.gain.setValueAtTime(0.0001, t); pts.forEach(([s, v]) => g.gain.linearRampToValueAtTime(Math.max(0.0001, v), t + s)); };
  if (tipo === 'tremor') { chiado(2.2, 120, 0.7, 'lowpass').connect(g); env([[0.15, 0.95], [1.2, 0.6], [2.1, 0]]); }
  else if (tipo === 'piscar') { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 58; o.connect(g); o.start(t); o.stop(t + 4); g.gain.setValueAtTime(0, t); for (let i = 0; i < 26; i++) g.gain.setValueAtTime(Math.random() > 0.45 ? 0.06 : 0, t + i * 0.15); g.gain.setValueAtTime(0, t + 3.95); }
  else if (tipo === 'blackout') { const o = c.createOscillator(); o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(28, t + 0.9); o.connect(g); o.start(t); o.stop(t + 1.2); env([[0.02, 0.7], [1.1, 0]]); }
  else if (tipo === 'vulto') { const f = chiado(1.6, 300, 1.5); f.frequency.linearRampToValueAtTime(2200, t + 0.6); f.frequency.linearRampToValueAtTime(200, t + 1.5); f.connect(g); env([[0.5, 0.5], [0.8, 0.35], [1.5, 0]]); }
  else if (tipo === 'sussurro') { const f = chiado(6, 2600, 5); for (let i = 0; i < 24; i++) f.frequency.linearRampToValueAtTime(1200 + Math.random() * 2600, t + i * 0.25); f.connect(g); g.gain.setValueAtTime(0, t); for (let i = 0; i < 30; i++) g.gain.linearRampToValueAtTime(Math.random() > 0.35 ? 0.1 + Math.random() * 0.18 : 0.01, t + 0.2 + i * 0.18); g.gain.linearRampToValueAtTime(0, t + 5.9); }
}
