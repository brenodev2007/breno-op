import { EntrarMesa, sairOuApagar } from '../components/CampanhaBar.jsx';
import { useEffect, useRef, useState } from 'react';
import { SISTEMA, uid, nomeCompleto } from '../store.js';
import { Avatar } from '../ui.jsx';
import InstalarApp from '../components/InstalarApp.jsx';
import { Modal, useDialog } from '../components/Modal.jsx';
import { NOMES_MAPAS } from '../grid/nomesMapas.js';
import { codigoMesa, useSituacao } from '../grid/sessaoMesa.js';

export default function Inicio(props) {
  return props.modo === 'mestre' ? <DoMestre {...props} /> : <DoJogador {...props} />;
}

// Menu "⋯": fecha ao escolher, ao clicar fora ou com Esc
function Menu({ rotulo, children }) {
  const ref = useRef(null);
  useEffect(() => {
    const fora = (e) => { const d = ref.current; if (d && d.open && !d.contains(e.target)) d.open = false; };
    const esc = (e) => { const d = ref.current; if (e.key === 'Escape' && d && d.open) { d.open = false; d.querySelector('summary').focus(); } };
    document.addEventListener('pointerdown', fora); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('pointerdown', fora); document.removeEventListener('keydown', esc); };
  }, []);
  // abre para o lado em que cabe na tela (o "⋯" pode estar à esquerda ou à direita do cartão)
  const ajustar = () => {
    const d = ref.current, m = d && d.open && d.querySelector(':scope > div'); if (!m) return;
    m.style.left = '0'; m.style.right = 'auto';
    if (m.getBoundingClientRect().right > document.documentElement.clientWidth - 8) { m.style.left = 'auto'; m.style.right = '0'; }
  };
  return <details className="mais" ref={ref} onToggle={ajustar}><summary aria-label={rotulo} title={rotulo}>⋯</summary><div onClick={(e) => { e.currentTarget.parentElement.open = false; }}>{children}</div></details>;
}

// Mestre: as campanhas dele. Escolher uma leva direto para as sessões e mapas dela.
function DoMestre({ db, setDb, nuvem, camp }) {
  const dialog = useDialog();
  const [nova, setNova] = useState(null);
  const campanhas = db.campanhas.filter((k) => k.papel === 'mestre' || !k.nuvemId);
  const situ = useSituacao(campanhas, nuvem.user, true);
  const abrir = (k, destino = '#mesas') => {
    setDb((d) => { const doGrupo = d.lista.filter((c) => c.campanhaId === k.id); return { ...d, campanhaAtiva: k.id, ativo: doGrupo.some((c) => c.id === d.ativo) ? d.ativo : (doGrupo[0] || {}).id || null }; }, { semDesfazer: true });
    location.hash = destino;
  };
  const criar = (ev) => {
    ev.preventDefault();
    const nome = nova.trim(); if (!nome) return;
    const id = uid('camp');
    setDb((d) => ({ ...d, campanhas: [...d.campanhas, { id, nome, sistema: SISTEMA.id, papel: 'mestre' }], campanhaAtiva: id, ativo: null }));
    setNova(null); location.hash = '#mesas';
  };
  return (
    <div className="stack inicio">
      <InstalarApp faixa />
      <section className="head" style={{ marginBottom: 0 }}>
        <div><h1 className="disp">Suas campanhas</h1><p className="muted" style={{ margin: '4px 0 0' }}>{campanhas.length ? 'Abra uma para iniciar a sessão, montar mapas e chamar os jogadores.' : 'Comece criando a primeira campanha.'}</p></div>
        {campanhas.length > 0 && <button type="button" className="btn solid lg ml" onClick={() => setNova('')}>+ Nova campanha</button>}
      </section>
      {!campanhas.length && (
        <ol className="passos-inicio">
          <li><b>Crie a campanha</b><span className="muted">Só precisa de um nome.</span><button type="button" className="btn solid" onClick={() => setNova('')}>Criar campanha</button></li>
          <li><b>Adicione uma sessão</b><span className="muted">Escolha o mapa em que ela começa.</span></li>
          <li><b>Passe o código</b><span className="muted">Os jogadores entram quando você iniciar a sessão.</span></li>
        </ol>
      )}
      <div className="ms-grade">
        {campanhas.map((k) => {
          const ss = (k.admin && k.admin.sessoes) || [], viva = situ[k.id] && situ[k.id].id, mapa = (ss[0] && ss[0].mapa) || 'vazio', cod = codigoMesa(k, nuvem.user);
          return (
            <article key={k.id} className={'ms-cartao' + (k.id === camp.id ? ' on' : '')}>
              <button type="button" className={'ms-arte ' + mapa} onClick={() => abrir(k)} aria-label={'Abrir ' + k.nome}><span>{NOMES_MAPAS[mapa] || 'Sem mapa definido'}</span>{viva && <b className="ms-selo">Sessão aberta</b>}</button>
              <div className="ms-cartao-txt">
                <b className="disp">{k.nome}</b>
                <span className="muted small">{ss.length} {ss.length === 1 ? 'sessão' : 'sessões'} · código {cod || 'sendo gerado…'}</span>
                <div className="flex" style={{ gap: 8 }}>
                  {viva ? <><button type="button" className="btn solid" onClick={() => abrir(k, '#mesa/' + viva)}>Voltar para a mesa</button><button type="button" className="btn" onClick={() => abrir(k)}>Abrir</button></> : <button type="button" className="btn solid" onClick={() => abrir(k)}>Abrir</button>}
                  <Menu rotulo={'Opções de ' + k.nome}><button type="button" onClick={() => abrir(k, '#campanha')}>Jogadores e notas</button><button type="button" onClick={() => abrir(k, '#galeria')}>Galeria</button><button type="button" className="perigo" onClick={() => sairOuApagar({ camp: k, db, setDb, nuvem, dialog })}>Apagar campanha</button></Menu>
                </div>
              </div>
            </article>
          );
        })}
      </div>
      <a className="home-dados" href="#dados">Rolador de dados</a>
      {nova !== null && (
        <Modal titulo="Nova campanha" onClose={() => setNova(null)} acoes={<><button type="button" className="btn" onClick={() => setNova(null)}>Cancelar</button><button type="submit" form="form-nova-camp" className="btn solid" disabled={!nova.trim()}>Criar</button></>}>
          <form id="form-nova-camp" className="stack s" onSubmit={criar}><label className="lbl">Nome<input className="field" data-autofocus value={nova} onChange={(ev) => setNova(ev.target.value)} placeholder="Ex.: A Ilha do Farol" /></label></form>
        </Modal>
      )}
    </div>
  );
}

// Jogador: continuar de onde parou, entrar com código, campanhas e personagens
function DoJogador({ db, setDb, ativo, camp, nuvem }) {
  const dialog = useDialog();
  const [aviso, setAviso] = useState(() => { try { const m = sessionStorage.getItem('rpg:erroConvite'); sessionStorage.removeItem('rpg:erroConvite'); return m; } catch { return null; } });
  const campanhas = db.campanhas.filter((k) => k.papel === 'jogador' || (k.nuvemId ? false : db.lista.some((c) => c.campanhaId === k.id)));
  const situ = useSituacao(campanhas, nuvem.user, false);
  const sit = !camp.virtual && situ[camp.id];
  const jogar = (k) => {
    const c = db.lista.find((x) => x.id === db.ativo && x.campanhaId === k.id) || db.lista.find((x) => x.campanhaId === k.id);
    if (!c) { location.hash = '#mesas/' + (k.nuvemId || k.id); return; }
    setDb((d) => ({ ...d, ativo: c.id, campanhaAtiva: k.id }), { semDesfazer: true });
    location.hash = '#mesa';
  };
  const ficha = (c) => { setDb((d) => ({ ...d, ativo: c.id }), { semDesfazer: true }); location.hash = '#ficha'; };
  const estado = (s) => (!s ? ['', 'Verificando…'] : s.id ? ['aberta', 'Sessão aberta agora'] : ['', 'O mestre ainda não abriu a sessão']);
  return (
    <div className="stack inicio">
      {aviso && <div className="backup-banner" role="alert"><span>Não foi possível usar o convite: {aviso}</span><button type="button" className="btn sm" onClick={() => setAviso(null)}>Ok</button></div>}
      {ativo && (
        <section className="home-agora panel">
          <Avatar c={ativo} size={76} />
          <div className="home-agora-txt">
            <span className="muted small">{camp.virtual ? 'Seu personagem' : 'Jogando em ' + camp.nome}</span>
            <h1 className="disp">{nomeCompleto(ativo) || 'Sem nome'}</h1>
            <span className={'home-situ ' + (camp.virtual ? '' : estado(sit)[0])}>{camp.virtual ? 'Ainda sem campanha. Entre com o código do mestre para jogar.' : estado(sit)[1]}</span>
          </div>
          <div className="home-agora-acoes">
            {!camp.virtual && <button type="button" className="btn solid lg" onClick={() => jogar(camp)}>{sit && sit.id ? 'Entrar na mesa' : 'Esperar na mesa'}</button>}
            <a className="btn lg" href="#ficha">Abrir ficha</a>
          </div>
        </section>
      )}
      {!ativo && !db.lista.length && (
        <ol className="passos-inicio">
          <li><b>Crie seu personagem</b><span className="muted">Do zero ou a partir de um pronto.</span><a className="btn solid" href="#personagens">Criar personagem</a></li>
          <li><b>Digite o código</b><span className="muted">O mestre passa um código de 6 caracteres.</span></li>
          <li><b>Entre na mesa</b><span className="muted">Coloque seu personagem no mapa e jogue.</span></li>
        </ol>
      )}
      <div className="home-dupla">
        <EntrarMesa db={db} nuvem={nuvem} compacto />
        <section className="stack s">
          <h2 className="home-h2">Suas campanhas</h2>
          {!campanhas.length && <p className="muted" style={{ margin: 0 }}>Nenhuma ainda. Use o código que o mestre passou.</p>}
          {campanhas.map((k) => {
            const cs = db.lista.filter((c) => c.campanhaId === k.id), s = situ[k.id];
            return (
              <article key={k.id} className="home-linha panel">
                <div className="home-linha-txt"><b className="disp">{k.nome}</b><span className={'home-situ small ' + estado(s)[0]}>{estado(s)[1]}</span><span className="muted small">{cs.length ? 'Com ' + cs.map((c) => c.nome || 'Sem nome').join(', ') : 'Escolha um personagem para jogar'}</span></div>
                <button type="button" className={'btn' + (s && s.id ? ' solid' : '')} onClick={() => jogar(k)}>{!cs.length ? 'Escolher personagem' : s && s.id ? 'Entrar na mesa' : 'Abrir'}</button>
                <Menu rotulo={'Opções de ' + k.nome}><button type="button" onClick={() => { location.hash = '#mesas/' + (k.nuvemId || k.id); }}>Trocar personagem</button><button type="button" className="perigo" onClick={() => sairOuApagar({ camp: k, db, setDb, nuvem, dialog, comoJogador: true })}>Sair da campanha</button></Menu>
              </article>
            );
          })}
        </section>
      </div>
      {db.lista.length > 0 && (
        <section className="stack s">
          <div className="flex" style={{ justifyContent: 'space-between' }}><h2 className="home-h2">Seus personagens</h2><a className="btn sm" href="#personagens">Ver todos e criar</a></div>
          <div className="home-pers">{db.lista.slice(0, 8).map((c) => <button key={c.id} type="button" className={'ms-pers' + (c.id === db.ativo ? ' on' : '')} onClick={() => ficha(c)}><Avatar c={c} size={44} /><span><b>{nomeCompleto(c) || 'Sem nome'}</b><span className="muted small">{(db.campanhas.find((k) => k.id === c.campanhaId) || {}).nome || 'Sem campanha'}</span></span></button>)}</div>
        </section>
      )}
      <a className="home-dados" href="#dados">Rolador de dados</a>
    </div>
  );
}
