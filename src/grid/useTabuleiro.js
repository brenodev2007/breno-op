import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase, apagarArquivo } from '../nuvem.js';
import { gravarDado, lerDado } from '../armazem.js';
import { ajustarMapa, VERSAO_MAPA } from './mapas.js';
import { criarHistorico, compartilhar } from './historico.js';
import { diferenca, aplicar, reaplicar } from './sincronia.js';
import { criarBancoVivo } from './bancoVivo.js';

// cópia leve: só a lista de bonecos (o resto do tabuleiro é reaproveitado)
const copiaTokens = (t) => ({ ...t, tokens: t.tokens.map((k) => ({ ...k })) });
export const TAB0 = { cols: 40, rows: 28, mapa: null, tokens: [], vMapa: VERSAO_MAPA };
const chaveLocal = (id) => 'rpgfichas:tabuleiro:' + (id || 'teste');
// tabuleiro salvo → pronto para usar (mapas antigos crescem para o tamanho novo)
const abrir = (d) => ajustarMapa({ mapa: null, tokens: [], ...d, cols: d.cols || 20, rows: d.rows || 14 });
const lerLocal = (id) => { try { const d = JSON.parse(lerDado(chaveLocal(id))); if (!d) return { ...TAB0 }; const n = abrir(d); if (n.vMapa !== d.vMapa) gravarLocal(id, n); return n; } catch { return { ...TAB0 }; } };
const gravarLocal = (id, t) => gravarDado(chaveLocal(id), JSON.stringify(t));

// Estado do tabuleiro. Na nuvem: ao vivo para todos da campanha. Sem nuvem: tabuleiro de teste local.
export function useTabuleiro({ camp, nuvem, mestre }) {
  const naNuvem = !!(camp.nuvemId && nuvem.user && supabase);
  const [tab, setTab] = useState(() => (naNuvem ? null : lerLocal(camp.id)));
  const [erro, setErro] = useState('');
  const tabRef = useRef(tab);
  // ---- sincronia: cada edição do mestre vira uma diferença, transmitida na hora e gravada em seguida ----
  const enviado = useRef(tab);  // até onde já foi transmitido
  const fila = useRef([]);      // diferenças que o estado vindo do banco pode ainda não ter
  const seqBanco = useRef(0);
  const canal = useRef(null);
  // ---- movimento rápido: o jogador transmite "andei/virei" no canal movs: na hora (o banco grava em paralelo) ----
  const canalMov = useRef(null);
  const movRecente = useRef({}); // boneco → { x, z, o, em }: vale por cima do banco até ele alcançar
  const eu = nuvem.user && nuvem.user.id;
  const relogio = useRef(null);
  const gravando = useRef(false);
  // movimentos do jogador ainda não confirmados pelo banco: o estado antigo que chega não "puxa o boneco de volta"
  const pend = useRef({}), voando = useRef({});
  const sobrepor = (n) => {
    const ids = Object.keys(pend.current); if (!ids.length || !n || !n.tokens) return n;
    const agora = Date.now(); let m = null;
    ids.forEach((id) => {
      const p = pend.current[id], i = n.tokens.findIndex((k) => k.id === id);
      if (i < 0 || agora - p.em > 6000) { if (!voando.current[id]) delete pend.current[id]; return; }
      const k = n.tokens[i];
      if (k.x === p.x && k.z === p.z) { if (!voando.current[id]) delete pend.current[id]; return; }
      if (!m) m = { ...n, tokens: [...n.tokens] };
      m.tokens[i] = { ...k, x: p.x, z: p.z, olhar: p.olhar };
    });
    return m || n;
  };
  // o mesmo para os movimentos dos outros, que chegam pelo canal rápido antes do banco
  const sobreporRapidos = (n) => {
    const rec = movRecente.current; if (!Object.keys(rec).length || !n || !n.tokens) return n;
    const agora = Date.now();
    return { ...n, tokens: n.tokens.map((k) => {
      const m = rec[k.id]; if (!m) return k;
      if (agora - m.em > 6000 || (k.x === m.x && k.z === m.z && (k.olhar || 0) === m.o)) { delete rec[k.id]; return k; } // o banco alcançou (ou desistiu)
      return { ...k, x: m.x, z: m.z, olhar: m.o };
    }) };
  };
  // o mestre mexeu no mesmo boneco depois: vale a mudança dele
  const esquecerRapidos = (antes, depois) => {
    Object.keys(movRecente.current).forEach((id) => {
      const u = antes && antes.tokens.find((k) => k.id === id), v = depois.tokens.find((k) => k.id === id);
      if (!u || !v || u.x !== v.x || u.z !== v.z || (u.olhar || 0) !== (v.olhar || 0)) delete movRecente.current[id];
    });
  };
  const por = useCallback((x) => { const n = compartilhar(tabRef.current, x); tabRef.current = n; setTab(n); }, []);
  const hist = useRef(null); if (!hist.current) hist.current = criarHistorico();
  const [passos, setPassos] = useState({ volta: 0, ida: 0 });
  useEffect(() => { hist.current.limpar(); setPassos({ volta: 0, ida: 0 }); }, [camp.id]);
  // mudança que não é edição do mestre (ex.: movimento do jogador): não entra na transmissão
  const mudar = useCallback((fn) => {
    const a = tabRef.current; if (!a) return;
    const n = fn(a); if (n === a) return;
    const d = enviado.current && diferenca(a, n);
    if (d) enviado.current = aplicar(enviado.current, d);
    por(n);
  }, [por]);
  // chegou o estado do banco: repõe por cima o que ele ainda não tem
  const receber = useCallback((dados) => {
    const seq = +dados.seq || 0; if (seq < seqBanco.current) return;
    seqBanco.current = seq;
    const agora = Date.now();
    fila.current = fila.current.filter((f) => f.seq > seq && (!f.salvo || agora - f.em < 15000));
    const falta = tabRef.current && enviado.current ? diferenca(enviado.current, tabRef.current) : null;
    const n = sobreporRapidos(sobrepor(abrir(reaplicar(dados, fila.current))));
    enviado.current = n;
    por(falta ? aplicar(n, falta) : n);
  }, [por]);
  const gravar = useCallback(async () => {
    const lote = fila.current.filter((f) => !f.salvo);
    if (gravando.current || !lote.length) return;
    gravando.current = true;
    const seq = lote[lote.length - 1].seq;
    let { error } = await supabase.rpc('aplicar_mudancas', { c: camp.nuvemId, ps: lote.map((f) => f.p), sq: seq });
    // banco sem o 010: grava o tabuleiro inteiro, como antes
    if (error && (error.code === 'PGRST202' || /could not find the function/i.test(error.message))) ({ error } = await supabase.from('tabuleiros').upsert({ campanha_id: camp.nuvemId, dados: { ...enviado.current, seq }, atualizado_em: new Date().toISOString() }));
    gravando.current = false;
    if (error) { setErro('Não foi possível salvar o mapa (' + error.message + '). Tentando de novo…'); setTimeout(gravar, 2500); return; }
    lote.forEach((f) => { f.salvo = true; });
    // troca de mapa e outras mudanças enormes não cabem na mensagem ao vivo: depois de gravar, manda todos buscarem
    if (lote.some((f) => f.grande) && canal.current) canal.current.send({ type: 'broadcast', event: 'recarregar', payload: { seq } }).catch(() => {});
    setTimeout(gravar, 120);
  }, [camp.nuvemId]);
  const despachar = useCallback(() => {
    relogio.current = null;
    const p = enviado.current && tabRef.current && diferenca(enviado.current, tabRef.current); if (!p) return;
    enviado.current = tabRef.current;
    const f = { seq: Math.max(Date.now(), seqBanco.current + 1, (fila.current[fila.current.length - 1] || {}).seq + 1 || 0), p, em: Date.now(), salvo: false };
    fila.current.push(f);
    // o canal tem limite por mensagem; mudanças enormes chegam pela gravação
    if (canal.current) { if (JSON.stringify(p).length < 200000) canal.current.send({ type: 'broadcast', event: 'mud', payload: { seq: f.seq, p } }).catch(() => {}); else f.grande = true; }
    gravar();
  }, [gravar]);

  // carregar + tempo real
  useEffect(() => {
    if (!naNuvem) {
      por(lerLocal(camp.id));
      // outra aba deste navegador mudou o mapa: atualiza na hora
      const f = (e) => { if (e.key === chaveLocal(camp.id) && e.newValue) por(lerLocal(camp.id)); };
      window.addEventListener('storage', f);
      return () => window.removeEventListener('storage', f);
    }
    let vivo = true, caiu = false;
    tabRef.current = null; enviado.current = null; fila.current = []; seqBanco.current = 0;
    // lê a linha com a versão (supabase/019); banco sem a coluna: lê só os dados, como antes
    let semVersao = false;
    const ler = async () => {
      const q = () => supabase.from('tabuleiros').select(semVersao ? 'dados' : 'dados, versao').eq('campanha_id', camp.nuvemId).maybeSingle();
      let r = await q();
      if (r.error && !semVersao && (r.error.code === '42703' || /versao/i.test(r.error.message || ''))) { semVersao = true; r = await q(); }
      return r;
    };
    // o banco transmite só a diferença (evento "banco" no canal mesa:); aqui se remonta o tabuleiro inteiro
    const banco = criarBancoVivo({ buscar: () => buscar(), receber: (d) => { if (vivo) receber(d); } });
    const buscar = async () => { const { data } = await ler(); if (vivo && data && banco.definir(data.dados, data.versao)) receber(data.dados); return !!data; };
    // jogador: sem resposta do banco ainda não dá para saber se o personagem está no mapa; tenta de novo em vez de mostrar um mapa vazio
    let tentar = null; const insistir = () => { tentar = setTimeout(async () => { if (!vivo || tabRef.current) return; try { await buscar(); } catch { /* tenta de novo */ } if (vivo && !tabRef.current) insistir(); }, 2000); };
    (async () => {
      const { data, error } = await ler();
      if (!vivo) return;
      if (error && error.code !== 'PGRST205' && !mestre) { setErro('Não foi possível carregar o mapa (' + error.message + '). Tentando de novo…'); insistir(); return; }
      if (error) { setErro(error.code === 'PGRST205' ? 'O tabuleiro ainda não foi criado no banco (rode o supabase/005_tabuleiro.sql).' : error.message); por({ ...TAB0 }); return; }
      if (data) {
        banco.definir(data.dados, data.versao); receber(data.dados); const n = tabRef.current;
        if (mestre && n.vMapa !== data.dados.vMapa) await supabase.from('tabuleiros').update({ dados: n }).eq('campanha_id', camp.nuvemId); // guarda o mapa já ampliado
      }
      else if (mestre) {
        await supabase.from('tabuleiros').insert({ campanha_id: camp.nuvemId, dados: TAB0 });
        enviado.current = { ...TAB0 }; por({ ...TAB0 });
      } else insistir();
    })();
    const ch = supabase.channel('tab-' + camp.nuvemId)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tabuleiros', filter: 'campanha_id=eq.' + camp.nuvemId }, (p) => {
        // (banco sem o 019: é por aqui que chegam as alterações; com ele, a tabela sai desta transmissão)
        if (p.new && p.new.dados) { if (banco.definir(p.new.dados, p.new.versao)) receber(p.new.dados); } else buscar(); // linha grande demais chega sem os dados: busca direto
      })
      .subscribe((s) => { if (s === 'SUBSCRIBED') { if (caiu) buscar(); caiu = false; } else caiu = true; }); // voltou a conexão: pega o que perdeu
    // canal privado: o jogador recebe a mudança antes mesmo de ela ser gravada
    const cv = supabase.channel('mesa:' + camp.nuvemId, { config: { private: true, broadcast: { self: false } } });
    cv.on('broadcast', { event: 'recarregar' }, () => { buscar(); setTimeout(buscar, 1500); });
    cv.on('broadcast', { event: 'banco' }, (m) => banco.ouvir(m));
    cv.on('broadcast', { event: 'mud' }, ({ payload }) => {
      if (!payload || !payload.p || payload.seq <= seqBanco.current) return;
      fila.current.push({ ...payload, em: Date.now(), salvo: true });
      if (!tabRef.current) return;
      const n = aplicar(tabRef.current, payload.p); esquecerRapidos(tabRef.current, n);
      enviado.current = aplicar(enviado.current, payload.p); por(n);
    });
    // canal de movimentos: só aceita mexer num boneco cujo dono é quem mandou (o banco confere de novo ao gravar)
    const cm = supabase.channel('movs:' + camp.nuvemId, { config: { private: true, broadcast: { self: false } } });
    cm.on('broadcast', { event: 'mov' }, ({ payload: m }) => {
      const a = tabRef.current; if (!a || !m || typeof m.t !== 'string' || !Number.isInteger(m.x) || !Number.isInteger(m.z)) return;
      const tok = a.tokens.find((k) => k.id === m.t);
      if (!tok || !tok.dono || tok.dono !== m.de || m.x < 0 || m.z < 0 || m.x >= a.cols || m.z >= a.rows) return;
      const o = Number.isFinite(m.o) ? m.o : tok.olhar || 0;
      movRecente.current[m.t] = { x: m.x, z: m.z, o, em: Date.now() };
      if (tok.x === m.x && tok.z === m.z && (tok.olhar || 0) === o) return;
      mudar((t) => { const n = copiaTokens(t); const k = n.tokens.find((x) => x.id === m.t); if (k) Object.assign(k, { x: m.x, z: m.z, olhar: o }); return n; });
    });
    Promise.resolve(supabase.realtime.setAuth()).catch(() => {}).then(() => {
      if (!vivo) return;
      let cvCaiu = false; // voltou a conexão: pega o que perdeu (as diferenças do banco chegam por aqui)
      cv.subscribe((s) => { canal.current = s === 'SUBSCRIBED' ? cv : null; if (s === 'SUBSCRIBED') { if (cvCaiu && vivo) buscar(); cvCaiu = false; } else cvCaiu = true; });
      cm.subscribe((s) => { canalMov.current = s === 'SUBSCRIBED' ? cm : null; });
    });
    const voltou = () => { if (document.visibilityState === 'visible') buscar(); };
    document.addEventListener('visibilitychange', voltou);
    return () => { clearTimeout(tentar); if (mestre) { clearTimeout(relogio.current); despachar(); } vivo = false; canal.current = null; canalMov.current = null; movRecente.current = {}; document.removeEventListener('visibilitychange', voltou); supabase.removeChannel(ch); supabase.removeChannel(cv); supabase.removeChannel(cm); };
  }, [naNuvem, camp.id, camp.nuvemId, mestre]); // eslint-disable-line react-hooks/exhaustive-deps

  // alterações estruturais (só mestre): adicionar/remover boneco, mapa, tamanho
  const editar = useCallback((fn) => {
    const antes = tabRef.current || TAB0, n = structuredClone(antes); fn(n);
    esquecerRapidos(antes, n);
    por(n);
    hist.current.anotar(antes, tabRef.current); const e = hist.current.estado(); setPassos((p) => (p.volta === e.volta && p.ida === e.ida ? p : e));
    if (!naNuvem) gravarLocal(camp.id, n);
    else if (!relogio.current) relogio.current = setTimeout(despachar, 40);
  }, [naNuvem, camp.id, por, despachar]);

  // desfazer/refazer o mapa (só mestre)
  const andarHistorico = useCallback((qual) => {
    const n = tabRef.current && hist.current[qual](tabRef.current); if (!n) return;
    esquecerRapidos(tabRef.current, n);
    por(n); setPassos(hist.current.estado());
    if (!naNuvem) gravarLocal(camp.id, n); else if (!relogio.current) relogio.current = setTimeout(despachar, 40);
  }, [naNuvem, camp.id, por, despachar]);
  const desfazer = useCallback(() => andarHistorico('desfazer'), [andarHistorico]);
  const refazer = useCallback(() => andarHistorico('refazer'), [andarHistorico]);

  // mover e/ou virar um boneco (jogador só mexe no seu — o banco confere).
  // Sem "olhar", o boneco fica virado para a direção em que andou.
  const mover = useCallback(async (id, x, z, olhar) => {
    const atual = (tabRef.current || TAB0).tokens.find((k) => k.id === id); if (!atual) return;
    const antes = { x: atual.x, z: atual.z, olhar: atual.olhar || 0 };
    const novoOlhar = olhar !== undefined ? olhar
      : (x !== atual.x || z !== atual.z) ? Math.atan2(x - atual.x, z - atual.z) : antes.olhar;
    if (naNuvem && mestre) { editar((n) => { const tok = n.tokens.find((k) => k.id === id); if (tok) Object.assign(tok, { x, z, olhar: novoOlhar }); }); return; }
    mudar((t) => {
      const n = copiaTokens(t);
      const tok = n.tokens.find((k) => k.id === id); if (!tok) return t;
      tok.x = x; tok.z = z; tok.olhar = novoOlhar;
      if (!naNuvem) gravarLocal(camp.id, n);
      return n;
    });
    if (!naNuvem) return;
    const avisar = (q) => { if (canalMov.current) canalMov.current.send({ type: 'broadcast', event: 'mov', payload: { t: id, x: q.x, z: q.z, o: q.olhar, de: eu } }).catch(() => {}); };
    pend.current[id] = { x, z, olhar: novoOlhar, em: Date.now(), antes: (pend.current[id] && pend.current[id].antes) || antes };
    avisar({ x, z, olhar: novoOlhar }); // os outros veem na hora; a gravação segue em paralelo
    if (voando.current[id]) return; // já tem um envio a caminho: ele leva o destino mais novo quando terminar
    voando.current[id] = true;
    let enviado = null, error = null;
    while (pend.current[id] && (!enviado || enviado.x !== pend.current[id].x || enviado.z !== pend.current[id].z || enviado.olhar !== pend.current[id].olhar)) {
      enviado = { ...pend.current[id] };
      ({ error } = await supabase.rpc('mover_token', { c: camp.nuvemId, t: id, nx: enviado.x, nz: enviado.z, nolhar: enviado.olhar }));
      // banco sem o 006: só andar ainda funciona (sem guardar para onde olha)
      const semFuncao = error && (error.code === 'PGRST202' || /could not find the function/i.test(error.message));
      if (semFuncao) ({ error } = await supabase.rpc('mover_token', { c: camp.nuvemId, t: id, nx: enviado.x, nz: enviado.z }));
      if (error) break;
    }
    voando.current[id] = false;
    if (error) {
      const volta = (pend.current[id] || {}).antes || antes; delete pend.current[id];
      setErro(/não é seu/i.test(error.message) ? 'Você só pode mexer no seu personagem.' : error.message);
      mudar((t) => { const n = copiaTokens(t); const tok = n.tokens.find((k) => k.id === id); if (tok) Object.assign(tok, { x: volta.x, z: volta.z, olhar: volta.olhar }); return n; });
      avisar(volta); // desfaz também na tela dos outros
    } else if (pend.current[id]) pend.current[id].em = Date.now(); // confirmado: o banco logo chega igual
  }, [naNuvem, mestre, editar, mudar, camp.id, camp.nuvemId, eu]);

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
    mudar((t) => { const n = copiaTokens(t); const k = n.tokens.find((x) => x.id === id); if (k) { k.imagem = imagem || null; k.modelo = modelo || null; } return n; });
    const { error } = await supabase.rpc('visual_token', { c: camp.nuvemId, t: id, img: imagem || null, mdl: modelo || null });
    if (error) setErro(error.message);
  }, [naNuvem, mestre, editar, camp.nuvemId]);

  // formas do boneco (lista de imagens + a em uso). Mestre edita direto; jogador só o próprio, via banco.
  const imagens = useCallback(async (id, lista, atual) => {
    const aplicar = (k) => { k.imagens = lista; k.imagem = atual || lista[0] || null; if (k.imagem) k.modelo = null; };
    if (!naNuvem || mestre) { editar((n) => { const t = n.tokens.find((k) => k.id === id); if (t) aplicar(t); }); return; }
    mudar((t) => { const n = copiaTokens(t); const k = n.tokens.find((x) => x.id === id); if (k) aplicar(k); return n; });
    const { error } = await supabase.rpc('imagens_token', { c: camp.nuvemId, t: id, imgs: lista, img: atual || lista[0] || null });
    if (error) setErro(error.code === 'PGRST202' || /could not find the function/i.test(error.message) ? 'Para guardar as formas do boneco, rode o supabase/007_formas_boneco.sql no Supabase.' : error.message);
  }, [naNuvem, mestre, editar, camp.nuvemId]);

  // lanterna do boneco. Mestre edita direto; jogador só a própria, via banco.
  const falta9 = (e) => (e.code === 'PGRST202' || /could not find the function/i.test(e.message) ? 'As lanternas precisam do supabase/009_lanternas_codigo_unico.sql. Rode esse arquivo no Supabase.' : e.message);
  const lanterna = useCallback(async (id, tipo, ligada) => {
    const aplicar = (n) => { const t = n.tokens.find((k) => k.id === id); if (t) t.lanterna = tipo ? { tipo, ligada } : null; };
    if (!naNuvem || mestre) { editar(aplicar); return; }
    mudar((t) => { const n = copiaTokens(t); aplicar(n); return n; });
    const { error } = await supabase.rpc('lanterna_token', { c: camp.nuvemId, t: id, tipo: tipo || null, ligada: !!ligada });
    if (error) setErro(falta9(error));
  }, [naNuvem, mestre, editar, camp.nuvemId]);

  // o calor da tocha evaporou a névoa destas casas. Vai por uma função do banco (e não gravando o tabuleiro inteiro)
  // para não atropelar o movimento de outro jogador.
  const revelar = useCallback(async (id, casas) => {
    const tirar = (n) => { const s = new Set(casas); n.nevoa = (n.nevoa || []).filter((k) => !s.has(k)); };
    if (!naNuvem) { editar(tirar); return true; }
    const { error } = await supabase.rpc('revelar_nevoa', { c: camp.nuvemId, t: id, casas });
    if (error) { setErro(falta9(error)); return false; }
    mudar((t) => { const n = { ...t }; tirar(n); return n; });
    return true;
  }, [naNuvem, editar, camp.nuvemId]); // eslint-disable-line react-hooks/exhaustive-deps

  // o jogador tira o próprio personagem do mapa (o mestre usa "remover")
  const falta11 = (e) => (e.code === 'PGRST202' || /could not find the function/i.test(e.message) ? 'Isso precisa do supabase/011_personagem_no_mapa.sql. Peça ao mestre para rodar esse arquivo no Supabase.' : e.message);
  const sair = useCallback(async (id) => {
    const tirar = (n) => { n.tokens = n.tokens.filter((t) => t.id !== id); };
    if (!naNuvem || mestre) { editar(tirar); return true; }
    const tok = (tabRef.current || TAB0).tokens.find((t) => t.id === id);
    mudar((t) => { const n = { ...t }; tirar(n); return n; });
    const { error } = await supabase.rpc('sair_tabuleiro', { c: camp.nuvemId, t: id });
    if (!error) return true;
    setErro(falta11(error)); if (tok) mudar((t) => (t.tokens.some((k) => k.id === id) ? t : { ...t, tokens: [...t.tokens, tok] }));
    return false;
  }, [naNuvem, mestre, editar, mudar, camp.nuvemId]);
  const deitar = useCallback(async (id, sim) => {
    const aplicar = (n) => { const t = n.tokens.find((k) => k.id === id); if (t) t.deitado = sim; };
    if (!naNuvem || mestre) { editar(aplicar); return; }
    mudar((t) => { const n = copiaTokens(t); aplicar(n); return n; });
    const { error } = await supabase.rpc('deitar_token', { c: camp.nuvemId, t: id, deitado: sim });
    if (error) { setErro(falta11(error)); mudar((t) => { const n = copiaTokens(t), k = n.tokens.find((x) => x.id === id); if (k) k.deitado = !sim; return n; }); }
  }, [naNuvem, mestre, editar, mudar, camp.nuvemId]);

  // Depois de trocar mapa/token: se o arquivo antigo não é mais usado em lugar nenhum, apaga do Storage
  const limparOrfao = useCallback((url, outrosUsos = '') => {
    if (!naNuvem || !url || typeof url !== 'string' || url.startsWith('idb:') || url.startsWith('data:') || url.startsWith('blob:')) return;
    setTimeout(() => {
      const atual = JSON.stringify(tabRef.current || {}) + outrosUsos;
      if (!atual.includes(url)) apagarArquivo(nuvem.user && nuvem.user.id, url);
    }, 2500);
  }, [naNuvem, nuvem.user]);

  return { tab, editar, desfazer, refazer, passos, mover, girar, remover, visual, imagens, lanterna, revelar, sair, deitar, limparOrfao, erro, limparErro: () => setErro(''), naNuvem };
}
