import { useDialog } from './Modal.jsx';

const TXT = {
  sincronizando: 'Sincronizando…', ok: 'Tudo salvo na nuvem', erro: 'Erro ao sincronizar',
  offline: 'Sem internet — envia quando voltar', deslogado: 'Desconectado'
};

// Painel de conta nos Ajustes: estado da sincronização, sair, ou ir para o login
export default function Conta({ nuvem, db, config }) {
  const dialog = useDialog();
  if (!nuvem.disponivel) {
    return <p className="muted" style={{ margin: 0 }}>Nuvem não configurada neste build (faltam VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY).</p>;
  }
  if (!nuvem.user) {
    return (
      <>
        <p style={{ margin: 0 }}>Você está usando <b>sem conta</b>: as fichas ficam só neste aparelho.</p>
        <p className="muted small" style={{ margin: 0 }}>Com uma conta, tudo vai para a nuvem, você usa em qualquer aparelho e pode jogar em campanhas com amigos (como jogador ou mestre). Ao entrar, o que já está aqui é enviado para a sua conta.</p>
        <button type="button" className="btn solid" style={{ alignSelf: 'flex-start' }} onClick={() => config({ semConta: false })}>Entrar ou criar conta</button>
      </>
    );
  }
  const nome = (nuvem.user.user_metadata && nuvem.user.user_metadata.nome) || nuvem.user.email;
  const mestre = db.campanhas.filter((k) => k.papel === 'mestre').length;
  const jogador = db.campanhas.filter((k) => k.papel === 'jogador').length;
  const sair = async () => {
    if (!(await dialog.confirmar({ titulo: 'Sair da conta', ok: 'Sair', mensagem: 'Tudo já está salvo na nuvem. Os dados serão removidos deste aparelho e voltam quando você entrar de novo.' }))) return;
    await nuvem.sair();
  };
  return (
    <>
      <div className="flex nowrap" style={{ gap: 12 }}>
        <span className="conta-av disp">{nome.charAt(0).toUpperCase()}</span>
        <div style={{ minWidth: 0 }}>
          <div><b>{nome}</b></div>
          <div className="muted small ellipsis">{nuvem.user.email}</div>
        </div>
      </div>
      <div className={'nuvem-status ' + nuvem.status} role="status">
        <span className="nuvem-dot" />{TXT[nuvem.status] || nuvem.status}
        {nuvem.ultima && nuvem.status === 'ok' && <span className="muted small">· {new Date(nuvem.ultima).toLocaleTimeString('pt-BR')}</span>}
      </div>
      {nuvem.erro && nuvem.status === 'erro' && <p className="err small">{nuvem.erro}</p>}
      <p className="muted small" style={{ margin: 0 }}>{db.lista.length} personagem(ns) · mestre em {mestre} campanha(s) · jogador em {jogador}. Fichas, campanhas, galeria e imagens são enviadas automaticamente.</p>
      <div className="flex">
        <button type="button" className="btn" onClick={nuvem.sincronizar}>⟳ Sincronizar agora</button>
        <button type="button" className="btn" onClick={sair}>Sair da conta</button>
      </div>
    </>
  );
}
