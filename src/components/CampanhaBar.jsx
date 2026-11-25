import { useState } from 'react';
import { SISTEMAS, uid } from '../store.js';
import { Modal, useDialog } from './Modal.jsx';

// Faixa abaixo do cabeçalho: abas de sistema de RPG + campanha ativa
export default function CampanhaBar({ db, setDb, camp }) {
  const dialog = useDialog();
  const [form, setForm] = useState(null); // { id?, nome, sistema }

  const trocar = (id) => setDb((d) => {
    const primeiro = d.lista.find((c) => c.campanhaId === id);
    const manter = d.lista.some((c) => c.id === d.ativo && c.campanhaId === id);
    return { ...d, campanhaAtiva: id, ativo: manter ? d.ativo : primeiro ? primeiro.id : null };
  });
  const sistema = (s) => {
    if (!s.pronto) {
      dialog.avisar({ titulo: s.nome + ' — em breve', mensagem: `Fichas de ${s.nome} ainda não estão disponíveis. Por enquanto o RPG Fichas segue as regras de Ordem Paranormal II.` });
      return;
    }
    const k = db.campanhas.find((x) => x.sistema === s.id);
    if (k && k.id !== camp.id) trocar(k.id);
  };
  const salvar = (ev) => {
    ev.preventDefault();
    const nome = form.nome.trim(); if (!nome) return;
    if (form.id) setDb((d) => ({ ...d, campanhas: d.campanhas.map((k) => (k.id === form.id ? { ...k, nome } : k)) }));
    else {
      const id = uid('camp');
      setDb((d) => ({ ...d, campanhas: [...d.campanhas, { id, nome, sistema: 'op2' }], campanhaAtiva: id, ativo: null }));
      location.hash = '#personagens';
    }
    setForm(null);
  };
  const apagar = async () => {
    const n = db.lista.filter((c) => c.campanhaId === camp.id).length;
    if (db.campanhas.length === 1) { dialog.avisar({ titulo: 'Não dá para apagar', mensagem: 'Esta é a única campanha. Crie outra antes de apagar esta.' }); return; }
    if (!(await dialog.confirmar({ titulo: 'Apagar campanha', perigo: true, ok: 'Apagar tudo',
      mensagem: `"${camp.nome}" será apagada com ${n} personagem(ns) e as imagens da galeria dela. Isso pode ser desfeito logo depois com "Desfazer", ou por um backup.` }))) return;
    setDb((d) => {
      const campanhas = d.campanhas.filter((k) => k.id !== camp.id);
      const lista = d.lista.filter((c) => c.campanhaId !== camp.id);
      const nova = campanhas[0].id, primeiro = lista.find((c) => c.campanhaId === nova);
      return { ...d, campanhas, lista, galeria: d.galeria.filter((g) => g.campanhaId !== camp.id), campanhaAtiva: nova, ativo: primeiro ? primeiro.id : null };
    });
    setForm(null);
  };

  return (
    <div className="campbar">
      <div className="wrap campbar-in">
        <nav className="sys-tabs" aria-label="Sistema de RPG">
          {SISTEMAS.map((s) => (
            <button key={s.id} type="button" className={'sys' + (camp.sistema === s.id ? ' on' : '') + (s.pronto ? '' : ' breve')} aria-current={camp.sistema === s.id ? 'true' : undefined} onClick={() => sistema(s)}>
              {s.nome}{!s.pronto && <span className="soon">em breve</span>}
            </button>
          ))}
        </nav>
        <div className="flex nowrap camp-sel">
          <label className="sr" htmlFor="camp">Campanha</label>
          <span className="cap muted" style={{ fontSize: 11 }}>Campanha</span>
          <select id="camp" className="field slim" value={camp.id} onChange={(ev) => trocar(ev.target.value)}>
            {db.campanhas.map((k) => <option key={k.id} value={k.id}>{k.nome}</option>)}
          </select>
          <button type="button" className="btn sm" onClick={() => setForm({ id: camp.id, nome: camp.nome })} aria-label="Gerenciar campanha">✎</button>
          <button type="button" className="btn sm" onClick={() => setForm({ nome: '' })}>+ Nova</button>
        </div>
      </div>

      {form && (
        <Modal titulo={form.id ? 'Campanha' : 'Nova campanha'} onClose={() => setForm(null)}
          acoes={<>
            {form.id && <button type="button" className="btn danger" style={{ marginRight: 'auto' }} onClick={apagar}>Apagar</button>}
            <button type="button" className="btn" onClick={() => setForm(null)}>Cancelar</button>
            <button type="submit" form="form-camp" className="btn solid">{form.id ? 'Salvar' : 'Criar'}</button>
          </>}>
          <form id="form-camp" className="stack s" onSubmit={salvar}>
            <label className="lbl">Nome<input className="field" data-autofocus value={form.nome} onChange={(ev) => setForm({ ...form, nome: ev.target.value })} placeholder="Ex.: A Ilha do Farol" /></label>
            <p className="muted small" style={{ margin: 0 }}>Sistema: Ordem Paranormal II. Outros sistemas chegam em breve.</p>
          </form>
        </Modal>
      )}
    </div>
  );
}
