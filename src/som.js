// Sons dos dados, sintetizados com Web Audio (sem arquivos de áudio).
let ctx = null;
let ativo = true;
let volume = 0.6;
let fatorMesa = 1; // volume geral × efeitos da mesa (Configurações da mesa)
export function volumeMesa(f) { fatorMesa = Math.max(0, f); }

export function configurarSom({ som, volume: v }) { ativo = !!som; volume = Math.max(0, Math.min(1, (v ?? 60) / 100)); }

function audio() {
  if (!ativo || typeof window === 'undefined') return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!ctx) ctx = new AC();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

// Um "toc" curto: ruído filtrado com envelope rápido
function toc(a, t, forca = 1, freq = 2200) {
  const dur = 0.05;
  const buf = a.createBuffer(1, Math.floor(a.sampleRate * dur), a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
  const src = a.createBufferSource(); src.buffer = buf;
  const f = a.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq * (0.8 + Math.random() * 0.5); f.Q.value = 3;
  const g = a.createGain(); g.gain.value = volume * fatorMesa * forca;
  src.connect(f).connect(g).connect(a.destination);
  src.start(t);
}

function nota(a, t, freq, dur, tipo = 'sine', ganho = 0.25) {
  const o = a.createOscillator(); o.type = tipo; o.frequency.setValueAtTime(freq, t);
  const g = a.createGain();
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(volume * fatorMesa * ganho, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + 0.05);
}

// Dados chacoalhando e batendo na mesa
export function somRolagem(duracaoMs = 900, qtd = 2) {
  const a = audio(); if (!a) return;
  const t0 = a.currentTime, fim = duracaoMs / 1000;
  const n = 10 + qtd * 4;
  for (let i = 0; i < n; i++) {
    const x = i / n;
    toc(a, t0 + fim * x * x * 0.95 + Math.random() * 0.02, 0.35 + 0.5 * (1 - x), 1800 + Math.random() * 1500);
  }
  for (let i = 0; i < qtd; i++) toc(a, t0 + fim + i * 0.04, 0.9, 900);
}

// Resultado: 'crit' (acorde), 'good', 'bad', 'falhaCritica'
export function somResultado(tipo) {
  const a = audio(); if (!a) return;
  const t = a.currentTime + 0.05;
  if (tipo === 'crit') [523, 659, 784, 1047].forEach((f, i) => nota(a, t + i * 0.08, f, 0.6, 'triangle', 0.2));
  else if (tipo === 'good') [523, 784].forEach((f, i) => nota(a, t + i * 0.09, f, 0.35, 'triangle', 0.18));
  else if (tipo === 'falhaCritica') [196, 147, 98].forEach((f, i) => nota(a, t + i * 0.16, f, 0.5, 'sawtooth', 0.08));
  else if (tipo === 'bad') nota(a, t, 160, 0.4, 'triangle', 0.2);
}

export function somTeste() { somRolagem(700, 2); setTimeout(() => somResultado('good'), 750); }
