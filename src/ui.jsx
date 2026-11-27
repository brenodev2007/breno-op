import { DADOS, PRONTOS, ATRS } from './data.js';
import { vazio, clone } from './store.js';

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

// Sem personagem aberto: atalho para criar ou usar uma ficha pronta
export function SemPersonagem({ salvar }) {
  const usar = (p) => salvar(Object.assign(vazio(), clone(p), { id: 'p' + Date.now().toString(36), estado: null, campanhaId: null }));
  return (
    <div className="stack">
      <div className="panel sem-pers">
        <div className="stack s" style={{ gap: 8 }}>
          <h1 className="disp" style={{ margin: 0, fontSize: 34 }}>Nenhum personagem aberto</h1>
          <p className="muted" style={{ margin: 0 }}>Crie o seu do zero ou comece agora com uma das fichas prontas abaixo. Dá para editar tudo depois.</p>
        </div>
        <a className="btn solid" href="#personagens">Criar ou escolher personagem</a>
      </div>
      {salvar && (
        <section>
          <span className="plate">Fichas prontas</span>
          <div className="prontos">
            {PRONTOS.map((p) => (
              <article key={p.nome} className="pronto panel">
                <span className="cap muted small">{p.perfil} · {p.vocacao}</span>
                <span className="disp pronto-nome">{p.nome}{p.sobrenome ? ' ' + p.sobrenome : ''}</span>
                {p.conceito && <p className="pronto-conceito">{p.conceito}</p>}
                <div className="pronto-atr">
                  {ATRS.map((a) => <span key={a}><span className="cap muted">{a}</span> d{p.atr[a]}</span>)}
                </div>
                <div className="pronto-rec"><span>PV <b>{p.pv}</b></span><span>PD <b>{p.pd}</b></span><span>Nível <b>{p.nivel}</b></span></div>
                <button type="button" className="btn solid" onClick={() => usar(p)}>Usar esta ficha</button>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
