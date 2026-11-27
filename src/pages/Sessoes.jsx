import { useState } from 'react';
import { nextId } from '../store.js';
import { IconDel, SemPersonagem } from '../ui.jsx';
import { useDialog } from '../components/Modal.jsx';

const hoje = () => new Date().toISOString().slice(0, 10);
const dataBR = (iso) => (iso ? iso.split('-').reverse().join('/') : 'Sem data');

const CAMPOS = [
  ['resumo', 'O que aconteceu', 'Resumo da sessão: cenas, combates, decisões…', 8],
  ['npcs', 'NPCs e lugares', 'Quem apareceu, onde estivemos…', 3],
  ['recompensas', 'Recompensas e mudanças', 'Itens, XP, lesões, relações que mudaram…', 3],
  ['pendencias', 'Pendências e próximos passos', 'Pistas abertas, promessas, o que fazer na próxima…', 3]
];

export default function Sessoes({ ativo: c, mudar, salvar }) {
  const [sel, setSel] = useState(null);
  const [editando, setEditando] = useState(false);
  const [q, setQ] = useState('');
  const dialog = useDialog();
  if (!c) return <SemPersonagem salvar={salvar} />;

  const sessoes = c.sessoes || [];
  const busca = q.toLowerCase();
  const vis = sessoes.filter((s) => !busca || CAMPOS.concat([['titulo']]).some(([k]) => (s[k] || '').toLowerCase().includes(busca)));
  const atual = sessoes.find((s) => s.id === sel) || sessoes[0];

  const nova = () => {
    const id = nextId(sessoes);
    const num = sessoes.reduce((m, s) => Math.max(m, +s.numero || 0), 0) + 1;
    mudar((p) => { p.sessoes = [{ id, numero: num, data: hoje(), titulo: '', resumo: '', npcs: '', recompensas: '', pendencias: '' }, ...(p.sessoes || [])]; });
    setSel(id); setEditando(true);
  };
  const editar = (k) => (ev) => { const v = ev.target.value; mudar((p) => { const s = p.sessoes.find((x) => x.id === atual.id); s[k] = v; }); };
  const apagar = async () => {
    if (!(await dialog.confirmar({ titulo: 'Apagar sessão', mensagem: `O registro da sessão ${atual.numero} será apagado. Isso não pode ser desfeito.`, ok: 'Apagar', perigo: true }))) return;
    mudar((p) => { p.sessoes = p.sessoes.filter((s) => s.id !== atual.id); });
    setSel(null); setEditando(false);
  };

  return (
    <>
      <section className="head">
        <h1 className="disp">Sessões</h1>
        <button type="button" className="btn solid ml lg" onClick={nova}>+ Nova sessão</button>
      </section>

      {sessoes.length === 0 ? (
        <div className="panel stack s" style={{ maxWidth: 560 }}>
          <p style={{ margin: 0 }}>Nenhuma sessão registrada ainda.</p>
          <p className="muted small" style={{ margin: 0 }}>Depois de cada jogo, anote aqui o que aconteceu, quem vocês encontraram e o que ficou pendente.</p>
          <button type="button" className="btn solid" style={{ alignSelf: 'flex-start' }} onClick={nova}>Registrar primeira sessão</button>
        </div>
      ) : (
        <div className={'split notes' + (editando ? ' editing' : '')}>
          <aside className="panel side stack s" style={{ padding: 16 }}>
            <input className="field" aria-label="Buscar nas sessões" placeholder="Buscar…" value={q} onChange={(e) => setQ(e.target.value)} />
            <div>
              {vis.length === 0 && <p className="muted small">Nada encontrado.</p>}
              {vis.map((s) => (
                <button key={s.id} type="button" className={'row' + (atual && s.id === atual.id ? ' sel' : '')} onClick={() => { setSel(s.id); setEditando(true); }}>
                  <span className="sess-num">{s.numero}</span>
                  <span style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0, flex: 1, padding: 4 }}>
                    <b className="ellipsis">{s.titulo || 'Sessão ' + s.numero}</b>
                    <span className="muted small ellipsis">{dataBR(s.data)}{s.resumo ? ' · ' + s.resumo.split('\n')[0] : ''}</span>
                  </span>
                </button>
              ))}
            </div>
          </aside>

          {atual && (
            <article className="panel main stack editor">
              <div className="flex">
                <button type="button" className="btn sm show-m" onClick={() => setEditando(false)}>← Lista</button>
                <span className="plate">Sessão {atual.numero}</span>
                <button type="button" className="btn ml" onClick={apagar}><IconDel />Apagar</button>
              </div>
              <div className="sess-meta">
                <label className="lbl">Nº<input className="field" type="number" min="1" inputMode="numeric" value={atual.numero} onChange={editar('numero')} /></label>
                <label className="lbl">Data<input className="field" type="date" value={atual.data} onChange={editar('data')} /></label>
                <label className="lbl">Título<input className="field" value={atual.titulo} onChange={editar('titulo')} placeholder="Ex.: O naufrágio na baía" /></label>
              </div>
              {CAMPOS.map(([k, label, ph, rows]) => (
                <label key={k} className="lbl">{label}
                  <textarea className="field" rows={rows} value={atual[k] || ''} onChange={editar(k)} placeholder={ph} />
                </label>
              ))}
              <span className="muted small">Salvo automaticamente neste navegador.</span>
            </article>
          )}
        </div>
      )}
    </>
  );
}
