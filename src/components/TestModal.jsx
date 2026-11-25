import { useState } from 'react';
import { Modal } from './Modal.jsx';
import { REGRAS, passo, pavorMenos } from '../regras.js';
import { Die } from '../ui.jsx';

const BONUS = [6, 8, 12];

/**
 * Prepara um teste antes de rolar.
 * cfg: { titulo, base, extrasFixos, dt, dtFixo, distancia, modDano, info, ajuste: { passos, fontes } }
 */
export default function TestModal({ cfg, e, onRolar, onClose }) {
  const [dt, setDt] = useState(cfg.dtFixo ?? cfg.dt ?? REGRAS.dtPadrao);
  const [longo, setLongo] = useState(false);
  const auto = cfg.ajuste || { passos: 0, fontes: [] };
  const [passos, setPassos] = useState(auto.passos);
  const [extras, setExtras] = useState(() => (cfg.extrasFixos || []).map((x) => ({ ...x, fixo: true }))
    .concat(cfg.distancia && e.mira ? [{ lados: 6, papel: 'Mirar', mira: true }] : []));
  const [usarRel, setUsarRel] = useState(!!e.bonusRel);
  const [pavorModo, setPavorModo] = useState('normal');

  const todosExtras = extras.concat(usarRel && e.bonusRel ? [{ lados: e.bonusRel.lados, papel: 'Relação: ' + e.bonusRel.nome, rel: true }] : []);
  const pavorRola = e.pavor && pavorModo !== '5pd' ? 1 : 0;
  const pavorBonus = e.pavor && pavorModo === '5pd' ? 1 : 0;
  const rolados = cfg.base.length + todosExtras.length + pavorRola + pavorBonus;
  const cheio = rolados >= REGRAS.maxDadosRolados;
  const pericia = cfg.base.find((d) => d.passo);

  const rolar = () => onRolar({
    dt: dt ? dt + (longo ? REGRAS.alcanceLongo : 0) : 0,
    passos,
    extras: todosExtras.map(({ lados, papel }) => ({ lados, papel })),
    pavorModo,
    usouRel: todosExtras.some((x) => x.rel),
    usouMira: todosExtras.some((x) => x.mira)
  });

  return (
    <Modal titulo={cfg.titulo} onClose={onClose} largura={540}
      acoes={<><button type="button" className="btn" onClick={onClose}>Cancelar</button><button type="button" data-autofocus className="btn solid lg" onClick={rolar}>🎲 Rolar</button></>}>
      <div className="stack s" style={{ gap: 18 }}>
        {cfg.info && <p className="muted small" style={{ margin: 0 }}>{cfg.info}</p>}

        <div className="prep-dice">
          {cfg.base.map((d, i) => <span key={i} className="prep-die"><Die d={d.passo ? passo(d.lados, passos) : d.lados} lg /><span className="cap">{d.papel}</span></span>)}
          {todosExtras.map((d, i) => <span key={'x' + i} className="prep-die bonus"><Die d={d.lados} lg /><span className="cap">{d.papel}</span></span>)}
          {e.pavor > 0 && <span className={'prep-die ' + (pavorModo === '5pd' ? 'bonus' : 'pavor')}>
            <Die d={pavorModo === '1pd' ? pavorMenos(e.pavor) || 4 : e.pavor} lg />
            <span className="cap">{pavorModo === '5pd' ? 'Pavor (bônus)' : pavorModo === '1pd' && pavorMenos(e.pavor) === 0 ? 'Pavor some' : 'Pavor'}</span></span>}
        </div>
        <p className="muted small" style={{ margin: 0 }}>{rolados} de {REGRAS.maxDadosRolados} dados rolados · somam os {REGRAS.maxDadosSomados} maiores{e.pavor ? ' (o pavor anula, não soma)' : ''}</p>

        <div className="grid2 keep">
          <label className="lbl">Dificuldade (DT)
            <select className="field" value={dt} disabled={cfg.dtFixo != null} onChange={(ev) => setDt(+ev.target.value)}>
              {(cfg.dtFixo != null ? [cfg.dtFixo] : REGRAS.dts).map((d) => <option key={d} value={d}>{d ? 'DT ' + d : 'Sem DT (teste oposto)'}</option>)}
            </select>
          </label>
          {pericia && (
            <div className="lbl">Passos na perícia
              <div className="flex nowrap">
                <button type="button" className="btn sq" aria-label="Menos um passo" onClick={() => setPassos((p) => Math.max(-4, p - 1))}>−</button>
                <span className="big">{passos > 0 ? '+' + passos : passos}</span>
                <button type="button" className="btn sq" aria-label="Mais um passo" onClick={() => setPassos((p) => Math.min(4, p + 1))}>+</button>
              </div>
            </div>
          )}
        </div>
        {auto.fontes.length > 0 && (
          <div className="note-box small">Passos automáticos: {auto.fontes.map((f) => `${f.nome} (${f.passos > 0 ? '+' : ''}${f.passos})`).join(', ')}. Ajuste acima se o mestre decidir diferente.</div>
        )}
        {cfg.distancia && (
          <label className="flex nowrap small" style={{ gap: 8 }}><input type="checkbox" className="chk" checked={longo} onChange={(ev) => setLongo(ev.target.checked)} />Alcance longo (DT +{REGRAS.alcanceLongo})</label>
        )}

        <div className="stack s" style={{ gap: 8 }}>
          <span className="cap small">Dados bônus</span>
          <div className="flex" style={{ gap: 6 }}>
            {BONUS.map((l) => <button key={l} type="button" className="btn sm" disabled={cheio} onClick={() => setExtras((x) => [...x, { lados: l, papel: 'Bônus' }])}>+1d{l}</button>)}
            {extras.filter((x) => !x.fixo).length > 0 && <button type="button" className="btn sm" onClick={() => setExtras((x) => x.filter((y) => y.fixo))}>Limpar</button>}
          </div>
          {e.bonusRel && (
            <label className="flex nowrap small" style={{ gap: 8 }}><input type="checkbox" className="chk" checked={usarRel} onChange={(ev) => setUsarRel(ev.target.checked)} />
              Usar bônus da relação com {e.bonusRel.nome} (+1d{e.bonusRel.lados})</label>
          )}
          <span className="muted small">Ex.: Mirar +1d6, Defender-se +1d6, ajuda de aliado, relação (+1d6/1d8/1d12).</span>
        </div>

        {e.pavor > 0 && (
          <div className="stack s" style={{ gap: 8 }}>
            <span className="cap small">Dado de pavor (d{e.pavor})</span>
            <div className="seg" role="radiogroup" aria-label="Dado de pavor">
              {[['normal', 'Rolar normal'], ['1pd', 'Gastar 1 PD: −1 passo'], ['5pd', 'Gastar 5 PD: vira bônus']].map(([k, l]) => (
                <button key={k} type="button" role="radio" aria-checked={pavorModo === k} className={pavorModo === k ? 'on' : ''}
                  disabled={(k === '1pd' && e.pd < 1) || (k === '5pd' && e.pd < 5)} onClick={() => setPavorModo(k)}>{l}</button>
              ))}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
