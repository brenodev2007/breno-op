import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { loadDB, saveDB, clone, estadoDe, normalizar, nomeCompleto, copiaAutomatica, baixarBackup } from './store.js';
import { configurarSom } from './som.js';
import { DialogProvider } from './components/Modal.jsx';
import CampanhaBar from './components/CampanhaBar.jsx';
import Personagens from './pages/Personagens.jsx';
import Ficha from './pages/Ficha.jsx';
import Inventario from './pages/Inventario.jsx';
import Anotacoes from './pages/Anotacoes.jsx';
import Sessoes from './pages/Sessoes.jsx';
import Galeria from './pages/Galeria.jsx';
import Ajustes from './pages/Ajustes.jsx';
import Inicio from './pages/Inicio.jsx';
import Login from './pages/Login.jsx';
import Campanha from './pages/Campanha.jsx';
import Escudo from './pages/Escudo.jsx';
// o tabuleiro 3D é pesado: só carrega quando a aba é aberta
const Mesa = lazy(() => import('./pages/Mesa.jsx'));
import Bandeja from './components/Bandeja.jsx';
import Mesas from './pages/Mesas.jsx';
import EscolhaModo from './pages/EscolhaModo.jsx';
import { Avatar } from './ui.jsx';
import { usePWA, atualizar } from './pwa.js';
import { useNuvem } from './nuvem.js';

const ABAS = [
  ['inicio', 'Início', 'M3 11l9-8 9 8M5 9v12h14V9M10 21v-6h4v6'],
  ['mesas', 'Mesas', 'M3 7h18v4H3zM5 11v9M19 11v9M8 4h8v3H8z'],
  ['escudo', 'Escudo', 'M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z'],
  ['campanha', 'Campanha', 'M4 4h12l4 4v12H4zM8 10h8M8 14h8M8 18h5'],
  ['personagens', 'Personagens', 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z'],
  ['ficha', 'Ficha', 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h8'],
  ['inventario', 'Inventário', 'M20 7H4v13h16zM16 7V4H8v3M4 12h16'],
  ['anotacoes', 'Anotações', 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z'],
  ['sessoes', 'Sessões', 'M3 4h18v18H3zM16 2v4M8 2v4M3 10h18M8 15h8'],
  ['galeria', 'Galeria', 'M3 3h18v18H3zM8.5 10a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM21 15l-5-5L5 21']
];
const ENGRENAGEM = 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z';
const SEM_CAMPANHA = { id: null, nome: 'Sem campanha', sistema: 'op2', virtual: true };
const DO_PERS = ['ficha', 'inventario', 'anotacoes', 'sessoes'];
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
  // Mestre administra a campanha; Jogador cuida dos personagens
  const ABAS_MESTRE = ['inicio', 'campanha', 'galeria'];
  const DA_CAMPANHA = [['campanha', 'Visão geral'], ['mesas', 'Mesa'], ['escudo', 'Escudo']]; // mestre: tudo da campanha num lugar só
  const abas = ehMestre ? ABAS.filter(([k]) => ABAS_MESTRE.includes(k)) : ABAS.filter(([k]) => !['campanha', 'escudo'].includes(k));

  // link de convite: #entrar/CODIGO
  useEffect(() => {
    if (rotaBase !== 'entrar' || !editId || !nuvem.carregado) return;
    if (!nuvem.user) { nuvem.guardarConvite(editId); if (cfg.semConta) config({ semConta: false }); return; }
    nuvem.entrarComCodigo(editId)
      .then(() => { escolherModo('jogador'); location.hash = '#mesas'; })
      .catch(() => { location.hash = '#inicio'; });
  }, [rotaBase, editId, nuvem.carregado, nuvem.user]); // eslint-disable-line react-hooks/exhaustive-deps

  if (nuvem.disponivel && !nuvem.carregado) return <div className="login" aria-busy="true" />;
  if (nuvem.disponivel && (nuvem.recuperando || (!nuvem.user && !cfg.semConta))) {
    return <DialogProvider><Login nuvem={nuvem} convite={rotaBase === 'entrar'} semConta={() => config({ semConta: true })} /></DialogProvider>;
  }
  if (nuvem.user && !modo && rotaBase !== 'entrar') {
    return <DialogProvider><EscolhaModo db={db} setDb={setDb} nuvem={nuvem} escolher={escolherModo} /></DialogProvider>;
  }

  return (
    <DialogProvider>
      <header className="top">
        <div className="wrap top-in">
          <a className="logo" href="#inicio" aria-label="RPG Fichas — início">
            <svg className="logo-mark" width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" aria-hidden="true"><path d="M12 2l9 5v10l-9 5-9-5V7z" /><path d="M12 2v6l9-1M12 8L3 7M12 8l5 9H7zM7 17l-4 0M17 17l4 0M12 22v-5" /></svg>
            <span className="disp">RPG Fichas</span>
          </a>
          <nav className="tabs" aria-label="Seções">
            {abas.filter(([k]) => !DO_PERS.includes(k)).map(([k, l]) => (
              <a key={k} href={'#' + k} className={'tab' + (rota === k || (ehMestre && k === 'campanha' && DA_CAMPANHA.some(([d]) => d === rota)) ? ' on' : '')} aria-current={rota === k ? 'page' : undefined}>{l}</a>
            ))}
            {!ehMestre && (<>
            <span className="tabs-sep" aria-hidden="true" />
            <div className={'tabs-pers' + (DO_PERS.includes(rota) ? ' on' : '')}>
              <a href="#personagens" className="tabs-quem" title="Trocar personagem">
                {ativo ? <><Avatar c={ativo} size={26} /><span className="ellipsis">{ativo.nome || 'Sem nome'}</span></> : <span className="muted">Nenhum personagem</span>}
              </a>
              {ABAS.filter(([k]) => DO_PERS.includes(k)).map(([k, l]) => (
                <a key={k} href={'#' + k} className={'tab' + (rota === k ? ' on' : '')} aria-current={rota === k ? 'page' : undefined}>{l}</a>
              ))}
            </div>
            </>)}
          </nav>
          {(
            <button type="button" className={'modo-pill ' + modoEf} onClick={() => { if (nuvem.user) escolherModo(null); else { escolherModo(ehMestre ? 'jogador' : 'mestre'); location.hash = '#mesas'; } }} title="Trocar entre mestre e jogador">
              {ehMestre ? 'Mestre' : 'Jogador'}<span className="modo-trocar">trocar</span>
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
      {rota !== 'inicio' && ehMestre && <CampanhaBar db={db} setDb={setDb} camp={camp} nuvem={nuvem} modo={modoEf} />}
      {ehMestre && DA_CAMPANHA.some(([d]) => d === rota) && (
        <nav className="wrap camp-sub" aria-label="Seções da campanha">
          {DA_CAMPANHA.map(([k, l]) => <a key={k} href={'#' + k} className={'camp-sub-tab' + (rota === k ? ' on' : '')} aria-current={rota === k ? 'page' : undefined}>{l}</a>)}
        </nav>
      )}
      {DO_PERS.includes(rota) && (
        <div className="contexto">
          <div className="wrap contexto-in">
            <a href="#inicio" className="contexto-camp cap">← {ehMestre ? camp.nome : 'Início'}</a>
            {mestre && <span className="badge-mestre cap">Mestre</span>}
            <span className="muted" aria-hidden="true">›</span>
            {ativo ? (
              <>
                <Avatar c={ativo} size={30} />
                <span className="contexto-txt"><span className="muted small">{(ABAS.find(([k]) => k === rota) || [])[1]} de</span> <b className="disp">{nomeCompleto(ativo)}</b></span>
                {!ehMestre && <a href="#personagens" className={'contexto-tag' + (camp.virtual ? ' solo' : '')} title="Mudar campanha do personagem">{camp.virtual ? 'Sem campanha' : camp.nome}</a>}
                {doGrupo.length > 1 && (
                  <select className="field slim contexto-sel" aria-label="Trocar personagem" value={ativo.id} onChange={(ev) => setDb((d) => ({ ...d, ativo: ev.target.value }))}>
                    {doGrupo.map((c) => <option key={c.id} value={c.id}>{nomeCompleto(c) || 'Sem nome'}</option>)}
                  </select>
                )}
              </>
            ) : <a href="#personagens" className="small">Escolha um personagem</a>}
          </div>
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
        {rota === 'inicio' && <Inicio {...props} />}
        {rota === 'dados' && <div className="narrow stack"><a className="btn voltar" href="#inicio">← Voltar</a><section className="head" style={{ marginBottom: 0 }}><h1 className="disp">Rolador de dados</h1></section><section className="panel"><Bandeja /></section></div>}
        {rota === 'mesas' && <Mesas {...props} />}
        {rota === 'mesa' && <Suspense fallback={<p className="muted">Preparando a mesa…</p>}><Mesa {...props} sessaoId={editId} /></Suspense>}
        {rota === 'campanha' && <Campanha {...props} />}
        {rota === 'escudo' && <Escudo {...props} />}
        {rota === 'personagens' && <Personagens {...props} editId={rotaBase === 'editar' ? editId : null} />}
        {rota === 'ficha' && <Ficha {...props} />}
        {rota === 'inventario' && <Inventario {...props} />}
        {rota === 'anotacoes' && <Anotacoes {...props} />}
        {rota === 'sessoes' && <Sessoes {...props} />}
        {rota === 'galeria' && <Galeria {...props} />}
        {rota === 'ajustes' && <Ajustes {...props} />}
      </main>

      {toast > 0 && pilha.current.length > 0 && (
        <div className="undo-toast" role="status">
          <span className="small">Alteração salva</span>
          <button type="button" className="btn sm solid" onClick={desfazer}>↶ Desfazer</button>
          <button type="button" className="x" aria-label="Fechar" onClick={() => setToast(0)}>✕</button>
        </div>
      )}

      <nav className="bottomnav" aria-label="Seções">
        {abas.map(([k, l, d]) => (
          <a key={k} href={'#' + k} className={rota === k ? 'on' : ''} aria-current={rota === k ? 'page' : undefined}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
            <span>{l}</span>
          </a>
        ))}
      </nav>
    </DialogProvider>
  );
}
