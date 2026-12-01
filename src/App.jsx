import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { loadDB, saveDB, clone, estadoDe, normalizar, nomeCompleto, copiaAutomatica, baixarBackup } from './store.js';
import { configurarSom } from './som.js';
import { DialogProvider } from './components/Modal.jsx';
import CampanhaBar from './components/CampanhaBar.jsx';
import Inicio from './pages/Inicio.jsx';
import Login from './pages/Login.jsx';
// o tabuleiro 3D é pesado: só carrega quando a aba é aberta
import Bandeja from './components/Bandeja.jsx';
import EscolhaModo from './pages/EscolhaModo.jsx';
import { Avatar } from './ui.jsx';
import Barreira from './components/Barreira.jsx';
import { Simbolo } from './components/Logo.jsx';
import { usePWA, atualizar } from './pwa.js';
import { useNuvem } from './nuvem.js';
// cada página só é baixada quando é aberta
const Personagens = lazy(() => import('./pages/Personagens.jsx'));
const Ficha = lazy(() => import('./pages/Ficha.jsx'));
const Token = lazy(() => import('./pages/Token.jsx'));
const Inventario = lazy(() => import('./pages/Inventario.jsx'));
const Anotacoes = lazy(() => import('./pages/Anotacoes.jsx'));
const Sessoes = lazy(() => import('./pages/Sessoes.jsx'));
const Galeria = lazy(() => import('./pages/Galeria.jsx'));
const Ajustes = lazy(() => import('./pages/Ajustes.jsx'));
const Campanha = lazy(() => import('./pages/Campanha.jsx'));
const Escudo = lazy(() => import('./pages/Escudo.jsx'));
const Mesa = lazy(() => import('./pages/Mesa.jsx'));
const Mesas = lazy(() => import('./pages/Mesas.jsx'));
// com o app parado, adianta as páginas leves: a troca de aba fica imediata e funciona sem internet
if (typeof window !== 'undefined') window.addEventListener('load', () => setTimeout(() => { [() => import('./pages/Mesas.jsx'), () => import('./pages/Personagens.jsx'), () => import('./pages/Ficha.jsx'), () => import('./pages/Inventario.jsx'), () => import('./pages/Anotacoes.jsx'), () => import('./pages/Sessoes.jsx'), () => import('./pages/Galeria.jsx'), () => import('./pages/Ajustes.jsx'), () => import('./pages/Campanha.jsx'), () => import('./pages/Escudo.jsx')].reduce((p, f) => p.then(f).catch(() => {}), Promise.resolve()); }, 2500));

const ABAS = [
  ['inicio', 'Início', 'M3 11l9-8 9 8M5 9v12h14V9M10 21v-6h4v6'],
  ['mesas', 'Jogar', 'M3 7h18v4H3zM5 11v9M19 11v9M8 4h8v3H8z'],
  ['escudo', 'Escudo', 'M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z'],
  ['campanha', 'Campanha', 'M4 4h12l4 4v12H4zM8 10h8M8 14h8M8 18h5'],
  ['personagens', 'Personagens', 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z'],
  ['ficha', 'Ficha', 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h8'],
  ['token', 'Token', 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM5 21v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2'],
  ['inventario', 'Inventário', 'M20 7H4v13h16zM16 7V4H8v3M4 12h16'],
  ['anotacoes', 'Anotações', 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z'],
  ['sessoes', 'Diário', 'M3 4h18v18H3zM16 2v4M8 2v4M3 10h18M8 15h8'],
  ['galeria', 'Galeria', 'M3 3h18v18H3zM8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM21 15l-5-5L5 21']
];
const ENGRENAGEM = 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z';
const SEM_CAMPANHA = { id: null, nome: 'Sem campanha', sistema: 'op2', virtual: true };
const DO_PERS = ['ficha', 'token', 'inventario', 'anotacoes', 'sessoes'];
const DIA = 86400000;
const MAX_DESFAZER = 30;

function useHash() {
  const [h, setH] = useState(() => location.hash.slice(1));
  useEffect(() => {
    const f = () => { setH(location.hash.slice(1)); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);
  return h;
}

export default function App() {
  const [db, setDbBruto] = useState(loadDB);
  const hash = useHash();
  const pwa = usePWA();

  // ---- Desfazer: guarda os estados anteriores (alterações em sequência rápida, como digitar, viram uma só) ----
  const pilha = useRef([]);
  const ultimo = useRef(0);
  const [toast, setToast] = useState(0);
  const setDb = useCallback((fn, opt = {}) => {
    setDbBruto((d) => {
      const n = typeof fn === 'function' ? fn(d) : fn;
      if (n !== d && !opt.semDesfazer) {
        const t = Date.now(), topo = pilha.current[pilha.current.length - 1];
        if (topo !== d && t - ultimo.current > 900) pilha.current = [...pilha.current, d].slice(-MAX_DESFAZER);
        ultimo.current = t;
      }
      return n;
    });
    if (!opt.semDesfazer) setToast(Date.now());
  }, []);
  const desfazer = useCallback(() => {
    const anterior = pilha.current[pilha.current.length - 1];
    if (!anterior) return;
    pilha.current = pilha.current.slice(0, -1);
    ultimo.current = 0;
    setDbBruto(anterior);
    setToast(pilha.current.length ? Date.now() : 0);
  }, []);
  useEffect(() => {
    const f = (e) => {
      const alvo = e.target, digitando = alvo && (alvo.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(alvo.tagName));
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z' && !digitando) { e.preventDefault(); desfazer(); }
    };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, [desfazer]);
  useEffect(() => { if (!toast) return undefined; const t = setTimeout(() => setToast(0), 6000); return () => clearTimeout(t); }, [toast]);

  // ---- Persistência, cópia automática e ajustes visuais ----
  useEffect(() => { saveDB(db); }, [db]);
  useEffect(() => { const t = setTimeout(() => copiaAutomatica(db), 3000); return () => clearTimeout(t); }, [db]);
  const cfg = db.config;
  useEffect(() => {
    const r = document.documentElement;
    r.dataset.theme = cfg.tema === 'auto' ? (matchMedia('(prefers-color-scheme: light)').matches ? 'claro' : 'escuro') : cfg.tema;
    r.style.setProperty('--zoom', String((cfg.fonte || 100) / 100));
    configurarSom(cfg);
  }, [cfg]);

  const nuvem = useNuvem(db, setDb);
  // modo de jogo escolhido ao entrar (fica salvo neste aparelho)
  const [modo, setModoBruto] = useState(() => { try { return localStorage.getItem('rpgfichas:modo'); } catch { return null; } });
  const escolherModo = (m) => { try { if (m) localStorage.setItem('rpgfichas:modo', m); else localStorage.removeItem('rpgfichas:modo'); } catch { /* ok */ } setModoBruto(m); };
  // ao sair da conta, volta a perguntar o modo (sem conta, o modo fica como está)
  const tinhaConta = useRef(false);
  useEffect(() => { if (nuvem.user) tinhaConta.current = true; else if (tinhaConta.current) { tinhaConta.current = false; escolherModo(null); } }, [nuvem.user]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- Modo e campanha ativa ----
  // Jogador: vê todos os seus personagens; a campanha é a do personagem ativo (ou nenhuma).
  // Mestre: só as campanhas que mestra; a lista é a dos personagens (NPCs) daquela campanha.
  const modoEf = modo || 'jogador';
  const ehMestre = modoEf === 'mestre';
  let camp, doGrupo, ativo;
  if (ehMestre) {
    const vis = db.campanhas.filter((k) => k.papel === 'mestre' || !k.nuvemId);
    camp = vis.find((k) => k.id === db.campanhaAtiva) || vis[0] || SEM_CAMPANHA;
    doGrupo = camp.virtual ? [] : db.lista.filter((c) => c.campanhaId === camp.id);
    ativo = doGrupo.find((c) => c.id === db.ativo) || null;
  } else {
    doGrupo = db.lista;
    ativo = db.lista.find((c) => c.id === db.ativo) || null;
    camp = (ativo && db.campanhas.find((k) => k.id === ativo.campanhaId)) || SEM_CAMPANHA;
    // a mesa aberta vale mesmo que o personagem dela ainda esteja chegando da nuvem
    const aberta = db.campanhas.find((k) => k.id === db.campanhaAtiva && k.papel === 'jogador');
    if (camp.virtual && /^mesa(\/|$)/.test(hash) && aberta) camp = aberta;
  }

  const [rotaBase, editId] = hash.split('/');
  const rota = ABAS.some(([k]) => k === rotaBase) || ['ajustes', 'mesa', 'dados'].includes(rotaBase) ? rotaBase : rotaBase === 'editar' ? 'personagens' : 'inicio';

  const salvar = (c) => setDb((d) => {
    // mestre cria NPCs na campanha aberta; jogador cria personagens sem campanha (atribui depois)
    const n = { ...c, campanhaId: c.campanhaId != null ? c.campanhaId : ehMestre && !camp.virtual ? camp.id : null };
    const lista = d.lista.some((x) => x.id === n.id) ? d.lista.map((x) => (x.id === n.id ? n : x)) : [...d.lista, n];
    return { ...d, ativo: n.id, lista };
  });
  // altera o personagem ativo: fn(personagem, estadoDaSessao)
  const mudar = (fn) => setDb((d) => ({
    ...d,
    lista: d.lista.map((c) => {
      if (c.id !== d.ativo) return c;
      const n = clone(c); n.estado = estadoDe(n); n.marcas = n.marcas || []; n.evolucoes = n.evolucoes || [];
      fn(n, n.estado);
      normalizar(n.estado);
      return n;
    })
  }));
  const config = (patch) => setDb((d) => ({ ...d, config: { ...d.config, ...patch } }), { semDesfazer: true });

  // ---- Lembrete de backup ----
  const base = cfg.ultimoBackup || cfg.criado;
  const lembrar = cfg.lembreteDias > 0 && Date.now() - base > cfg.lembreteDias * DIA && (!cfg.lembrarEm || Date.now() > cfg.lembrarEm);
  const diasSem = Math.floor((Date.now() - base) / DIA);
  const exportar = () => { baixarBackup(db); config({ ultimoBackup: Date.now(), lembrarEm: null }); };

  const props = { db, setDb, ativo, salvar, mudar, camp, doGrupo, config, exportar, nuvem, modo: modoEf };
  const mestre = ehMestre && !camp.virtual;
  // Menu do topo: poucos destinos. Mestre: tudo da campanha fica nas sub-abas; jogador: tudo do personagem fica nas dele.
  const aba = (k, l) => { const x = ABAS.find(([q]) => q === k); return [k, l || x[1], x[2]]; };
  const DA_CAMPANHA = [['mesas', 'Sessões e mapas'], ['campanha', 'Jogadores e notas'], ['personagens', 'Fichas de NPC'], ['escudo', 'Escudo'], ['galeria', 'Galeria']];
  const naCampanha = ehMestre && (DA_CAMPANHA.some(([d]) => d === rota) || DO_PERS.includes(rota));
  const abas = ehMestre ? [aba('inicio', 'Campanhas'), aba('mesas', 'Sessões e mapas'), aba('campanha', 'Campanha'), aba('escudo')] : [aba('inicio'), aba('mesas'), aba('personagens'), aba('galeria')];
  const abasTopo = ehMestre ? [['inicio', 'Campanhas'], ...(camp.virtual ? [] : [['mesas', camp.nome]])] : abas;
  const acesa = (k) => (ehMestre && k === 'mesas' ? naCampanha : rota === k || (k === 'personagens' && DO_PERS.includes(rota)));
  const trocarModo = () => { escolherModo(ehMestre ? 'jogador' : 'mestre'); location.hash = '#inicio'; };

  // link de convite: #entrar/CODIGO
  useEffect(() => {
    if (rotaBase !== 'entrar' || !editId || !nuvem.carregado) return;
    if (!nuvem.user) { nuvem.guardarConvite(editId); if (cfg.semConta) config({ semConta: false }); return; }
    nuvem.entrarComCodigo(editId)
      .then((id) => { escolherModo('jogador'); location.hash = '#mesas/' + id; })
      .catch((e) => { try { sessionStorage.setItem('rpg:erroConvite', e.message); } catch { /* ok */ } escolherModo('jogador'); location.hash = '#inicio'; });
  }, [rotaBase, editId, nuvem.carregado, nuvem.user]); // eslint-disable-line react-hooks/exhaustive-deps

  if (nuvem.disponivel && !nuvem.carregado) return <div className="login" aria-busy="true" />;
  if (nuvem.disponivel && (nuvem.recuperando || (!nuvem.user && !cfg.semConta))) {
    return <DialogProvider><Login nuvem={nuvem} convite={rotaBase === 'entrar'} semConta={() => config({ semConta: true })} /></DialogProvider>;
  }
  if (nuvem.user && !modo && rotaBase !== 'entrar') {
    return <DialogProvider><EscolhaModo nuvem={nuvem} escolher={escolherModo} /></DialogProvider>;
  }

  return (
    <DialogProvider>
      <header className="top">
        <div className="wrap top-in">
          <a className="logo" href="#inicio" aria-label="RPG Fichas — início">
            <Simbolo className="logo-mark" />
            <span className="disp marca-nome" data-t="RPG Fichas">RPG Fichas</span>
          </a>
          <nav className="tabs" aria-label="Seções">
            {abasTopo.map(([k, l]) => <a key={k} href={'#' + k} className={'tab' + (acesa(k) ? ' on' : '') + (ehMestre && k === 'mesas' ? ' nome' : '')} aria-current={rota === k ? 'page' : undefined}>{l}</a>)}
          </nav>
          {(
            <button type="button" className={'modo-pill ' + modoEf} onClick={trocarModo} title={ehMestre ? 'Ver o site como jogador' : 'Ver o site como mestre'}>
              {ehMestre ? 'Mestre' : 'Jogador'}<span className="modo-trocar">mudar para {ehMestre ? 'jogador' : 'mestre'}</span>
            </button>
          )}
          {nuvem.disponivel && (
            <a href="#ajustes" className={'nuvem-top ' + nuvem.status} title={nuvem.user ? 'Nuvem: ' + nuvem.status : 'Entrar para salvar na nuvem'}>
              <span className="nuvem-dot" /><span className="nuvem-top-txt">{nuvem.user ? (nuvem.status === 'sincronizando' ? 'Salvando…' : nuvem.status === 'ok' ? 'Nuvem' : nuvem.status === 'offline' ? 'Offline' : 'Erro') : 'Entrar'}</span>
            </a>
          )}
          <a href="#ajustes" className={'gear' + (rota === 'ajustes' ? ' on' : '')} aria-label="Ajustes" title="Ajustes">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ENGRENAGEM} /></svg>
          </a>
        </div>
      </header>
      {naCampanha && <CampanhaBar db={db} setDb={setDb} camp={camp} nuvem={nuvem} semCodigo={rota === 'mesas'} />}
      {naCampanha && !camp.virtual && (
        <nav className="wrap camp-sub" aria-label="Seções da campanha">
          {DA_CAMPANHA.map(([k, l]) => <a key={k} href={'#' + k} className={'camp-sub-tab' + (rota === k || (k === 'personagens' && DO_PERS.includes(rota)) ? ' on' : '')} aria-current={rota === k ? 'page' : undefined}>{l}</a>)}
        </nav>
      )}
      {DO_PERS.includes(rota) && (
        <div className="contexto">
          <div className="wrap contexto-in">
            <a href="#personagens" className="contexto-camp">← {mestre ? 'Fichas de NPC' : 'Personagens'}</a>
            {ativo ? (
              <>
                <Avatar c={ativo} size={30} />
                <span className="contexto-txt"><b className="disp">{nomeCompleto(ativo) || 'Sem nome'}</b></span>
                {!ehMestre && <a href="#personagens" className={'contexto-tag' + (camp.virtual ? ' solo' : '')} title="Mudar campanha do personagem">{camp.virtual ? 'Sem campanha' : camp.nome}</a>}
                {doGrupo.length > 1 && (
                  <select className="field slim contexto-sel" aria-label="Trocar personagem" value={ativo.id} onChange={(ev) => setDb((d) => ({ ...d, ativo: ev.target.value }))}>
                    {doGrupo.map((c) => <option key={c.id} value={c.id}>{nomeCompleto(c) || 'Sem nome'}</option>)}
                  </select>
                )}
              </>
            ) : <a href="#personagens" className="small">Escolha um personagem</a>}
            {!ehMestre && ativo && !camp.virtual && <a href="#mesa" className="btn sm solid contexto-jogar">Ir para a mesa</a>}
          </div>
          <nav className="wrap camp-sub pers-sub" aria-label="Seções do personagem">
            {DO_PERS.map((k) => <a key={k} href={'#' + k} className={'camp-sub-tab' + (rota === k ? ' on' : '')} aria-current={rota === k ? 'page' : undefined}>{aba(k)[1]}</a>)}
          </nav>
        </div>
      )}

      {(!pwa.online || pwa.atualizacao) && (
        <div className="wrap">
          <div className="backup-banner" role="status">
            {pwa.atualizacao
              ? <><span>Há uma versão nova do RPG Fichas.</span><button type="button" className="btn sm solid" onClick={atualizar}>Atualizar agora</button></>
              : <span>Sem internet — tudo continua funcionando e salvando neste aparelho.</span>}
          </div>
        </div>
      )}
      {lembrar && (
        <div className="wrap">
          <div className="backup-banner" role="status">
            <span>{cfg.ultimoBackup ? `Seu último backup foi há ${diasSem} dias.` : 'Você ainda não fez nenhum backup.'} Os dados ficam só neste navegador.</span>
            <span className="flex nowrap" style={{ gap: 6 }}>
              <button type="button" className="btn sm solid" onClick={exportar}>Exportar agora</button>
              <button type="button" className="btn sm" onClick={() => config({ lembrarEm: Date.now() + 3 * DIA })}>Lembrar depois</button>
            </span>
          </div>
        </div>
      )}

      <main key={rota + camp.id} className="wrap page page-in">
        <Suspense fallback={<p className="muted">Abrindo…</p>}>
        <Barreira>
        {rota === 'inicio' && <Inicio {...props} />}
        {rota === 'dados' && <div className="narrow stack"><a className="btn voltar" href="#inicio">← Voltar</a><section className="head" style={{ marginBottom: 0 }}><h1 className="disp">Rolador de dados</h1></section><section className="panel"><Bandeja /></section></div>}
        {rota === 'mesas' && <Mesas {...props} alvo={editId} />}
        {rota === 'mesa' && <Barreira mesa><Suspense fallback={<p className="muted">Preparando a mesa…</p>}><Mesa {...props} sessaoId={editId} /></Suspense></Barreira>}
        {rota === 'campanha' && <Campanha {...props} />}
        {rota === 'escudo' && <Escudo {...props} />}
        {rota === 'personagens' && <Personagens {...props} editId={rotaBase === 'editar' ? editId : null} />}
        {rota === 'ficha' && <Ficha {...props} />}
        {rota === 'token' && <Token {...props} />}
        {rota === 'inventario' && <Inventario {...props} />}
        {rota === 'anotacoes' && <Anotacoes {...props} />}
        {rota === 'sessoes' && <Sessoes {...props} />}
        {rota === 'galeria' && <Galeria {...props} />}
        {rota === 'ajustes' && <Ajustes {...props} />}
        </Barreira>
        </Suspense>
      </main>

      {toast > 0 && pilha.current.length > 0 && (
        <div className="undo-toast" role="status">
          <span className="small">Alteração salva</span>
          <button type="button" className="btn sm solid" onClick={desfazer}>↶ Desfazer</button>
          <button type="button" className="btn sm" onClick={() => setToast(0)}>Confirmar</button>
        </div>
      )}

      <nav className="bottomnav" aria-label="Seções">
        {abas.map(([k, l, d]) => (
          <a key={k} href={'#' + k} className={rota === k || (!ehMestre && k === 'personagens' && DO_PERS.includes(rota)) || (ehMestre && k === 'campanha' && ['personagens', 'galeria', ...DO_PERS].includes(rota)) ? 'on' : ''} aria-current={rota === k ? 'page' : undefined}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
            <span>{l}</span>
          </a>
        ))}
      </nav>
    </DialogProvider>
  );
}
