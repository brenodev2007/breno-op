import { useEffect, useState } from 'react';
import { REGRAS } from '../regras.js';

const reduzMovimento = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

// Tela de rolagem: os dados giram mostrando números aleatórios e param no resultado.
export default function DiceOverlay({ roll, onClose }) {
  const [rolando, setRolando] = useState(true);
  const [faces, setFaces] = useState(() => roll.dados.map(() => 1));

  useEffect(() => {
    if (reduzMovimento()) { setRolando(false); return undefined; }
    setRolando(true);
    const t = setInterval(() => setFaces(roll.dados.map((d) => 1 + Math.floor(Math.random() * d.lados))), 70);
    const fim = setTimeout(() => { clearInterval(t); setRolando(false); }, REGRAS.duracaoAnimacaoMs);
    return () => { clearInterval(t); clearTimeout(fim); };
  }, [roll.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const esc = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);

  let veredito = null;
  if (!rolando) {
    if (roll.falhaCritica) veredito = ['Falha crítica', 'bad'];
    else if (roll.sucesso === true) veredito = ['Sucesso', 'good'];
    else if (roll.sucesso === false) veredito = ['Falha', 'bad'];
  }

  return (
    <div className="overlay" onClick={() => !rolando && onClose()} role="dialog" aria-modal="true" aria-label={'Rolagem: ' + roll.nome}>
      <div className="overlay-card" onClick={(e) => e.stopPropagation()}>
        <div className="cap muted" style={{ fontSize: 13 }}>{roll.nome}{roll.dt ? ` · DT ${roll.dt}` : ''}</div>
        <div className="dice-row">
          {roll.dados.map((d, i) => (
            <div key={i} className="dice-slot">
              <span className={`die xl d${d.lados}${rolando ? ' spinning' : ' landed'}${!rolando && d.anulado ? ' anulado' : ''}${d.pavor ? ' pavor' : ''}`}
                style={{ animationDelay: `${i * 60}ms` }}>
                {rolando ? faces[i] : d.valor}
              </span>
              <span className="cap muted" style={{ fontSize: 10 }}>{d.papel} · d{d.lados}</span>
            </div>
          ))}
        </div>
        <div aria-live="polite">
          {rolando ? <div className="muted">Rolando…</div> : (
            <div className="stack s result-in" style={{ alignItems: 'center' }}>
              <div className="total">{roll.total}</div>
              {veredito && <div className={'verdict ' + veredito[1]}>{veredito[0]}</div>}
              <div className="muted small">RA (resultado alto): {roll.ra}</div>
              {roll.dano != null && <div className="dano">Dano: {roll.dano}</div>}
            </div>
          )}
        </div>
        <button type="button" className="btn solid lg" disabled={rolando} onClick={onClose} autoFocus>Fechar</button>
      </div>
    </div>
  );
}
