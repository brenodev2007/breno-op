import { centroDaPeca } from './construcao.js';

// O enigma das seis runas da gruta de Cruachan: as pedras ficam escondidas pelos pontos de interesse,
// os personagens as acham, carregam e encaixam nos nichos da parede. Tudo fica nas próprias peças:
//   runa no chão: { k: 'runa_sol', x, z, y }
//   na mão:       { ..., com: idDoBoneco }
//   no nicho:     { ..., parede: idDaParede, nicho: 0..5 } (0 = o da esquerda, olhando de frente)
//   orig: onde ela estava antes de alguém mexer (para o mestre recolocar tudo)

export const RUNAS = { sol: 'Sol', nuvem: 'Nuvem', montanha: 'Montanha', arvore: 'Árvore', terra: 'Terra', rio: 'Rio' };
// a ordem que acende a parede, da esquerda para a direita
export const ORDEM = ['sol', 'nuvem', 'montanha', 'arvore', 'terra', 'rio'];
export const ALCANCE = 1.8;       // em casas: pegar uma pedra no chão
export const ALCANCE_NICHO = 3.2; // da parede (os nichos ficam no alto, a mão alcança de mais longe)

export const ehRuna = (p) => !!p && typeof p.k === 'string' && p.k.startsWith('runa_') && !!RUNAS[p.k.slice(5)];
export const tipoDe = (p) => p.k.slice(5);
export const nomeRuna = (t) => 'Runa ' + (t === 'arvore' || t === 'montanha' || t === 'nuvem' || t === 'terra' ? 'da ' : 'do ') + RUNAS[t];

// os seis nichos da parede, nas medidas dela (a parede é um arco de raio 6 com a frente para +z)
const R = 6, L = 1.5;
export const NICHOS = Array.from({ length: 6 }, (_, i) => { const a = Math.PI + (-0.5 + i / 5) * L * 0.8; return { x: Math.sin(a) * (R - 0.02), y: 1.55, z: R + Math.cos(a) * (R - 0.02), giro: a + Math.PI }; }).sort((a, b) => a.x - b.x);

// onde fica o nicho i de uma parede, em casas (x, z), e a altura e o giro dele
export function nichoEm(w, i) {
  const [cx, cz] = centroDaPeca(w), n = NICHOS[i], s = w.s || 1, r = w.r || 0, c = Math.cos(r), sn = Math.sin(r);
  return { x: cx + (n.x * c + n.z * sn) * s, z: cz + (-n.x * sn + n.z * c) * s, y: n.y * s, giro: n.giro + r, s };
}
export const paredesDe = (tab) => (tab.pecas || []).filter((p) => p.k === 'parede_nichos');
export const runasDe = (tab) => (tab.pecas || []).filter(ehRuna);
export const temRunas = (tab) => runasDe(tab).length > 0 && paredesDe(tab).length > 0;
// quem carrega ainda está no mapa? (o boneco saiu: a pedra fica no chão onde estava)
export const carregador = (tab, p) => (p.com ? (tab.tokens || []).find((t) => t.id === p.com) || null : null);
export const naParede = (tab, p) => (p.parede != null && Number.isInteger(p.nicho) ? paredesDe(tab).find((w) => w.id === p.parede) || null : null);

// onde a pedra está agora, em casas
export function ondeEsta(tab, p) {
  const t = carregador(tab, p); if (t) return { x: t.x, z: t.z, onde: 'mao' };
  const w = naParede(tab, p); if (w) { const n = nichoEm(w, p.nicho); return { x: n.x, z: n.z, onde: 'nicho' }; }
  const [x, z] = centroDaPeca(p); return { x, z, onde: 'chao' };
}
export const ocupante = (tab, paredeId, i) => runasDe(tab).find((p) => p.parede === paredeId && p.nicho === i && !carregador(tab, p)) || null;
// as pedras de cada nicho da parede, e se a ordem está certa
export function situacao(tab, w) {
  const nichos = NICHOS.map((_, i) => { const p = ocupante(tab, w.id, i); return p ? tipoDe(p) : null; });
  const cheio = nichos.every(Boolean);
  return { nichos, n: nichos.filter(Boolean).length, cheio, certo: cheio && nichos.every((t, i) => t === ORDEM[i]) };
}
export const naMao = (tab, tokId) => runasDe(tab).filter((p) => p.com === tokId);
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// aplica um pedido (de qualquer um que está na mesa) no tabuleiro n, que já é uma cópia.
// Devolve '' se deu certo, ou o motivo de não dar.
//   { acao: 'pegar', peca, t } · { acao: 'por', peca, t, parede, nicho } · { acao: 'largar', peca, t } · { acao: 'recolocar' } (só o mestre)
export function aplicarRuna(n, ped) {
  if (!ped || typeof ped !== 'object') return 'Pedido inválido.';
  const pecas = n.pecas || [];
  if (ped.acao === 'recolocar') {
    let m = 0; pecas.forEach((p) => { if (!ehRuna(p) || (!p.orig && !p.com && p.parede == null)) return; if (p.orig) { [p.x, p.z, p.y, p.r] = p.orig; } delete p.com; delete p.parede; delete p.nicho; delete p.orig; m++; });
    return m ? '' : 'As runas já estão nos lugares de onde saíram.';
  }
  const tok = (n.tokens || []).find((t) => t.id === ped.t); if (!tok) return 'Escolha o seu personagem no mapa primeiro.';
  if (tok.pvMax > 0 && tok.pv <= 0) return 'Caído, o personagem não consegue.';
  const p = pecas.find((q) => q.id === ped.peca); if (!ehRuna(p)) return 'Essa pedra não está mais aqui.';
  const aqui = { x: tok.x, z: tok.z };
  if (ped.acao === 'pegar') {
    if (p.com === tok.id) return '';
    if (carregador(n, p)) return 'Outra pessoa já está com essa pedra.';
    const o = ondeEsta(n, p); if (dist(aqui, o) > (o.onde === 'nicho' ? ALCANCE_NICHO : ALCANCE)) return 'Longe demais: chegue mais perto.';
    if (!p.orig && o.onde === 'chao') p.orig = [p.x, p.z, p.y || 0, p.r || 0];
    delete p.parede; delete p.nicho; p.com = tok.id;
    return '';
  }
  if (ped.acao === 'por') {
    if (p.com !== tok.id) return 'Você não está com essa pedra.';
    const w = paredesDe(n).find((q) => q.id === ped.parede), i = ped.nicho;
    if (!w || !Number.isInteger(i) || i < 0 || i >= NICHOS.length) return 'Esse nicho não existe.';
    if (ocupante(n, w.id, i)) return 'Esse nicho já tem uma pedra.';
    const c = nichoEm(w, i); if (dist(aqui, c) > ALCANCE_NICHO) return 'Chegue mais perto da parede.';
    delete p.com; p.parede = w.id; p.nicho = i; p.x = Math.round(c.x); p.z = Math.round(c.z); p.y = 0;
    return '';
  }
  if (ped.acao === 'largar') {
    if (p.com !== tok.id) return 'Você não está com essa pedra.';
    delete p.com; p.x = tok.x; p.z = tok.z; p.y = 0;
    return '';
  }
  return 'Pedido inválido.';
}

// o que dá para fazer daqui (o mais perto primeiro): pegar uma pedra, ou encaixar a da mão num nicho vazio
export function acoesPerto(tab, tok, escolhida) {
  if (!tok) return [];
  const aqui = { x: tok.x, z: tok.z }, l = [], mao = naMao(tab, tok.id), usar = mao.find((p) => p.id === escolhida) || mao[0];
  runasDe(tab).forEach((p) => { if (p.com) return; const o = ondeEsta(tab, p), d = dist(aqui, o); if (d <= (o.onde === 'nicho' ? ALCANCE_NICHO : ALCANCE)) l.push({ acao: 'pegar', peca: p.id, d: d + (o.onde === 'nicho' ? 1 : 0) }); });
  if (usar) paredesDe(tab).forEach((w) => NICHOS.forEach((_, i) => { if (ocupante(tab, w.id, i)) return; const d = dist(aqui, nichoEm(w, i)); if (d <= ALCANCE_NICHO) l.push({ acao: 'por', peca: usar.id, parede: w.id, nicho: i, d: d - 0.5 }); }));
  return l.sort((a, b) => a.d - b.d);
}
