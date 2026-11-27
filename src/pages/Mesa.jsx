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
import Ficha from './Ficha.jsx';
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
    try { if (raizRef.current && raizRef.current.requestFullscreen) await raizRef.current.requestFullscreen(); } catch { /* sem API: fica no modo janela inteira */ }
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

  const ABAS = euMestre ? [['grupo', 'Grupo'], ['tabuleiro', 'Tabuleiro']] : [['ficha', 'Minha ficha'], ['mesa', 'Na mesa']];

  return (
    <div className={'sessao' + (cheia ? ' cheia' : '')} ref={raizRef}>
      <header className="sessao-topo">
        <div className="sessao-titulo">
          <h1 className="disp">{camp.virtual ? 'Mesa de teste' : camp.nome}</h1>
          <span className={'mesa-papel ' + (euMestre ? 'mestre' : 'jogador')}>{euMestre ? 'Mestre' : 'Jogador'}</span>
          {!local && <span className="sessao-vivo"><i />ao vivo</span>}
        </div>
        <div className="flex">
          {euMestre && camp.codigo && <span className="muted small">Código <b className="sessao-cod">{camp.codigo}</b></span>}
          {euMestre && !camp.virtual && <a className="btn sm" href="#escudo">Escudo</a>}
          {!euMestre && ativo && <button type="button" className="btn sm solid" onClick={() => setFichaAberta('ficha')}>Ficha completa</button>}
          <button type="button" className="btn sm" onClick={() => setLado(!lado)} aria-pressed={!lado}>{lado ? 'Esconder painel' : 'Mostrar painel'}</button>
          <button type="button" className="btn sm" onClick={alternarCheia}>{cheia ? 'Sair da tela cheia' : 'Tela cheia'}</button>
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
          {ferramenta === 'luz' && euMestre && <div className="sessao-ferramenta">Pondo tochas: clique numa casa · clique numa tocha para tirar <button type="button" className="btn sm" onClick={() => setFerramenta(null)}>Pronto</button></div>}
          <p className="g-dica">Arraste o boneco até a casa (ou clique nele e depois na casa) · arraste o chão para girar · roda ou pinça para zoom</p>
        </div>

        <aside className="sessao-lado">
          <nav className="sessao-abas" role="tablist">
            {ABAS.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={aba === k} className={aba === k ? 'on' : ''} onClick={() => setAba(k)}>{l}</button>)}
          </nav>
          <div className="sessao-conteudo">
            {aba === 'ficha' && <ResumoFicha c={ativo} abrir={setFichaAberta} />}
            {aba === 'ficha' && meuToken && <Aparencia token={meuToken} visual={visual} naNuvem={naNuvem} eu={eu} />}
            {aba === 'mesa' && <ListaMesa tab={tab} sel={sel} setSel={setSel} souDono={souDono} vivo={vivo} />}
            {aba === 'grupo' && <Grupo fichas={fichas} local={local} alterar={alterar} eu={eu} />}
            {aba === 'tabuleiro' && (
              <Controles tab={tab} editar={editar} visual={visual} naNuvem={naNuvem} euMestre={euMestre} camp={camp} db={db} eu={eu} sel={sel} setSel={setSel} souDono={souDono} podeMover={podeMover} ferramenta={ferramenta} setFerramenta={setFerramenta} />
            )}
          </div>
        </aside>
      </div>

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
