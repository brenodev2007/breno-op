// Elenco da sessão: inimigos e NPCs que o mestre prepara antes do jogo.
// Fica nas anotações do mestre (admin da campanha, que só ele lê), nunca no tabuleiro:
// nem o nome nem a aparência chegam ao aparelho dos jogadores até o mestre pôr ou revelar no mapa.
// item: { id, tipo: 'inimigo'|'npc', nome, apelido, pv, altura, cor, imagem, imagens, notas, lugares: [{ id, cena, x, z, olhar }] }
import { casasInternas } from './construcao.js';
import { imagensDe } from './biblioteca.js';

export const TIPOS_ELENCO = { inimigo: 'Inimigos', npc: 'NPCs' };
export const PREFIXO = 'oc:';
export const ehOculto = (id) => typeof id === 'string' && id.startsWith(PREFIXO);
export const novoItem = (id, tipo) => ({ id, tipo, nome: '', apelido: '', pv: '', altura: 1, cor: tipo === 'inimigo' ? '#8a3b2e' : '#4d6b57', imagem: null, imagens: [], notas: '', lugares: [] });
export const elencoDe = (admin, sid) => (((admin.sessoes || []).find((s) => s.id === sid) || {}).elenco || []);
// muda o elenco de uma sessão (dentro de salvarAdmin)
export const mudarElenco = (admin, sid, fn) => { const s = (admin.sessoes || []).find((x) => x.id === sid); if (s) s.elenco = fn(s.elenco || []) || s.elenco || []; };

// boneco que vai para o mapa. Só o que os jogadores podem ver: as notas e o nome verdadeiro (se houver apelido) ficam com o mestre
export function tokenDoElenco(item, id, x, z, n = 1, olhar = 0) {
  const l = imagensDe(item), nome = (item.apelido || '').trim() || item.nome || (item.tipo === 'inimigo' ? 'Inimigo' : 'NPC'), pv = Math.max(0, +item.pv || 0);
  return { id, tipo: 'npc', elenco: item.id, nome: n > 1 ? nome + ' ' + n : nome, cor: item.cor, altura: +item.altura || 1, pele: 1, pv, pvMax: pv, x, z, olhar, ...(l.length ? { imagens: l, imagem: item.imagem || l[0] } : {}) };
}
export const noMapa = (item, tab) => (tab.tokens || []).filter((t) => t.elenco === item.id);
// número do próximo boneco igual (Afogado, Afogado 2, Afogado 3…)
export function proximoNumero(item, tab) {
  const usados = new Set(noMapa(item, tab).map((t) => +((/ (\d+)$/.exec(t.nome) || [])[1] || 1)));
  let n = 1; while (usados.has(n)) n++; return n;
}
// posições escondidas viram bonecos só na tela do mestre
export function fantasmas(elenco, cena) {
  return elenco.flatMap((it) => (it.lugares || []).filter((l) => l.cena === cena).map((l, i) => ({ ...tokenDoElenco(it, PREFIXO + l.id, l.x, l.z, i + 1, l.olhar || 0), nome: (it.nome || 'Sem nome') + ' · escondido', oculto: true })));
}

// ---- dentro das casas: o jogador só vê quem está lá dentro quando o personagem dele também está ----
export const casaDoBoneco = (tab, t) => { const p = casasInternas(tab).get(t.x + ',' + t.z); return p ? p.id : null; };
export const casasAbertas = (tab, tokens) => [...new Set(tokens.map((t) => casaDoBoneco(tab, t)).filter(Boolean))];
export const visivelNaCasa = (tab, t, abertas) => { const c = casaDoBoneco(tab, t); return !c || abertas.includes(c); };

// ---- ligação com a aba Arquivos ----
// Um arquivo marcado como inimigo ou NPC aparece sozinho no elenco da sessão e acompanha o que mudar no arquivo.
export const CLASSES = { inimigo: 'Inimigo', npc: 'NPC', pj: 'Personagem', objeto: 'Objeto de cenário' };
// devolve o elenco atualizado, ou null se não há nada a mudar
export function elencoComArquivos(elenco, itens, novoId) {
  const por = new Map(itens.map((i) => [i.id, i])), iguais = (a, b) => JSON.stringify(a) === JSON.stringify(b); let mudou = false;
  let l = elenco.filter((x) => { const it = x.bib && por.get(x.bib); const sai = !!it && (it.classe !== 'inimigo' && it.classe !== 'npc'); if (sai) mudou = true; return !sai; }).map((x) => {
    const it = x.bib && por.get(x.bib); if (!it) return x;
    const imgs = imagensDe(it), n = { ...x, tipo: it.classe, nome: it.nome || x.nome, imagens: imgs, imagem: it.imagem || imgs[0] || null, pv: x.pv || (+it.pvMax > 0 ? String(it.pvMax) : '') };
    if (x.arqPv !== it.pvMax) { n.pv = +it.pvMax > 0 ? String(it.pvMax) : n.pv; n.arqPv = it.pvMax; }
    if (iguais(n, x)) return x; mudou = true; return n;
  });
  const tem = new Set(l.map((x) => x.bib).filter(Boolean));
  itens.forEach((it) => { if ((it.classe === 'inimigo' || it.classe === 'npc') && !tem.has(it.id)) { const imgs = imagensDe(it); l = [...l, { ...novoItem(novoId(), it.classe), bib: it.id, nome: it.nome || '', cor: it.cor || novoItem('', it.classe).cor, altura: it.altura || 1, pv: +it.pvMax > 0 ? String(it.pvMax) : '', arqPv: it.pvMax, imagens: imgs, imagem: it.imagem || imgs[0] || null }]; mudou = true; } });
  return mudou ? l : null;
}
