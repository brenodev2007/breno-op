import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase, apagarArquivo } from '../nuvem.js';

export const TAB0 = { cols: 20, rows: 14, mapa: null, tokens: [] };
const chaveLocal = (id) => 'rpgfichas:tabuleiro:' + (id || 'teste');
const lerLocal = (id) => { try { return { ...TAB0, ...(JSON.parse(localStorage.getItem(chaveLocal(id))) || {}) }; } catch { return { ...TAB0 }; } };
const gravarLocal = (id, t) => { try { localStorage.setItem(chaveLocal(id), JSON.stringify(t)); } catch { /* sem espaço */ } };

// Estado do tabuleiro. Na nuvem: ao vivo para todos da campanha. Sem nuvem: tabuleiro de teste local.
export function useTabuleiro({ camp, nuvem, mestre }) {
  const naNuvem = !!(camp.nuvemId && nuvem.user && supabase);
  const [tab, setTab] = useState(() => (naNuvem ? null : lerLocal(camp.id)));
  const [erro, setErro] = useState('');
  const pendente = useRef(null);
  const tabRef = useRef(null); tabRef.current = tab;

  // carregar + tempo real
  useEffect(() => {
    if (!naNuvem) { setTab(lerLocal(camp.id)); return undefined; }
    let vivo = true;
    (async () => {
      const { data, error } = await supabase.from('tabuleiros').select('dados').eq('campanha_id', camp.nuvemId).maybeSingle();
      if (!vivo) return;
      if (error) { setErro(error.code === 'PGRST205' ? 'O tabuleiro ainda não foi criado no banco (rode o supabase/005_tabuleiro.sql).' : error.message); setTab({ ...TAB0 }); return; }
      if (data) setTab({ ...TAB0, ...data.dados });
      else if (mestre) {
        await supabase.from('tabuleiros').insert({ campanha_id: camp.nuvemId, dados: TAB0 });
        setTab({ ...TAB0 });
      } else setTab({ ...TAB0 });
    })();
    const ch = supabase.channel('tab-' + camp.nuvemId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tabuleiros', filter: 'campanha_id=eq.' + camp.nuvemId }, (p) => {
        if (p.new && p.new.dados && !pendente.current) setTab({ ...TAB0, ...p.new.dados });
      })
      .subscribe();
    return () => { vivo = false; supabase.removeChannel(ch); };
  }, [naNuvem, camp.id, camp.nuvemId, mestre]);

  // alterações estruturais (só mestre): adicionar/remover boneco, mapa, tamanho
  const editar = useCallback((fn) => {
    setTab((t) => {
      const n = JSON.parse(JSON.stringify(t || TAB0)); fn(n);
      if (!naNuvem) gravarLocal(camp.id, n);
      else {
        clearTimeout(pendente.current);
        pendente.current = setTimeout(async () => {
          const { error } = await supabase.from('tabuleiros').upsert({ campanha_id: camp.nuvemId, dados: n, atualizado_em: new Date().toISOString() });
          pendente.current = null;
          if (error) setErro(error.message);
        }, 350);
      }
      return n;
    });
  }, [naNuvem, camp.id, camp.nuvemId]);

  // mover e/ou virar um boneco (jogador só mexe no seu — o banco confere).
  // Sem "olhar", o boneco fica virado para a direção em que andou.
  const mover = useCallback(async (id, x, z, olhar) => {
    const atual = (tabRef.current || TAB0).tokens.find((k) => k.id === id); if (!atual) return;
    const antes = { x: atual.x, z: atual.z, olhar: atual.olhar || 0 };
    const novoOlhar = olhar !== undefined ? olhar
      : (x !== atual.x || z !== atual.z) ? Math.atan2(x - atual.x, z - atual.z) : antes.olhar;
    setTab((t) => {
      const n = JSON.parse(JSON.stringify(t));
      const tok = n.tokens.find((k) => k.id === id); if (!tok) return t;
      tok.x = x; tok.z = z; tok.olhar = novoOlhar;
      if (!naNuvem) gravarLocal(camp.id, n);
      return n;
    });
    if (!naNuvem) return;
    let { error } = await supabase.rpc('mover_token', { c: camp.nuvemId, t: id, nx: x, nz: z, nolhar: novoOlhar });
    // banco sem o 006: só andar ainda funciona (sem guardar para onde olha)
    const semFuncao = error && (error.code === 'PGRST202' || /could not find the function/i.test(error.message));
    if (semFuncao && olhar === undefined) ({ error } = await supabase.rpc('mover_token', { c: camp.nuvemId, t: id, nx: x, nz: z }));
    else if (semFuncao) error = { message: 'Para girar o boneco, rode o supabase/006_girar_boneco.sql no Supabase.' };
    if (error) {
      setErro(/não é seu/i.test(error.message) ? 'Você só pode mexer no seu personagem.' : error.message);
      setTab((t) => { const n = JSON.parse(JSON.stringify(t)); const tok = n.tokens.find((k) => k.id === id); if (tok) Object.assign(tok, antes); return n; });
    }
  }, [naNuvem, camp.id, camp.nuvemId]);

  // girar no lugar (passo em radianos; positivo = sentido anti-horário visto de cima)
  const girar = useCallback((id, passo) => {
    const tok = (tabRef.current || TAB0).tokens.find((k) => k.id === id); if (!tok) return;
    let o = (tok.olhar || 0) + passo;
    o = Math.round(Math.atan2(Math.sin(o), Math.cos(o)) * 1000) / 1000; // mantém entre -π e π
    if (mestre) { editar((n) => { const k = n.tokens.find((x) => x.id === id); if (k) k.olhar = o; }); return; } // mestre grava o tabuleiro direto
    mover(id, tok.x, tok.z, o);
  }, [mover, mestre, editar]);

  // só o mestre tira monstros/NPCs do tabuleiro (o banco também só deixa o mestre editar)
  const remover = useCallback((id) => {
    if (!mestre) return null;
    const tok = (tabRef.current || TAB0).tokens.find((k) => k.id === id);
    if (!tok || tok.tipo === 'pj') return null;
    editar((n) => { n.tokens = n.tokens.filter((t) => t.id !== id); });
    return tok;
  }, [mestre, editar]);

  // aparência do boneco (imagem/modelo). Mestre edita direto; jogador só o próprio, via banco.
  const visual = useCallback(async (id, imagem, modelo) => {
    if (!naNuvem || mestre) { editar((n) => { const t = n.tokens.find((k) => k.id === id); if (t) { t.imagem = imagem || null; t.modelo = modelo || null; } }); return; }
    setTab((t) => { const n = JSON.parse(JSON.stringify(t)); const k = n.tokens.find((x) => x.id === id); if (k) { k.imagem = imagem || null; k.modelo = modelo || null; } return n; });
    const { error } = await supabase.rpc('visual_token', { c: camp.nuvemId, t: id, img: imagem || null, mdl: modelo || null });
    if (error) setErro(error.message);
  }, [naNuvem, mestre, editar, camp.nuvemId]);

  // formas do boneco (lista de imagens + a em uso). Mestre edita direto; jogador só o próprio, via banco.
  const imagens = useCallback(async (id, lista, atual) => {
    const aplicar = (k) => { k.imagens = lista; k.imagem = atual || lista[0] || null; if (k.imagem) k.modelo = null; };
    if (!naNuvem || mestre) { editar((n) => { const t = n.tokens.find((k) => k.id === id); if (t) aplicar(t); }); return; }
    setTab((t) => { const n = JSON.parse(JSON.stringify(t)); const k = n.tokens.find((x) => x.id === id); if (k) aplicar(k); return n; });
    const { error } = await supabase.rpc('imagens_token', { c: camp.nuvemId, t: id, imgs: lista, img: atual || lista[0] || null });
    if (error) setErro(error.code === 'PGRST202' || /could not find the function/i.test(error.message) ? 'Para guardar as formas do boneco, rode o supabase/007_formas_boneco.sql no Supabase.' : error.message);
  }, [naNuvem, mestre, editar, camp.nuvemId]);

  // Depois de trocar mapa/token: se o arquivo antigo não é mais usado em lugar nenhum, apaga do Storage
  const limparOrfao = useCallback((url, outrosUsos = '') => {
    if (!naNuvem || !url || typeof url !== 'string' || url.startsWith('data:') || url.startsWith('blob:')) return;
    setTimeout(() => {
      const atual = JSON.stringify(tabRef.current || {}) + outrosUsos;
      if (!atual.includes(url)) apagarArquivo(nuvem.user && nuvem.user.id, url);
    }, 2500);
  }, [naNuvem, nuvem.user]);

  return { tab, editar, mover, girar, remover, visual, imagens, limparOrfao, erro, limparErro: () => setErro(''), naNuvem };
}
