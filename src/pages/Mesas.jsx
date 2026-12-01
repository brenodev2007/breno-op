import { useCallback, useEffect, useState } from 'react';
import { uid, nomeCompleto } from '../store.js';
import { Avatar } from '../ui.jsx';
import { Modal, useDialog } from '../components/Modal.jsx';
import { useAdmin } from './Escudo.jsx';
import { MAPAS } from '../grid/mapas.js';
import { lerSessoes, abrirSessao, encerrarSessao, apagarSessao, trocarCodigo, codigoMesa, useSituacao } from '../grid/sessaoMesa.js';
import Elenco, { useArquivosNoElenco } from '../grid/Elenco.jsx';
import { useBiblioteca } from '../grid/biblioteca.js';
import { elencoDe } from '../grid/elenco.js';
import { EntrarMesa, sairOuApagar } from '../components/CampanhaBar.jsx';

const hoje = () => new Date().toISOString().slice(0, 10);
const dataBR = (d) => (d ? d.split('-').reverse().join('/') : 'Sem data');

// Mestre: sessões e mapas da campanha aberta. Jogador: entrar e escolher o personagem.
export default function Mesas(props) {
  return props.modo === 'mestre' ? <DoMestre {...props} /> : <DoJogador {...props} />;
}

function DoMestre({ setDb, camp, nuvem }) {
  if (camp.virtual) return <div className="panel stack s" style={{ maxWidth: 560 }}><b>Nenhuma campanha ainda.</b><span className="muted">Crie a primeira, adicione uma sessão e escolha o mapa dela.</span><a className="btn solid" style={{ alignSelf: 'flex-start' }} href="#inicio">Criar campanha</a></div>;
  return <UmaMesa key={camp.id} mesa={camp} setDb={setDb} nuvem={nuvem} />;
}

function UmaMesa({ mesa, setDb, nuvem }) {
  const dialog = useDialog();
  const salvarAdmin = useAdmin(mesa, setDb);
  const [estado, setEstado] = useState({});
  const [erro, setErro] = useState('');
  const [edit, setEdit] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const bib = useBiblioteca(nuvem.user);
  const [elenco, setElenco] = useState(null); // { sid, aba }
  const user = nuvem.user;
  const sessoes = (mesa.admin && mesa.admin.sessoes) || [];
  useArquivosNoElenco(elenco ? bib : null, elenco && elenco.sid, elenco ? elencoDe({ sessoes }, elenco.sid) : [], salvarAdmin);
  const carregar = useCallback(async () => { try { setEstado({ ...(await lerSessoes(mesa, user)) }); setErro(''); } catch (e) { setErro(e.message); } }, [mesa.id, mesa.nuvemId, user]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { carregar(); }, [carregar]);
  const fazer = async (f) => { setOcupado(true); try { await f(); await carregar(); return true; } catch (e) { dialog.avisar({ titulo: 'Não foi possível', mensagem: e.message }); return false; } finally { setOcupado(false); } };
  // conta na nuvem mas a mesa ainda não subiu: espera o id para não abrir a sessão só neste aparelho
  const enviando = !!(user && !mesa.nuvemId);
  const iniciar = async (s) => {
    if (await fazer(() => abrirSessao(mesa, user, s))) location.hash = '#mesa/' + s.id;
  };
  const preparar = async (s) => { if (Object.entries(estado).some(([id, x]) => x.aberta && id !== s.id) && !(await dialog.confirmar({ titulo: 'Outra sessão está aberta', ok: 'Fechar e preparar', mensagem: 'A sessão aberta será fechada e os jogadores vão para a sala de espera. Eles entram de novo quando você iniciar.' }))) return; if (await fazer(() => fecharTodas())) location.hash = '#mesa/' + s.id; };
  const fecharTodas = async () => { for (const [id, x] of Object.entries(estado)) if (x.aberta) await encerrarSessao(mesa, user, id); };
  const prepararMapa = async () => { const viva = sessoes.find((s) => (estado[s.id] || {}).aberta); if (viva && !(await dialog.confirmar({ titulo: 'A sessão está aberta', ok: 'Pausar e preparar', mensagem: 'Os jogadores vão para a sala de espera enquanto você prepara o mapa. Eles entram quando você iniciar de novo.' }))) return; if (!viva || await fazer(() => fecharTodas())) location.hash = viva ? '#mesa/' + viva.id : '#mesa'; };
  const novoCodigo = async () => {
    if (!(await dialog.confirmar({ titulo: 'Trocar o código', ok: 'Trocar', mensagem: 'O código e o link antigos param de funcionar. Quem já entrou na mesa continua.' }))) return;
    await fazer(async () => { const cod = await trocarCodigo(mesa, user); if (cod) setDb((d) => ({ ...d, campanhas: d.campanhas.map((k) => (k.id === mesa.id ? { ...k, codigo: cod } : k)) }), { semDesfazer: true }); });
  };
  const guardar = (e) => {
    e.preventDefault();
    salvarAdmin((n) => { const i = n.sessoes.findIndex((x) => x.id === edit.id); if (i >= 0) n.sessoes[i] = { ...n.sessoes[i], ...edit, elenco: n.sessoes[i].elenco }; else n.sessoes.unshift(edit); });
    setEdit(null);
  };
  const apagar = async (s) => {
    if (!(await dialog.confirmar({ titulo: 'Apagar sessão', perigo: true, ok: 'Apagar', mensagem: `A sessão ${s.numero} e o código dela serão apagados. Os mapas da mesa continuam guardados.` }))) return;
    if (await fazer(() => apagarSessao(mesa, user, s.id))) { salvarAdmin((n) => { n.sessoes = n.sessoes.filter((x) => x.id !== s.id); }); setEdit(null); }
  };
  const convite = () => `Campanha: ${mesa.nome}\nCódigo: ${codigoMesa(mesa, user)}${mesa.nuvemId ? `\nLink: ${location.origin}${location.pathname}#entrar/${codigoMesa(mesa)}` : ''}`;
  const copiar = async () => { try { await navigator.clipboard.writeText(convite()); dialog.avisar({ titulo: 'Convite copiado', mensagem: 'Cole na conversa com os jogadores.' }); } catch { dialog.avisar({ titulo: 'Convite', mensagem: convite() }); } };
  return (
    <div className="stack">
      <section className="head" style={{ marginBottom: 0 }}>
        <h1 className="disp">{mesa.nome}</h1>
        <button type="button" className="btn solid lg ml" onClick={() => setEdit({ id: uid('s'), numero: sessoes.reduce((m, s) => Math.max(m, s.numero || 0), 0) + 1, data: hoje(), titulo: '', plano: '', resumo: '', mapa: 'vila' })}>+ Nova sessão</button>
      </section>
      {erro && <div className="backup-banner" role="alert"><span>{erro}</span></div>}
      <div className="ms-barra panel">
        <div className="ms-cod"><span className="cap muted small">Código dos jogadores</span><b>{codigoMesa(mesa, user) || 'Enviando…'}</b></div>
        <span className="muted small">{nuvem.disponivel && !user ? <>Sem conta, este código só funciona neste aparelho. <a href="#ajustes">Entre na sua conta</a> para jogar com outras pessoas.</> : 'O mesmo código vale para todas as sessões.'}</span>
        <button type="button" className="btn sm" disabled={!codigoMesa(mesa, user)} onClick={copiar}>Copiar convite</button><button type="button" className="btn sm" onClick={novoCodigo}>Trocar código</button>
        <button type="button" className="btn ml" disabled={ocupado || enviando} onClick={prepararMapa}>Preparar o mapa</button>
      </div>
      {!sessoes.length && <div className="panel"><p style={{ margin: 0 }}><b>Próximo passo:</b> crie uma sessão e escolha o mapa em que ela começa. Depois é só iniciar e passar o código.</p></div>}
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
                <button type="button" className="btn" onClick={() => setElenco({ sid: s.id, aba: 'inimigo' })}>Inimigos e NPCs{(s.elenco || []).length ? ' · ' + s.elenco.length : ''}</button>
                {!st.aberta && <button type="button" className="btn" disabled={enviando} onClick={() => preparar(s)}>Preparar mapa</button>}
                <button type="button" className="btn" onClick={() => setEdit({ ...s })}>Editar</button>
              </div>
            </article>
          );
        })}
      </div>
      {elenco && (() => { const s = sessoes.find((x) => x.id === elenco.sid); if (!s) return null; const l = elencoDe({ sessoes }, s.id); return (
        <Modal titulo={'Preparar a sessão ' + s.numero} largura={640} onClose={() => setElenco(null)} acoes={<><button type="button" className="btn" onClick={() => setElenco(null)}>Fechar</button><button type="button" className="btn solid" disabled={enviando} onClick={() => preparar(s)}>Posicionar no mapa</button></>}>
          <div className="stack s">
            <div className="tt-abas" role="tablist">{[['inimigo', 'Inimigos'], ['npc', 'NPCs']].map(([k, n]) => <button key={k} type="button" role="tab" aria-selected={elenco.aba === k} className={elenco.aba === k ? 'on' : ''} onClick={() => setElenco({ ...elenco, aba: k })}>{n}{l.some((x) => x.tipo === k) ? ' · ' + l.filter((x) => x.tipo === k).length : ''}</button>)}</div>
            <span className="muted small">Só você vê. Dentro da mesa eles já estarão em Personagens, prontos para pôr no mapa.</span>
            <Elenco key={elenco.aba} tipo={elenco.aba} sid={s.id} elenco={l} bib={bib} salvarAdmin={salvarAdmin} nuvemOk={!!user} eu={user && user.id} />
          </div>
        </Modal>); })()}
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

// "alvo" (#mesas/ID) = acabou de entrar nessa campanha ou quer trocar de personagem
function DoJogador({ db, setDb, nuvem, alvo }) {
  const dialog = useDialog();
  const mesa = alvo && db.campanhas.find((k) => k.nuvemId === alvo || k.id === alvo);
  const minhas = db.campanhas.filter((k) => k.papel === 'jogador' || (k.nuvemId ? db.lista.some((c) => c.campanhaId === k.id) : db.lista.some((c) => c.campanhaId === k.id)));
  const situ = useSituacao(mesa ? [mesa] : minhas, nuvem.user, false);
  const jogar = (c, k) => {
    setDb((d) => ({ ...d, ativo: c.id, campanhaAtiva: k.id, lista: d.lista.map((x) => (x.id === c.id && x.campanhaId !== k.id ? { ...x, campanhaId: k.id } : x)) }), { semDesfazer: true });
    location.hash = '#mesa';
  };
  const novo = () => { try { sessionStorage.setItem('rpg:voltar', '#mesas/' + alvo); } catch { /* ok */ } location.hash = '#personagens'; };
  useEffect(() => { if (alvo && !mesa && nuvem.user) { const t = setTimeout(() => nuvem.sincronizar(), 1200); return () => clearTimeout(t); } return undefined; }, [alvo, !mesa]); // eslint-disable-line react-hooks/exhaustive-deps
  if (alvo) {
    const daqui = mesa ? db.lista.filter((c) => c.campanhaId === mesa.id) : [], livres = mesa ? db.lista.filter((c) => !c.campanhaId) : [], outras = mesa ? db.lista.filter((c) => c.campanhaId && c.campanhaId !== mesa.id) : [];
    const cartao = (c, nota) => <button key={c.id} type="button" className="ms-pers" onClick={() => jogar(c, mesa)}><Avatar c={c} size={52} /><span><b>{nomeCompleto(c) || 'Sem nome'}</b><span className="muted small">{nota || `${c.perfil} · Nível ${c.nivel}`}</span></span></button>;
    return (
      <div className="stack">
        <a className="btn voltar" href="#mesas">← Voltar</a>
        <ol className="passo-barra" aria-label="Onde você está"><li className="ok">1. Código ✓</li><li className="on" aria-current="step">2. Escolha o personagem</li><li>3. Entre na mesa</li></ol>
        <section className="head" style={{ marginBottom: 0 }}><div><h1 className="disp">Com quem você joga{mesa ? ' em ' + mesa.nome : ''}?</h1>{mesa && <p className="muted" style={{ margin: '4px 0 0' }}>{situ[mesa.id] && situ[mesa.id].id ? 'A sessão está aberta: escolha e entre na mesa.' : 'Você já está na campanha. A mesa abre quando o mestre iniciar a sessão.'}</p>}</div></section>
        {!mesa ? <p className="muted" role="status">Buscando a campanha…</p> : <>
          <div className="ms-grade">
            {daqui.map((c) => cartao(c))}{livres.map((c) => cartao(c))}
            <button type="button" className="ms-pers" onClick={novo}><span className="avatar" style={{ width: 52, height: 52 }}>+</span><span><b>Criar personagem</b><span className="muted small">Depois você volta para cá</span></span></button>
          </div>
          {outras.length > 0 && <details className="mais-pers"><summary>Usar um personagem de outra campanha</summary><div className="ms-grade">{outras.map((c) => cartao(c, 'Sai de ' + ((db.campanhas.find((k) => k.id === c.campanhaId) || {}).nome || 'outra campanha')))}</div></details>}
        </>}
      </div>
    );
  }
  return (
    <div className="stack">
      <section className="head" style={{ marginBottom: 0 }}><h1 className="disp">Jogar</h1></section>
      <EntrarMesa db={db} nuvem={nuvem} />
      {minhas.length > 0 && <section className="stack s"><span className="plate">Suas campanhas</span>
        <div className="ms-grade">{minhas.map((k) => { const cs = db.lista.filter((x) => x.campanhaId === k.id), c = cs.find((x) => x.id === db.ativo) || cs[0], viva = situ[k.id] && situ[k.id].id; return (
          <article key={k.id} className="panel stack s ms-joga"><b className="disp">{k.nome}</b><span className={'home-situ small' + (viva ? ' aberta' : '')}>{viva ? 'Sessão aberta agora' : 'O mestre ainda não abriu a sessão'}</span><span className="muted small">{c ? 'Com ' + nomeCompleto(c) : 'Nenhum personagem escolhido'}</span>
            <div className="flex" style={{ gap: 8 }}><button type="button" className={'btn' + (viva || !c ? ' solid' : '')} onClick={() => (c ? jogar(c, k) : (location.hash = '#mesas/' + (k.nuvemId || k.id)))}>{!c ? 'Escolher personagem' : viva ? 'Entrar na mesa' : 'Esperar na mesa'}</button>{c && <a className="btn" href={'#mesas/' + (k.nuvemId || k.id)}>Trocar personagem</a>}<button type="button" className="btn danger" onClick={() => sairOuApagar({ camp: k, db, setDb, nuvem, dialog, comoJogador: true })}>Sair da campanha</button></div>
          </article>); })}</div></section>}
    </div>
  );
}
