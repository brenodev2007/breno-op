import { useState } from 'react';
import { useDialog } from './Modal.jsx';

// Habilidades do personagem, editáveis direto na ficha
export default function Habilidades({ c, mudar }) {
  const dialog = useDialog();
  const [form, setForm] = useState(null); // { i?: índice, nome, texto }
  const lista = (c.habilidades || []).map((h, i) => ({ ...h, i })).filter((h) => h.nome || h.texto);

  const salvar = (ev) => {
    ev.preventDefault();
    const nome = form.nome.trim(), texto = form.texto.trim();
    if (!nome) return;
    const i = form.i;
    mudar((p) => {
      if (i != null) p.habilidades[i] = { ...p.habilidades[i], nome, texto };
      else p.habilidades.push({ nome, texto });
    });
    setForm(null);
  };
  const remover = async (h) => {
    if (!(await dialog.confirmar({ titulo: 'Remover habilidade', mensagem: `"${h.nome}" será removida da ficha.`, ok: 'Remover', perigo: true }))) return;
    mudar((p) => { p.habilidades.splice(h.i, 1); });
    setForm(null);
  };

  const Form = (
    <form className="stack s marca-form" onSubmit={salvar}>
      <input className="field slim" aria-label="Nome da habilidade" placeholder="Nome da habilidade" autoFocus value={form?.nome || ''} onChange={(ev) => setForm({ ...form, nome: ev.target.value })} />
      <textarea className="field" rows="4" aria-label="O que ela faz" placeholder="O que ela faz, custo, quando usar…" value={form?.texto || ''} onChange={(ev) => setForm({ ...form, texto: ev.target.value })} />
      <div className="flex" style={{ gap: 6 }}>
        <button type="submit" className="btn solid sm" disabled={!form?.nome.trim()}>{form?.i != null ? 'Salvar' : 'Adicionar'}</button>
        <button type="button" className="btn sm" onClick={() => setForm(null)}>Cancelar</button>
      </div>
    </form>
  );

  return (
    <div className="stack" style={{ gap: 18 }}>
      <div className="flex">
        <span className="plate">Habilidades</span>
        {!form && <button type="button" className="btn sm ml" onClick={() => setForm({ nome: '', texto: '' })}>+ Habilidade</button>}
      </div>
      {form && form.i == null && Form}
      {lista.length === 0 && !form && <p className="muted" style={{ margin: 0 }}>Nenhuma habilidade cadastrada. Seu perfil e sua vocação costumam dar uma cada.</p>}
      {lista.map((h) => (form && form.i === h.i ? <div key={h.i}>{Form}</div> : (
        <div key={h.i} className="hab fade">
          <div className="flex nowrap" style={{ marginBottom: 6 }}>
            <b className="cap" style={{ fontSize: 14, flex: 1 }}>{h.nome || 'Sem nome'}</b>
            <button type="button" className="btn sm" onClick={() => setForm({ i: h.i, nome: h.nome || '', texto: h.texto || '' })}>Editar</button>
            <button type="button" className="x" aria-label={'Remover ' + h.nome} onClick={() => remover(h)}>✕</button>
          </div>
          <p style={{ margin: 0, lineHeight: 1.5, color: 'var(--tx2)', whiteSpace: 'pre-line' }}>{h.texto}</p>
        </div>
      )))}
    </div>
  );
}
