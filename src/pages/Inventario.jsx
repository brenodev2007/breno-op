import { useState } from 'react';
import { FILTROS, TIPOS } from '../data.js';
import { nextId } from '../store.js';
import { Stepper, IconDel, SemPersonagem } from '../ui.jsx';

export default function Inventario({ ativo: c, mudar, salvar }) {
  const [filtro, setFiltro] = useState('todos');
  const [f, setF] = useState({ nome: '', tipo: 'Arma', det: '' });
  if (!c) return <SemPersonagem salvar={salvar} />;

  const itens = c.inventario || [];
  const vis = itens.filter((i) => filtro === 'todos' || i.tipo === filtro);
  const qtd = (id, d) => mudar((p) => { const it = p.inventario.find((i) => i.id === id); if (it) it.qtd = Math.max(0, it.qtd + d); });
  const del = (id) => mudar((p) => { p.inventario = p.inventario.filter((i) => i.id !== id); });
  const add = (ev) => {
    ev.preventDefault(); if (!f.nome.trim()) return;
    mudar((p) => { p.inventario = p.inventario || []; p.inventario.push({ id: nextId(p.inventario), nome: f.nome.trim(), tipo: f.tipo, det: f.det.trim() || '—', qtd: 1 }); });
    setF({ nome: '', tipo: f.tipo, det: '' });
  };
  const set = (k) => (ev) => setF({ ...f, [k]: ev.target.value });

  return (
    <>
      <section className="head">
        <h1 className="disp">Inventário</h1>
        <div className="flex ml" style={{ gap: 12 }}>
          <div className="panel stat"><div className="cap muted" style={{ fontSize: 11 }}>Armadura</div><div className="stat-v">{c.armadura || 0}</div></div>
          <div className="panel stat flex nowrap" style={{ gap: 14 }}>
            <div><div className="cap muted" style={{ fontSize: 11 }}>Espaços de compra</div><div className="stat-v">{c.espacos || 0}</div></div>
            <Stepper label="espaços" onMinus={() => mudar((p) => { p.espacos = Math.max(0, (p.espacos || 0) - 1); })} onPlus={() => mudar((p) => { p.espacos = (p.espacos || 0) + 1; })} />
          </div>
        </div>
      </section>

      <div className="split">
        <div className="main">
          <div className="chips-scroll">
            {FILTROS.map(([k, l]) => <button key={k} type="button" className={'btn' + (filtro === k ? ' solid' : '')} onClick={() => setFiltro(k)}>{l}</button>)}
          </div>

          {/* Tabela no PC/tablet, cartões no celular */}
          <div className="panel hide-m" style={{ padding: 0, overflowX: 'auto' }}>
            <table>
              <thead><tr><th style={{ paddingLeft: 18 }}>Item</th><th>Tipo</th><th>Detalhes</th><th>Qtd</th><th><span className="sr">Ações</span></th></tr></thead>
              <tbody>
                {vis.map((it) => (
                  <tr key={it.id}>
                    <td style={{ paddingLeft: 18, fontWeight: 700 }}>{it.nome}</td>
                    <td><span className="chip">{it.tipo}</span></td>
                    <td style={{ color: 'var(--tx2)' }}>{it.det}</td>
                    <td><div className="flex nowrap" style={{ gap: 8 }}><b style={{ minWidth: 16, textAlign: 'center' }}>{it.qtd}</b><Stepper label={it.nome} onMinus={() => qtd(it.id, -1)} onPlus={() => qtd(it.id, 1)} /></div></td>
                    <td style={{ textAlign: 'right' }}><button type="button" className="x" aria-label={'Remover ' + it.nome} onClick={() => del(it.id)}><IconDel /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {vis.length === 0 && <p className="muted" style={{ margin: 0, padding: '24px 18px' }}>Nada nesta categoria.</p>}
          </div>

          <div className="stack s show-m">
            {vis.length === 0 && <p className="muted">Nada nesta categoria.</p>}
            {vis.map((it) => (
              <div key={it.id} className="panel stack s" style={{ padding: 14 }}>
                <div className="flex nowrap"><b style={{ flex: 1 }}>{it.nome}</b><span className="chip">{it.tipo}</span></div>
                <div style={{ color: 'var(--tx2)', fontSize: 14 }}>{it.det}</div>
                <div className="flex nowrap">
                  <span className="muted small">Qtd</span><b>{it.qtd}</b>
                  <Stepper label={it.nome} onMinus={() => qtd(it.id, -1)} onPlus={() => qtd(it.id, 1)} />
                  <button type="button" className="x ml" aria-label={'Remover ' + it.nome} onClick={() => del(it.id)}><IconDel /></button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <form className="panel side stack s" onSubmit={add}>
          <span className="plate" style={{ alignSelf: 'flex-start' }}>Novo item</span>
          <label className="lbl">Nome<input className="field" value={f.nome} onChange={set('nome')} placeholder="Ex.: Lanterna" /></label>
          <label className="lbl">Tipo<select className="field" value={f.tipo} onChange={set('tipo')}>{TIPOS.map((t) => <option key={t}>{t}</option>)}</select></label>
          <label className="lbl">Detalhes<textarea className="field" rows="3" value={f.det} onChange={set('det')} placeholder="Dano, efeito, doses…" /></label>
          <button className="btn solid lg" type="submit">Adicionar ao inventário</button>
        </form>
      </div>
    </>
  );
}
