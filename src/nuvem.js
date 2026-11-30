// Sincronização com o Supabase.
// O navegador continua sendo a fonte principal (funciona offline). A nuvem guarda
// campanhas, fichas (as suas) e a galeria das campanhas; imagens vão para o Storage.
import { useCallback, useEffect, useRef, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import { migrar, copiaAgora } from './store.js';
import { lerCodigo } from './codigo.js';
import { apagarDado, gravarDado, lerDado, lerObjeto } from './armazem.js';

// Limpa erros comuns ao colar as variáveis (aspas, espaços, "NOME=valor", barra no fim)
const limpar = (v, nome) => {
  let x = String(v || '').trim();
  if (x.startsWith(nome + '=')) x = x.slice(nome.length + 1).trim();
  x = x.replace(/^["'`]+|["'`]+$/g, '').trim();
  return x;
};
let URL_SB = limpar(import.meta.env.VITE_SUPABASE_URL, 'VITE_SUPABASE_URL').replace(/\/+$/, '').replace(/\/(rest|auth)\/v1$/, '');
if (URL_SB && !/^https?:\/\//.test(URL_SB)) URL_SB = 'https://' + URL_SB;
const CHAVE = limpar(import.meta.env.VITE_SUPABASE_ANON_KEY, 'VITE_SUPABASE_ANON_KEY');
export const SUPABASE_HOST = (() => { try { return new URL(URL_SB).host; } catch { return URL_SB || '(vazio)'; } })();
let cliente = null;
try { cliente = URL_SB && CHAVE ? createClient(URL_SB, CHAVE) : null; } catch (e) { console.error('Supabase mal configurado:', e); }
export const supabase = cliente;

const ATRASO = 1500;
const CONVITE = 'rpgfichas:convite';

// ---- metadados locais da sincronização (por usuário) ----
// p: personagens · g: galeria → { [idLocal]: { id: uuid na nuvem, snap: JSON enviado, em: ms } }
const chaveMeta = (uid) => 'rpgfichas:nuvem2:' + uid;
const lerMeta = (uid) => {
  try {
    const m = JSON.parse(lerDado(chaveMeta(uid)));
    if (m) return { p: {}, g: {}, c: {}, ...m };
    // versão anterior guardava só { idLocal: { id, snap, em } } das fichas: aproveita para não duplicar
    const velho = JSON.parse(lerDado('rpgfichas:nuvem:' + uid));
    return { p: velho && typeof velho === 'object' ? velho : {}, g: {}, c: {} };
  } catch { return { p: {}, g: {}, c: {} }; }
};
// id na nuvem de um personagem local (ou null se ainda não foi enviado)
export const idNuvemDe = (userId, idLocal) => { const o = lerObjeto(chaveMeta(userId)), m = ((o && o.p) || lerMeta(userId).p)[idLocal]; return m ? m.id : null; };
const gravarMeta = (uid, m) => gravarDado(chaveMeta(uid), JSON.stringify(m));
const limparMeta = (uid) => apagarDado(chaveMeta(uid));

export const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
  const r = (Math.random() * 16) | 0; return (c === 'x' ? r : (r & 3) | 8).toString(16);
}));
const ehData = (u) => typeof u === 'string' && u.startsWith('data:');

// Envia uma imagem em data URL para o Storage e devolve o link público
export async function subirImagem(userId, dataUrl) {
  const blob = await (await fetch(dataUrl)).blob();
  const tipo = blob.type || 'image/jpeg';
  const caminho = `${userId}/${uuid()}.${tipo.includes('png') ? 'png' : tipo.includes('webp') ? 'webp' : 'jpg'}`;
  const { error } = await supabase.storage.from('imagens').upload(caminho, blob, { contentType: tipo, cacheControl: '31536000' });
  if (error) throw error;
  return supabase.storage.from('imagens').getPublicUrl(caminho).data.publicUrl;
}

// Apaga um arquivo que este usuário enviou ao Storage (ignora links de fora ou de outra pessoa)
export async function apagarArquivo(userId, url) {
  if (!supabase || !userId || typeof url !== 'string') return;
  const marca = '/storage/v1/object/public/imagens/';
  const i = url.indexOf(marca); if (i < 0) return;
  const caminho = decodeURIComponent(url.slice(i + marca.length).split('?')[0]);
  if (!caminho.startsWith(userId + '/')) return;
  await supabase.storage.from('imagens').remove([caminho]).catch(() => {});
}

// Envia um modelo 3D (.glb) para o Storage e devolve o link público
export async function subirModelo(userId, arquivo) {
  const caminho = `${userId}/mapas/${uuid()}.glb`;
  const { error } = await supabase.storage.from('imagens').upload(caminho, arquivo, { contentType: 'model/gltf-binary', cacheControl: '31536000' });
  if (error) throw error;
  return supabase.storage.from('imagens').getPublicUrl(caminho).data.publicUrl;
}

// Junta o que veio da nuvem com o banco local. Pura: ids locais derivam do uuid da nuvem.
export function juntar(d, nuvem, meta, userId) {
  const { campanhas: cs, personagens: ps, galeria: gs, admin = [] } = nuvem;
  meta.c = meta.c || {};
  let campanhas = d.campanhas.map((k) => ({ ...k }));
  let lista = d.lista;
  let galeria = d.galeria;

  // campanhas
  const vistas = new Set();
  cs.forEach((r) => {
    vistas.add(r.id);
    const papel = r.mestre_id === userId ? 'mestre' : 'jogador';
    const k = campanhas.find((x) => x.nuvemId === r.id);
    if (k) Object.assign(k, k.nomeNuvem !== undefined && k.nome !== k.nomeNuvem ? { codigo: r.codigo, papel } : { nome: r.nome, nomeNuvem: r.nome, codigo: r.codigo, papel });
    else campanhas.push({ id: 'c' + r.id, nome: r.nome, nomeNuvem: r.nome, sistema: r.sistema, nuvemId: r.id, codigo: r.codigo, papel });
  });
  // campanha que sumiu da nuvem (apagada pelo mestre ou você foi removido)
  const sumiram = campanhas.filter((k) => k.nuvemId && !vistas.has(k.nuvemId)).map((k) => k.id);
  campanhas = campanhas.filter((k) => !sumiram.includes(k.id));
  // campanha local vazia e padrão não é criada de novo se a conta já tem campanhas
  if (cs.length) campanhas = campanhas.filter((k) => k.nuvemId || lista.some((c) => c.campanhaId === k.id) || galeria.some((g) => g.campanhaId === k.id));
  const localDe = (nid) => (campanhas.find((k) => k.nuvemId === nid) || {}).id;
  const destino = campanhas.some((k) => k.id === d.campanhaAtiva) ? d.campanhaAtiva : campanhas[0] ? campanhas[0].id : null;

  // personagens (só os meus)
  const pPorNuvem = {}; Object.entries(meta.p).forEach(([l, m]) => { pPorNuvem[m.id] = l; });
  const pVistos = new Set();
  ps.forEach((r) => {
    pVistos.add(r.id);
    const em = Date.parse(r.atualizado_em) || 0;
    const idLocal = pPorNuvem[r.id] || 'n' + r.id;
    const atual = lista.find((c) => c.id === idLocal);
    const campanhaId = r.campanha_id ? localDe(r.campanha_id) || null : null;
    if (atual && meta.p[idLocal] && em <= (meta.p[idLocal].em || 0) + 1000) return; // nada novo
    if (!atual && meta.p[idLocal]) return; // apagado aqui, será removido da nuvem no envio
    const n = { ...r.dados, id: idLocal, campanhaId };
    lista = atual ? lista.map((c) => (c.id === idLocal ? n : c)) : [...lista, n];
    meta.p[idLocal] = { id: r.id, snap: JSON.stringify(n), em };
  });
  // apagado em outro aparelho
  Object.entries(meta.p).forEach(([l, m]) => { if (!pVistos.has(m.id)) { lista = lista.filter((c) => c.id !== l); delete meta.p[l]; } });
  // fichas de campanhas que sumiram ficam sem campanha
  lista = lista.map((c) => (c.campanhaId == null || campanhas.some((k) => k.id === c.campanhaId) ? c : { ...c, campanhaId: null }));

  // galeria das minhas campanhas
  const gPorNuvem = {}; Object.entries(meta.g).forEach(([l, m]) => { gPorNuvem[m.id] = l; });
  const gVistos = new Set();
  gs.forEach((r) => {
    gVistos.add(r.id);
    const em = Date.parse(r.atualizado_em) || 0;
    const idLocal = gPorNuvem[r.id] || 'g' + r.id;
    const atual = galeria.find((g) => g.id === idLocal);
    if (atual && meta.g[idLocal] && em <= (meta.g[idLocal].em || 0) + 1000) return;
    if (!atual && meta.g[idLocal]) return;
    const campanhaId = localDe(r.campanha_id); if (!campanhaId) return;
    const n = { ...r.dados, id: idLocal, campanhaId, autorId: r.autor_id };
    galeria = atual ? galeria.map((g) => (g.id === idLocal ? n : g)) : [n, ...galeria];
    meta.g[idLocal] = { id: r.id, snap: JSON.stringify(n), em };
  });
  Object.entries(meta.g).forEach(([l, m]) => { if (!gVistos.has(m.id)) { galeria = galeria.filter((g) => g.id !== l); delete meta.g[l]; } });
  galeria = galeria.filter((g) => campanhas.some((k) => k.id === g.campanhaId));

  // administração das campanhas que você mestra (sessões, NPCs, notas)
  admin.forEach((r) => {
    const k = campanhas.find((x) => x.nuvemId === r.campanha_id); if (!k) return;
    const em = Date.parse(r.atualizado_em) || 0;
    const m = meta.c[k.id];
    if (m && em <= (m.em || 0) + 1000) return;
    if (m && JSON.stringify(k.admin || {}) !== m.snap) return; // edição local ainda não enviada
    k.admin = r.dados || {};
    meta.c[k.id] = { snap: JSON.stringify(k.admin), em };
  });

  const campanhaAtiva = destino;
  const ativo = lista.some((c) => c.id === d.ativo) ? d.ativo : (lista.find((c) => c.campanhaId === campanhaAtiva) || {}).id || null;
  return { ...d, campanhas, lista, galeria, campanhaAtiva, ativo };
}

export function useNuvem(db, setDb) {
  const [user, setUser] = useState(null);
  const [carregado, setCarregado] = useState(!supabase);
  const [recuperando, setRecuperando] = useState(false);
  const [status, setStatus] = useState(supabase ? 'deslogado' : 'indisponivel'); // indisponivel · deslogado · sincronizando · ok · erro · offline
  const [erro, setErro] = useState('');
  const [ultima, setUltima] = useState(null);
  const pronto = useRef(false);
  const ocupado = useRef(false);
  const dbRef = useRef(db); dbRef.current = db;
  const uid = user && user.id;

  useEffect(() => {
    if (!supabase) return undefined;
    supabase.auth.getSession().then(({ data }) => { setUser(data.session?.user || null); setCarregado(true); });
    const { data } = supabase.auth.onAuthStateChange((ev, s) => {
      if (ev === 'PASSWORD_RECOVERY') setRecuperando(true);
      setUser((u) => ((u && u.id) === (s?.user?.id) ? u : s?.user || null));
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const falhou = (e) => { setErro(e?.message || String(e)); setStatus(navigator.onLine ? 'erro' : 'offline'); };

  const baixar = useCallback(async () => {
    if (!supabase || !uid) return;
    setStatus('sincronizando');
    try {
      const [c, p] = await Promise.all([
        supabase.from('campanhas').select('id, nome, sistema, mestre_id, codigo'),
        supabase.from('personagens').select('id, campanha_id, dados, atualizado_em').eq('dono_id', uid)
      ]);
      if (c.error) throw c.error; if (p.error) throw p.error;
      let g = { data: [] }, a = { data: [] };
      const doMestre = c.data.filter((r) => r.mestre_id === uid).map((r) => r.id);
      if (doMestre.length) {
        a = await supabase.from('campanha_mestre').select('campanha_id, dados, atualizado_em').in('campanha_id', doMestre);
        if (a.error) { if (a.error.code === 'PGRST205') a = { data: [] }; else throw a.error; }
      }
      if (c.data.length) { g = await supabase.from('galeria').select('id, campanha_id, autor_id, dados, atualizado_em').in('campanha_id', c.data.map((r) => r.id)); if (g.error) { if (g.error.code === 'PGRST205') g = { data: [] }; else throw g.error; } }
      const meta = lerMeta(uid);
      const nuvem = { campanhas: c.data, personagens: p.data, galeria: g.data, admin: a.data };
      setDb((d) => { const m = JSON.parse(JSON.stringify(meta)); const n = juntar(d, nuvem, m, uid); gravarMeta(uid, m); return migrar(n); }, { semDesfazer: true });
      pronto.current = true;
      setUltima(Date.now()); setStatus('ok'); setErro('');
      return true;
    } catch (e) { falhou(e); return false; }
  }, [uid, setDb]);

  const enviar = useCallback(async () => {
    if (!supabase || !uid || !pronto.current || ocupado.current) return;
    ocupado.current = true;
    try {
      const d = dbRef.current;
      const meta = lerMeta(uid);
      let trocou = false;

      // 1) campanhas novas → nuvem (você vira o mestre)
      const novas = d.campanhas.filter((k) => !k.nuvemId);
      const criadas = {};
      for (const k of novas) {
        setStatus('sincronizando');
        const { data, error } = await supabase.from('campanhas').insert({ nome: k.nome, sistema: k.sistema || 'op2', mestre_id: uid }).select('id, codigo').single();
        if (error) throw error;
        const m = await supabase.from('membros').insert({ campanha_id: data.id, usuario_id: uid, papel: 'mestre' });
        if (m.error) throw m.error;
        criadas[k.id] = { nuvemId: data.id, codigo: data.codigo, papel: 'mestre', nomeNuvem: k.nome };
      }
      // renomeadas (só o mestre)
      for (const k of d.campanhas) {
        if (k.nuvemId && k.papel === 'mestre' && k.nomeNuvem !== undefined && k.nomeNuvem !== k.nome) {
          const { error } = await supabase.from('campanhas').update({ nome: k.nome }).eq('id', k.nuvemId);
          if (error) throw error;
          criadas[k.id] = { nomeNuvem: k.nome };
        }
      }
      if (Object.keys(criadas).length) {
        setDb((x) => ({ ...x, campanhas: x.campanhas.map((k) => (criadas[k.id] ? { ...k, ...criadas[k.id] } : k)) }), { semDesfazer: true });
        trocou = true;
      }

      // 2) imagens em data URL → Storage
      const subir = {};
      for (const c of d.lista) if (ehData(c.retrato)) { setStatus('sincronizando'); subir['p:' + c.id] = await subirImagem(uid, c.retrato); }
      for (const g of d.galeria) {
        const k = d.campanhas.find((x) => x.id === g.campanhaId);
        if (k && (k.nuvemId || criadas[k.id]) && ehData(g.url)) { setStatus('sincronizando'); subir['g:' + g.id] = await subirImagem(uid, g.url); }
      }
      if (Object.keys(subir).length) {
        setDb((x) => ({
          ...x,
          lista: x.lista.map((c) => (subir['p:' + c.id] && c.retrato === d.lista.find((y) => y.id === c.id)?.retrato ? { ...c, retrato: subir['p:' + c.id] } : c)),
          galeria: x.galeria.map((g) => (subir['g:' + g.id] ? { ...g, url: subir['g:' + g.id] } : g))
        }), { semDesfazer: true });
        trocou = true;
      }
      if (trocou) return; // o próximo ciclo envia as fichas já com os links novos

      const nuvemDe = (campId) => (d.campanhas.find((k) => k.id === campId) || {}).nuvemId;
      const agoraIso = new Date().toISOString(), agoraMs = Date.parse(agoraIso);

      // 2b) administração da campanha (só mestre)
      meta.c = meta.c || {};
      const admins = d.campanhas.filter((k) => k.nuvemId && k.papel === 'mestre' && k.admin && (!meta.c[k.id] || meta.c[k.id].snap !== JSON.stringify(k.admin)));
      if (admins.length) {
        setStatus('sincronizando');
        const agoraA = new Date().toISOString();
        const { error } = await supabase.from('campanha_mestre').upsert(admins.map((k) => ({ campanha_id: k.nuvemId, dados: k.admin, atualizado_em: agoraA })));
        if (error && error.code !== 'PGRST205' && error.code !== '42P01') throw error;
        if (!error) { admins.forEach((k) => { meta.c[k.id] = { snap: JSON.stringify(k.admin), em: Date.parse(agoraA) }; }); gravarMeta(uid, meta); }
      }

      // 3) personagens
      const mudados = d.lista.filter((c) => (c.campanhaId == null || nuvemDe(c.campanhaId)) && (!meta.p[c.id] || meta.p[c.id].snap !== JSON.stringify(c)));
      const idsP = new Set(d.lista.map((c) => c.id));
      const removidosP = Object.keys(meta.p).filter((k) => !idsP.has(k));
      // 4) galeria
      const minhas = d.galeria.filter((g) => nuvemDe(g.campanhaId));
      const mudadasG = minhas.filter((g) => !meta.g[g.id] || meta.g[g.id].snap !== JSON.stringify(g));
      const idsG = new Set(d.galeria.map((g) => g.id));
      const removidasG = Object.keys(meta.g).filter((k) => !idsG.has(k));
      if (!mudados.length && !removidosP.length && !mudadasG.length && !removidasG.length) return;
      setStatus('sincronizando');

      if (mudados.length) {
        const linhas = mudados.map((c) => ({ id: meta.p[c.id]?.id || uuid(), dono_id: uid, campanha_id: c.campanhaId == null ? null : nuvemDe(c.campanhaId), dados: c, atualizado_em: agoraIso }));
        const { error } = await supabase.from('personagens').upsert(linhas);
        if (error) throw error;
        mudados.forEach((c, i) => { meta.p[c.id] = { id: linhas[i].id, snap: JSON.stringify(c), em: agoraMs }; });
      }
      if (removidosP.length) {
        const { error } = await supabase.from('personagens').delete().in('id', removidosP.map((k) => meta.p[k].id));
        if (error) throw error;
        removidosP.forEach((k) => delete meta.p[k]);
      }
      if (mudadasG.length) {
        const linhas = mudadasG.map((g) => {
          const { id, campanhaId, autorId, ...dados } = g;
          return { id: meta.g[id]?.id || uuid(), campanha_id: nuvemDe(campanhaId), autor_id: autorId || uid, dados, atualizado_em: agoraIso };
        });
        const { error } = await supabase.from('galeria').upsert(linhas);
        if (error) throw error;
        mudadasG.forEach((g, i) => { meta.g[g.id] = { id: linhas[i].id, snap: JSON.stringify(g), em: agoraMs }; });
      }
      if (removidasG.length) {
        const { error } = await supabase.from('galeria').delete().in('id', removidasG.map((k) => meta.g[k].id));
        if (error) throw error;
        removidasG.forEach((k) => delete meta.g[k]);
      }
      gravarMeta(uid, meta);
      setUltima(Date.now()); setStatus('ok'); setErro('');
    } catch (e) { falhou(e); } finally { ocupado.current = false; }
  }, [uid, setDb]);

  // ao logar: perfil, convite pendente e download
  useEffect(() => {
    pronto.current = false;
    if (!uid) { if (supabase) setStatus('deslogado'); return; }
    (async () => {
      supabase.from('perfis').upsert({ id: uid, nome: (user.user_metadata && user.user_metadata.nome) || user.email.split('@')[0] }).then(() => {});
      const cod = localStorage.getItem(CONVITE);
      if (cod) { localStorage.removeItem(CONVITE); await entrarComCodigo(cod).catch((e) => { try { sessionStorage.setItem('rpg:erroConvite', e.message); } catch { /* ok */ } }); } else await baixar();
    })();
  }, [uid]); // eslint-disable-line react-hooks/exhaustive-deps

  // cada alteração local é enviada depois de um pequeno intervalo
  useEffect(() => {
    if (!uid) return undefined;
    const t = setTimeout(enviar, ATRASO);
    return () => clearTimeout(t);
  }, [db, uid, enviar]);

  // voltou a internet ou a aba: sincroniza
  useEffect(() => {
    if (!uid) return undefined;
    const f = () => { if (document.visibilityState === 'visible' && navigator.onLine) enviar().then(baixar); };
    window.addEventListener('online', f); document.addEventListener('visibilitychange', f);
    return () => { window.removeEventListener('online', f); document.removeEventListener('visibilitychange', f); };
  }, [uid, baixar, enviar]);

  // tempo real: o mestre alterou minha ficha, ou alguém mexeu na galeria
  useEffect(() => {
    if (!uid) return undefined;
    let t;
    const agenda = () => { clearTimeout(t); t = setTimeout(baixar, 400); };
    const ch = supabase.channel('meu-' + uid)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'personagens', filter: 'dono_id=eq.' + uid }, (p) => {
        const em = Date.parse(p.new?.atualizado_em) || 0;
        const meta = lerMeta(uid);
        const conhecido = Object.values(meta.p).find((m) => m.id === p.new?.id);
        if (!conhecido || em > conhecido.em + 1000) agenda();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'galeria' }, agenda)
      .subscribe();
    return () => { clearTimeout(t); supabase.removeChannel(ch); };
  }, [uid, baixar]);

  // ---- ações ----
  const entrar = async (email, senha) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password: senha });
    if (error) throw error;
  };
  const cadastrar = async (email, senha, nome) => {
    const { data, error } = await supabase.auth.signUp({ email, password: senha, options: { emailRedirectTo: location.origin, data: { nome } } });
    if (error) throw error;
    return !data.session; // true = precisa confirmar o e-mail
  };
  const esqueci = async (email) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: location.origin });
    if (error) throw error;
  };
  const novaSenha = async (senha) => {
    const { error } = await supabase.auth.updateUser({ password: senha });
    if (error) throw error;
    setRecuperando(false);
  };
  // Sai e limpa este aparelho (os dados ficam na nuvem)
  const sair = async () => {
    await enviar();
    copiaAgora(dbRef.current); // segurança: dá para restaurar em Ajustes
    const id = uid;
    await supabase.auth.signOut();
    limparMeta(id);
    setDb((d) => migrar({ config: d.config, seeded: true }), { semDesfazer: true });
  };
  const entrarComCodigo = async (cod) => {
    const { data, error } = await supabase.rpc('entrar_campanha', { cod: lerCodigo(cod) });
    if (error) throw new Error(/inválido/i.test(error.message) ? 'Não existe campanha com esse código. Peça ao mestre para copiar de novo: ele pode ter trocado.' : /fetch|network/i.test(error.message) ? 'Sem conexão com o servidor. Confira a internet e tente de novo.' : error.message);
    // espera a campanha chegar neste aparelho (sem trocar o personagem que está aberto)
    for (let i = 0; i < 4; i++) { if (await baixar()) break; await new Promise((r) => setTimeout(r, 700)); }
    setDb((d) => { const k = d.campanhas.find((x) => x.nuvemId === data); return k ? { ...d, campanhaAtiva: k.id } : d; }, { semDesfazer: true });
    return data;
  };
  const guardarConvite = (cod) => { try { localStorage.setItem(CONVITE, cod); } catch { /* ok */ } }; // localStorage: sobrevive à confirmação do e-mail em outra aba
  // Apaga (mestre) ou sai (jogador) de uma campanha na nuvem
  const apagarCampanha = async (k) => {
    if (!k.nuvemId) return;
    const r = k.papel === 'mestre'
      ? await supabase.from('campanhas').delete().eq('id', k.nuvemId)
      : await supabase.from('membros').delete().eq('campanha_id', k.nuvemId).eq('usuario_id', uid);
    if (r.error) throw r.error;
  };
  const sincronizar = () => enviar().then(baixar);
  // garante que o que mudou aqui já chegou ao banco (ex.: a ficha entrou na campanha antes de ir para o mapa)
  const enviarAgora = async () => { for (let i = 0; i < 12; i++) { if (!ocupado.current) { await enviar(); if (!ocupado.current && i > 0) return; } await new Promise((r) => setTimeout(r, 250)); } };

  return {
    disponivel: !!supabase, carregado, recuperando, user, status, erro, ultima,
    entrar, cadastrar, esqueci, novaSenha, sair, sincronizar, enviarAgora, entrarComCodigo, guardarConvite, apagarCampanha
  };
}
