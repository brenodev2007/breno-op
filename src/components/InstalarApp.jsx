import { useState } from 'react';
import { usePWA, instalar, ehIOS } from '../pwa.js';

const ehComputador = () => typeof window !== 'undefined' && !(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
const navegador = () => {
  const u = typeof navigator === 'undefined' ? '' : navigator.userAgent;
  if (/Edg\//.test(u)) return 'edge';
  if (/Firefox\//.test(u)) return 'firefox';
  if (/Chrome\//.test(u)) return 'chrome';
  if (/Safari\//.test(u)) return 'safari';
  return 'outro';
};

// Como instalar quando o navegador não oferece o botão direto
function Passos({ computador }) {
  const nav = navegador();
  if (!computador && ehIOS()) return <p className="small" style={{ margin: 0 }}>No iPhone ou iPad: abra no <b>Safari</b>, toque em <b>Compartilhar</b> e escolha <b>Adicionar à Tela de Início</b>.</p>;
  if (nav === 'firefox') return <p className="small" style={{ margin: 0 }}>O Firefox não instala apps no computador. Abra este site no <b>Chrome</b> ou no <b>Edge</b> para instalar.</p>;
  if (nav === 'safari') return <p className="small" style={{ margin: 0 }}>No Mac: no Safari, vá em <b>Arquivo → Adicionar ao Dock</b>.</p>;
  return <p className="small" style={{ margin: 0 }}>Clique no ícone de instalar na barra de endereço (à direita) ou no menu <b>⋮ → {nav === 'edge' ? 'Aplicativos → Instalar este site como aplicativo' : 'Transmitir, salvar e compartilhar → Instalar página como app'}</b>.</p>;
}

// modo "faixa": aviso na tela inicial (pode ser dispensado); modo "painel": seção completa nos Ajustes
export default function InstalarApp({ faixa = false, aoInstalar }) {
  const pwa = usePWA();
  const computador = ehComputador();
  const [fechado, setFechado] = useState(() => { try { return localStorage.getItem('rpgfichas:instalarFechado') === '1'; } catch { return false; } });
  const [ajuda, setAjuda] = useState(false);
  const clicar = async () => { if (pwa.podeInstalar) { if (await instalar() && aoInstalar) aoInstalar(); } else setAjuda(true); };

  if (faixa) {
    if (pwa.instalado || fechado || !computador || import.meta.env.DEV) return null;
    return (
      <section className="instalar-faixa" aria-label="Instalar no computador">
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 4h18v12H3zM8 20h8M12 16v4M12 7v6M9 10l3 3 3-3" /></svg>
        <div className="instalar-txt">
          <b>Instale o RPG Fichas no computador</b>
          <span className="muted small">Abre pelo ícone, numa janela própria, e funciona sem internet.</span>
          {ajuda && <Passos computador />}
        </div>
        <button type="button" className="btn solid" onClick={clicar}>Instalar no computador</button>
        <button type="button" className="x" aria-label="Não mostrar mais" title="Não mostrar mais" onClick={() => { try { localStorage.setItem('rpgfichas:instalarFechado', '1'); } catch { /* ok */ } setFechado(true); }}>✕</button>
      </section>
    );
  }

  return (
    <>
      {pwa.instalado ? (
        <p style={{ margin: 0 }}>O RPG Fichas está instalado neste aparelho e funciona sem internet.</p>
      ) : (
        <>
          <p style={{ margin: 0 }}>{computador ? 'Instale no computador para abrir pelo ícone (área de trabalho, menu Iniciar ou barra de tarefas), numa janela própria e sem internet.' : 'Instale no celular para abrir pelo ícone, em tela cheia, e jogar mesmo sem internet.'}</p>
          <button type="button" className="btn solid" style={{ alignSelf: 'flex-start' }} onClick={clicar}>{computador ? 'Instalar no computador' : 'Instalar no celular'}</button>
          {(ajuda || !pwa.podeInstalar) && <Passos computador={computador} />}
          {import.meta.env.DEV && <span className="muted small">No modo de desenvolvimento a instalação fica desativada: use npm run build e npm run preview.</span>}
        </>
      )}
      <p className="muted small" style={{ margin: 0 }}>Atualiza sozinho: quando sai uma versão nova, aparece o aviso para atualizar.</p>
    </>
  );
}
