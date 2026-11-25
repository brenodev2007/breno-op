import { DADOS } from './data.js';

export const Die = ({ d, lg, children }) => <span className={`die d${d}${lg ? ' lg' : ''}`}>{children ?? d}</span>;

export function DicePicker({ value, onPick, small, label }) {
  return (
    <div className="flex nowrap" style={{ gap: small ? 4 : 10 }} role="group" aria-label={label}>
      {DADOS.map((d) => (
        <button key={d} type="button" aria-pressed={d === value} onClick={() => onPick(d)}
          className={`pick d${d}${small ? ' sm' : ''}${d === value ? ' on' : ''}`}>d{d}</button>
      ))}
    </div>
  );
}

export function Stepper({ onMinus, onPlus, label }) {
  return (
    <span className="flex nowrap" style={{ gap: 6 }}>
      <button type="button" className="btn sm" aria-label={`Diminuir ${label}`} onClick={onMinus}>−</button>
      <button type="button" className="btn sm" aria-label={`Aumentar ${label}`} onClick={onPlus}>+</button>
    </span>
  );
}

export const IconDel = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
    <path d="M3 6h18" /><path d="M8 6V4h8v2" /><path d="M19 6l-1 14H6L5 6" />
  </svg>
);

// Foto redonda do personagem (ou inicial do nome)
export const Avatar = ({ c, size = 56 }) => (
  <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.45 }}>
    {c.retrato ? <img src={c.retrato} alt="" /> : <span className="disp">{(c.nome || '?')[0]}</span>}
  </span>
);

export function SemPersonagem() {
  return (
    <div className="panel stack s" style={{ maxWidth: 560 }}>
      <h1 className="disp" style={{ margin: 0, fontSize: 36 }}>Nenhum personagem</h1>
      <p className="muted" style={{ margin: 0 }}>Crie um personagem ou escolha um pronto para começar.</p>
      <a className="btn solid" href="#personagens" style={{ alignSelf: 'flex-start' }}>Ir para Personagens</a>
    </div>
  );
}
