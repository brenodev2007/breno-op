import { Component } from 'react';

// Um erro numa tela não pode apagar o site inteiro: mostra o que houve e como sair dali.
export default class Barreira extends Component {
  constructor(p) { super(p); this.state = { erro: null }; }
  static getDerivedStateFromError(erro) { return { erro }; }
  render() {
    const { erro } = this.state; if (!erro) return this.props.children;
    const msg = String((erro && erro.message) || erro), placa = this.props.mesa && /webgl|precision|getParameter|getContext|shader/i.test(msg);
    const versao = /dynamically imported module|Importing a module script|preload|Failed to fetch/i.test(msg);
    return (
      <div className="narrow"><div className="panel stack s" role="alert" style={{ maxWidth: 600 }}>
        <b className="disp">{placa ? 'O navegador não liberou o 3D' : versao ? 'Saiu uma versão nova do site' : 'Esta tela parou de funcionar'}</b>
        <p style={{ margin: 0 }}>{placa ? 'A mesa precisa da placa de vídeo (WebGL). No Brave, clique no leão ao lado do endereço e diminua a proteção para este site. Confira também se a aceleração de hardware está ligada no navegador.' : versao ? 'Recarregue para usar a versão nova.' : 'Seus dados estão salvos. Recarregue; se voltar a acontecer, mande esta mensagem para quem cuida do site:'}</p>
        {!versao && <code className="small" style={{ overflowWrap: 'anywhere' }}>{msg.slice(0, 300)}</code>}
        <div className="flex" style={{ gap: 8 }}><button type="button" className="btn solid" onClick={() => location.reload()}>Recarregar</button><button type="button" className="btn" onClick={() => { location.hash = '#inicio'; this.setState({ erro: null }); }}>Ir para o início</button></div>
      </div></div>
    );
  }
}
