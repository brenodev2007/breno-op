import { useEffect, useRef, useState } from 'react';
import { rnd } from '../store.js';
import { somRolagem } from '../som.js';

const DADOS = [4, 6, 8, 10, 12, 20, 100];

// Bandeja de dados: monte o conjunto (ex.: 2d6 + 1d8), some um modificador e role.
// onRolar recebe { nome, total, dados }; com "secreta", o mestre pode rolar só para si.
export default function Bandeja({ onRolar, secreta }) {
  const [copo, setCopo] = useState([]);
  const [mod, setMod] = useState(0);
  const [oculta, setOculta] = useState(false);
  const [res, setRes] = useState(null); // { dados, total, nome, rolando }
  const timer = useRef([]);
  useEffect(() => () => timer.current.forEach(clearTimeout), []);
  const por = (d) => setCopo((c) => (c.length < 12 ? [...c, d] : c));
  const rolar = () => {
    if (!copo.length || (res && res.rolando)) return;
    const dados = copo.map((l) => ({ lados: l, valor: rnd(l) })), total = dados.reduce((s, d) => s + d.valor, 0) + mod;
    const grupos = DADOS.map((l) => [copo.filter((x) => x === l).length, l]).filter(([n]) => n).map(([n, l]) => n + 'd' + l).join(' + ');
    const nome = grupos + (mod ? (mod > 0 ? ' + ' : ' − ') + Math.abs(mod) : '');
    somRolagem(800, copo.length);
    const parado = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    setRes({ dados, total, nome, rolando: true });
    timer.current.push(setTimeout(() => { setRes({ dados, total, nome, rolando: false }); if (onRolar && !(secreta && oculta)) onRolar({ nome, total, dados }); }, parado ? 0 : 800));
  };
  return (
    <div className="bandeja">
      <div className="bj-dados" role="group" aria-label="Adicionar dado">{DADOS.map((d) => <button key={d} type="button" className="bj-dado" onClick={() => por(d)} aria-label={'Adicionar d' + d}><span className={'die lg d' + (d === 100 ? 10 : d)}>{d === 100 ? '%' : d}</span>d{d}</button>)}</div>
      <div className="bj-copo" aria-live="polite">
        {res ? <>
          <div className="bj-faces">{res.dados.map((d, i) => <span key={i} className={'die lg d' + (d.lados === 100 ? 10 : d.lados) + (res.rolando ? ' spinning' : ' landed')} style={{ animationDelay: i * 40 + 'ms' }}>{res.rolando ? '?' : d.valor}</span>)}</div>
          <span className="small muted">{res.nome}</span>{!res.rolando && <b className="disp bj-total">{res.total}</b>}
        </> : copo.length ? <div className="bj-faces">{copo.map((d, i) => <button key={i} type="button" className="bj-tirar" aria-label={'Tirar d' + d} title="Tirar" onClick={() => setCopo((c) => c.filter((_, j) => j !== i))}><span className={'die lg d' + (d === 100 ? 10 : d)}>{d === 100 ? '%' : d}</span></button>)}</div> : <span className="muted small">Toque nos dados para montar a rolagem.</span>}
      </div>
      <div className="bj-acoes">
        <label className="bj-mod">Mod.<button type="button" className="btn sm sq-sm" aria-label="Diminuir modificador" onClick={() => setMod(mod - 1)}>−</button><b>{mod > 0 ? '+' + mod : mod}</b><button type="button" className="btn sm sq-sm" aria-label="Aumentar modificador" onClick={() => setMod(mod + 1)}>+</button></label>
        <button type="button" className="btn sm" disabled={!copo.length && !res} onClick={() => { setCopo([]); setRes(null); setMod(0); }}>Limpar</button>
        <button type="button" className="btn solid" disabled={!copo.length || (res && res.rolando)} onClick={rolar}>{res && !res.rolando ? 'Rolar de novo' : 'Rolar'}</button>
      </div>
      {secreta && <label className="flex nowrap small" style={{ gap: 8 }}><input type="checkbox" className="chk" checked={oculta} onChange={(e) => setOculta(e.target.checked)} />Rolagem secreta (só você vê)</label>}
      {res && !res.rolando && <button type="button" className="btn sm" onClick={() => setRes(null)}>Mudar os dados</button>}
    </div>
  );
}
