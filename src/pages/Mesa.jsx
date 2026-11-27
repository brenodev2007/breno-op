import { Component, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase, idNuvemDe } from '../nuvem.js';
import { estadoDe, normalizar, nomeCompleto, clone, uid } from '../store.js';
import { ATRS } from '../data.js';
import { condicao } from '../regras.js';
import { Avatar } from '../ui.jsx';
import { useDialog } from '../components/Modal.jsx';
import Cena from '../grid/Cena.jsx';
import Controles, { Aparencia } from '../grid/Controles.jsx';
import { useTabuleiro } from '../grid/useTabuleiro.js';
import { garantirCenas, novaCena, trocarCena, renomearCena, apagarCena, nomeCenaAtiva } from '../grid/cenas.js';
import { AMBIENTES } from '../grid/Cena.jsx';
import { NPCS_TAVERNA } from '../grid/Taverna.jsx';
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
  const { tab, editar, mover, visual, erro, limparErro, naNuvem } = useTabuleiro({ camp, nuvem, mestre: euMestre });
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
  const vivo = useMemo(() => {
    const m = {};
    fichas.forEach((r) => { const e = estadoDe(r.dados); m[r.id] = { pv: e.pv, pvMax: +r.dados.pv || 0 }; });
    if (local) db.lista.forEach((c) => { const e = estadoDe(c); m[c.id] = { pv: e.pv, pvMax: +c.pv || 0 }; });
    if (ativo && meuRef) { const e = estadoDe(ativo); m[meuRef] = { pv: e.pv, pvMax: +ativo.pv || 0 }; }
    return m;
  }, [fichas, local, db.lista, ativo, meuRef]);

  if (!local && !camp.nuvemId) return <Aviso txt="Esta campanha ainda está sendo enviada para a nuvem. Aguarde alguns segundos…" />;
  if (!euMestre && camp.virtual) return <Aviso txt="Seu personagem não está em nenhuma campanha. Coloque-o numa campanha para entrar na mesa." link="#personagens" botao="Ir para Personagens" />;
  if (!tab) return <p className="muted">Preparando a mesa…</p>;

  const souDono = (t) => !!(t.dono && t.dono === eu) || (local && !euMestre && t.ref === meuRef);
  const podeMover = (t) => euMestre || souDono(t);
  const tokensVivos = { ...tab, tokens: tab.tokens.map((t) => (t.ref && vivo[t.ref] ? { ...t, ...vivo[t.ref] } : t)) };
  const meuToken = tab.tokens.find((t) => meuRef && t.ref === meuRef);

  const entrarNoTabuleiro = async () => {
    if (!ativo || !meuRef) return;
    if (local) {
      const e = estadoDe(ativo);
      editar((n) => { n.tokens.push({ id: uid('tk'), ref: meuRef, dono: eu, nome: ativo.nome || 'PJ', tipo: 'pj', cor: '#2f5d7c', altura: 1, pele: 1, pv: e.pv, pvMax: +ativo.pv || 0, x: 1, z: 1, olhar: 0 }); });
      return;
    }
    setEntrando(true);
    const { error } = await supabase.rpc('entrar_tabuleiro', { c: cid, p: meuRef });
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
    ['tabuleiro', 'Tabuleiro', ICONES.tabuleiro],
    ['mapas', 'Mapas', ICONES.mapas],
    comCampanha && ['combate', 'Combate', ICONES.combate],
    ['dados', 'Dados', ICONES.dados],
    comCampanha && ['npcs', 'NPCs', ICONES.npcs],
    comCampanha && ['docs', 'Docs', ICONES.docs],
    ['regras', 'Regras', ICONES.regras],
    comCampanha && ['notas', 'Notas', ICONES.notas]
  ].filter(Boolean) : [
    ['ficha', 'Ficha', ICONES.ficha],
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
        </div>
        <div className="flex">
          {euMestre && camp.codigo && <span className="muted small">Código <b className="sessao-cod">{camp.codigo}</b></span>}
          {euMestre && !camp.virtual && <a className="btn sm" href="#escudo">Escudo</a>}
          {!euMestre && ativo && <button type="button" className="btn sm solid" onClick={() => setFichaAberta('ficha')}>Ficha completa</button>}
          <button type="button" className={'btn sm' + (cheia ? ' sessao-minimizar' : '')} onClick={alternarCheia} title={cheia ? 'Minimizar (Esc)' : 'Ocupar a tela inteira'}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={cheia ? 'M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7' : 'M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7'} /></svg>
            {cheia ? 'Minimizar' : 'Tela cheia'}
          </button>
        </div>
      </header>

      {erro && <div className="backup-banner" role="alert"><span>{erro}</span><button type="button" className="btn sm" onClick={limparErro}>Ok</button></div>}

      <div className={'sessao-corpo' + (lado ? '' : ' sem-lado')}>
        <div className="g-palco sessao-palco">
          <Cena tab={tokensVivos} selecionado={sel} podeMover={podeMover} souDono={souDono} onSelecionar={setSel} onMover={(id, x, z) => mover(id, x, z)}
            ferramenta={euMestre ? ferramenta : null}
            onCasa={(c) => editar((n) => { n.luzes = n.luzes || []; if (!n.luzes.some((l) => l.x === c.x && l.z === c.z)) n.luzes.push({ id: uid('luz'), x: c.x, z: c.z, cor: '#ffb35c', raio: 5 }); })}
            onLuz={(id) => editar((n) => { n.luzes = (n.luzes || []).filter((l) => l.id !== id); })}
            onErroMapa={() => dialog.avisar({ titulo: 'Cenário 3D não carregou', mensagem: 'O arquivo pode estar corrompido ou o link expirou.' })} />
          {!euMestre && ativo && !meuToken && (
            <div className="sessao-entrar">
              <span>{nomeCompleto(ativo)} ainda não está no tabuleiro.</span>
              <button type="button" className="btn solid" onClick={entrarNoTabuleiro} disabled={entrando || !meuRef}>{entrando ? 'Entrando…' : meuRef ? 'Entrar no tabuleiro' : 'Sincronizando ficha…'}</button>
            </div>
          )}
          {transicao && <div className="sessao-transicao" aria-live="polite"><span className="cap">Novo lugar</span><b className="disp">{transicao}</b></div>}
          {ferramenta === 'luz' && euMestre && <div className="sessao-ferramenta">Pondo tochas: clique numa casa · clique numa tocha para tirar <button type="button" className="btn sm" onClick={() => setFerramenta(null)}>Pronto</button></div>}
          <p className="g-dica">Arraste o boneco até a casa (ou clique nele e depois na casa) · arraste o chão para girar · roda ou pinça para zoom · WASD move a câmera, Q/E gira, setas movem o boneco</p>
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
              {aba === 'ficha' && meuToken && <Aparencia token={meuToken} visual={visual} naNuvem={naNuvem} eu={eu} />}
              {aba === 'mesa' && <ListaMesa tab={tab} sel={sel} setSel={setSel} souDono={souDono} vivo={vivo} />}
              {aba === 'grupo' && <Grupo fichas={fichas} local={local} alterar={alterar} eu={eu} />}
              {aba === 'tabuleiro' && (
                <Controles tab={tab} editar={editar} visual={visual} naNuvem={naNuvem} euMestre={euMestre} camp={camp} db={db} eu={eu} sel={sel} setSel={setSel} souDono={souDono} podeMover={podeMover} ferramenta={ferramenta} setFerramenta={setFerramenta} />
              )}
              {aba === 'mapas' && <MapasPainel tab={tab} editar={editar} />}
              {aba === 'combate' && <Combate a={admin} camp={camp} nuvem={nuvem} salvarAdmin={salvarAdmin} />}
              {aba === 'dados' && (euMestre ? <Rolador /> : <Rolador titulo="Dados" dica="Rolagem livre. Para testes com perícia, use Ficha → Rolar e agir." />)}
              {aba === 'regras' && <section className="panel stack s"><span className="plate">Regras rápidas</span><RegrasRapidas /></section>}
              {aba === 'npcs' && <NpcsRapido a={admin} tab={tab} editar={editar} salvarAdmin={salvarAdmin} />}
              {aba === 'docs' && <DocsRapido a={admin} mostrar={setDoc} />}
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
function Grupo({ fichas, local, alterar, eu }) {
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
                <span className="muted small">{r.dono_id === eu ? 'Seu personagem' : r.jogador}</span>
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
  mapas: 'M1 6v16l7-4 8 4 7-4V2l-7 4-8-4zM8 2v16M16 6v16'
};

// NPCs da campanha, com atalho para pôr no tabuleiro ou no combate
function NpcsRapido({ a, tab, editar, salvarAdmin }) {
  const [aberto, setAberto] = useState(null);
  if (!a.npcs.length) return <section className="panel"><p className="muted small" style={{ margin: 0 }}>Nenhum NPC. Crie em Campanha → NPCs.</p></section>;
  const noTabuleiro = (n) => editar((t) => {
    const ocupado = (x, z) => t.tokens.some((k) => k.x === x && k.z === z);
    let x = Math.floor(t.cols / 2), z = Math.floor(t.rows / 2), r = 0;
    while (ocupado(x, z) && r < 40) { r++; x = Math.min(t.cols - 1, Math.floor(t.cols / 2) + (r % 7) - 3); z = Math.min(t.rows - 1, Math.floor(t.rows / 2) + Math.floor(r / 7)); }
    t.tokens.push({ id: uid('tk'), nome: n.nome || 'NPC', tipo: 'npc', cor: n.atitude === 'aliado' ? '#3f6b51' : n.atitude === 'hostil' ? '#8a3b2e' : '#5a5a5a', altura: 1, pele: Math.floor(Math.random() * 5), pv: +n.pv || 0, pvMax: +n.pv || 0, x, z, olhar: 0 });
  });
  return (
    <section className="panel stack s">
      <span className="plate">NPCs</span>
      <ul className="escudo-npcs">
        {a.npcs.map((n) => (
          <li key={n.id}>
            <button type="button" className="escudo-npc" onClick={() => setAberto(aberto === n.id ? null : n.id)} aria-expanded={aberto === n.id}>
              <span className={'atitude-dot ' + n.atitude} aria-hidden="true" />
              <b className="ellipsis">{n.nome || 'Sem nome'}</b>
              <span className="muted small ellipsis">{n.papel}</span>
              {n.pv ? <span className="escudo-npc-pv">{n.pv} PV</span> : null}
            </button>
            {aberto === n.id && (
              <div className="escudo-npc-det">
                {n.combate && <p><span className="cap muted small">Combate</span><br />{n.combate}</p>}
                {n.notas && <p className="muted">{n.notas}</p>}
                <div className="flex">
                  <button type="button" className="btn sm solid" onClick={() => noTabuleiro(n)}>Pôr no tabuleiro</button>
                  <button type="button" className="btn sm" onClick={() => salvarAdmin((x) => { x.combate.lista.push({ id: uid('cb'), nome: n.nome || 'NPC', tipo: 'npc', pv: +n.pv || 0, pvMax: +n.pv || 0, agiu: false }); })}>Pôr no combate</button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
      {tab.tokens.length > 0 && <span className="muted small">{tab.tokens.filter((t) => t.tipo === 'npc').length} NPC(s) no tabuleiro agora.</span>}
    </section>
  );
}

// Documentos para mostrar aos jogadores em tela cheia
function DocsRapido({ a, mostrar }) {
  if (!a.docs.length) return <section className="panel"><p className="muted small" style={{ margin: 0 }}>Nenhum documento. Crie no Escudo → Documentos.</p></section>;
  return (
    <section className="panel stack s">
      <span className="plate">Documentos</span>
      <ul className="escudo-docs">
        {a.docs.map((d) => (
          <li key={d.id}>
            <span className="escudo-doc-txt"><b className="ellipsis">{d.titulo || 'Sem título'}</b><span className="cap muted small">{d.tipo}</span></span>
            <button type="button" className="btn sm solid" onClick={() => mostrar(d)}>Mostrar</button>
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
        <button type="button" className="mapas-modelo" onClick={() => editar((t) => {
          novaCena(t, nome.trim() || 'Taverna do Corvo');
          t.preset = 'taverna'; t.cols = 16; t.rows = 12; t.ambiente = 'interior'; t.brilho = 1; t.grade = true; t.luzes = []; t.mapa = null; t.mapa3d = null;
          const pjs = t.tokens.filter((k) => k.tipo === 'pj').map((k, i) => ({ ...k, x: 7 + (i % 3), z: 11 - Math.floor(i / 3) }));
          t.tokens = [...pjs, ...NPCS_TAVERNA.map((n, i) => ({ id: 'tav' + Date.now().toString(36) + i, tipo: 'npc', pv: 8, pvMax: 8, altura: 1, ...n }))];
        })}>
          <svg className="mapas-modelo-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 8h10v11a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2zM15 10h2a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-2M6 8c0-2 1.5-3 3-3 .8-1.2 2.6-1.5 3.8-.4C14.5 4.2 16 5.6 15 8" /></svg>
          <span><b>Taverna</b><span className="muted small">Balcão, lareira, mesas, barris e 4 NPCs · 16×12</span></span>
        </button>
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
