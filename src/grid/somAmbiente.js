// Som ambiente da mesa: gravações reais (public/sons, CC0) em camadas, com espaço estéreo, eco e reação ao que está na tela.
export const SONS = {
  nenhum: 'Silêncio',
  vila: 'Vila (vento leve, pássaros e vida ao longe)',
  taverna: 'Taverna (vozes, lareira e canecas)',
  floresta: 'Floresta (pássaros, folhas e galhos)',
  noite: 'Noite no mato (grilos e coisas ao longe)',
  chuva: 'Chuva',
  vento: 'Vento sinistro',
  rio: 'Rio',
  pantano: 'Pântano (sapos, bolhas e insetos)',
  caverna: 'Caverna (gotas e eco)',
  zumbido: 'Zumbido elétrico'
};

import { lerPrefs } from './prefsMesa.js';

// laços: [gravação, volume, filtro] · avulsos: [gravações, espera mín, espera máx (s), volume, distância 0–1, tom]
// fora = som de fora: abafa quando a câmera está dentro de uma casa
export const CENAS = {
  vila: { lacos: [['floresta', 0.8], ['vento', 0.2, 700], ['passaros', 0.14, 4500]], avulsos: [[['corvo'], 25, 70, 0.1, 0.9], [['porta'], 40, 110, 0.06, 0.9]], eco: 0.16 },
  taverna: { dentro: 1, lacos: [['gente', 0.55], ['lareira', 0.6]], avulsos: [[['garrafa1', 'garrafa2'], 3, 11, 0.07, 0.35], [['p_madeira1', 'p_madeira2', 'p_madeira3'], 2, 8, 0.1, 0.5, 0.85], [['porta'], 35, 90, 0.07, 0.6]], eco: 0.28 },
  floresta: { lacos: [['floresta', 0.75], ['passaros', 0.22], ['vento', 0.14, 900]], avulsos: [[['arvore'], 22, 60, 0.12, 0.7], [['corvos'], 40, 120, 0.08, 0.9], [['cigarra'], 25, 70, 0.05, 0.8], [['p_folha1', 'p_folha2'], 14, 45, 0.1, 0.8]], eco: 0.2 },
  noite: { lacos: [['grilos', 0.9], ['vento', 0.25, 480]], avulsos: [[['sopro'], 35, 90, 0.08, 1, 0.8], [['arvore'], 24, 70, 0.1, 0.9], [['fera'], 70, 180, 0.07, 1, 0.8], [['p_folha1', 'p_folha2'], 18, 60, 0.12, 0.85]], eco: 0.3 },
  chuva: { lacos: [['chuva', 1], ['chuva_perto', 0.3]], avulsos: [[['trovao'], 35, 100, 0.22, 1]], eco: 0.08 },
  vento: { lacos: [['vento', 0.55], ['vento', 0.25, 300, 0.72]], avulsos: [[['arvore'], 18, 50, 0.16, 0.8, 0.85], [['sopro'], 22, 70, 0.12, 0.9, 0.7], [['porta'], 40, 120, 0.06, 1, 0.8]], eco: 0.32 },
  rio: { lacos: [['rio', 0.75], ['floresta', 0.25]], avulsos: [[['bolha1', 'bolha2'], 3, 10, 0.05, 0.4]], eco: 0.1 },
  pantano: { lacos: [['pantano', 1], ['grilos2', 0.2], ['vento', 0.2, 260, 0.7]], avulsos: [[['sapo1', 'sapo2', 'sapo3'], 2.5, 10, 0.14, 0.7], [['bolha1', 'bolha2'], 2, 7, 0.1, 0.4, 0.8], [['bolhas'], 16, 45, 0.08, 0.6, 0.75], [['mosca'], 25, 70, 0.05, 0.2], [['sopro'], 45, 120, 0.09, 1, 0.65], [['fera'], 80, 200, 0.08, 1, 0.65], [['corvo'], 30, 100, 0.08, 1, 0.85]], eco: 0.26 },
  caverna: { dentro: 1, lacos: [['gotas', 1.1], ['vento', 0.2, 260, 0.6]], avulsos: [[['sopro'], 25, 80, 0.12, 1, 0.6], [['p_pedra1'], 20, 70, 0.12, 0.9, 0.8]], eco: 0.6 },
  zumbido: { dentro: 1, lacos: [['eletrico', 1.6, 1200], ['gotas', 0.14]], avulsos: [[['estalo'], 14, 40, 0.06, 0.5, 1.4], [['porta'], 50, 140, 0.05, 1, 0.8]], eco: 0.2 }
};
// o clima soma as próprias camadas por cima de qualquer cena
export const DO_CLIMA = { chuvoso: [['chuva', 0.75]], tempestade: [['chuva', 0.8], ['chuva_perto', 0.2], ['vento', 0.28]], nevando: [['vento', 0.28, 900]], frio: [['vento', 0.22, 700]], neblina: [['vento', 0.12, 300, 0.7]], cinzas: [['vento', 0.25, 500, 0.8]], sangue: [['chuva', 0.8, 2400]], mofo: [], quente: [['grilos2', 0.1]], limpo: [] };

let ctx = null, geral, efeitos, saida, fora, abafa, seco, molhado, passosG, ligado = false, atual = null, chaveAtual = '', ultimoVol = 0.5, climaAtual = '', cena = null;
const buffers = new Map();
export function aplicarVolumes() { if (!ctx) return; const p = lerPrefs(); geral.gain.setTargetAtTime(p.volGeral, ctx.currentTime, 0.1); efeitos.gain.setTargetAtTime(p.volEfeitos, ctx.currentTime, 0.1); passosG.gain.setTargetAtTime(p.volEfeitos, ctx.currentTime, 0.1); if (ligado) saida.gain.setTargetAtTime(volume(), ctx.currentTime, 0.2); }
const volume = () => Math.max(0, Math.min(1, ultimoVol)) * 1.7 * lerPrefs().volAmbiente;
if (typeof window !== 'undefined') window.addEventListener('rpg:prefs', aplicarVolumes);
const G = (v, para) => { const g = ctx.createGain(); g.gain.value = v; if (para) g.connect(para); return g; };
const F = (tipo, f, para) => { const x = ctx.createBiquadFilter(); x.type = tipo; x.frequency.value = f; x.Q.value = 0.5; if (para) x.connect(para); return x; };
function contexto() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    ctx = new AC();
    const teto = ctx.createDynamicsCompressor(); teto.threshold.value = -8; teto.ratio.value = 8; teto.attack.value = 0.004; teto.release.value = 0.2; teto.connect(ctx.destination); // nada estoura
    geral = G(1, teto); efeitos = G(1, geral); saida = G(0, geral); passosG = G(1, geral);
    // eco de ambiente: reflexos que escurecem conforme somem
    const n = Math.floor(ctx.sampleRate * 2.6), ir = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let u = 0; for (let i = 0; i < n; i++) { const t = i / n, k = 0.1 + 0.75 * t; u = u * k + (Math.random() * 2 - 1) * (1 - k); d[i] = u * (1 - t) ** 2.6 * (i < 900 ? i / 900 : 1) * 2.2; } }
    const conv = ctx.createConvolver(); conv.buffer = ir; molhado = G(0.2, saida); conv.connect(molhado); seco = G(1, saida); seco.eco = conv;
    abafa = F('lowpass', 19000, seco); fora = G(1, abafa); aplicarVolumes();
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}
const BASE = (import.meta.env && import.meta.env.BASE_URL) || './';
function carregar(nome) {
  if (!buffers.has(nome)) buffers.set(nome, fetch(`${BASE}sons/${nome}.mp3`).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then((b) => ctx.decodeAudioData(b)).catch(() => { buffers.delete(nome); return null; }));
  return buffers.get(nome);
}
// laço sem emenda: duas cópias se cruzam; cada volta começa num ponto diferente, para o ouvido não decorar
function laco([nome, vol, corte, tom = 1], destino, c) {
  const g = G(0, destino), entra = corte ? F('lowpass', corte, g) : g; let vivo = true, t = null; const tocando = new Set();
  const volta = (b, ini) => {
    if (!vivo) return; const dur = b.duration / tom, x = Math.min(3.5, dur * 0.22), src = ctx.createBufferSource(), e = G(0, entra), t0 = Math.max(ctx.currentTime, ini), de = tocando.size ? 0 : Math.random() * b.duration * 0.5, fica = dur - de / tom;
    src.buffer = b; src.playbackRate.value = tom; src.connect(e); const ganho = (k) => Array.from({ length: 24 }, (_, i) => (k ? Math.sin((i / 23) * Math.PI / 2) : Math.cos((i / 23) * Math.PI / 2)));
    e.gain.setValueCurveAtTime(ganho(1), t0, x); e.gain.setValueCurveAtTime(ganho(0), t0 + fica - x, x); src.start(t0, de); src.stop(t0 + fica + 0.02); tocando.add(src); src.onended = () => { tocando.delete(src); e.disconnect(); };
    t = setTimeout(() => volta(b, t0 + fica - x), Math.max(60, (t0 + fica - x - ctx.currentTime - 0.5) * 1000));
  };
  carregar(nome).then((b) => { if (!b || !vivo) return; g.gain.setTargetAtTime(vol, ctx.currentTime, 1.1); volta(b, ctx.currentTime + 0.05); });
  const obj = { g, vol: (v) => g.gain.setTargetAtTime(v, ctx.currentTime, 0.5), fim: (s = 1.2) => { vivo = false; clearTimeout(t); g.gain.cancelScheduledValues(ctx.currentTime); g.gain.setTargetAtTime(0, ctx.currentTime, s / 3); setTimeout(() => { tocando.forEach((o) => { try { o.stop(); } catch { /* já parou */ } }); g.disconnect(); }, s * 1000 + 400); } };
  if (c) c.push(obj); return obj;
}
// som avulso: longe = mais baixo, mais escuro e com mais eco
export async function avulso(nome, { vol = 0.2, longe = 0, pan = 0, tom = 1, destino, quando = 0 } = {}) {
  const b = await carregar(nome); if (!b || !ctx || ctx.state !== 'running') return;
  const s = ctx.createBufferSource(), f = F('lowpass', 15000 * (1 - longe) ** 1.6 + 750), g = G(vol), p = ctx.createStereoPanner ? ctx.createStereoPanner() : G(1), eco = G(0.15 + longe * 0.9, seco.eco); if (p.pan) p.pan.value = Math.max(-1, Math.min(1, pan));
  s.buffer = b; s.playbackRate.value = tom; s.connect(f); f.connect(g); g.connect(p); p.connect(destino || fora); p.connect(eco); s.start(ctx.currentTime + quando); s.onended = () => { [f, g, p, eco].forEach((x) => x.disconnect()); };
}
const entre = (a, b) => a + Math.random() * (b - a);
function montar(tipo, clima) {
  const def = CENAS[tipo] || { lacos: [], avulsos: [] }, pecas = [], timers = new Set(); let viva = true;
  const daqui = def.dentro ? seco : fora;
  def.lacos.forEach((l) => laco(l, daqui, pecas)); (DO_CLIMA[clima] || []).filter(([n]) => !def.lacos.some((l) => l[0] === n && l[1] >= 0.5)).forEach((l) => laco(l, fora, pecas));
  const agenda = ([nomes, a, b, vol, longe, tom = 1], primeira) => { const t = setTimeout(() => { timers.delete(t); if (!viva) return; if (typeof document === 'undefined' || document.visibilityState === 'visible') avulso(nomes[Math.floor(Math.random() * nomes.length)], { vol: vol * entre(0.6, 1.25), longe: Math.min(1, longe * entre(0.75, 1.1)), pan: entre(-0.9, 0.9), tom: tom * entre(0.9, 1.1), destino: daqui }); agenda([nomes, a, b, vol, longe, tom]); }, entre(primeira ? a * 0.3 : a, primeira ? b * 0.6 : b) * 1000); timers.add(t); };
  def.avulsos.forEach((x) => agenda(x, true));
  if (molhado) molhado.gain.setTargetAtTime(def.eco || 0.15, ctx.currentTime, 1);
  return { fim: (s) => { viva = false; timers.forEach(clearTimeout); pecas.forEach((p) => p.fim(s)); }, usa: new Set([...def.lacos, ...(DO_CLIMA[clima] || [])].map((l) => l[0])) };
}
// Toca (ou troca, com passagem suave) o som ambiente. volume 0..1. Precisa de um clique do usuário antes (regra dos navegadores).
export function tocarAmbiente(tipo, vol = 0.5, clima = climaAtual) {
  if (!contexto()) return;
  ultimoVol = vol; ligado = true; saida.gain.setTargetAtTime(volume(), ctx.currentTime, 0.4);
  const chave = tipo + '|' + (clima || ''); if (chave === chaveAtual) return;
  const antes = cena; chaveAtual = chave; atual = tipo; climaAtual = clima || '';
  cena = montar(tipo, climaAtual); if (antes) { antes.fim(3); const fica = cena.usa; setTimeout(() => { antes.usa.forEach((n) => { if (cena && !cena.usa.has(n) && !fica.has(n) && !perto[n]) buffers.delete(n); }); }, 5000); }
}
export function pararAmbiente() { ligado = false; if (ctx && saida) saida.gain.setTargetAtTime(0, ctx.currentTime, 0.2); if (cena) cena.fim(0.6); cena = null; chaveAtual = ''; atual = null; Object.values(perto).forEach((p) => p.fim(0.6)); for (const k of Object.keys(perto)) delete perto[k]; }
export const audioLiberado = () => !!ctx && ctx.state === 'running';
export function liberarAudio() { contexto(); }
export const somAtual = () => ({ tipo: atual, clima: climaAtual, perto: Object.keys(perto), estado: ctx ? ctx.state : 'sem', ligado, prontos: [...buffers.keys()] });

// ---- o que está perto da câmera (chamado pela cena algumas vezes por segundo): fogo, rio e estar dentro de casa ----
const perto = {};
export function somPerto({ fogo = 0, rio = 0, dentro = false }) {
  if (!ctx || !ligado || ctx.state !== 'running') return;
  abafa.frequency.setTargetAtTime(dentro ? 620 : 19000, ctx.currentTime, 0.35); fora.gain.setTargetAtTime(dentro ? 0.5 : 1, ctx.currentTime, 0.35);
  [['lareira', fogo * 0.75], ['rio', rio * 0.6]].forEach(([n, v]) => { if (cena && cena.usa.has(n) && CENAS[atual]) v = 0; if (v > (perto[n] ? 0.008 : 0.03)) { if (!perto[n]) perto[n] = laco([n, v], n === 'rio' ? fora : seco); else perto[n].vol(v); } else if (perto[n]) { perto[n].fim(1.2); delete perto[n]; } });
}
export function somRaio(longe = 0.5) { if (ligado) avulso('trovao', { vol: 0.75 - longe * 0.4, longe, pan: entre(-0.6, 0.6), tom: entre(0.85, 1.05), quando: 0.15 + longe * 2.2 }); }
// ---- passos ----
const PE = { duro: ['p_madeira1', 'p_madeira2', 'p_madeira3'], madeira: ['p_madeira1', 'p_madeira2', 'p_madeira3'], pedra: ['p_pedra1'], cascalho: ['p_cascalho1'], terra: ['p_folha1', 'p_folha2'], neve: ['p_cascalho1'], lama: ['p_lama1'], agua: ['p_lama1', 'bolha2'] };
let ultPasso = 0;
export function somPasso(chao, dist, pan = 0, corrida = false) {
  if (!ctx || !ligado || ctx.state !== 'running' || dist > 24) return; const agora = performance.now(); if (agora - ultPasso < 55) return; ultPasso = agora;
  const l = PE[chao] || PE.terra, v = 0.34 / (1 + (dist / 5) ** 2); avulso(l[Math.floor(Math.random() * l.length)], { vol: v * (corrida ? 1.2 : 1) * entre(0.7, 1.1), longe: Math.min(0.85, dist / 26), pan, tom: entre(0.88, 1.12) * (chao === 'neve' ? 1.25 : 1), destino: passosG });
}

// efeitos de horror (curtos, tocam por cima do ambiente; respeitam o silenciar da mesa)
export function somHorror(tipo) {
  try { if (localStorage.getItem('rpgfichas:somMesa') === 'off') return; } catch { /* ok */ }
  const c = contexto(); if (!c) return;
  const extra = { sussurro: ['sopro', 0.5, 0.75], vulto: ['sopro', 0.6, 1.35], tremor: ['trovao', 0.8, 0.7], piscar: ['estalo', 0.25, 1.5] }[tipo]; if (extra) avulso(extra[0], { vol: extra[1], tom: extra[2], longe: 0.15, destino: efeitos });
  const t = c.currentTime, g = c.createGain(); g.connect(efeitos);
  const chiado = (seg, freq, q, tipoF = 'bandpass') => { const b = c.createBuffer(1, c.sampleRate * seg, c.sampleRate), d = b.getChannelData(0); let u = 0; for (let i = 0; i < d.length; i++) { u = (u + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = tipoF === 'lowpass' ? u * 3.5 : Math.random() * 2 - 1; } const s = c.createBufferSource(); s.buffer = b; const f = c.createBiquadFilter(); f.type = tipoF; f.frequency.value = freq; f.Q.value = q; s.connect(f); s.start(t); return f; };
  const env = (pts) => { g.gain.setValueAtTime(0.0001, t); pts.forEach(([s, v]) => g.gain.linearRampToValueAtTime(Math.max(0.0001, v), t + s)); };
  if (tipo === 'tremor') { chiado(2.2, 120, 0.7, 'lowpass').connect(g); env([[0.15, 0.95], [1.2, 0.6], [2.1, 0]]); }
  else if (tipo === 'piscar') { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 58; o.connect(g); o.start(t); o.stop(t + 4); g.gain.setValueAtTime(0, t); for (let i = 0; i < 26; i++) g.gain.setValueAtTime(Math.random() > 0.45 ? 0.06 : 0, t + i * 0.15); g.gain.setValueAtTime(0, t + 3.95); }
  else if (tipo === 'blackout') { const o = c.createOscillator(); o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(28, t + 0.9); o.connect(g); o.start(t); o.stop(t + 1.2); env([[0.02, 0.7], [1.1, 0]]); }
  else if (tipo === 'vulto') { const f = chiado(1.6, 300, 1.5); f.frequency.linearRampToValueAtTime(2200, t + 0.6); f.frequency.linearRampToValueAtTime(200, t + 1.5); f.connect(g); env([[0.5, 0.5], [0.8, 0.35], [1.5, 0]]); }
  else if (tipo === 'sussurro') { const f = chiado(6, 2600, 5); for (let i = 0; i < 24; i++) f.frequency.linearRampToValueAtTime(1200 + Math.random() * 2600, t + i * 0.25); f.connect(g); g.gain.setValueAtTime(0, t); for (let i = 0; i < 30; i++) g.gain.linearRampToValueAtTime(Math.random() > 0.35 ? 0.1 + Math.random() * 0.18 : 0.01, t + 0.2 + i * 0.18); g.gain.linearRampToValueAtTime(0, t + 5.9); }
}
