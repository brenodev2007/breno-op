import { EntrarCodigo, sairOuApagar } from '../components/CampanhaBar.jsx';
import { useState } from 'react';
import { SISTEMAS, uid, nomeCompleto } from '../store.js';
import { Avatar } from '../ui.jsx';
import { Modal, useDialog } from '../components/Modal.jsx';

const DESC = {
  op2: 'Investigação paranormal, medo e ocultismo.',
  dnd5e: 'Fantasia heroica clássica com masmorras e dragões.',
  t20: 'Fantasia épica brasileira em Arton.',
  coc: 'Horror cósmico e sanidade por um fio.',
  vamp: 'Horror pessoal e política nas noites.'
};

// Página inicial: escolha do sistema, campanhas e atalho para continuar de onde parou
export default function Inicio({ db, setDb, camp, ativo, nuvem, modo }) {
  const mestre = modo === 'mestre';
  const logado = nuvem && nuvem.user;
  // mestre vê as campanhas que conduz; jogador vê só as campanhas em que foi convidado
  const visiveis = db.campanhas.filter((k) => (mestre ? k.papel === 'mestre' || !k.nuvemId : k.papel === 'jogador'));
  const dialog = useDialog();
  const [sis, setSis] = useState(camp.sistema || 'op2');
  const [nova, setNova] = useState(null);
  const [cod, setCod] = useState(false);
  const sistema = SISTEMAS.find((s) => s.id === sis) || SISTEMAS[0];
  const campanhas = visiveis.filter((k) => (k.sistema || 'op2') === sis);

  const abrir = (id, destino = '#personagens', personagemId) => {
    setDb((d) => {
      const doGrupo = d.lista.filter((c) => c.campanhaId === id);
      const alvo = personagemId || (doGrupo.some((c) => c.id === d.ativo) ? d.ativo : doGrupo[0]?.id || (mestre ? null : d.ativo));
      return { ...d, campanhaAtiva: id, ativo: alvo };
    }, { semDesfazer: true });
    location.hash = destino;
  };
  const escolher = (s) => {
    if (!s.pronto) { dialog.avisar({ titulo: s.nome + ' — em breve', mensagem: `Fichas de ${s.nome} ainda não estão disponíveis. Por enquanto o RPG Fichas segue as regras de Ordem Paranormal II.` }); return; }
    setSis(s.id);
  };
  const criar = (ev) => {
    ev.preventDefault();
    const nome = nova.trim(); if (!nome) return;
    const id = uid('camp');
    setDb((d) => ({ ...d, campanhas: [...d.campanhas, { id, nome, sistema: sis, papel: 'mestre' }], campanhaAtiva: id, ativo: null }));
    setNova(null);
    location.hash = '#personagens';
  };

  return (
    <div className="stack inicio">
      <section className="home-hero">
        <p className="cap muted" style={{ margin: 0, fontSize: 12 }}>Bem-vindo de volta</p>
        <h1 className="disp" style={{ margin: '4px 0 8px', fontSize: 'clamp(28px,5vw,44px)' }}>Escolha sua mesa</h1>
        <p className="muted" style={{ margin: 0, maxWidth: 560 }}>{mestre ? 'Escolha a mesa que vai conduzir ou crie uma nova. ' : 'Abra seu personagem ou entre na campanha do seu mestre. '}{nuvem && nuvem.user ? 'Tudo fica salvo na sua conta.' : 'Tudo fica salvo neste aparelho.'}</p>
        {ativo && (
          <a href="#ficha" className="home-continuar" onClick={(e) => { e.preventDefault(); abrir(camp.id, '#ficha', ativo.id); }}>
            <Avatar c={ativo} size={44} />
            <span className="stack" style={{ gap: 2, minWidth: 0 }}>
              <span className="cap muted" style={{ fontSize: 11 }}>Continuar</span>
              <strong className="ellipsis">{nomeCompleto(ativo)}</strong>
              <span className="small muted ellipsis">{camp.virtual ? 'Sem campanha' : camp.nome} · Nível {ativo.nivel}</span>
            </span>
            <span aria-hidden="true" style={{ marginLeft: 'auto', fontSize: 20 }}>→</span>
          </a>
        )}
      </section>

      <section>
        <h2 className="cap home-h">Sistemas</h2>
        <div className="home-sistemas">
          {SISTEMAS.map((s) => {
            const n = visiveis.filter((k) => (k.sistema || 'op2') === s.id).length;
            return (
              <button key={s.id} type="button" className={'home-sys' + (sis === s.id ? ' on' : '') + (s.pronto ? '' : ' breve')} aria-pressed={sis === s.id} onClick={() => escolher(s)}>
                <span className="disp" style={{ fontSize: 19 }}>{s.nome}</span>
                <span className="small muted">{DESC[s.id]}</span>
                <span className="cap" style={{ fontSize: 11, marginTop: 'auto' }}>{s.pronto ? `${n} campanha${n === 1 ? '' : 's'}` : 'Em breve'}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section>
        <div className="flex" style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
          <h2 className="cap home-h">{mestre ? 'Suas mesas' : 'Campanhas em que você joga'} · {sistema.nome}</h2>
          <span className="flex" style={{ gap: 6 }}>
            {!mestre && logado && <button type="button" className="btn sm solid" onClick={() => setCod(true)}>Entrar com código</button>}
            {mestre && <button type="button" className="btn sm solid" onClick={() => setNova('')}>+ Nova campanha</button>}
          </span>
        </div>
        <div className="home-camps">
          {campanhas.map((k) => {
            const pcs = db.lista.filter((c) => c.campanhaId === k.id);
            const sessoes = pcs.reduce((m, c) => m + (c.sessoes?.length || 0), 0);
            const imgs = db.galeria.filter((g) => g.campanhaId === k.id).length;
            return (
              <article key={k.id} className={'home-camp panel' + (k.id === camp.id ? ' on' : '')}>
                <div className="flex" style={{ justifyContent: 'space-between' }}>
                  <h3 className="disp" style={{ margin: 0, fontSize: 21 }}>{k.nome}</h3>
                  <span className="flex" style={{ gap: 6 }}>
                    {k.papel && <span className={'mesa-papel ' + k.papel}>{k.papel === 'mestre' ? 'Criada por você' : 'Convidado'}</span>}
                    {k.id === camp.id && <span className="badge">Ativa</span>}
                  </span>
                </div>
                <div className="home-avatares">
                  {pcs.slice(0, 6).map((c) => (
                    <button key={c.id} type="button" className="home-av" title={nomeCompleto(c)} onClick={() => abrir(k.id, '#ficha', c.id)}><Avatar c={c} size={38} /></button>
                  ))}
                  {pcs.length > 6 && <span className="small muted">+{pcs.length - 6}</span>}
                  {!pcs.length && <span className="small muted">Nenhum personagem ainda.</span>}
                </div>
                <p className="small muted" style={{ margin: 0 }}>{pcs.length} personagem{pcs.length === 1 ? '' : 's'} · {sessoes} sess{sessoes === 1 ? 'ão' : 'ões'} · {imgs} imagem{imgs === 1 ? '' : 'ns'}</p>
                <div className="flex" style={{ gap: 6 }}>
                  <button type="button" className="btn sm solid" onClick={() => abrir(k.id, mestre ? '#campanha' : pcs.length ? '#ficha' : '#personagens')}>{mestre ? 'Gerenciar' : pcs.length ? 'Jogar' : 'Escolher personagem'}</button>
                  <button type="button" className="btn sm" onClick={() => abrir(k.id, mestre ? '#mesa' : '#sessoes')}>{mestre ? 'Mesa' : 'Sessões'}</button>
                  <button type="button" className="btn sm" onClick={() => abrir(k.id, '#galeria')}>Galeria</button>
                  <button type="button" className="btn sm ml camp-sair" title={k.papel === 'jogador' ? 'Sair da campanha' : 'Apagar campanha'}
                    onClick={() => sairOuApagar({ camp: k, db, setDb, nuvem, dialog })}>{k.papel === 'jogador' ? 'Sair' : 'Apagar'}</button>
                </div>
              </article>
            );
          })}
          {mestre ? (
            <button type="button" className="home-camp home-add" onClick={() => setNova('')}>
              <span style={{ fontSize: 28 }}>+</span>
              <span className="cap" style={{ fontSize: 12 }}>Criar campanha</span>
            </button>
          ) : !campanhas.length && (
            <div className="home-camp home-vazio">
              <b>Você ainda não está em nenhuma campanha.</b>
              <span className="muted small">{logado ? 'Peça o código ao mestre e entre na mesa. Seus personagens podem existir sem campanha enquanto isso.' : 'Para jogar em campanhas com amigos, entre com uma conta (Ajustes → Conta e nuvem).'}</span>
              <span className="flex" style={{ gap: 6 }}>
                {logado && <button type="button" className="btn sm solid" onClick={() => setCod(true)}>Entrar com código</button>}
                <a className="btn sm" href="#personagens">Meus personagens</a>
              </span>
            </div>
          )}
        </div>
      </section>

      {cod && <EntrarCodigo nuvem={nuvem} fechar={() => setCod(false)} />}
      {nova !== null && (
        <Modal titulo="Nova campanha" onClose={() => setNova(null)}
          acoes={<>
            <button type="button" className="btn" onClick={() => setNova(null)}>Cancelar</button>
            <button type="submit" form="form-nova-camp" className="btn solid">Criar</button>
          </>}>
          <form id="form-nova-camp" className="stack s" onSubmit={criar}>
            <label className="lbl">Nome<input className="field" data-autofocus value={nova} onChange={(ev) => setNova(ev.target.value)} placeholder="Ex.: A Ilha do Farol" /></label>
            <p className="muted small" style={{ margin: 0 }}>Sistema: {sistema.nome}</p>
          </form>
        </Modal>
      )}
    </div>
  );
}
