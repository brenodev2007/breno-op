import { Component, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase, idNuvemDe } from '../nuvem.js';
import { estadoDe, normalizar, nomeCompleto, clone, uid } from '../store.js';
import { ATRS } from '../data.js';
import { condicao } from '../regras.js';
import { Avatar } from '../ui.jsx';
import { useDialog } from '../components/Modal.jsx';
import Cena from '../grid/Cena.jsx';
import Controles from '../grid/Controles.jsx';
import { useTabuleiro } from '../grid/useTabuleiro.js';
import { garantirCenas, novaCena, trocarCena, renomearCena, apagarCena, nomeCenaAtiva } from '../grid/cenas.js';
import { AMBIENTES } from '../grid/Cena.jsx';
import { PRESETS, bloqueiosDe } from '../grid/Presets.jsx';
import { useAoVivo } from '../grid/aoVivo.js';
import { tocarAmbiente, pararAmbiente, liberarAudio } from '../grid/somAmbiente.js';
import { useBiblioteca, tokenDe, imagensDe } from '../grid/biblioteca.js';
import Arquivos, { TIPO_ARRASTO, TIPO_NPC, TIPO_MEU, Formas, itensDeArquivos, subirImagens } from '../grid/Arquivos.jsx';
import { FASES } from '../regras.js';
import Ficha from './Ficha.jsx';
import { Combate, Rolador, RegrasRapidas, Apresentacao, adminDe, useAdmin } from './Escudo.jsx';
import Inventario from './Inventario.jsx';
import Anotacoes from './Anotacoes.jsx';

const VIDA = { teste_lesao: ['0 PV · Teste de Lesão', 'danger'], moribundo: ['Moribundo', 'danger'], inconsciente: ['Inconsciente', 'warn'], morte_lenta: ['Morte lenta', 'danger'], morto: ['Morto', 'dead'] };
const MENTE = { teste_trauma: ['0 PD · Teste de Trauma', 'danger'], resistiu: ['Resistiu', 'warn'], colapso: ['Colapso', 'dead'] };

// Mesa: a tela da sessão. Tabuleiro no centro; ao lado, a ficha (jogador) ou o grupo e os controles (mestre).
export default function Mesa(props) {
  const { camp, nuvem, modo, db, ativo } = props;
  const dialog = useDialog();
  const local = !(camp.nuvemId && nuvem.user);
  const euMestre = modo === 'mestre' ? (local || camp.papel === 'mestre') : local && camp.virtual;
  const eu = nuvem.user && nuvem.user.id;
  const { tab, editar, mover, girar, remover, visual, imagens, limparOrfao, erro, limparErro, naNuvem } = useTabuleiro({ camp, nuvem, mestre: euMestre });
  const [tirado, setTirado] = useState(null); // último monstro tirado do tabuleiro (para desfazer)
  useEffect(() => { if (!tirado) return undefined; const t = setTimeout(() => setTirado(null), 6000); return () => clearTimeout(t); }, [tirado]);
  const nomeUser = (nuvem.user && nuvem.user.user_metadata && nuvem.user.user_metadata.nome) || (nuvem.user && nuvem.user.email && nuvem.user.email.split('@')[0]) || (euMestre ? 'Mestre' : (ativo && ativo.nome) || 'Jogador');
  const aoVivo = useAoVivo({ cid: local ? null : camp.nuvemId, user: nuvem.user || { id: 'local' }, nome: nomeUser, papel: euMestre ? 'mestre' : 'jogador' });
  const bib = useBiblioteca(euMestre ? nuvem.user : null);
  const nuvemOk = !!(nuvem.user && supabase);
  const telaRef = useRef(null); // converte ponto da tela → casa do tabuleiro (para soltar arquivos)
  const [soltando, setSoltando] = useState(false);
  const [pings, setPings] = useState([]);
  const [toastRol, setToastRol] = useState(null);
  const [area, setArea] = useState({ forma: 'circulo', raio: 2, cor: '#d9b46a' });
  const [pendente, setPendente] = useState(null); // origem de seta/cone
  const [somLigado, setSomLigado] = useState(() => { try { return localStorage.getItem('rpgfichas:somMesa') !== 'off'; } catch { return true; } });

  // eventos ao vivo: pings, documentos mostrados pelo mestre, rolagens
  useEffect(() => aoVivo.ouvir('ping', (p) => {
    const ping = { ...p, recebido: Date.now() };
    setPings((l) => [...l, ping]);
    setTimeout(() => setPings((l) => l.filter((x) => x.id !== ping.id)), 2300);
  }), [aoVivo.ouvir]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => aoVivo.ouvir('doc', (p) => { if (p.doc) setDoc(p.doc); }), [aoVivo.ouvir]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => aoVivo.ouvir('rolagem', (r) => {
    setToastRol(r);
    clearTimeout(toastTimer.current); toastTimer.current = setTimeout(() => setToastRol(null), 4500);
  }), [aoVivo.ouvir]); // eslint-disable-line react-hooks/exhaustive-deps
  const toastTimer = useRef(null);
  // rolagens feitas na ficha (dentro da mesa) vão para todos
  useEffect(() => {
    const f = (e) => aoVivo.enviar('rolagem', e.detail || {});
    window.addEventListener('rpg:rolagem', f);
    return () => window.removeEventListener('rpg:rolagem', f);
  }, [aoVivo.enviar]); // eslint-disable-line react-hooks/exhaustive-deps

  // som ambiente do mapa (cada um pode silenciar só para si)
  const somTipo = tab ? tab.som || 'nenhum' : 'nenhum';
  const somVol = tab ? tab.somVol ?? 0.5 : 0.5;
  useEffect(() => { if (somLigado) tocarAmbiente(somTipo, somVol); else pararAmbiente(); }, [somTipo, somVol, somLigado]);
  useEffect(() => () => pararAmbiente(), []);
  useEffect(() => {
    const liberar = () => { liberarAudio(); if (somLigado) tocarAmbiente(somTipo, somVol); };
    window.addEventListener('pointerdown', liberar, { once: true });
    return () => window.removeEventListener('pointerdown', liberar);
  }, [somLigado, somTipo, somVol]);
  const alternarSom = () => { const v = !somLigado; setSomLigado(v); try { localStorage.setItem('rpgfichas:somMesa', v ? 'on' : 'off'); } catch { /* ok */ } liberarAudio(); };
  const [ferramenta, setFerramenta] = useState(null); // 'luz' = pôr tochas
  const [cheia, setCheia] = useState(false);
  const [lado, setLado] = useState(true);
  const raizRef = useRef(null);
  const salvarAdmin = useAdmin(camp, props.setDb);
  const [doc, setDoc] = useState(null); // documento sendo mostrado
  const [transicao, setTransicao] = useState(null);
  const cenaAnterior = useRef(undefined);
  const cenaAtual = tab ? tab.cenaAtiva : undefined;
  useEffect(() => {
    if (cenaAtual === undefined) { if (tab) cenaAnterior.current = null; return undefined; }
    const antes = cenaAnterior.current; cenaAnterior.current = cenaAtual;
    if (antes === undefined || antes === cenaAtual || !tab) return undefined;
    setTransicao(nomeCenaAtiva(tab) || 'Novo lugar');
    const t = setTimeout(() => setTransicao(null), 1800);
    return () => clearTimeout(t);
  }, [cenaAtual]); // eslint-disable-line react-hooks/exhaustive-deps

  // tela cheia: usa a API do navegador; no iPhone (sem API) ocupa a janela inteira
  useEffect(() => {
    const f = () => { if (!document.fullscreenElement) setCheia(false); };
    document.addEventListener('fullscreenchange', f);
    return () => document.removeEventListener('fullscreenchange', f);
  }, []);
  useEffect(() => {
    if (!cheia) return undefined;
    const f = (e) => { if (e.key === 'Escape' && !document.fullscreenElement) setCheia(false); };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [cheia]);
  const alternarCheia = async () => {
    if (cheia) { setCheia(false); try { if (document.fullscreenElement) await document.exitFullscreen(); } catch { /* ok */ } return; }
    setCheia(true);
    // tela cheia na página inteira (assim avisos e confirmações continuam visíveis); a Mesa cobre tudo por cima
    try { if (document.documentElement.requestFullscreen) await document.documentElement.requestFullscreen(); } catch { /* sem API (iPhone): ocupa a janela inteira */ }
  };
  // F11 na Mesa usa a mesma tela cheia do botão (a do navegador o app não enxerga e se perde nela)
  const alternarRef = useRef(alternarCheia); alternarRef.current = alternarCheia;
  useEffect(() => {
    const f = (e) => { if (e.key === 'F11' && !e.ctrlKey && !e.altKey && !e.metaKey) { e.preventDefault(); alternarRef.current(); } };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, []);
  const [sel, setSel] = useState(null);
  const [aba, setAba] = useState(euMestre ? 'grupo' : 'ficha');
  const [fichaAberta, setFichaAberta] = useState(null); // 'ficha' | 'inventario' | 'anotacoes'
  const [fichas, setFichas] = useState([]);
  const [entrando, setEntrando] = useState(false);
  const cid = camp.nuvemId;

  // mestre: fichas da campanha ao vivo (o banco só libera para o mestre)
  const carregar = useCallback(async () => {
    if (!cid || !euMestre || !nuvem.user) return;
    const { data } = await supabase.from('personagens').select('id, dono_id, dados, atualizado_em').eq('campanha_id', cid);
    const ids = [...new Set((data || []).map((r) => r.dono_id))];
    const perf = ids.length ? await supabase.from('perfis').select('id, nome').in('id', ids) : { data: [] };
    const nomes = Object.fromEntries((perf.data || []).map((x) => [x.id, x.nome]));
    setFichas((data || []).map((r) => ({ ...r, jogador: nomes[r.dono_id] || '—' })).sort((a, b) => (a.dados.nome || '').localeCompare(b.dados.nome || '')));
  }, [cid, euMestre, nuvem.user]);
  useEffect(() => {
    if (!cid || !euMestre || !nuvem.user) return undefined;
    carregar();
    let t;
    const ch = supabase.channel('mesa-' + cid)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'personagens', filter: 'campanha_id=eq.' + cid }, () => { clearTimeout(t); t = setTimeout(carregar, 250); })
      .subscribe();
    return () => { clearTimeout(t); supabase.removeChannel(ch); };
  }, [cid, euMestre, nuvem.user, carregar]);

  // id na nuvem do meu personagem ativo (liga a ficha ao boneco)
  const meuRef = ativo ? (local ? ativo.id : idNuvemDe(eu, ativo.id)) : null;

  // PV/PD ao vivo por ficha, para os bonecos mostrarem a barra certa
  // fichas de NPC que o mestre criou em Personagens para esta campanha
  const fichasNpc = useMemo(() => (euMestre && !camp.virtual ? props.doGrupo || [] : []), [euMestre, camp.virtual, props.doGrupo]);
  const refNpc = (c) => (local ? c.id : idNuvemDe(eu, c.id) || c.id);
  const vivo = useMemo(() => {
    const m = {};
    fichas.forEach((r) => { const e = estadoDe(r.dados); m[r.id] = { pv: e.pv, pvMax: +r.dados.pv || 0 }; });
    if (local) db.lista.forEach((c) => { const e = estadoDe(c); m[c.id] = { pv: e.pv, pvMax: +c.pv || 0 }; });
    // fichas de NPC do mestre: a cópia deste aparelho é a mais atual
    fichasNpc.forEach((c) => { const e = estadoDe(c); const v = { pv: e.pv, pvMax: +c.pv || 0 }; m[c.id] = v; const nid = idNuvemDe(eu, c.id); if (nid) m[nid] = v; });
    if (ativo && meuRef) { const e = estadoDe(ativo); m[meuRef] = { pv: e.pv, pvMax: +ativo.pv || 0 }; }
    return m;
  }, [fichas, local, db.lista, ativo, meuRef, fichasNpc, eu]);

  if (!local && !camp.nuvemId) return <Aviso txt="Esta campanha ainda está sendo enviada para a nuvem. Aguarde alguns segundos…" />;
  if (!euMestre && camp.virtual) return <Aviso txt="Seu personagem não está em nenhuma campanha. Coloque-o numa campanha para entrar na mesa." link="#personagens" botao="Ir para Personagens" />;
  if (!tab) return <p className="muted">Preparando a mesa…</p>;

  const souDono = (t) => !!(t.dono && t.dono === eu) || (local && !euMestre && t.ref === meuRef);
  const podeMover = (t) => euMestre || souDono(t);
  // só o mestre, e só monstros/NPCs (personagens dos jogadores ficam)
  const apagarToken = (id) => {
    const tok = remover(id); if (!tok) return;
    if (sel === id) setSel(null);
    setTirado(tok);
  };
  const desfazerTirar = () => {
    const tok = tirado; setTirado(null); if (!tok) return;
    editar((n) => { if (!n.tokens.some((t) => t.id === tok.id)) n.tokens.push(tok); });
  };
  const selTok = sel ? tab.tokens.find((t) => t.id === sel) : null;

  // ---- biblioteca → tabuleiro (estilo tabletop) ----
  // põe itens da biblioteca a partir de uma casa (ou do centro), cada um na casa livre mais próxima
  const porItens = (lista, casa) => {
    let primeiro = null;
    editar((n) => {
      lista.forEach((it) => {
        if (it.ref && n.tokens.some((t) => t.ref === it.ref)) return; // ficha ligada: um boneco só
        const achou = casaLivre(n, casa); if (!achou) return;
        const t = tokenDe(it, uid('tk'), achou.x, achou.z);
        n.tokens.push(t); if (!primeiro) primeiro = t.id;
      });
    });
    setTimeout(() => { if (primeiro) setSel(primeiro); }, 0);
  };
  const soltarNoTabuleiro = async (e) => {
    setSoltando(false);
    e.preventDefault();
    const casa = telaRef.current ? telaRef.current(e.clientX, e.clientY) : null;
    // jogador (ou mestre testando): o próprio personagem
    if ([...(e.dataTransfer.types || [])].includes(TIPO_MEU)) {
      if (meuToken) { const c = casaLivre(tab, casa, meuToken.id); if (c) mover(meuToken.id, c.x, c.z); setSel(meuToken.id); } else entrarNoTabuleiro(casa);
      return;
    }
    if (!euMestre) return;
    const npc = e.dataTransfer.getData(TIPO_NPC);
    if (npc) { const it = itemDoArrasto(npc, admin, fichasNpc, refNpc); if (it) porItens([it], casa); return; }
    const id = e.dataTransfer.getData(TIPO_ARRASTO);
    if (id) { const it = bib.itens.find((x) => x.id === id); if (it) porItens([it], casa); return; }
    const arquivos = [...e.dataTransfer.files].filter((f) => /^image\//.test(f.type));
    if (!arquivos.length) { if (e.dataTransfer.files.length) dialog.avisar({ titulo: 'Formato não suportado', mensagem: 'Solte imagens PNG, WebP ou JPG.' }); return; }
    let juntar = false;
    if (arquivos.length > 1) juntar = await dialog.confirmar({ titulo: `Soltar ${arquivos.length} imagens`, ok: 'Um personagem só', cancelar: 'Personagens separados', mensagem: 'Essas imagens são variações do mesmo personagem ou cada uma é um personagem diferente?' });
    try {
      const novos = (await itensDeArquivos(arquivos, { juntar, pasta: 'Importados', nuvemOk, userId: eu })).map((n) => ({ ...n, id: 'b' + uid('i') }));
      bib.adicionar(novos); // ficam guardados na pasta "Importados" da biblioteca
      porItens(novos, casa);
    } catch (err) { dialog.avisar({ titulo: 'Não foi possível usar a imagem', mensagem: err.message || String(err) }); }
  };
  // troca a variação do boneco (qualquer um que possa mexer nele):
  // com "indice" vai direto para aquela imagem (teclas 1–9); senão anda "dir" (V / Shift+V)
  const variar = (id, dir, indice) => {
    const t = tab.tokens.find((k) => k.id === id); if (!t) return;
    const l = imagensDe(t); if (l.length < 2) return;
    const url = indice !== undefined ? l[indice] : l[(Math.max(0, l.indexOf(t.imagem)) + dir + l.length) % l.length];
    if (url && url !== t.imagem) visual(id, url, null);
  };
  // mestre: adiciona imagens como variações de um boneco (e do item da biblioteca dele)
  const addVariacaoToken = async (t, arquivos) => {
    try {
      const urls = await subirImagens(arquivos.filter((f) => /^image\//.test(f.type)), nuvemOk, eu);
      if (!urls.length) return;
      editar((n) => { const k = n.tokens.find((x) => x.id === t.id); if (k) { k.imagens = [...imagensDe(k), ...urls]; if (!k.imagem) { k.imagem = urls[0]; k.modelo = null; } } });
      if (t.bib && bib.itens.some((x) => x.id === t.bib)) bib.atualizar(t.bib, (m) => { m.imagens = [...imagensDe(m), ...urls]; if (!m.imagem) m.imagem = urls[0]; });
    } catch (err) { dialog.avisar({ titulo: 'Não foi possível usar a imagem', mensagem: err.message || String(err) }); }
  };
  const nevoaSet = new Set(tab.nevoa || []);
  const visiveis = euMestre ? tab.tokens : tab.tokens.filter((t) => souDono(t) || !nevoaSet.has(t.x + ',' + t.z));
  const tokensVivos = { ...tab, tokens: visiveis.map((t) => (t.ref && vivo[t.ref] ? { ...t, ...vivo[t.ref] } : t)) };
  const combate = tab.combate && tab.combate.ativo ? tab.combate : null;
  const agiram = new Set(combate ? combate.agiram || [] : []);
  const onlineIds = new Set(aoVivo.online.map((o) => o.id));

  // cliques com ferramenta: tochas e marcações
  const clicarCasa = (c) => {
    if (ferramenta === 'luz') { editar((n) => { n.luzes = n.luzes || []; if (!n.luzes.some((l) => l.x === c.x && l.z === c.z)) n.luzes.push({ id: uid('luz'), x: c.x, z: c.z, cor: '#ffb35c', raio: 5 }); }); return; }
    if (ferramenta === 'area') {
      if (area.forma === 'circulo') { editar((n) => { n.marcas = [...(n.marcas || []), { id: uid('mk'), tipo: 'circulo', x: c.x, z: c.z, raio: area.raio, cor: area.cor }]; }); return; }
      if (!pendente) { setPendente(c); return; }
      if (pendente.x !== c.x || pendente.z !== c.z) editar((n) => { n.marcas = [...(n.marcas || []), { id: uid('mk'), tipo: area.forma, x: pendente.x, z: pendente.z, x2: c.x, z2: c.z, cor: area.cor }]; });
      setPendente(null);
    }
  };
  const pintar = (c) => editar((n) => {
    const st = new Set(n.nevoa || []); const k = c.x + ',' + c.z;
    if (ferramenta === 'nevoa+') st.add(k); else st.delete(k);
    n.nevoa = [...st];
  });
  const mudarCombate = (fn) => editar((n) => { n.combate = { ativo: true, rodada: 1, fase: 0, agiram: [], ...(n.combate || {}) }; fn(n.combate); });
  const mostrarDoc = (d) => {
    const doc = d.imagem && d.imagem.startsWith('data:') && d.imagem.length > 180000 ? { ...d, imagem: null } : d;
    if (euMestre) aoVivo.enviar('doc', { doc }); else setDoc(doc);
  };
  const meuToken = tab.tokens.find((t) => meuRef && t.ref === meuRef);

  // formas (imagens) do meu personagem: ficam na ficha e vão junto para o boneco
  const minhasFormas = ativo ? (formasFicha(ativo).length ? formasFicha(ativo) : meuToken ? imagensDe(meuToken) : []) : [];
  const mudarMinhasFormas = (lista, atual) => {
    if (!ativo) return;
    props.setDb((d) => ({ ...d, lista: d.lista.map((x) => (x.id === ativo.id ? { ...x, imagensToken: lista, imagemToken: atual || lista[0] || null } : x)) }));
    if (meuToken) imagens(meuToken.id, lista, atual);
  };

  // entra no tabuleiro (na casa onde soltou, se arrastou) já com as formas
  const entrarNoTabuleiro = async (casa) => {
    if (!ativo || !meuRef) return;
    const c = casaLivre(tab, casa) || { x: 1, z: 1 };
    const forms = minhasFormas; const principal = ativo.imagemToken && forms.includes(ativo.imagemToken) ? ativo.imagemToken : forms[0];
    const ordem = principal ? [principal, ...forms.filter((u) => u !== principal)] : forms;
    if (local) {
      const e = estadoDe(ativo);
      editar((n) => { n.tokens.push({ id: uid('tk'), ref: meuRef, dono: eu, nome: ativo.nome || 'PJ', tipo: 'pj', cor: '#2f5d7c', altura: 1, pele: 1, pv: e.pv, pvMax: +ativo.pv || 0, x: c.x, z: c.z, olhar: 0, ...(forms.length ? { imagens: forms, imagem: principal } : {}) }); });
      return;
    }
    setEntrando(true);
    let { error } = await supabase.rpc('entrar_tabuleiro', { c: cid, p: meuRef, nx: c.x, nz: c.z, imgs: ordem.length ? ordem : null });
    // banco sem o 007: entra do jeito antigo (canto do mapa, sem as formas)
    if (error && (error.code === 'PGRST202' || /could not find the function/i.test(error.message))) ({ error } = await supabase.rpc('entrar_tabuleiro', { c: cid, p: meuRef }));
    setEntrando(false);
    if (error) dialog.avisar({ titulo: 'Não foi possível entrar', mensagem: error.message });
  };

  // mestre altera PV/PD de uma ficha direto na nuvem
  const alterar = async (r, fn) => {
    const dados = clone(r.dados); dados.estado = estadoDe(dados); fn(dados.estado, dados); normalizar(dados.estado);
    const atualizado_em = new Date().toISOString();
    setFichas((fs) => fs.map((x) => (x.id === r.id ? { ...x, dados, atualizado_em } : x)));
    const { error } = await supabase.from('personagens').update({ dados, atualizado_em }).eq('id', r.id);
    if (error) { dialog.avisar({ titulo: 'Não foi possível salvar', mensagem: error.message }); carregar(); }
  };

  const admin = adminDe(camp);
  const comCampanha = !camp.virtual;
  const ITENS = euMestre ? [
    ['grupo', 'Grupo', ICONES.grupo],
    ['rolagens', 'Rolagens', ICONES.rolagens],
    ['tabuleiro', 'Tabuleiro', ICONES.tabuleiro],
    ['mapas', 'Mapas', ICONES.mapas],
    ['arquivos', 'Arquivos', ICONES.arquivos],
    comCampanha && ['npcs', 'NPCs', ICONES.npcs],
    comCampanha && ['docs', 'Docs', ICONES.docs],
    ['regras', 'Regras', ICONES.regras],
    comCampanha && ['notas', 'Notas', ICONES.notas]
  ].filter(Boolean) : [
    ['ficha', 'Ficha', ICONES.ficha],
    ['rolagens', 'Rolagens', ICONES.rolagens],
    ['dados', 'Dados', ICONES.dados],
    ['regras', 'Regras', ICONES.regras],
    ['mesa', 'Na mesa', ICONES.grupo],
    ativo && ['inventario', 'Itens', ICONES.itens, () => setFichaAberta('inventario')],
    ativo && ['anotacoes', 'Notas', ICONES.notas, () => setFichaAberta('anotacoes')]
  ].filter(Boolean);
  const clicarItem = ([k, , , acao]) => {
    if (acao) { acao(); return; }
    if (aba === k && lado) setLado(false); else { setAba(k); setLado(true); }
  };

  return (
    <div className={'sessao' + (cheia ? ' cheia' : '')} ref={raizRef}>
      <header className="sessao-topo">
        <div className="sessao-titulo">
          <h1 className="disp">{camp.virtual ? 'Mesa de teste' : camp.nome}</h1>
          <span className={'mesa-papel ' + (euMestre ? 'mestre' : 'jogador')}>{euMestre ? 'Mestre' : 'Jogador'}</span>
          {nomeCenaAtiva(tab) && <span className="sessao-mapa" title="Mapa atual">{nomeCenaAtiva(tab)}</span>}
          {!local && <span className="sessao-vivo"><i />ao vivo</span>}
          {aoVivo.online.length > 0 && !local && (
            <span className="sessao-online" title={aoVivo.online.map((o) => o.nome + (o.papel === 'mestre' ? ' (mestre)' : '')).join(', ')}>
              {aoVivo.online.slice(0, 6).map((o) => <span key={o.id} className={'sessao-av ' + (o.papel || '')}>{(o.nome || '?').charAt(0).toUpperCase()}</span>)}
              <span className="muted small">{aoVivo.online.length} online</span>
            </span>
          )}
        </div>
        <div className="flex">
          {euMestre && camp.codigo && <span className="muted small">Código <b className="sessao-cod">{camp.codigo}</b></span>}
          {euMestre && !camp.virtual && <a className="btn sm" href="#escudo">Escudo</a>}
          {euMestre && !combate && <button type="button" className="btn sm" onClick={() => editar((n) => { n.combate = { ativo: true, rodada: 1, fase: 0, agiram: [] }; })}>Iniciar combate</button>}
          <button type="button" className="btn sm" onClick={alternarSom} title={somLigado ? 'Silenciar o som ambiente (só para você)' : 'Ligar o som ambiente'} aria-pressed={somLigado}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={somLigado ? 'M11 5L6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14' : 'M11 5L6 9H2v6h4l5 4zM22 9l-6 6M16 9l6 6'} /></svg>
            {somLigado ? 'Som' : 'Mudo'}
          </button>
          {!euMestre && ativo && <button type="button" className="btn sm solid" onClick={() => setFichaAberta('ficha')}>Ficha completa</button>}
          <button type="button" className={'btn sm' + (cheia ? ' sessao-minimizar' : '')} onClick={alternarCheia} title={cheia ? 'Minimizar (Esc)' : 'Ocupar a tela inteira'}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={cheia ? 'M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7' : 'M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7'} /></svg>
            {cheia ? 'Minimizar' : 'Tela cheia'}
          </button>
        </div>
      </header>

      {erro && <div className="backup-banner" role="alert"><span>{erro}</span><button type="button" className="btn sm" onClick={limparErro}>Ok</button></div>}

      <div className={'sessao-corpo' + (lado ? '' : ' sem-lado')}>
        <div className={'g-palco sessao-palco' + (soltando ? ' g-soltando' : '')}
          onDragOver={(e) => { const ts = [...(e.dataTransfer.types || [])]; if (!(euMestre ? ts.includes(TIPO_ARRASTO) || ts.includes(TIPO_NPC) || ts.includes('Files') : ts.includes(TIPO_MEU))) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; if (!soltando) setSoltando(true); }}
          onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setSoltando(false); }}
          onDrop={soltarNoTabuleiro}>
          <Cena tab={tokensVivos} selecionado={sel} podeMover={podeMover} souDono={souDono} onSelecionar={setSel} onMover={(id, x, z) => mover(id, x, z)}
            onGirar={girar} onApagar={euMestre ? apagarToken : null} onVariar={variar} telaRef={telaRef}
            ferramenta={euMestre ? ferramenta : null}
            onCasa={clicarCasa} onPintar={pintar} pendente={pendente} pings={pings} agiram={agiram}
            verNevoa={euMestre ? 'mestre' : 'jogador'}
            onPing={(c) => aoVivo.enviar('ping', { x: c.x, z: c.z, cor: euMestre ? '#d9b46a' : '#7fd3ff' })}
            onLuz={(id) => editar((n) => { n.luzes = (n.luzes || []).filter((l) => l.id !== id); })}
            onErroMapa={() => dialog.avisar({ titulo: 'Cenário 3D não carregou', mensagem: 'O arquivo pode estar corrompido ou o link expirou.' })} />
          {!euMestre && ativo && !meuToken && (
            <div className="sessao-entrar">
              <span>{nomeCompleto(ativo)} ainda não está no tabuleiro.</span>
              <button type="button" className="btn solid" onClick={() => entrarNoTabuleiro()} disabled={entrando || !meuRef}>{entrando ? 'Entrando…' : meuRef ? 'Entrar no tabuleiro' : 'Sincronizando ficha…'}</button>
            </div>
          )}
          {combate && (
            <div className="sessao-combate" role="status">
              <span className="cap">Combate · Rodada <b>{combate.rodada}</b></span>
              <div className="sessao-fases">
                {FASES.map((f, i) => <span key={f.nome} className={i === combate.fase ? 'on' : i < combate.fase ? 'feita' : ''} title={f.desc}>{f.nome}</span>)}
              </div>
              {euMestre && (
                <div className="flex" style={{ gap: 6 }}>
                  {sel && <button type="button" className="btn sm" onClick={() => mudarCombate((c) => { const s2 = new Set(c.agiram || []); if (s2.has(sel)) s2.delete(sel); else s2.add(sel); c.agiram = [...s2]; })}>{agiram.has(sel) ? 'Desmarcar' : 'Marcar'} “{(tab.tokens.find((t) => t.id === sel) || {}).nome}” como já agiu</button>}
                  <button type="button" className="btn sm solid" onClick={() => mudarCombate((c) => { if (c.fase < FASES.length - 1) c.fase += 1; else { c.fase = 0; c.rodada += 1; c.agiram = []; } })}>{combate.fase < FASES.length - 1 ? 'Próxima fase' : 'Nova rodada'}</button>
                  <button type="button" className="btn sm" onClick={() => editar((n) => { n.combate = null; })}>Encerrar</button>
                </div>
              )}
            </div>
          )}
          {toastRol && (
            <div className={'sessao-rol ' + (toastRol.veredito ? (/Falha/.test(toastRol.veredito) ? 'ruim' : 'bom') : '')} role="status" aria-live="polite">
              <span className="cap">{toastRol.quem || toastRol.de} · {toastRol.nome}</span>
              <b className="disp">{toastRol.total}</b>
              {toastRol.veredito && <span>{toastRol.veredito}{toastRol.dt ? ` (DT ${toastRol.dt})` : ''}</span>}
            </div>
          )}
          {euMestre && (ferramenta === 'nevoa+' || ferramenta === 'nevoa-') && <div className="sessao-ferramenta">Pincel de névoa: {ferramenta === 'nevoa+' ? 'esconder' : 'revelar'} · arraste sobre as casas <button type="button" className="btn sm" onClick={() => setFerramenta(null)}>Pronto</button></div>}
          {euMestre && ferramenta === 'area' && <div className="sessao-ferramenta">{area.forma === 'circulo' ? 'Clique no centro da área' : pendente ? 'Agora clique no destino' : 'Clique na origem'} <button type="button" className="btn sm" onClick={() => { setFerramenta(null); setPendente(null); }}>Pronto</button></div>}
          {transicao && <div className="sessao-transicao" aria-live="polite"><span className="cap">Novo lugar</span><b className="disp">{transicao}</b></div>}
          {ferramenta === 'luz' && euMestre && <div className="sessao-ferramenta">Pondo tochas: clique numa casa · clique numa tocha para tirar <button type="button" className="btn sm" onClick={() => setFerramenta(null)}>Pronto</button></div>}
          {selTok && podeMover(selTok) && !ferramenta && (
            <div className="g-giro" role="group" aria-label={'Ações de ' + selTok.nome}>
              {(imagensDe(selTok).length > 1 || euMestre) && (
                <span className="g-var" role="radiogroup" aria-label="Variação (tecla V)">
                  {imagensDe(selTok).length > 1 && imagensDe(selTok).map((u, i) => (
                    <button key={u} type="button" role="radio" aria-checked={selTok.imagem === u} className={selTok.imagem === u ? 'on' : ''} onClick={() => visual(selTok.id, u, null)} title={'Variação ' + (i + 1) + (i < 9 ? ' (tecla ' + (i + 1) + ')' : '')}><img src={u} alt="" />{i < 9 && <span className="g-var-n">{i + 1}</span>}</button>
                  ))}
                  {euMestre && (
                    <label className="btn sm" title="Adicionar variação (imagem) a este boneco">{imagensDe(selTok).length ? '+' : '+ Imagem'}
                      <input type="file" multiple accept="image/png,image/webp,image/jpeg" className="sr" onChange={(e) => { const f = [...e.target.files]; e.target.value = ''; addVariacaoToken(selTok, f); }} />
                    </label>
                  )}
                </span>
              )}
              <button type="button" className="btn sm" onClick={() => girar(selTok.id, Math.PI / 4)} title="Girar para a esquerda (Shift+R)" aria-label="Girar para a esquerda">↺</button>
              <button type="button" className="btn sm" onClick={() => girar(selTok.id, Math.PI)} title="Virar para trás">⇅</button>
              <button type="button" className="btn sm" onClick={() => girar(selTok.id, -Math.PI / 4)} title="Girar para a direita (R)" aria-label="Girar para a direita">↻</button>
              {euMestre && selTok.tipo !== 'pj' && <button type="button" className="btn sm danger" onClick={() => apagarToken(selTok.id)} title="Tirar do tabuleiro (Delete ou botão direito)">Tirar</button>}
            </div>
          )}
          {tirado && (
            <div className="undo-toast" role="status">
              <span className="small">“{tirado.nome}” saiu do tabuleiro</span>
              <button type="button" className="btn sm solid" onClick={desfazerTirar}>↶ Desfazer</button>
              <button type="button" className="x" aria-label="Fechar" onClick={() => setTirado(null)}>✕</button>
            </div>
          )}
          <p className="g-dica">Arraste o boneco até a casa (ou clique nele e depois na casa) · arraste o chão para girar · roda ou pinça para zoom · WASD move a câmera, Q/E gira, setas movem o boneco, R/Shift+R vira o boneco, 1–9 ou V trocam a imagem{euMestre ? ' · Delete ou botão direito tira um monstro' : ''}</p>
        </div>

        <aside className={'sessao-lado' + (lado ? '' : ' fechado')}>
          <nav className="sessao-trilho" aria-label={euMestre ? 'Escudo e ferramentas do mestre' : 'Ferramentas do jogador'}>
            {ITENS.map((it) => (
              <button key={it[0]} type="button" className={!it[3] && aba === it[0] && lado ? 'on' : ''} onClick={() => clicarItem(it)} title={it[1]} aria-pressed={!it[3] && aba === it[0] && lado}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={it[2]} /></svg>
                <span>{it[1]}</span>
              </button>
            ))}
            <button type="button" className="sessao-trilho-fim" onClick={() => setLado(!lado)} title={lado ? 'Recolher painel' : 'Abrir painel'} aria-label={lado ? 'Recolher painel' : 'Abrir painel'}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={lado ? 'M9 6l6 6-6 6' : 'M15 6l-6 6 6 6'} /></svg>
            </button>
          </nav>
          {lado && (
            <div className="sessao-conteudo">
              {aba === 'ficha' && <ResumoFicha c={ativo} abrir={setFichaAberta} />}
              {aba === 'ficha' && ativo && (
                <MeuBoneco ativo={ativo} meuToken={meuToken} formas={minhasFormas} onMudar={mudarMinhasFormas} nuvemOk={nuvemOk} eu={eu}
                  entrando={entrando} pronto={!!meuRef} onEntrar={() => entrarNoTabuleiro()} onSelecionar={() => meuToken && setSel(meuToken.id)} />
              )}
              {aba === 'mesa' && <ListaMesa tab={tab} sel={sel} setSel={setSel} souDono={souDono} vivo={vivo} />}
              {aba === 'grupo' && <Grupo fichas={fichas} local={local} alterar={alterar} eu={eu} online={onlineIds} />}
              {aba === 'rolagens' && <Rolagens lista={aoVivo.rolagens} />}
              {aba === 'tabuleiro' && (
                <Controles tab={tab} editar={editar} visual={visual} limparOrfao={limparOrfao} naNuvem={naNuvem} euMestre={euMestre} camp={camp} db={db} eu={eu} sel={sel} setSel={setSel} souDono={souDono} podeMover={podeMover}
                  ferramenta={ferramenta} setFerramenta={(f) => { setFerramenta(f); setPendente(null); }} area={area} setArea={setArea} bib={bib} />
              )}
              {aba === 'mapas' && <MapasPainel tab={tab} editar={editar} />}
              {aba === 'arquivos' && <Arquivos bib={bib} nuvemOk={nuvemOk} userId={eu} onPor={(it) => porItens([it])} limparOrfao={limparOrfao} />}
              {aba === 'combate' && <Combate a={admin} camp={camp} nuvem={nuvem} salvarAdmin={salvarAdmin} />}
              {aba === 'dados' && (euMestre ? <Rolador /> : <Rolador titulo="Dados" dica="Todos na mesa veem. Para testes com perícia, use Ficha → Rolar e agir."
                onRolar={(r) => aoVivo.enviar('rolagem', { quem: (ativo && ativo.nome) || nomeUser, nome: r.txt, total: r.total, dados: r.vals.map((v) => ({ valor: v })) })} />)}
              {aba === 'regras' && <section className="panel stack s"><span className="plate">Regras rápidas</span><RegrasRapidas /></section>}
              {aba === 'npcs' && <NpcsRapido a={admin} tab={tab} editar={editar} salvarAdmin={salvarAdmin} fichasNpc={fichasNpc} refDe={refNpc} nuvemOk={nuvemOk} eu={eu} setDb={props.setDb} porItens={porItens} />}
              {aba === 'docs' && <DocsRapido a={admin} mostrar={mostrarDoc} paraTodos={!local} />}
              {aba === 'notas' && (
                <section className="panel stack s">
                  <div className="escudo-topo"><span className="plate">Notas da sessão</span><span className="muted small ml">só você vê</span></div>
                  <textarea className="field escudo-rascunho" rows="12" value={admin.rascunho} placeholder="Nomes improvisados, decisões dos jogadores, o que lembrar…"
                    onChange={(e) => { const v = e.target.value; salvarAdmin((n) => { n.rascunho = v; }); }} />
                </section>
              )}
            </div>
          )}
        </aside>
      </div>

      {doc && <Apresentacao doc={doc} fechar={() => setDoc(null)} />}

      {fichaAberta && ativo && (
        <div className="sessao-gaveta" role="dialog" aria-modal="true" aria-label="Ficha do personagem">
          <div className="sessao-gaveta-fundo" onClick={() => setFichaAberta(null)} />
          <div className="sessao-gaveta-caixa">
            <div className="sessao-gaveta-topo">
              <nav className="sessao-abas" role="tablist">
                {[['ficha', 'Ficha'], ['inventario', 'Inventário'], ['anotacoes', 'Anotações']].map(([k, l]) => (
                  <button key={k} type="button" role="tab" aria-selected={fichaAberta === k} className={fichaAberta === k ? 'on' : ''} onClick={() => setFichaAberta(k)}>{l}</button>
                ))}
              </nav>
              <button type="button" className="btn sm" onClick={() => setFichaAberta(null)}>Voltar à mesa</button>
            </div>
            <div className="sessao-gaveta-corpo">
              <Protecao chave={fichaAberta}>
                {fichaAberta === 'ficha' && <Ficha {...props} />}
                {fichaAberta === 'inventario' && <Inventario {...props} />}
                {fichaAberta === 'anotacoes' && <Anotacoes {...props} />}
              </Protecao>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Resumo da ficha do jogador no painel lateral
function ResumoFicha({ c, abrir }) {
  if (!c) return <p className="muted small" style={{ margin: 0 }}>Nenhum personagem aberto. Escolha um em Personagens.</p>;
  const e = estadoDe(c);
  const barra = (v, max, cls, rot) => (
    <div className="sessao-rec">
      <span className="cap">{rot}</span>
      <div className={'pbar ' + cls}><i style={{ width: (max ? Math.max(0, Math.min(100, (v / max) * 100)) : 0) + '%' }} /></div>
      <b>{v}/{max || 0}</b>
    </div>
  );
  return (
    <div className="stack s">
      <div className="flex nowrap" style={{ gap: 12 }}>
        <Avatar c={c} size={52} />
        <div style={{ minWidth: 0 }}>
          <div className="disp ellipsis" style={{ fontSize: 21 }}>{nomeCompleto(c)}</div>
          <div className="muted small">{c.perfil} · {c.vocacao || '—'} · Nv {c.nivel}</div>
        </div>
      </div>
      {barra(e.pv, c.pv, 'pv', 'PV')}
      {barra(e.pd, c.pd, 'pd', 'PD')}
      <div className="flex" style={{ gap: 6 }}>
        {VIDA[e.vida] && <span className={'badge ' + VIDA[e.vida][1]}>{VIDA[e.vida][0]}</span>}
        {MENTE[e.mente] && <span className={'badge ' + MENTE[e.mente][1]}>{MENTE[e.mente][0]}</span>}
        {e.condicoes.map((id) => condicao(id) && <span key={id} className="badge cond">{condicao(id).nome}</span>)}
        {!VIDA[e.vida] && !MENTE[e.mente] && !e.condicoes.length && <span className="muted small">Sem condições</span>}
      </div>
      <div className="mesa-atr">{ATRS.map((a) => <span key={a}><span className="cap muted">{a}</span> d{c.atr[a]}</span>)}<span><span className="cap muted">Arm.</span> {c.armadura || 0}</span></div>
      {(c.habilidades || []).length > 0 && (
        <div><span className="cap muted small">Habilidades</span>
          <ul className="sessao-habs">{c.habilidades.map((h, i) => <li key={i} title={h.texto}>{h.nome}</li>)}</ul></div>
      )}
      <div className="sessao-acoes">
        <button type="button" className="btn solid" onClick={() => abrir('ficha')}>Rolar e agir</button>
        <button type="button" className="btn" onClick={() => abrir('inventario')}>Inventário</button>
        <button type="button" className="btn" onClick={() => abrir('anotacoes')}>Anotações</button>
      </div>
    </div>
  );
}

// Jogador: quem está no tabuleiro
function ListaMesa({ tab, sel, setSel, souDono, vivo }) {
  if (!tab.tokens.length) return <p className="muted small" style={{ margin: 0 }}>O mestre ainda não colocou ninguém no tabuleiro.</p>;
  return (
    <ul className="g-lista">
      {tab.tokens.map((t0) => {
        const t = t0.ref && vivo[t0.ref] ? { ...t0, ...vivo[t0.ref] } : t0;
        return (
          <li key={t.id}>
            <button type="button" className={sel === t.id ? 'on' : ''} onClick={() => setSel(t.id)}>
              <span className="g-bolinha" style={{ background: t.cor }} />
              <span className="ellipsis">{t.nome}{souDono(t) ? ' (você)' : ''}</span>
              <span className={'escudo-tipo ' + t.tipo}>{t.tipo === 'pj' ? 'PJ' : 'NPC'}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

// Mestre: o grupo com PV/PD ao vivo e ajustes rápidos
function Grupo({ fichas, local, alterar, eu, online = new Set() }) {
  if (local) return <p className="muted small" style={{ margin: 0 }}>Na mesa de teste não há jogadores conectados. Use a aba Tabuleiro.</p>;
  if (!fichas.length) return <p className="muted small" style={{ margin: 0 }}>Nenhum personagem na campanha ainda. Convide os jogadores (código no topo) e peça para colocarem o personagem nela.</p>;
  return (
    <ul className="sessao-grupo">
      {fichas.map((r) => {
        const c = r.dados, e = estadoDe(c);
        const perigo = VIDA[e.vida] || MENTE[e.mente];
        const linha = (rot, cls, v, max, menos, mais) => (
          <div className="mesa-rec">
            <span className="cap">{rot}</span>
            <button type="button" className="btn sm sq-sm" aria-label={'Tirar 1 ' + rot + ' de ' + c.nome} onClick={menos}>−</button>
            <div className={'pbar ' + cls}><i style={{ width: (max ? Math.max(0, Math.min(100, (v / max) * 100)) : 0) + '%' }} /></div>
            <button type="button" className="btn sm sq-sm" aria-label={'Dar 1 ' + rot + ' a ' + c.nome} onClick={mais}>+</button>
            <b className="pbar-v">{v}/{max || 0}</b>
          </div>
        );
        return (
          <li key={r.id} className={perigo ? 'perigo' : ''}>
            <div className="flex nowrap" style={{ gap: 10 }}>
              <Avatar c={c} size={38} />
              <div style={{ minWidth: 0, flex: 1 }}>
                <b className="ellipsis" style={{ display: 'block' }}>{nomeCompleto(c) || 'Sem nome'}</b>
                <span className="muted small"><i className={'sessao-dot' + (online.has(r.dono_id) ? ' on' : '')} title={online.has(r.dono_id) ? 'Online' : 'Offline'} />{r.dono_id === eu ? 'Seu personagem' : r.jogador}</span>
              </div>
            </div>
            {linha('PV', 'pv', e.pv, c.pv, () => alterar(r, (s) => { s.pv = Math.max(0, s.pv - 1); }), () => alterar(r, (s, p) => { s.pv = Math.min(p.pv, s.pv + 1); }))}
            {linha('PD', 'pd', e.pd, c.pd, () => alterar(r, (s) => { s.pd = Math.max(0, s.pd - 1); }), () => alterar(r, (s, p) => { s.pd = Math.min(p.pd, s.pd + 1); }))}
            {(perigo || e.condicoes.length > 0) && (
              <div className="flex" style={{ gap: 6 }}>
                {VIDA[e.vida] && <span className={'badge ' + VIDA[e.vida][1]}>{VIDA[e.vida][0]}</span>}
                {MENTE[e.mente] && <span className={'badge ' + MENTE[e.mente][1]}>{MENTE[e.mente][0]}</span>}
                {e.condicoes.map((id) => condicao(id) && <span key={id} className="badge cond">{condicao(id).nome}</span>)}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Aviso({ txt, link, botao }) {
  return (
    <div className="narrow"><div className="panel stack s" style={{ maxWidth: 560 }}>
      <p style={{ margin: 0 }}>{txt}</p>
      {link && <a className="btn solid" style={{ alignSelf: 'flex-start' }} href={link}>{botao}</a>}
    </div></div>
  );
}

// Se algo quebrar dentro da ficha, mostra um aviso em vez de derrubar a mesa inteira
class Protecao extends Component {
  constructor(p) { super(p); this.state = { erro: null }; }
  static getDerivedStateFromError(erro) { return { erro }; }
  componentDidUpdate(prev) { if (prev.chave !== this.props.chave && this.state.erro) this.setState({ erro: null }); }
  render() {
    if (!this.state.erro) return this.props.children;
    return <div className="panel"><p style={{ margin: 0 }}>Não foi possível abrir esta parte da ficha. Feche e tente de novo, ou abra pela aba Ficha.</p></div>;
  }
}

// Ícones da barra lateral (traço simples, 24x24)
const ICONES = {
  grupo: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
  tabuleiro: 'M3 3h18v18H3zM3 9h18M3 15h18M9 3v18M15 3v18',
  combate: 'M14.5 17.5L3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2',
  dados: 'M12 2l9 5v10l-9 5-9-5V7zM12 2v6l9-1M12 8L3 7M12 8l5 9H7zM12 22v-5',
  npcs: 'M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM3 22a9 9 0 0 1 18 0',
  docs: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h5',
  regras: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20V2H6.5A2.5 2.5 0 0 0 4 4.5zM4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5',
  notas: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z',
  ficha: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M9 13a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM6 18c.6-1.8 1.8-3 3-3s2.4 1.2 3 3',
  itens: 'M20 7H4v13h16zM16 7V4H8v3M4 12h16',
  rolagens: 'M3 5h18M3 12h18M3 19h12M18 17l3 3-3 3',
  mapas: 'M1 6v16l7-4 8 4 7-4V2l-7 4-8-4zM8 2v16M16 6v16',
  arquivos: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z'
};

// Jogador: o próprio personagem. Arraste o cartão para o tabuleiro e escolha as formas (imagens).
function MeuBoneco({ ativo, meuToken, formas, onMudar, nuvemOk, eu, entrando, pronto, onEntrar, onSelecionar }) {
  const atual = meuToken && meuToken.imagem && formas.includes(meuToken.imagem) ? meuToken.imagem : ativo.imagemToken;
  const capa = atual && formas.includes(atual) ? atual : formas[0] || ativo.retrato;
  return (
    <section className="panel stack s">
      <span className="plate">Meu boneco</span>
      <div className={'npc-linha meu' + (pronto ? '' : ' ja')} draggable={pronto}
        onDragStart={(e) => { e.dataTransfer.setData(TIPO_MEU, ativo.id); e.dataTransfer.setData('text/plain', ativo.nome || ''); e.dataTransfer.effectAllowed = 'move'; }}
        title={meuToken ? 'Arraste para mover o seu boneco' : 'Arraste para entrar no tabuleiro'}>
        <span className="npc-capa">{capa ? <img src={capa} alt="" draggable={false} /> : <span className="g-bolinha" style={{ background: '#2f5d7c' }} />}</span>
        <button type="button" className="npc-txt" onClick={onSelecionar}>
          <b className="ellipsis">{ativo.nome || nomeCompleto(ativo) || 'Meu personagem'}</b>
          <span className="muted small">{meuToken ? 'No tabuleiro · arraste para mover' : 'Arraste para o tabuleiro'}</span>
        </button>
        {!meuToken && <button type="button" className="btn sm solid" onClick={onEntrar} disabled={entrando || !pronto}>{entrando ? '…' : pronto ? 'Entrar' : 'Sincronizando…'}</button>}
      </div>
      <Formas lista={formas} atual={atual} onMudar={onMudar} nuvemOk={nuvemOk} userId={eu} />
    </section>
  );
}

// casa livre mais próxima de "c0" (ou do centro), sem bonecos nem cenário bloqueando
function casaLivre(n, c0, ignorar) {
  const bloq = bloqueiosDe(n.preset);
  const livre = (x, z) => x >= 0 && z >= 0 && x < n.cols && z < n.rows && !bloq.has(x + ',' + z) && !n.tokens.some((t) => t.id !== ignorar && t.x === x && t.z === z);
  const o = c0 || { x: Math.floor(n.cols / 2), z: Math.floor(n.rows / 2) };
  for (let r = 0; r < Math.max(n.cols, n.rows); r++) {
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      if (Math.max(Math.abs(dx), Math.abs(dz)) === r && livre(o.x + dx, o.z + dz)) return { x: o.x + dx, z: o.z + dz };
    }
  }
  return null;
}

// NPCs da aba NPCs → item no formato da biblioteca (para pôr no tabuleiro com porItens)
const corAtitude = (a) => (a === 'aliado' ? '#3f6b51' : a === 'hostil' ? '#8a3b2e' : '#5a5a5a');
const formasNpc = (n) => imagensDe({ imagem: n.imagem, imagens: n.imagens });
const formasFicha = (c) => imagensDe({ imagem: c.imagemToken, imagens: c.imagensToken });
const itemDeNpc = (n) => {
  const l = formasNpc(n);
  return { id: n.id, npc: n.id, nome: n.nome || 'NPC', tipo: 'npc', cor: corAtitude(n.atitude), altura: 1, pele: Math.floor(Math.random() * 5), pvMax: +n.pv || 0, imagens: l, imagem: n.imagem || l[0] || null };
};
const itemDeFicha = (c, ref) => {
  const l = formasFicha(c);
  return { id: c.id, ref, nome: c.nome || nomeCompleto(c) || 'NPC', tipo: 'npc', cor: '#8a3b2e', altura: 1, pele: Math.floor(Math.random() * 5), pvMax: +c.pv || 0, imagens: l, imagem: c.imagemToken || l[0] || null };
};
// acha o NPC de um arrasto da aba NPCs
const itemDoArrasto = (dado, admin, fichasNpc, refDe) => {
  try {
    const { fonte, id } = JSON.parse(dado);
    if (fonte === 'npc') { const n = admin.npcs.find((x) => x.id === id); return n ? itemDeNpc(n) : null; }
    const c = fichasNpc.find((x) => x.id === id); return c ? itemDeFicha(c, refDe(c)) : null;
  } catch { return null; }
};

// NPCs da campanha: arraste para o tabuleiro (ou "Pôr no tabuleiro"); cada um pode ter várias formas
function NpcsRapido({ a, tab, editar, salvarAdmin, fichasNpc = [], refDe, nuvemOk, eu, setDb, porItens }) {
  const [aberto, setAberto] = useState(null);
  // muda as formas de um NPC e dos bonecos dele que já estão no tabuleiro
  const nosBonecos = (bate, lista, atual) => {
    if (!tab.tokens.some(bate)) return;
    editar((t) => { t.tokens.forEach((k) => { if (bate(k)) { k.imagens = lista; k.imagem = atual || lista[0] || null; if (k.imagem) k.modelo = null; } }); });
  };
  const formasDaFicha = (c, lista, atual) => {
    setDb((d) => ({ ...d, lista: d.lista.map((x) => (x.id === c.id ? { ...x, imagensToken: lista, imagemToken: atual || lista[0] || null } : x)) }));
    const ref = refDe(c); nosBonecos((k) => k.ref === ref || k.ref === c.id, lista, atual);
  };
  const formasDoNpc = (n, lista, atual) => {
    salvarAdmin((x) => { const k = x.npcs.find((y) => y.id === n.id); if (k) { k.imagens = lista; k.imagem = atual || lista[0] || null; } });
    nosBonecos((k) => k.npc === n.id, lista, atual);
  };
  if (!a.npcs.length && !fichasNpc.length) return <section className="panel"><p className="muted small" style={{ margin: 0 }}>Nenhum NPC. Crie em Campanha → NPCs ou em Personagens (fichas de NPC).</p></section>;

  const linha = ({ chave, fonte, id, nome, sub, pv, cor, formas, atual, ja, item, detalhes, mudar }) => {
    const capa = atual && formas.includes(atual) ? atual : formas[0];
    return (
      <li key={chave} className="npc-li">
        <div className={'npc-linha' + (ja ? ' ja' : '')} draggable={!ja}
          onDragStart={(e) => { e.dataTransfer.setData(TIPO_NPC, JSON.stringify({ fonte, id })); e.dataTransfer.setData('text/plain', nome); e.dataTransfer.effectAllowed = 'copy'; }}
          title={ja ? 'Já está no tabuleiro' : 'Arraste para o tabuleiro'}>
          <span className="npc-capa">{capa ? <img src={capa} alt="" draggable={false} /> : <span className="g-bolinha" style={{ background: cor }} />}</span>
          <button type="button" className="npc-txt" onClick={() => setAberto(aberto === chave ? null : chave)} aria-expanded={aberto === chave}>
            <b className="ellipsis">{nome}</b>
            {sub && <span className="muted small ellipsis">{sub}</span>}
          </button>
          {formas.length > 1 && <span className="arq-cont npc-n" title={formas.length + ' formas'}>×{formas.length}</span>}
          {pv && <span className="escudo-npc-pv">{pv}</span>}
          <button type="button" className="btn sm solid" disabled={ja} onClick={() => porItens([item()])} title="Pôr no tabuleiro (ou arraste)">{ja ? 'Na mesa' : 'Pôr'}</button>
        </div>
        {aberto === chave && (
          <div className="escudo-npc-det stack s">
            {detalhes}
            <Formas lista={formas} atual={atual} onMudar={mudar} nuvemOk={nuvemOk} userId={eu} />
          </div>
        )}
      </li>
    );
  };

  return (
    <section className="panel stack s">
      <span className="muted small">Arraste um NPC para uma casa do tabuleiro. Clique no nome para ver as formas (imagens).</span>
      {fichasNpc.length > 0 && <>
        <span className="plate">Fichas de NPC</span>
        <ul className="escudo-npcs">
          {fichasNpc.map((c) => linha({
            chave: 'f:' + c.id, fonte: 'ficha', id: c.id, nome: c.nome || nomeCompleto(c) || 'Sem nome', cor: '#8a3b2e',
            pv: +c.pv > 0 ? `${estadoDe(c).pv}/${c.pv} PV` : null, formas: formasFicha(c), atual: c.imagemToken,
            ja: tab.tokens.some((k) => k.ref === refDe(c)), item: () => itemDeFicha(c, refDe(c)), mudar: (l, u) => formasDaFicha(c, l, u)
          }))}
        </ul>
      </>}
      {a.npcs.length > 0 && <span className="plate">NPCs da campanha</span>}
      <ul className="escudo-npcs">
        {a.npcs.map((n) => linha({
          chave: 'n:' + n.id, fonte: 'npc', id: n.id, nome: n.nome || 'Sem nome', sub: n.papel, cor: corAtitude(n.atitude),
          pv: n.pv ? n.pv + ' PV' : null, formas: formasNpc(n), atual: n.imagem, ja: false, item: () => itemDeNpc(n), mudar: (l, u) => formasDoNpc(n, l, u),
          detalhes: <>
            {n.combate && <p style={{ margin: 0 }}><span className="cap muted small">Combate</span><br />{n.combate}</p>}
            {n.notas && <p className="muted" style={{ margin: 0 }}>{n.notas}</p>}
          </>
        }))}
      </ul>
      {tab.tokens.length > 0 && <span className="muted small">{tab.tokens.filter((t) => t.tipo === 'npc').length} NPC(s) no tabuleiro agora.</span>}
    </section>
  );
}

// Documentos para mostrar aos jogadores em tela cheia
function DocsRapido({ a, mostrar, paraTodos }) {
  if (!a.docs.length) return <section className="panel"><p className="muted small" style={{ margin: 0 }}>Nenhum documento. Crie no Escudo → Documentos.</p></section>;
  return (
    <section className="panel stack s">
      <span className="plate">Documentos</span>
      <ul className="escudo-docs">
        {a.docs.map((d) => (
          <li key={d.id}>
            <span className="escudo-doc-txt"><b className="ellipsis">{d.titulo || 'Sem título'}</b><span className="cap muted small">{d.tipo}</span></span>
            <button type="button" className="btn sm solid" onClick={() => mostrar(d)} title={paraTodos ? 'Abre na tela de todos os jogadores' : 'Mostrar em tela cheia'}>{paraTodos ? 'Mostrar a todos' : 'Mostrar'}</button>
          </li>
        ))}
      </ul>
      <a className="btn sm" href="#escudo" style={{ alignSelf: 'flex-start' }}>Criar e editar no Escudo</a>
    </section>
  );
}

// Mestre: mapas (cenas) da campanha — trocar de lugar com um clique, sem perder nada
function MapasPainel({ tab, editar }) {
  const dialog = useDialog();
  const [nome, setNome] = useState('');
  const [editando, setEditando] = useState(null); // { id, nome }
  const cenas = garantirCenas(JSON.parse(JSON.stringify(tab))).cenas;
  const ativa = tab.cenaAtiva || cenas[0].id;
  const criar = (duplicar) => { const n = nome.trim(); editar((t) => { novaCena(t, n, duplicar); }); setNome(''); };
  const apagar = async (c) => {
    if (!(await dialog.confirmar({ titulo: 'Apagar mapa', perigo: true, ok: 'Apagar', mensagem: `"${c.nome}" e os NPCs dele serão removidos. Os personagens dos jogadores não são afetados.` }))) return;
    editar((t) => { apagarCena(t, c.id); });
  };
  return (
    <section className="panel stack s">
      <span className="plate">Mapas da campanha</span>
      <span className="muted small">Troque de lugar quando o grupo se mover. Os personagens dos jogadores vão junto; cenário, luz, tochas e NPCs ficam guardados em cada mapa.</span>
      <ul className="mapas-lista">
        {cenas.map((c) => {
          const emUso = c.id === ativa;
          const npcs = emUso ? tab.tokens.filter((t) => t.tipo !== 'pj').length : (c.npcs || []).length;
          const mapa = emUso ? tab.mapa : c.mapa;
          const amb = AMBIENTES[(emUso ? tab.ambiente : c.ambiente) || 'dia'] || AMBIENTES.dia;
          return (
            <li key={c.id} className={emUso ? 'on' : ''}>
              <div className="mapas-miniatura" style={mapa ? { backgroundImage: `url("${mapa}")` } : { background: `linear-gradient(135deg, ${amb.fundo}, #3b3a34)` }}>
                {(emUso ? tab.mapa3d : c.mapa3d) && <span className="mapas-3d">3D</span>}
              </div>
              <div className="mapas-info">
                {editando && editando.id === c.id ? (
                  <form onSubmit={(e) => { e.preventDefault(); const v = editando.nome.trim(); if (v) editar((t) => { renomearCena(t, c.id, v); }); setEditando(null); }} className="flex nowrap" style={{ gap: 6 }}>
                    <input className="field slim" autoFocus value={editando.nome} onChange={(e) => setEditando({ ...editando, nome: e.target.value })} aria-label="Nome do mapa" />
                    <button type="submit" className="btn sm">Ok</button>
                  </form>
                ) : <b className="ellipsis">{c.nome}</b>}
                <span className="muted small">{(emUso ? tab.cols : c.cols) || 20}×{(emUso ? tab.rows : c.rows) || 14} · {amb.nome} · {npcs} NPC{npcs === 1 ? '' : 's'}</span>
                <div className="flex" style={{ gap: 6 }}>
                  {emUso ? <span className="mapas-uso">Em uso</span> : <button type="button" className="btn sm solid" onClick={() => editar((t) => { trocarCena(t, c.id); })}>Ir para este mapa</button>}
                  <button type="button" className="btn sm" onClick={() => setEditando({ id: c.id, nome: c.nome })}>Renomear</button>
                  {!emUso && <button type="button" className="btn sm danger" onClick={() => apagar(c)} aria-label={'Apagar ' + c.nome}>Apagar</button>}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      <div className="mapas-modelos">
        <span className="cap small">Modelos prontos</span>
        {Object.entries(PRESETS).map(([k, pr]) => (
          <button key={k} type="button" className="mapas-modelo" onClick={() => editar((t) => {
            novaCena(t, nome.trim() || pr.nome);
            t.preset = k; t.cols = pr.cols; t.rows = pr.rows; t.ambiente = pr.ambiente; t.brilho = pr.brilho || 1; t.grade = true; t.mapa = null; t.mapa3d = null;
            t.som = pr.som; t.somVol = 0.5; t.nevoa = []; t.marcas = [];
            t.luzes = (pr.luzes || []).map((l, i) => ({ id: 'luz' + i + Date.now().toString(36), cor: '#ffb35c', raio: 5, ...l }));
            const bloq = bloqueiosDe(k);
            const pjs = t.tokens.filter((x) => x.tipo === 'pj').map((x, i) => {
              let px = pr.entrada[0] + (i % 3) - 1, pz = pr.entrada[1] - Math.floor(i / 3);
              px = Math.max(0, Math.min(pr.cols - 1, px)); pz = Math.max(0, Math.min(pr.rows - 1, pz));
              while (bloq.has(px + ',' + pz) && px < pr.cols - 1) px += 1;
              return { ...x, x: px, z: pz };
            });
            t.tokens = [...pjs, ...pr.npcs.map((n, i) => ({ id: 'np' + Date.now().toString(36) + i, tipo: 'npc', pv: 8, pvMax: 8, altura: 1, ...n }))];
          })}>
            <svg className="mapas-modelo-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONE_MAPA[k] || ICONE_MAPA.taverna} /></svg>
            <span><b>{pr.nome}</b><span className="muted small">{pr.desc} · {pr.cols}×{pr.rows}</span></span>
          </button>
        ))}
      </div>
      <div className="mapas-novo">
        <input className="field" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nome do novo mapa (ex.: Floresta)" aria-label="Nome do novo mapa" />
        <div className="flex">
          <button type="button" className="btn solid" onClick={() => criar(false)}>Novo mapa vazio</button>
          <button type="button" className="btn" onClick={() => criar(true)}>Duplicar o atual</button>
        </div>
      </div>
    </section>
  );
}

const ICONE_MAPA = {
  taverna: 'M5 8h10v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2zM15 10h2a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-2M6 8c0-2 1.5-3 3-3 .8-1.2 2.6-1.5 3.8-.4C14.5 4.2 16 5.6 15 8',
  floresta: 'M12 2l5 8h-3l4 6H6l4-6H7zM12 16v6',
  rua: 'M4 22V8l8-5 8 5v14M9 22v-6h6v6M8 11h2M14 11h2',
  mansao: 'M3 21V9l9-6 9 6v12M7 21v-8h4v8M15 13h3v3h-3zM12 3v3',
  laboratorio: 'M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3M7.5 15h9'
};

// Registro de rolagens da mesa (todos veem)
function Rolagens({ lista }) {
  if (!lista.length) return <section className="panel"><p className="muted small" style={{ margin: 0 }}>Nenhuma rolagem ainda. Quando alguém rolar na ficha ou nos dados, aparece aqui para todos.</p></section>;
  return (
    <section className="panel stack s">
      <span className="plate">Rolagens da mesa</span>
      <ul className="sessao-rolagens">
        {lista.map((r) => (
          <li key={r.id}>
            <div className="flex nowrap" style={{ justifyContent: 'space-between', gap: 8 }}>
              <span className="ellipsis"><b>{r.quem || r.de}</b> <span className="muted small">· {r.nome}</span></span>
              <b className={'disp sessao-rol-total' + (r.veredito ? (/Falha/.test(r.veredito) ? ' ruim' : ' bom') : '')}>{r.total}</b>
            </div>
            <span className="muted small">
              {(r.dados || []).map((d, i) => <span key={i} className={d.fora || d.anulado ? 'sessao-dado-fora' : ''}>{i ? ' · ' : ''}{d.lados ? 'd' + d.lados + ':' : ''}{d.valor}</span>)}
              {r.veredito ? ' — ' + r.veredito : ''}{r.dt ? ' (DT ' + r.dt + ')' : ''}{r.dano != null ? ' · dano ' + r.dano : ''}
              {' · '}{new Date(r.em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
