import { useState } from 'react';
import { ATRS, PERICIAS_BASE } from '../data.js';
import { passo } from '../regras.js';
import { agora, uid } from '../store.js';
import { Modal } from './Modal.jsx';
import { Die } from '../ui.jsx';

const TIPOS = [
  ['pericia', 'Perícia +1 passo'],
  ['atributo', 'Atributo +1 passo'],
  ['habilidade', 'Nova habilidade'],
  ['relacao', 'Relação'],
  ['recursos', 'PV / PD máximos'],
  ['nivel', 'Subir de nível']
];

// Evolução entre missões. O resumo do playtest não traz a tabela de avanço:
// o app registra o que o mestre conceder (CONFERIR com o livro completo).
export default function Evolucao({ c, mudar, onClose }) {
  const [tipo, setTipo] = useState('pericia');
  const [missao, setMissao] = useState('');
  const [per, setPer] = useState(PERICIAS_BASE[0][0]);
  const [atr, setAtr] = useState(ATRS[0]);
  const [hab, setHab] = useState({ nome: '', texto: '' });
  const [rel, setRel] = useState({ i: c.relacoes.length ? 0 : -1, grau: 2, nome: '', sent: '' });
  const [rec, setRec] = useState({ pv: 0, pd: 0 });
  const [erro, setErro] = useState('');
  const [feito, setFeito] = useState('');

  const perAtual = c.pericias[per] || 4, atrAtual = c.atr[atr] || 6;
  const relAtual = rel.i >= 0 ? c.relacoes[rel.i] : null;

  const descrever = () => {
    if (tipo === 'pericia') return perAtual >= 12 ? null : `${per}: d${perAtual} → d${passo(perAtual, 1)}`;
    if (tipo === 'atributo') return atrAtual >= 12 ? null : `${atr}: d${atrAtual} → d${passo(atrAtual, 1)}`;
    if (tipo === 'habilidade') return hab.nome.trim() ? `Nova habilidade: ${hab.nome.trim()}` : null;
    if (tipo === 'relacao') {
      if (relAtual) return rel.grau === (relAtual.grau || 1) ? null : `Relação com ${relAtual.nome}: grau ${relAtual.grau || 1} → ${rel.grau}`;
      return rel.nome.trim() ? `Nova relação: ${rel.nome.trim()} (grau ${rel.grau})` : null;
    }
    if (tipo === 'recursos') return rec.pv || rec.pd ? [rec.pv ? `PV máx. ${c.pv} → ${c.pv + rec.pv}` : '', rec.pd ? `PD máx. ${c.pd} → ${c.pd + rec.pd}` : ''].filter(Boolean).join(' · ') : null;
    return `Nível ${c.nivel} → ${(+c.nivel || 1) + 1}`;
  };

  const aplicar = () => {
    const texto = descrever();
    if (!texto) { setErro('Nada para aplicar: confira os campos (talvez já esteja no máximo, d12).'); return; }
    const reg = { id: uid('e'), quando: agora(), tipo, texto, missao: missao.trim() };
    const t = tipo, h = { ...hab }, r = { ...rel }, rc = { ...rec };
    mudar((p, s) => {
      if (t === 'pericia') p.pericias[per] = passo(p.pericias[per] || 4, 1);
      if (t === 'atributo') p.atr[atr] = passo(p.atr[atr] || 6, 1);
      if (t === 'habilidade') p.habilidades.push({ nome: h.nome.trim(), texto: h.texto.trim() });
      if (t === 'relacao') {
        if (r.i >= 0) p.relacoes[r.i].grau = r.grau;
        else p.relacoes.push({ nome: r.nome.trim(), grau: r.grau, sent: r.sent.trim(), txt: '' });
      }
      if (t === 'recursos') { p.pv = (+p.pv || 0) + rc.pv; p.pd = (+p.pd || 0) + rc.pd; s.pv += rc.pv; s.pd += rc.pd; }
      if (t === 'nivel') p.nivel = (+p.nivel || 1) + 1;
      p.evolucoes = [reg, ...(p.evolucoes || [])];
    });
    setErro(''); setFeito(texto); setHab({ nome: '', texto: '' }); setRec({ pv: 0, pd: 0 });
  };

  const num = (k) => (ev) => setRec({ ...rec, [k]: Math.max(0, Math.min(20, parseInt(ev.target.value, 10) || 0)) });

  return (
    <Modal titulo={`Evolução de ${c.nome}`} onClose={onClose} largura={620}
      acoes={<><button type="button" className="btn" onClick={onClose}>Fechar</button><button type="button" className="btn solid" onClick={aplicar}>Aplicar evolução</button></>}>
      <div className="stack s" style={{ gap: 16 }}>
        <p className="muted small" style={{ margin: 0 }}>Registre o que o mestre conceder ao fim da missão. O resumo do playtest não traz a tabela de avanço (CONFERIR no livro).</p>
        <label className="lbl">Missão / motivo (opcional)<input className="field" value={missao} onChange={(ev) => setMissao(ev.target.value)} placeholder="Ex.: Missão 2 — O farol" /></label>
        <div className="chips-scroll" style={{ marginBottom: 0 }}>
          {TIPOS.map(([k, l]) => <button key={k} type="button" className={'btn sm' + (tipo === k ? ' solid' : '')} onClick={() => { setTipo(k); setErro(''); setFeito(''); }}>{l}</button>)}
        </div>

        {tipo === 'pericia' && (
          <div className="flex nowrap">
            <select className="field" value={per} onChange={(ev) => setPer(ev.target.value)} aria-label="Perícia">
              {PERICIAS_BASE.map(([n]) => <option key={n}>{n}</option>)}
            </select>
            <Die d={perAtual} lg /><span>→</span><Die d={passo(perAtual, 1)} lg />
          </div>
        )}
        {tipo === 'atributo' && (
          <div className="flex nowrap">
            <select className="field" value={atr} onChange={(ev) => setAtr(ev.target.value)} aria-label="Atributo">
              {ATRS.map((a) => <option key={a}>{a}</option>)}
            </select>
            <Die d={atrAtual} lg /><span>→</span><Die d={passo(atrAtual, 1)} lg />
          </div>
        )}
        {tipo === 'habilidade' && (
          <div className="stack s">
            <input className="field" placeholder="Nome da habilidade" value={hab.nome} onChange={(ev) => setHab({ ...hab, nome: ev.target.value })} />
            <textarea className="field" rows="3" placeholder="O que ela faz" value={hab.texto} onChange={(ev) => setHab({ ...hab, texto: ev.target.value })} />
          </div>
        )}
        {tipo === 'relacao' && (
          <div className="stack s">
            <select className="field" value={rel.i} onChange={(ev) => { const i = +ev.target.value; setRel({ ...rel, i, grau: i >= 0 ? Math.min(3, (c.relacoes[i].grau || 1) + 1) : 1 }); }} aria-label="Relação">
              {c.relacoes.map((r, i) => <option key={i} value={i}>{r.nome} (grau {r.grau || 1})</option>)}
              <option value={-1}>+ Nova relação</option>
            </select>
            {rel.i < 0 && <div className="grid2 keep">
              <input className="field" placeholder="Nome" value={rel.nome} onChange={(ev) => setRel({ ...rel, nome: ev.target.value })} />
              <input className="field" placeholder="Sentimento" value={rel.sent} onChange={(ev) => setRel({ ...rel, sent: ev.target.value })} />
            </div>}
            <div className="seg" role="radiogroup" aria-label="Grau">
              {[1, 2, 3].map((g) => <button key={g} type="button" role="radio" aria-checked={rel.grau === g} className={rel.grau === g ? 'on' : ''} onClick={() => setRel({ ...rel, grau: g })}>Grau {g}</button>)}
            </div>
          </div>
        )}
        {tipo === 'recursos' && (
          <div className="grid2 keep">
            <label className="lbl">+ PV máximos<input className="field" type="number" min="0" max="20" inputMode="numeric" value={rec.pv} onChange={num('pv')} /></label>
            <label className="lbl">+ PD máximos<input className="field" type="number" min="0" max="20" inputMode="numeric" value={rec.pd} onChange={num('pd')} /></label>
          </div>
        )}
        {tipo === 'nivel' && <p style={{ margin: 0 }}>Nível {c.nivel} → <b>{(+c.nivel || 1) + 1}</b></p>}

        {erro && <p className="err" style={{ margin: 0 }}>{erro}</p>}
        {feito && <div className="note-box good">Aplicado: {feito}</div>}

        <div className="stack s">
          <span className="cap small">Histórico de evolução</span>
          {(c.evolucoes || []).length === 0 && <span className="muted small">Nada registrado ainda.</span>}
          {(c.evolucoes || []).map((ev) => (
            <div key={ev.id} className="evo-row">
              <span>{ev.texto}</span>
              <span className="muted small">{ev.missao ? ev.missao + ' · ' : ''}{ev.quando}</span>
            </div>
          ))}
        </div>
      </div>
    </Modal>
  );
}
