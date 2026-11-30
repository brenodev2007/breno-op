import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';

// Janela modal genérica
export function Modal({ titulo, onClose, children, acoes, largura = 480, tom }) {
  const ref = useRef(null);
  const fecharRef = useRef(onClose);
  fecharRef.current = onClose;
  // roda só ao abrir: o foco não pula a cada renderização enquanto se digita
  useEffect(() => {
    const esc = (e) => { if (e.key === 'Escape') fecharRef.current?.(); };
    window.addEventListener('keydown', esc);
    const anterior = document.activeElement;
    const alvo = ref.current?.querySelector('[data-autofocus]') || ref.current?.querySelector('.modal-body input, .modal-body select, .modal-body textarea, .modal-body button') || ref.current?.querySelector('button');
    alvo?.focus();
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', esc); document.body.style.overflow = ''; anterior?.focus?.(); };
  }, []);
  return (
    <div className="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
      <div ref={ref} className={'modal' + (tom ? ' ' + tom : '')} role="dialog" aria-modal="true" aria-labelledby="modal-titulo" style={{ maxWidth: largura }}>
        <div className="modal-head">
          <h2 id="modal-titulo" className="disp">{titulo}</h2>
          {onClose && <button type="button" className="x" aria-label="Fechar" onClick={onClose}>✕</button>}
        </div>
        <div className="modal-body">{children}</div>
        {acoes && <div className="modal-foot">{acoes}</div>}
      </div>
    </div>
  );
}

// Confirmações e avisos em modal (substituem confirm/alert do navegador)
const Ctx = createContext(null);

export function DialogProvider({ children }) {
  const [d, setD] = useState(null);
  const api = useMemo(() => {
    const abrir = (o) => new Promise((res) => setD({ ...o, res }));
    return {
      confirmar: (o) => abrir({ tipo: 'confirm', ...o }),
      avisar: (o) => abrir({ tipo: 'alert', ...o })
    };
  }, []);
  useEffect(() => {
    let em = 0; const f = (e) => { if (Date.now() - em < 3000) return; em = Date.now(); api.avisar({ titulo: 'Algo deu errado', mensagem: e.detail }); };
    window.addEventListener('rpg-erro', f);
    return () => window.removeEventListener('rpg-erro', f);
  }, [api]);
  const fechar = (v) => { d.res(v); setD(null); };

  return (
    <Ctx.Provider value={api}>
      {children}
      {d && (
        <Modal titulo={d.titulo} onClose={() => fechar(false)} tom={d.perigo ? 'danger' : ''}
          acoes={d.tipo === 'confirm' ? (
            <>
              <button type="button" className="btn" onClick={() => fechar(false)}>{d.cancelar || 'Cancelar'}</button>
              <button type="button" data-autofocus className={'btn solid' + (d.perigo ? ' danger' : '')} onClick={() => fechar(true)}>{d.ok || 'Confirmar'}</button>
            </>
          ) : <button type="button" data-autofocus className="btn solid" onClick={() => fechar(true)}>{d.ok || 'Entendi'}</button>}>
          {typeof d.mensagem === 'string' ? <p style={{ margin: 0, lineHeight: 1.55 }}>{d.mensagem}</p> : d.mensagem}
        </Modal>
      )}
    </Ctx.Provider>
  );
}

export const useDialog = () => useContext(Ctx);
