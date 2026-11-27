import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../nuvem.js';

// Biblioteca de NPCs do mestre: modelos de boneco reutilizáveis em qualquer campanha.
// Com conta: salva na nuvem (tabela "biblioteca"); sem conta: só neste aparelho.
const CHAVE = 'rpgfichas:biblioteca';
const CAMPOS = ['nome', 'tipo', 'cor', 'pele', 'cabelo', 'altura', 'porte', 'imagem', 'modelo', 'pvMax', 'luz', 'luzCor'];
export const modeloDe = (t) => { const m = { id: 'b' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5) }; CAMPOS.forEach((k) => { if (t[k] !== undefined && t[k] !== null) m[k] = t[k]; }); m.tipo = m.tipo || 'npc'; return m; };

export function useBiblioteca(user) {
  const uid = user && user.id;
  const [itens, setItens] = useState(() => { try { return JSON.parse(localStorage.getItem(CHAVE)) || []; } catch { return []; } });
  const pronto = useRef(false);

  useEffect(() => {
    pronto.current = false;
    if (!uid || !supabase) { pronto.current = true; return; }
    supabase.from('biblioteca').select('dados').eq('dono_id', uid).maybeSingle().then(({ data, error }) => {
      if (!error && data && Array.isArray(data.dados)) setItens(data.dados);
      pronto.current = true;
    });
  }, [uid]);

  useEffect(() => {
    try { localStorage.setItem(CHAVE, JSON.stringify(itens)); } catch { /* sem espaço */ }
    if (!uid || !supabase || !pronto.current) return undefined;
    const t = setTimeout(() => { supabase.from('biblioteca').upsert({ dono_id: uid, dados: itens, atualizado_em: new Date().toISOString() }).then(() => {}); }, 600);
    return () => clearTimeout(t);
  }, [itens, uid]);

  const salvar = useCallback((token) => setItens((l) => [modeloDe(token), ...l.filter((x) => x.nome !== token.nome)].slice(0, 200)), []);
  const remover = useCallback((id) => setItens((l) => l.filter((x) => x.id !== id)), []);
  return { itens, salvar, remover };
}
