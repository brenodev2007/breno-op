import { useState } from 'react';
import { uid, nomeCompleto } from '../store.js';
import { Avatar } from '../ui.jsx';
import { EntrarCodigo } from '../components/CampanhaBar.jsx';

// Depois do login: escolher entre mestrar ou jogar, e em qual campanha
export default function EscolhaModo({ db, setDb, nuvem, escolher }) {
  const [passo, setPasso] = useState('papel'); // papel · mestre · jogador
  const [nome, setNome] = useState('');
  const [cod, setCod] = useState(false);
  const nomeUser = (nuvem.user.user_metadata && nuvem.user.user_metadata.nome) || nuvem.user.email.split('@')[0];

  const souMestre = (k) => k.papel === 'mestre' || !k.nuvemId;
  const doMestre = db.campanhas.filter(souMestre);
  const meus = (k) => db.lista.filter((c) => c.campanhaId === k.id);
  const deJogador = db.campanhas.filter((k) => k.papel === 'jogador' || meus(k).length);

  const abrir = (k, modo) => {
    setDb((d) => {
      const pcs = d.lista.filter((c) => c.campanhaId === k.id);
      return { ...d, campanhaAtiva: k.id, ativo: pcs.some((c) => c.id === d.ativo) ? d.ativo : pcs[0]?.id || null };
    }, { semDesfazer: true });
    escolher(modo);
    location.hash = modo === 'mestre' ? '#mesa' : meus(k).length ? '#ficha' : '#personagens';
  };
  const criar = (ev) => {
    ev.preventDefault();
    const n = nome.trim(); if (!n) return;
    const id = uid('camp');
    setDb((d) => ({ ...d, campanhas: [...d.campanhas, { id, nome: n, sistema: 'op2', papel: 'mestre' }], campanhaAtiva: id, ativo: null }));
    escolher('mestre');
    location.hash = '#mesa';
  };

  return (
    <div className="login escolha">
      <div className="escolha-caixa">
        <div className="login-marca">
          <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" aria-hidden="true"><path d="M12 2l9 5v10l-9 5-9-5V7z" /><path d="M12 2v6l9-1M12 8L3 7M12 8l5 9H7zM7 17l-4 0M17 17l4 0M12 22v-5" /></svg>
          <span className="disp">Olá, {nomeUser}</span>
        </div>

        {passo === 'papel' && (
          <>
            <h1 className="disp escolha-h">Como você vai jogar hoje?</h1>
            <div className="escolha-papeis">
              <button type="button" className="escolha-papel" onClick={() => setPasso('jogador')}>
                <span className="escolha-ic" aria-hidden="true">🎲</span>
                <span className="disp">Jogador</span>
                <span className="muted small">Abrir minha ficha, rolar dados, cuidar do inventário e das anotações.</span>
              </button>
              <button type="button" className="escolha-papel mestre" onClick={() => setPasso('mestre')}>
                <span className="escolha-ic" aria-hidden="true">🎭</span>
                <span className="disp">Mestre</span>
                <span className="muted small">Conduzir a campanha, ver todas as fichas ao vivo e convidar jogadores.</span>
              </button>
            </div>
          </>
        )}

        {passo === 'jogador' && (
          <>
            <h1 className="disp escolha-h">Em qual campanha?</h1>
            <div className="escolha-lista">
              {deJogador.map((k) => (
                <button key={k.id} type="button" className="escolha-camp" onClick={() => abrir(k, 'jogador')}>
                  <span className="escolha-avs">{meus(k).slice(0, 3).map((c) => <Avatar key={c.id} c={c} size={34} />)}</span>
                  <span className="escolha-camp-txt">
                    <b className="ellipsis">{k.nome}</b>
                    <span className="muted small ellipsis">{meus(k).length ? meus(k).map(nomeCompleto).join(', ') : 'Sem personagem ainda — crie o seu'}</span>
                  </span>
                  {k.papel && <span className={'mesa-papel ' + k.papel}>{k.papel === 'mestre' ? 'Sua' : 'Jogador'}</span>}
                </button>
              ))}
              {!deJogador.length && <p className="muted" style={{ margin: 0 }}>Você ainda não está em nenhuma campanha. Peça o código ao mestre.</p>}
            </div>
            <button type="button" className="btn solid lg" onClick={() => setCod(true)}>🎟️ Entrar com código do mestre</button>
          </>
        )}

        {passo === 'mestre' && (
          <>
            <h1 className="disp escolha-h">Qual campanha vai mestrar?</h1>
            <div className="escolha-lista">
              {doMestre.map((k) => {
                const n = db.lista.filter((c) => c.campanhaId === k.id).length;
                return (
                  <button key={k.id} type="button" className="escolha-camp" onClick={() => abrir(k, 'mestre')}>
                    <span className="escolha-ic sm" aria-hidden="true">🎭</span>
                    <span className="escolha-camp-txt">
                      <b className="ellipsis">{k.nome}</b>
                      <span className="muted small">{k.codigo ? 'Código ' + k.codigo : 'Enviando para a nuvem…'} · {n} ficha(s) suas</span>
                    </span>
                  </button>
                );
              })}
            </div>
            <form className="escolha-nova" onSubmit={criar}>
              <input className="field" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nome da nova campanha" aria-label="Nome da nova campanha" />
              <button type="submit" className="btn solid" disabled={!nome.trim()}>+ Criar</button>
            </form>
          </>
        )}

        {passo !== 'papel' && <button type="button" className="login-link" style={{ alignSelf: 'center' }} onClick={() => setPasso('papel')}>← Voltar</button>}
      </div>
      {cod && <EntrarCodigo nuvem={nuvem} fechar={() => setCod(false)} aoEntrar={() => escolher('jogador')} />}
    </div>
  );
}
