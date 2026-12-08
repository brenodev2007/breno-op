import { useEffect, useRef, useState } from 'react';
import { garantirCenas, novaCena, trocarCena } from './cenas.js';
import { MAPAS, aplicarPreset } from './mapas.js';
import { ATMOSFERAS, CLIMAS } from './clima.js';
import { AMBIENTES } from './Cena.jsx';
import { CINE } from './cinema.js';

// efeitos de horror (os mesmos da aba Sessão → Horror)
export const EFEITOS_HORROR = [['piscar', 'Luz piscando', 'As luzes falham por alguns segundos'], ['tremor', 'Tremor', 'A câmera treme e a terra ronca'], ['vulto', 'Vulto', 'Algo passa na frente da tela'], ['sussurro', 'Sussurros', 'A visão escurece e vozes cochicham']];
// movimentos de câmera prontos: o mestre aperta e a câmera faz sozinha (os jogadores veem igual)
const TAKES = [['giro', 1, 'Giro lento ↺', 'Rodeia o ponto que a câmera olha'], ['giro', -1, 'Giro lento ↻', 'Rodeia para o outro lado'], ['aproximar', 0, 'Aproximar', 'Travelling devagar até perto'], ['afastar', 0, 'Afastar', 'Abre o plano devagar'], ['grua', 0, 'Grua: subir', 'A câmera sobe olhando para baixo'], ['descer', 0, 'Grua: descer', 'Desce até a altura dos olhos'], ['baixa', 0, 'Câmera baixa', 'Rente ao chão, olhando para cima']];
const take = (tipo, valor) => window.dispatchEvent(new CustomEvent('rpg:take', { detail: { tipo, valor } }));

// Direção do mestre no modo cinema: revelar criaturas e trocar o cenário sem sair da cena.
// Só aparece quando o mouse se mexe; os jogadores não veem nada disto.
export default function PainelCinema({ tab, ocultos, editar, revelar, enquadrar, horror = {}, assustar }) {
  const [aba, setAba] = useState(null), [vivo, setVivo] = useState(true), [tombo, setTombo] = useState(() => Math.round((CINE.tomboAlvo * 180) / Math.PI)), raiz = useRef(null);
  const tombar = (g) => { setTombo(g); take('tombar', (g * Math.PI) / 180); };
  // atalhos: segurar Z tomba para a esquerda, X para a direita; Z e X juntos endireitam
  useEffect(() => {
    const tec = new Set(); let raf = 0, g = (CINE.tomboAlvo * 180) / Math.PI, ult = performance.now();
    const digitando = () => { const a = document.activeElement; return a && (a.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.type !== 'range'); };
    const passo = (t) => { const dt = Math.min(0.1, (t - ult) / 1000); ult = t; if (tec.has('z') && tec.has('x')) g += (0 - g) * Math.min(1, dt * 6); else g = Math.max(-30, Math.min(30, g + (tec.has('x') ? 1 : 0) * 26 * dt - (tec.has('z') ? 1 : 0) * 26 * dt)); const v = Math.abs(g) < 0.3 && tec.has('z') && tec.has('x') ? 0 : g; setTombo(Math.round(v)); take('tombar', (v * Math.PI) / 180); raf = tec.size ? requestAnimationFrame(passo) : 0; };
    const baixa = (e) => { const k = e.key.toLowerCase(); if ((k !== 'z' && k !== 'x') || e.ctrlKey || e.metaKey || e.altKey || digitando()) return; e.preventDefault(); if (tec.has(k)) return; tec.add(k); g = (CINE.tomboAlvo * 180) / Math.PI; if (!raf) { ult = performance.now(); raf = requestAnimationFrame(passo); } };
    const solta = (e) => { tec.delete(e.key.toLowerCase()); };
    const limpa = () => tec.clear();
    window.addEventListener('keydown', baixa); window.addEventListener('keyup', solta); window.addEventListener('blur', limpa);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('keydown', baixa); window.removeEventListener('keyup', solta); window.removeEventListener('blur', limpa); };
  }, []);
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
      {aba === 'camera' && (
        <section className="tt-direcao-caixa" aria-label="Movimentos de câmera">
          <b className="disp">Movimentos de câmera</b>
          <div className="tt-direcao-grade">{TAKES.map(([k, v, n, d]) => <button key={k + v} type="button" className="btn" title={d} onClick={() => take(k, v)}>{n}</button>)}</div>
          <button type="button" className="btn" onClick={() => take('parar')}>Parar o movimento</button>
          <label className="lbl">Tombar a câmera · {tombo > 0 ? tombo + '° à direita' : tombo < 0 ? -tombo + '° à esquerda' : 'reta'}<input type="range" min="-30" max="30" step="1" value={tombo} onChange={(e) => tombar(+e.target.value)} /></label>
          {tombo !== 0 && <button type="button" className="btn" onClick={() => tombar(0)}>Endireitar</button>}
          <p className="muted small">Atalhos: segure <kbd>Z</kbd> para tombar à esquerda e <kbd>X</kbd> à direita; <kbd>Z</kbd>+<kbd>X</kbd> juntos endireitam. Q/E e o mouse giram; a roda aproxima. Parar freia aos poucos.</p>
        </section>
      )}
      {aba === 'terror' && assustar && (
        <section className="tt-direcao-caixa" aria-label="Efeitos de terror">
          <b className="disp">Efeitos de terror</b>
          <p className="muted small">Todos na mesa veem o efeito na hora.</p>
          <div className="tt-direcao-grade">{EFEITOS_HORROR.map(([k, n, d]) => <button key={k} type="button" className={'btn' + (horror[k] ? ' on' : '')} title={d} onClick={() => assustar(k)}>{n}</button>)}</div>
          <button type="button" className={'btn' + (horror.blackout ? ' on' : '')} aria-pressed={!!horror.blackout} onClick={() => assustar('blackout', { ligado: !horror.blackout })}>{horror.blackout ? 'Acender as luzes' : 'Blackout'}</button>
        </section>
      )}
      <nav aria-label="Direção de cena">
        <button type="button" aria-expanded={aba === 'criaturas'} onClick={troca('criaturas')}>Revelar criaturas{ocultos.length ? <i>{ocultos.length}</i> : null}</button>
        <button type="button" aria-expanded={aba === 'cenario'} onClick={troca('cenario')}>Mudar o cenário</button>
        <button type="button" aria-expanded={aba === 'luz'} onClick={troca('luz')}>Clima e luz</button>
        <button type="button" aria-expanded={aba === 'camera'} onClick={troca('camera')}>Câmera{tombo ? <i>{Math.abs(tombo)}°</i> : null}</button>
        {assustar && <button type="button" aria-expanded={aba === 'terror'} onClick={troca('terror')}>Terror</button>}
      </nav>
    </div>
  );
}
