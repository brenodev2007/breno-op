import { useCallback, useEffect, useState } from 'react';
import { uid, nomeCompleto } from '../store.js';
import { Avatar } from '../ui.jsx';
import { Modal, useDialog } from '../components/Modal.jsx';
import { useAdmin } from './Escudo.jsx';
import { MAPAS } from '../grid/mapas.js';
import { lerSessoes, abrirSessao, encerrarSessao, apagarSessao, entrarMesa, trocarCodigo, codigoMesa } from '../grid/sessaoMesa.js';

const hoje = () => new Date().toISOString().slice(0, 10);
const dataBR = (d) => (d ? d.split('-').reverse().join('/') : 'Sem data');

// Aba "Mesas": o mestre organiza mapa + sessões de cada mesa; o jogador entra com os códigos
export default function Mesas(props) {
  return props.modo === 'mestre' ? <DoMestre {...props} /> : <DoJogador {...props} />;
}

function DoMestre({ db, setDb, camp, nuvem }) {
  const [aberta, setAberta] = useState(() => { try { return sessionStorage.getItem('rpg:mesa'); } catch { return null; } }); // lembrada: a página remonta ao trocar de campanha
  const [nova, setNova] = useState(null);
  const mesas = db.campanhas.filter((k) => k.papel === 'mestre' || !k.nuvemId);
  const mesa = mesas.find((k) => k.id === aberta);
  const abrir = (id) => { try { sessionStorage.setItem('rpg:mesa', id); } catch { /* ok */ } setDb((d) => ({ ...d, campanhaAtiva: id }), { semDesfazer: true }); setAberta(id); };
  const voltar = () => { try { sessionStorage.removeItem('rpg:mesa'); } catch { /* ok */ } setAberta(null); };
  const criar = (e) => {
    e.preventDefault();
    const nome = nova.trim(); if (!nome) return;
    const id = uid('camp');
    setDb((d) => ({ ...d, campanhas: [...d.campanhas, { id, nome, sistema: 'op2', papel: 'mestre' }], campanhaAtiva: id, ativo: null }));
    try { sessionStorage.setItem('rpg:mesa', id); } catch { /* ok */ }
    setNova(null); setAberta(id);
  };
  if (mesa) return <UmaMesa key={mesa.id} mesa={mesa} setDb={setDb} nuvem={nuvem} voltar={voltar} ativa={camp.id === mesa.id} />;
  return (
    <div className="stack">
      <section className="head" style={{ marginBottom: 0 }}>
        <div><h1 className="disp">Mesas</h1><p className="muted" style={{ margin: '4px 0 0' }}>Cada mesa reúne seus mapas, sessões e jogadores.</p></div>
        <button type="button" className="btn solid lg ml" onClick={() => setNova('')}>+ Nova mesa</button>
      </section>
      {!mesas.length && <div className="panel stack s" style={{ maxWidth: 560 }}><b>Nenhuma mesa ainda.</b><span className="muted">Crie a primeira, adicione uma sessão e escolha o mapa dela.</span><button type="button" className="btn solid" style={{ alignSelf: 'flex-start' }} onClick={() => setNova('')}>Criar mesa</button></div>}
      <div className="ms-grade">
        {mesas.map((k) => {
          const ss = (k.admin && k.admin.sessoes) || [], mapa = (ss[0] && ss[0].mapa) || 'vazio';
          return (
            <button key={k.id} type="button" className="ms-cartao" onClick={() => abrir(k.id)}>
              <span className={'ms-arte ' + mapa}><span>{MAPAS[mapa] ? MAPAS[mapa].nome : 'Sem mapa definido'}</span></span>
              <span className="ms-cartao-txt"><b className="disp">{k.nome}</b><span className="muted small">{ss.length} {ss.length === 1 ? 'sessão' : 'sessões'}{ss[0] ? ' · última em ' + dataBR(ss[0].data) : ''}</span></span>
            </button>
          );
        })}
      </div>
      {nova !== null && (
        <Modal titulo="Nova mesa" onClose={() => setNova(null)} acoes={<><button type="button" className="btn" onClick={() => setNova(null)}>Voltar</button><button type="submit" form="form-mesa" className="btn solid" disabled={!nova.trim()}>Criar</button></>}>
          <form id="form-mesa" onSubmit={criar}><label className="lbl">Nome da mesa<input className="field" data-autofocus value={nova} onChange={(e) => setNova(e.target.value)} placeholder="Ex.: A Ilha do Farol" /></label></form>
        </Modal>
      )}
    </div>
  );
}

function UmaMesa({ mesa, setDb, nuvem, voltar, ativa }) {
  const dialog = useDialog();
  const salvarAdmin = useAdmin(mesa, setDb);
  const [estado, setEstado] = useState({});
  const [erro, setErro] = useState('');
  const [edit, setEdit] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const user = nuvem.user;
  const sessoes = (mesa.admin && mesa.admin.sessoes) || [];
  const carregar = useCallback(async () => { try { setEstado({ ...(await lerSessoes(mesa, user)) }); setErro(''); } catch (e) { setErro(e.message); } }, [mesa.id, mesa.nuvemId, user]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { carregar(); }, [carregar]);
  const fazer = async (f) => { setOcupado(true); try { await f(); await carregar(); return true; } catch (e) { dialog.avisar({ titulo: 'Não foi possível', mensagem: e.message }); return false; } finally { setOcupado(false); } };
  // conta na nuvem mas a mesa ainda não subiu: espera o id para não abrir a sessão só neste aparelho
  const enviando = !!(user && !mesa.nuvemId);
  const iniciar = async (s) => {
    if (await fazer(() => abrirSessao(mesa, user, s))) location.hash = '#mesa/' + s.id;
  };
  const novoCodigo = async () => {
    if (!(await dialog.confirmar({ titulo: 'Trocar o código', ok: 'Trocar', mensagem: 'O código e o link antigos param de funcionar. Quem já entrou na mesa continua.' }))) return;
    await fazer(async () => { const cod = await trocarCodigo(mesa, user); if (cod) setDb((d) => ({ ...d, campanhas: d.campanhas.map((k) => (k.id === mesa.id ? { ...k, codigo: cod } : k)) }), { semDesfazer: true }); });
  };
  const guardar = (e) => {
    e.preventDefault();
    salvarAdmin((n) => { const i = n.sessoes.findIndex((x) => x.id === edit.id); if (i >= 0) n.sessoes[i] = { ...n.sessoes[i], ...edit }; else n.sessoes.unshift(edit); });
    setEdit(null);
  };
  const apagar = async (s) => {
    if (!(await dialog.confirmar({ titulo: 'Apagar sessão', perigo: true, ok: 'Apagar', mensagem: `A sessão ${s.numero} e o código dela serão apagados. Os mapas da mesa continuam guardados.` }))) return;
    if (await fazer(() => apagarSessao(mesa, user, s.id))) { salvarAdmin((n) => { n.sessoes = n.sessoes.filter((x) => x.id !== s.id); }); setEdit(null); }
  };
  const convite = () => `Mesa: ${mesa.nome}\nCódigo: ${codigoMesa(mesa)}`;
  const copiar = async () => { try { await navigator.clipboard.writeText(convite()); dialog.avisar({ titulo: 'Convite copiado', mensagem: 'Cole na conversa com os jogadores.' }); } catch { dialog.avisar({ titulo: 'Convite', mensagem: convite() }); } };
  return (
    <div className="stack">
      <button type="button" className="btn voltar" onClick={voltar}>← Voltar para Mesas</button>
      <section className="head" style={{ marginBottom: 0 }}>
        <h1 className="disp">{mesa.nome}</h1>
        <button type="button" className="btn solid lg ml" onClick={() => setEdit({ id: uid('s'), numero: sessoes.reduce((m, s) => Math.max(m, s.numero || 0), 0) + 1, data: hoje(), titulo: '', plano: '', resumo: '', mapa: 'vila' })}>+ Nova sessão</button>
      </section>
      {erro && <div className="backup-banner" role="alert"><span>{erro}</span></div>}
      <div className="ms-barra panel">
        <div className="ms-cod"><span className="cap muted small">Código da mesa</span><b>{codigoMesa(mesa) || 'Enviando…'}</b></div>
        <span className="muted small">Um código só: o jogador entra com ele quando a sessão está aberta.</span>
        <button type="button" className="btn sm" disabled={!codigoMesa(mesa)} onClick={copiar}>Copiar convite</button><button type="button" className="btn sm" onClick={novoCodigo}>Trocar código</button>
        <a className="btn ml" href="#campanha">Jogadores, NPCs e notas</a>
        {ativa && <a className="btn" href="#mesa">Preparar o mapa</a>}
      </div>
      {!sessoes.length && <div className="panel"><p className="muted" style={{ margin: 0 }}>Nenhuma sessão. Crie uma e escolha o mapa em que ela começa.</p></div>}
      <div className="stack s">
        {sessoes.map((s) => {
          const st = estado[s.id] || {}, m = MAPAS[s.mapa];
          return (
            <article key={s.id} className={'ms-sessao panel' + (st.aberta ? ' on' : '')}>
              <span className={'ms-arte mini ' + (m ? s.mapa : 'vazio')} aria-hidden="true" />
              <div className="ms-sessao-txt">
                <span className="cap small muted">Sessão {s.numero} · {dataBR(s.data)}{st.aberta && <b className="ms-viva">Aberta</b>}</span>
                <b className="disp">{s.titulo || 'Sessão ' + s.numero}</b>
                <span className="muted small">Mapa: {m ? `${m.nome} (${m.cols}×${m.rows})` : 'vazio'}</span>
                {(s.resumo || s.plano) && <span className="small camp-item-desc">{s.resumo || 'Plano: ' + s.plano}</span>}
              </div>
              <div className="ms-acoes">
                {st.aberta
                  ? <><a className="btn solid" href={'#mesa/' + s.id}>Entrar na mesa</a><button type="button" className="btn" disabled={ocupado} onClick={() => fazer(() => encerrarSessao(mesa, user, s.id))}>Encerrar</button></>
                  : <button type="button" className="btn solid" disabled={ocupado || enviando} onClick={() => iniciar(s)}>{enviando ? 'Enviando mesa…' : 'Iniciar sessão'}</button>}
                <button type="button" className="btn" onClick={() => setEdit({ ...s })}>Editar</button>
              </div>
            </article>
          );
        })}
      </div>
      {edit && (
        <Modal titulo={'Sessão ' + edit.numero} largura={640} onClose={() => setEdit(null)} acoes={<>
          {sessoes.some((s) => s.id === edit.id) && <button type="button" className="btn danger" style={{ marginRight: 'auto' }} onClick={() => apagar(edit)}>Apagar</button>}
          <button type="button" className="btn" onClick={() => setEdit(null)}>Voltar</button><button type="submit" form="form-sessao" className="btn solid">Salvar</button></>}>
          <form id="form-sessao" className="stack s" onSubmit={guardar}>
            <label className="lbl">Título<input className="field" data-autofocus value={edit.titulo} onChange={(e) => setEdit({ ...edit, titulo: e.target.value })} placeholder="Ex.: O farol apagado" /></label>
            <label className="lbl">Data<input className="field" type="date" value={edit.data} onChange={(e) => setEdit({ ...edit, data: e.target.value })} /></label>
            <div className="lbl">Mapa da sessão
              <div className="ms-mapas" role="radiogroup" aria-label="Mapa da sessão">
                {[...Object.entries(MAPAS).filter(([k, m]) => m.editavel || k === edit.mapa), ['vazio', { nome: 'Vazio', cols: 40, rows: 28 }]].map(([k, m]) => {
                  const on = (edit.mapa || 'vazio') === k;
                  return <button key={k} type="button" role="radio" aria-checked={on} className={'ms-arte ' + k + (on ? ' on' : '')} onClick={() => setEdit({ ...edit, mapa: k })}><span>{m.nome}<small>{m.cols}×{m.rows}</small></span></button>;
                })}
              </div>
            </div>
            <span className="muted small">O mapa é montado quando a sessão começa. Depois disso, as mudanças feitas nele ficam guardadas nesta sessão.</span>
            <label className="lbl">Plano<textarea className="field" rows="3" value={edit.plano || ''} onChange={(e) => setEdit({ ...edit, plano: e.target.value })} /></label>
            <label className="lbl">O que aconteceu<textarea className="field" rows="3" value={edit.resumo || ''} onChange={(e) => setEdit({ ...edit, resumo: e.target.value })} /></label>
          </form>
        </Modal>
      )}
    </div>
  );
}

// Formulário do código (usado aqui e na porta da mesa)
export function EntrarMesa({ db, nuvem, aoEntrar, codigo = '' }) {
  const [cod, setCod] = useState(codigo);
  const [erro, setErro] = useState('');
  const [indo, setIndo] = useState(false);
  const enviar = async (e) => {
    e.preventDefault(); setErro(''); setIndo(true);
    try { aoEntrar(await entrarMesa({ codigo: cod, campanhas: db.campanhas, nuvem })); } catch (x) { setErro(x.message); }
    setIndo(false);
  };
  return (
    <form className="panel stack s ms-entrar" onSubmit={enviar}>
      <span className="plate">Entrar numa mesa</span>
      <label className="lbl">Código que o mestre passou<input className="field cod-input" required maxLength={6} value={cod} onChange={(e) => setCod(e.target.value)} autoComplete="off" /></label>
      {erro && <p className="err" role="alert" style={{ margin: 0 }}>{erro}</p>}
      <button type="submit" className="btn solid lg" disabled={indo}>{indo ? 'Entrando…' : 'Entrar'}</button>
    </form>
  );
}

function DoJogador({ db, setDb, nuvem }) {
  const [escolher, setEscolher] = useState(null); // ref da mesa em que acabou de entrar
  const mesa = escolher && db.campanhas.find((k) => (escolher.nuvemId ? k.nuvemId === escolher.nuvemId : k.id === escolher.id));
  const minhas = db.campanhas.filter((k) => k.papel === 'jogador' || !nuvem.user);
  const jogar = (c, k) => {
    setDb((d) => ({ ...d, ativo: c.id, campanhaAtiva: k.id, lista: d.lista.map((x) => (x.id === c.id ? { ...x, campanhaId: k.id } : x)) }), { semDesfazer: true });
    location.hash = '#mesa';
  };
  const novo = () => { try { sessionStorage.setItem('rpg:voltar', '#mesas'); } catch { /* ok */ } location.hash = '#personagens'; };
  if (escolher) {
    return (
      <div className="stack">
        <button type="button" className="btn voltar" onClick={() => setEscolher(null)}>← Voltar</button>
        <section className="head" style={{ marginBottom: 0 }}><h1 className="disp">Com quem você joga{mesa ? ' em ' + mesa.nome : ''}?</h1></section>
        {!mesa ? <p className="muted">Sincronizando a mesa…</p> : (
          <div className="ms-grade">
            {db.lista.filter((c) => !c.campanhaId || c.campanhaId === mesa.id).map((c) => <button key={c.id} type="button" className="ms-pers" onClick={() => jogar(c, mesa)}><Avatar c={c} size={52} /><span><b>{nomeCompleto(c) || 'Sem nome'}</b><span className="muted small">{c.perfil} · Nível {c.nivel}</span></span></button>)}
            <button type="button" className="ms-pers" onClick={novo}><span className="avatar" style={{ width: 52, height: 52 }}>+</span><span><b>Criar personagem</b><span className="muted small">Depois volte aqui para jogar</span></span></button>
          </div>
        )}
      </div>
    );
  }
  return (
    <div className="stack">
      <section className="head" style={{ marginBottom: 0 }}><h1 className="disp">Mesas</h1></section>
      <EntrarMesa db={db} nuvem={nuvem} aoEntrar={setEscolher} />
      {minhas.length > 0 && <section className="stack s"><span className="plate">Mesas em que você joga</span>
        <div className="ms-grade">{minhas.map((k) => { const c = db.lista.find((x) => x.campanhaId === k.id); return <button key={k.id} type="button" className="ms-pers" onClick={() => (c ? jogar(db.lista.find((x) => x.id === db.ativo && x.campanhaId === k.id) || c, k) : setEscolher(k.nuvemId ? { nuvemId: k.nuvemId } : { id: k.id }))}><span><b className="disp">{k.nome}</b><span className="muted small">{c ? 'Jogando com ' + nomeCompleto(c) : 'Escolher personagem'}</span></span></button>; })}</div></section>}
    </div>
  );
}
