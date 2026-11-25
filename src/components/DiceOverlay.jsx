import { useEffect, useState } from 'react';
import { REGRAS } from '../regras.js';
import { somRolagem, somResultado } from '../som.js';

const reduzMovimento = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

// Tela de rolagem: os dados giram e param no resultado, depois mostra o veredito.
export default function DiceOverlay({ roll, onClose }) {
  const [rolando, setRolando] = useState(true);
  const [faces, setFaces] = useState(() => roll.dados.map(() => 1));

  const tipoSom = roll.falhaCritica ? 'falhaCritica' : roll.sucessoCritico ? 'crit' : roll.sucesso === true ? 'good' : roll.sucesso === false ? 'bad' : null;
  useEffect(() => {
    if (reduzMovimento()) { setRolando(false); if (tipoSom) somResultado(tipoSom); return undefined; }
    setRolando(true);
    somRolagem(REGRAS.duracaoAnimacaoMs, roll.dados.length);
    const t = setInterval(() => setFaces(roll.dados.map((d) => 1 + Math.floor(Math.random() * d.lados))), 70);
    const fim = setTimeout(() => { clearInterval(t); setRolando(false); if (tipoSom) somResultado(tipoSom); }, REGRAS.duracaoAnimacaoMs);
    return () => { clearInterval(t); clearTimeout(fim); };
  }, [roll.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const esc = (e) => { if (e.key === 'Escape' && !rolando) onClose(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose, rolando]);

  let veredito = null;
  if (roll.falhaCritica) veredito = ['Falha crítica', 'bad'];
  else if (roll.sucessoCritico) veredito = ['Sucesso crítico', 'crit'];
  else if (roll.sucesso === true) veredito = ['Sucesso', 'good'];
  else if (roll.sucesso === false) veredito = ['Falha', 'bad'];

  return (
    <div className="overlay" onClick={() => !rolando && onClose()} role="dialog" aria-modal="true" aria-label={'Rolagem: ' + roll.nome}>
      <div className={'overlay-card' + (!rolando && veredito ? ' v-' + veredito[1] : '')} onClick={(e) => e.stopPropagation()}>
        <div className="cap muted" style={{ fontSize: 13 }}>{roll.nome}{roll.dt ? ` · DT ${roll.dt}` : ''}</div>
        <div className="dice-row">
          {roll.dados.map((d, i) => (
            <div key={i} className="dice-slot">
              <span className={`die xl d${d.lados}${rolando ? ' spinning' : ' landed'}${!rolando && d.anulado ? ' anulado' : ''}${!rolando && d.fora ? ' fora' : ''}${d.pavor ? ' pavor' : ''}`}
                style={{ animationDelay: `${i * 60}ms` }}>
                {rolando ? faces[i] : d.valor}
              </span>
              <span className="cap muted" style={{ fontSize: 10 }}>{d.papel} · d{d.lados}</span>
              {!rolando && d.anulado && <span className="tag-mini">anulado</span>}
              {!rolando && d.fora && <span className="tag-mini">não soma</span>}
            </div>
          ))}
        </div>
        <div aria-live="polite" style={{ width: '100%' }}>
          {rolando ? <div className="muted">Rolando…</div> : (
            <div className="stack s result-in" style={{ alignItems: 'center' }}>
              <div className="total">{roll.total}</div>
              {veredito && <div className={'verdict ' + veredito[1]}>{veredito[0]}</div>}
              <div className="muted small">RA {roll.ra} · RB {roll.rb}</div>
              {roll.ajustes?.length > 0 && <div className="muted small">Passos: {roll.ajustes.map((f) => `${f.nome} ${f.passos > 0 ? '+' : ''}${f.passos}`).join(' · ')}</div>}
              {roll.dano != null && <div className="dano">Dano: {roll.dano}{roll.sucessoCritico ? ' (duas maiores + arma)' : ''}</div>}
              {roll.consequencia && <div className="note-box bad"><b>Consequência (1d8 = {roll.consequencia.v}):</b> {roll.consequencia.texto}</div>}
              {roll.tabela && <div className={'note-box ' + (roll.tabela.ruim ? 'bad' : '')}><b>{roll.tabela.titulo} = {roll.tabela.v}:</b> {roll.tabela.texto}</div>}
              {roll.resultado && <div className="note-box">{roll.resultado}</div>}
              {roll.pavorAcabou && <div className="note-box good">O pavor tirou 1: o efeito de pavor acabou.</div>}
            </div>
          )}
        </div>
        <button type="button" className="btn solid lg" disabled={rolando} onClick={onClose} autoFocus>Continuar</button>
      </div>
    </div>
  );
}
