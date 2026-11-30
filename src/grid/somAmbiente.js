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

let ctx = null, saida = null, atual = null, timers = [], fontes = [];

function contexto() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    ctx = new AC(); saida = ctx.createGain(); saida.gain.value = 0; saida.connect(ctx.destination);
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
  const v = tipo && tipo !== 'nenhum' ? Math.max(0, Math.min(1, volume)) * 0.6 : 0;
  saida.gain.setTargetAtTime(v, ctx.currentTime, 0.4);
  if (tipo === atual) return;
  parar();
  if (tipo && CENAS[tipo]) { CENAS[tipo](); atual = tipo; }
}
export function pararAmbiente() { if (ctx && saida) saida.gain.setTargetAtTime(0, ctx.currentTime, 0.2); parar(); }
export const audioLiberado = () => !!ctx && ctx.state === 'running';
export function liberarAudio() { contexto(); }
