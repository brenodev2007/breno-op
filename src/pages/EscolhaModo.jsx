import { Marca } from '../components/Logo.jsx';
// Depois do login: escolher entre mestrar ou jogar (dá para trocar a qualquer momento no topo)
export default function EscolhaModo({ nuvem, escolher }) {
  const nomeUser = (nuvem.user.user_metadata && nuvem.user.user_metadata.nome) || nuvem.user.email.split('@')[0];
  const ir = (m) => { escolher(m); location.hash = '#inicio'; };
  return (
    <div className="login escolha">
      <div className="escolha-caixa">
        <Marca>{`Olá, ${nomeUser}`}</Marca>
        <h1 className="disp escolha-h">Como você vai jogar hoje?</h1>
        <div className="escolha-papeis">
          <button type="button" className="escolha-papel" onClick={() => ir('jogador')}>
            <svg className="escolha-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" aria-hidden="true"><path d="M12 2l9 5v10l-9 5-9-5V7z" /><path d="M12 2v6l9-1M12 8L3 7M12 8l5 9H7zM12 22v-5" /></svg>
            <span className="disp">Jogador</span>
            <span className="muted small">Entrar na mesa com o código, cuidar da ficha e rolar dados.</span>
          </button>
          <button type="button" className="escolha-papel mestre" onClick={() => ir('mestre')}>
            <svg className="escolha-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 4h16v7a8 8 0 0 1-16 0z" /><path d="M8 9h2M14 9h2M9 14c1.5 1.3 4.5 1.3 6 0" /></svg>
            <span className="disp">Mestre</span>
            <span className="muted small">Criar campanhas, montar mapas, abrir sessões e convidar jogadores.</span>
          </button>
        </div>
        <p className="muted small" style={{ margin: 0, textAlign: 'center' }}>Dá para trocar a qualquer momento no topo do site.</p>
      </div>
    </div>
  );
}
