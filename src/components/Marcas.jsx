import { useState } from 'react';
import { ATRS } from '../data.js';
import { novaMarca } from '../store.js';
import { useDialog } from './Modal.jsx';

const ALVOS = [['', 'Sem efeito nos dados'], ...ATRS.map((a) => [a, 'Testes de ' + a]), ['Todos', 'Todos os testes']];
const VAZIA = { tipo: 'lesao', nome: '', efeito: '', atr: '', passos: 0 };

// Lesões e traumas permanentes do personagem (ficam entre sessões até serem curados)
export default function Marcas({ c, mudar }) {
  const dialog = useDialog();
  const [form, setForm] = useState(null); // null = fechado · {…} = novo/editando
  const [verCuradas, setVerCuradas] = useState(false);
  const marcas = c.marcas || [];
  const ativas = marcas.filter((m) => !m.curada), curadas = marcas.filter((m) => m.curada);

  const salvar = (ev) => {
    ev.preventDefault();
    if (!form.nome.trim()) return;
    const f = { ...form, nome: form.nome.trim(), passos: +form.passos || 0 };
    mudar((p) => {
      if (f.id) p.marcas = p.marcas.map((m) => (m.id === f.id ? { ...m, ...f } : m));
      else p.marcas.push(novaMarca(f));
    });
    setForm(null);
  };
  const curar = (m) => mudar((p) => { const x = p.marcas.find((y) => y.id === m.id); x.curada = !x.curada; x.curadaEm = x.curada ? new Date().toLocaleDateString('pt-BR') : null; });
  const apagar = async (m) => {
    if (!(await dialog.confirmar({ titulo: 'Apagar registro', mensagem: `"${m.nome}" será apagado do histórico. Para manter o histórico, use "Curar".`, ok: 'Apagar', perigo: true }))) return;
    mudar((p) => { p.marcas = p.marcas.filter((x) => x.id !== m.id); });
  };

  const Item = ({ m }) => (
    <div className={'marca fade ' + m.tipo + (m.curada ? ' curada' : '')}>
      <div className="marca-topo">
        <span className={'tipo-tag ' + m.tipo}>{m.tipo === 'trauma' ? 'Trauma' : 'Lesão'}</span>
        <b className="marca-titulo">{m.nome}</b>
      </div>
      {m.efeito && <p className="marca-efeito">{m.efeito}</p>}
      {m.atr && m.passos ? <span className="marca-pena">{m.passos} passo{Math.abs(m.passos) > 1 ? 's' : ''} em {m.atr === 'Todos' ? 'todos os testes' : 'testes de ' + m.atr}</span> : null}
      <div className="marca-rodape">
        <span className="muted small">{m.quando}{m.curadaEm ? ' · curada em ' + m.curadaEm : ''}</span>
        <span className="marca-acoes">
          {!m.curada && <button type="button" className="btn sm" onClick={() => setForm({ ...m })}>Editar</button>}
          <button type="button" className="btn sm" onClick={() => curar(m)}>{m.curada ? 'Reabrir' : 'Curar'}</button>
          <button type="button" className="btn sm danger" aria-label={'Apagar ' + m.nome} onClick={() => apagar(m)}>Apagar</button>
        </span>
      </div>
    </div>
  );

  return (
    <div className="panel stack s">
      <div className="flex"><span className="cap" style={{ fontSize: 14 }}>Lesões e traumas</span>
        {!form && <button type="button" className="btn sm ml" onClick={() => setForm({ ...VAZIA })}>+ Registrar</button>}</div>
      {ativas.length === 0 && !form && <p className="muted small" style={{ margin: 0 }}>Nenhuma lesão ou trauma ativo.</p>}
      {ativas.map((m) => <Item key={m.id} m={m} />)}

      {form && (
        <form className="stack s marca-form" onSubmit={salvar}>
          <div className="seg" role="radiogroup" aria-label="Tipo">
            {[['lesao', 'Lesão'], ['trauma', 'Trauma']].map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={form.tipo === k} className={form.tipo === k ? 'on' : ''} onClick={() => setForm({ ...form, tipo: k })}>{l}</button>)}
          </div>
          <input className="field slim" aria-label="Nome" placeholder="Ex.: Perna quebrada, Medo de escuro" value={form.nome} onChange={(ev) => setForm({ ...form, nome: ev.target.value })} autoFocus />
          <input className="field slim" aria-label="Efeito" placeholder="Efeito / como curar" value={form.efeito} onChange={(ev) => setForm({ ...form, efeito: ev.target.value })} />
          <div className="flex nowrap" style={{ gap: 6 }}>
            <select className="field slim" aria-label="Afeta" value={form.atr} onChange={(ev) => setForm({ ...form, atr: ev.target.value })}>
              {ALVOS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
            <select className="field slim" style={{ width: 110 }} aria-label="Passos" disabled={!form.atr} value={form.passos} onChange={(ev) => setForm({ ...form, passos: +ev.target.value })}>
              {[0, -1, -2].map((n) => <option key={n} value={n}>{n ? n + ' passo' : '0 passo'}</option>)}
            </select>
          </div>
          <div className="flex" style={{ gap: 6 }}>
            <button type="submit" className="btn solid sm">{form.id ? 'Salvar' : 'Registrar'}</button>
            <button type="button" className="btn sm" onClick={() => setForm(null)}>Cancelar</button>
          </div>
        </form>
      )}

      {curadas.length > 0 && (
        <>
          <button type="button" className="linkbtn small" onClick={() => setVerCuradas(!verCuradas)}>{verCuradas ? '▾' : '▸'} Curadas ({curadas.length})</button>
          {verCuradas && curadas.map((m) => <Item key={m.id} m={m} />)}
        </>
      )}
    </div>
  );
}
