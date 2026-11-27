import { useEffect, useState } from 'react';
import { TAGS } from '../data.js';
import { nextId, agora } from '../store.js';
import { IconDel, SemPersonagem } from '../ui.jsx';
import { useDialog } from '../components/Modal.jsx';

const PADRAO = [{ id: 1, tag: 'Missão', titulo: 'Missão 1 — sessão 1', texto: '' }];

export default function Anotacoes({ ativo: c, mudar, salvar }) {
  const [sel, setSel] = useState(null);
  const [tag, setTag] = useState('Todas');
  const [q, setQ] = useState('');
  // no celular: lista OU editor
  const [editando, setEditando] = useState(false);
  const dialog = useDialog();

  useEffect(() => { if (c && !c.notas) mudar((p) => { p.notas = PADRAO; }); }, [c?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!c) return <SemPersonagem salvar={salvar} />;

  const notas = c.notas || PADRAO;
  const busca = q.toLowerCase();
  const vis = notas.filter((n) => (tag === 'Todas' || n.tag === tag) && (!busca || (n.titulo + ' ' + n.texto).toLowerCase().includes(busca)));
  const atual = notas.find((n) => n.id === sel) || notas[0];

  const editar = (k) => (ev) => { const v = ev.target.value; mudar((p) => { const n = p.notas.find((x) => x.id === atual.id); n[k] = v; n.quando = 'Editada ' + agora(); }); };
  const nova = () => {
    const id = nextId(notas);
    mudar((p) => { p.notas = [{ id, tag: tag === 'Todas' ? 'Missão' : tag, titulo: 'Nova anotação', texto: '', quando: 'Criada ' + agora() }, ...(p.notas || [])]; });
    setSel(id); setEditando(true);
  };
  const apagar = async () => {
    if (!(await dialog.confirmar({ titulo: 'Apagar anotação', mensagem: `"${atual.titulo || 'Sem título'}" será apagada. Isso não pode ser desfeito.`, ok: 'Apagar', perigo: true }))) return;
    mudar((p) => { p.notas = p.notas.filter((n) => n.id !== atual.id); });
    setSel(null); setEditando(false);
  };

  return (
    <>
      <section className="head">
        <h1 className="disp">Anotações</h1>
        <button type="button" className="btn solid ml lg" onClick={nova}>+ Nova anotação</button>
      </section>
      <div className={'split notes' + (editando ? ' editing' : '')}>
        <aside className="panel side stack s" style={{ padding: 16 }}>
          <input className="field" aria-label="Buscar anotações" placeholder="Buscar…" value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="chips-scroll" style={{ marginBottom: 0 }}>
            {TAGS.map((t) => <button key={t} type="button" className={'btn sm' + (tag === t ? ' solid' : '')} onClick={() => setTag(t)}>{t}</button>)}
          </div>
          <div>
            {vis.length === 0 && <p className="muted small">Nada encontrado.</p>}
            {vis.map((n) => (
              <button key={n.id} type="button" className={'row' + (atual && n.id === atual.id ? ' sel' : '')} onClick={() => { setSel(n.id); setEditando(true); }}>
                <span style={{ display: 'flex', flexDirection: 'column', gap: 3, minWidth: 0, flex: 1, padding: 4 }}>
                  <b>{n.titulo || 'Sem título'}</b>
                  <span className="muted small ellipsis">{n.texto ? n.texto.split('\n')[0] : 'Sem texto ainda'}</span>
                </span>
                <span className="cap muted" style={{ fontSize: 10 }}>{n.tag}</span>
              </button>
            ))}
          </div>
        </aside>

        {atual ? (
          <article className="panel main stack s editor">
            <div className="flex">
              <button type="button" className="btn sm show-m" onClick={() => setEditando(false)}>← Lista</button>
              <select className="field" style={{ width: 'auto', minHeight: 36, padding: '4px 10px' }} aria-label="Categoria" value={atual.tag} onChange={editar('tag')}>
                {TAGS.slice(1).map((t) => <option key={t}>{t}</option>)}
              </select>
              <span className="muted small">{atual.quando || ''}</span>
              <button type="button" className="btn ml" onClick={apagar}><IconDel />Apagar</button>
            </div>
            <input className="disp note-title" aria-label="Título" value={atual.titulo} onChange={editar('titulo')} />
            <textarea className="note-text" rows="18" aria-label="Texto da anotação" placeholder="Escreva aqui…" value={atual.texto} onChange={editar('texto')} />
          </article>
        ) : <div className="panel main muted">Nenhuma anotação. Crie uma nova.</div>}
      </div>
    </>
  );
}
