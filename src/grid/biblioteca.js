import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../nuvem.js';
import { gravarDado, lerDado } from '../armazem.js';

// Biblioteca do mestre (estilo tabletop): personagens/NPCs reutilizáveis em qualquer campanha,
// organizados em pastas ("NPCs/Vilões"). Cada item pode ter várias imagens (variações).
// Com conta: salva na nuvem (tabela "biblioteca"); sem conta: só neste aparelho.
const CHAVE = 'rpgfichas:biblioteca';
const CAMPOS = ['nome', 'tipo', 'cor', 'pele', 'cabelo', 'altura', 'porte', 'imagem', 'imagens', 'modelo', 'pvMax', 'luz', 'luzCor', 'pasta'];
const novoId = () => 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// pasta: caminho com "/" ("" = raiz). Remove espaços e barras sobrando.
export const limparPasta = (p) => String(p || '').split('/').map((s) => s.trim()).filter(Boolean).join('/');
export const paiDe = (p) => { const i = p.lastIndexOf('/'); return i < 0 ? '' : p.slice(0, i); };
export const nomeDaPasta = (p) => p.slice(p.lastIndexOf('/') + 1);

// lista de imagens de um item/boneco (a atual sempre entra)
export const imagensDe = (t) => {
  const l = Array.isArray(t.imagens) ? t.imagens.filter(Boolean) : [];
  if (t.imagem && !l.includes(t.imagem)) l.unshift(t.imagem);
  return l;
};

export const modeloDe = (t, pasta) => {
  const m = { id: novoId() };
  CAMPOS.forEach((k) => { if (t[k] !== undefined && t[k] !== null) m[k] = t[k]; });
  m.tipo = m.tipo || 'npc';
  const imgs = imagensDe(t); if (imgs.length) { m.imagens = imgs; m.imagem = t.imagem || imgs[0]; }
  m.pasta = limparPasta(pasta !== undefined ? pasta : t.pasta);
  return m;
};

// boneco novo a partir de um item da biblioteca
export const tokenDe = (m, id, x, z) => {
  const imgs = imagensDe(m);
  const t = { ...m, id, bib: m.id, pv: m.pvMax || 0, pvMax: m.pvMax || 0, x, z, olhar: 0 };
  if (m.classe === 'objeto' || m.tipo === 'objeto') { t.tipo = 'objeto'; t.pv = 0; t.pvMax = 0; } // construção/objeto: não vira boneco nem personagem
  delete t.pasta; delete t.classe;
  if (imgs.length) { t.imagens = imgs; t.imagem = m.imagem || imgs[0]; }
  return t;
};

// formato antigo era só um array de itens
const ler = (d) => (Array.isArray(d) ? { itens: d, pastas: [] } : { itens: (d && d.itens) || [], pastas: (d && d.pastas) || [] });

export function useBiblioteca(user) {
  const uid = user && user.id;
  const [dados, setDados] = useState(() => { try { return ler(JSON.parse(lerDado(CHAVE))); } catch { return ler(null); } });
  const pronto = useRef(false);

  useEffect(() => {
    pronto.current = false;
    if (!uid || !supabase) { pronto.current = true; return; }
    supabase.from('biblioteca').select('dados').eq('dono_id', uid).maybeSingle().then(({ data, error }) => {
      if (!error && data && data.dados) setDados(ler(data.dados));
      pronto.current = true;
    });
  }, [uid]);

  useEffect(() => {
    gravarDado(CHAVE, JSON.stringify(dados));
    if (!uid || !supabase || !pronto.current) return undefined;
    const t = setTimeout(() => { supabase.from('biblioteca').upsert({ dono_id: uid, dados, atualizado_em: new Date().toISOString() }).then(() => {}); }, 600);
    return () => clearTimeout(t);
  }, [dados, uid]);

  const mudarItens = useCallback((fn) => setDados((d) => ({ ...d, itens: fn(d.itens) })), []);

  // salvar um boneco do tabuleiro (substitui o de mesmo nome na mesma pasta)
  const salvar = useCallback((token, pasta = 'NPCs') => mudarItens((l) => {
    const m = modeloDe(token, pasta);
    return [m, ...l.filter((x) => !(x.nome === m.nome && (x.pasta || '') === m.pasta))].slice(0, 1000);
  }), [mudarItens]);
  const adicionar = useCallback((novos) => mudarItens((l) => [...novos.map((n) => ({ ...n, id: n.id || novoId(), tipo: n.tipo || 'npc', pasta: limparPasta(n.pasta) })), ...l].slice(0, 1000)), [mudarItens]);
  const atualizar = useCallback((id, fn) => mudarItens((l) => l.map((x) => { if (x.id !== id) return x; const n = JSON.parse(JSON.stringify(x)); fn(n); return n; })), [mudarItens]);
  const remover = useCallback((id) => mudarItens((l) => l.filter((x) => x.id !== id)), [mudarItens]);

  // pastas: as criadas à mão + as que têm itens (e todos os "pais" delas)
  const todas = new Set();
  const incluir = (p) => { let q = limparPasta(p); while (q) { todas.add(q); q = paiDe(q); } };
  dados.pastas.forEach(incluir); dados.itens.forEach((i) => incluir(i.pasta));
  const pastas = [...todas].sort((a, b) => a.localeCompare(b, 'pt-BR'));

  const criarPasta = useCallback((p) => { const q = limparPasta(p); if (q) setDados((d) => (d.pastas.includes(q) ? d : { ...d, pastas: [...d.pastas, q] })); return q; }, []);
  const trocaPrefixo = (p, de, para) => (p === de ? para : p.startsWith(de + '/') ? limparPasta(para + p.slice(de.length)) : p);
  const renomearPasta = useCallback((de, para) => {
    const a = limparPasta(de), b = limparPasta(para); if (!a || !b || a === b) return;
    setDados((d) => ({ pastas: d.pastas.map((p) => trocaPrefixo(p, a, b)), itens: d.itens.map((i) => ({ ...i, pasta: trocaPrefixo(i.pasta || '', a, b) })) }));
  }, []);
  // apagar pasta: o que estava dentro sobe para a pasta de cima (nada é perdido)
  const apagarPasta = useCallback((p) => {
    const a = limparPasta(p); if (!a) return; const pai = paiDe(a);
    setDados((d) => ({ pastas: d.pastas.filter((x) => x !== a).map((x) => trocaPrefixo(x, a, pai)).filter(Boolean), itens: d.itens.map((i) => ({ ...i, pasta: trocaPrefixo(i.pasta || '', a, pai) })) }));
  }, []);

  return { itens: dados.itens, pastas, salvar, adicionar, atualizar, remover, criarPasta, renomearPasta, apagarPasta };
}
