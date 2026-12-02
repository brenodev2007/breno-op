import { useEffect, useRef, useState } from 'react';
import { garantirCenas, novaCena, trocarCena } from './cenas.js';
import { MAPAS, aplicarPreset } from './mapas.js';
import { ATMOSFERAS, CLIMAS } from './clima.js';
import { AMBIENTES } from './Cena.jsx';

// Direção do mestre no modo cinema: revelar criaturas e trocar o cenário sem sair da cena.
// Só aparece quando o mouse se mexe; os jogadores não veem nada disto.
export default function PainelCinema({ tab, ocultos, editar, revelar, enquadrar }) {
  const [aba, setAba] = useState(null), [vivo, setVivo] = useState(true), raiz = useRef(null);
  useEffect(() => {
    let t = setTimeout(() => setVivo(false), 4000);
    const f = () => { setVivo(true); clearTimeout(t); t = setTimeout(() => setVivo(false), 2600); };
    window.addEventListener('pointermove', f); window.addEventListener('pointerdown', f);
    return () => { clearTimeout(t); window.removeEventListener('pointermove', f); window.removeEventListener('pointerdown', f); };
  }, []);
  // clicar no cenário fecha a lista
  useEffect(() => { if (!aba) return undefined; const f = (e) => { if (raiz.current && !raiz.current.contains(e.target)) setAba(null); }; window.addEventListener('pointerdown', f); return () => window.removeEventListener('pointerdown', f); }, [aba]);
  const troca = (k) => (e) => { e.currentTarget.blur(); setAba(aba === k ? null : k); };
  const cenas = aba === 'cenario' ? garantirCenas({ ...tab, cenas: tab.cenas ? [...tab.cenas] : [] }).cenas : [], ativa = tab.cenaAtiva || (cenas[0] || {}).id;
  return (
    <div ref={raiz} className={'tt-direcao' + (vivo || aba ? ' on' : '')}>
      {aba === 'criaturas' && (
        <section className="tt-direcao-caixa" aria-label="Criaturas escondidas">
          <b className="disp">Criaturas escondidas</b>
          {!ocultos.length && <p className="muted small">Nenhuma neste mapa. Para preparar, saia do cinema e abra Personagens → Inimigos ou NPCs, com “escondido” ligado.</p>}
          <ul>{ocultos.map((t) => <li key={t.id}><span className="g-bolinha" style={{ background: t.cor }} /><span className="ellipsis">{t.nome.replace(/ · escondido$/, '')}</span><button type="button" className="btn sm" onClick={() => enquadrar(t)} title="Leva a câmera até lá, sem revelar">Enquadrar</button><button type="button" className="btn sm solid" onClick={() => revelar([t])}>Revelar</button></li>)}</ul>
          {ocultos.length > 1 && <button type="button" className="btn solid" onClick={() => revelar(ocultos)}>Revelar todas</button>}
        </section>
      )}
      {aba === 'cenario' && (
        <section className="tt-direcao-caixa" aria-label="Mudar o cenário">
          <b className="disp">Mapas da campanha</b>
          <div className="tt-direcao-grade">{cenas.map((c) => <button key={c.id} type="button" className={'btn' + (c.id === ativa ? ' on' : '')} disabled={c.id === ativa} onClick={() => { setAba(null); editar((t) => { trocarCena(t, c.id); }); }}>{c.nome}</button>)}</div>
          <b className="disp">Abrir um modelo pronto</b>
          <div className="tt-direcao-grade">{Object.entries(MAPAS).filter(([, m]) => m.editavel).map(([k, m]) => <button key={k} type="button" className="btn" onClick={() => { setAba(null); editar((t) => { novaCena(t, m.nome); aplicarPreset(t, k); }); }}>{m.nome}</button>)}</div>
        </section>
      )}
      {aba === 'luz' && (
        <section className="tt-direcao-caixa" aria-label="Clima e luz">
          <b className="disp">Atmosfera</b>
          <div className="tt-direcao-grade">{Object.entries(ATMOSFERAS).map(([k, a]) => <button key={k} type="button" className="btn" onClick={() => editar((t) => { Object.assign(t, a.v); })}>{a.nome}</button>)}</div>
          <label className="lbl">Luz<select className="field" value={tab.ambiente || 'dia'} onChange={(e) => { const v = e.target.value; editar((t) => { t.ambiente = v; }); }}>{Object.entries(AMBIENTES).map(([k, a]) => <option key={k} value={k}>{a.nome}</option>)}</select></label>
          <label className="lbl">Clima<select className="field" value={tab.clima || 'limpo'} onChange={(e) => { const v = e.target.value; editar((t) => { t.clima = v; }); }}>{Object.entries(CLIMAS).map(([k, c]) => <option key={k} value={k}>{c.nome}</option>)}</select></label>
          <label className="lbl">Claridade · {Math.round((tab.brilho ?? 1) * 100)}%<input type="range" min="0.2" max="2.5" step="0.05" value={tab.brilho ?? 1} onChange={(e) => { const v = +e.target.value; editar((t) => { t.brilho = v; }); }} /></label>
        </section>
      )}
      <nav aria-label="Direção de cena">
        <button type="button" aria-expanded={aba === 'criaturas'} onClick={troca('criaturas')}>Revelar criaturas{ocultos.length ? <i>{ocultos.length}</i> : null}</button>
        <button type="button" aria-expanded={aba === 'cenario'} onClick={troca('cenario')}>Mudar o cenário</button>
        <button type="button" aria-expanded={aba === 'luz'} onClick={troca('luz')}>Clima e luz</button>
      </nav>
    </div>
  );
}
