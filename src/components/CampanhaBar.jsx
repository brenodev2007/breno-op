import { useState } from 'react';
import { SISTEMAS, uid } from '../store.js';
import { Modal, useDialog } from './Modal.jsx';

// Faixa abaixo do cabeçalho: abas de sistema de RPG + campanha ativa
export default function CampanhaBar({ db, setDb, camp, nuvem, modo }) {
  const dialog = useDialog();
  const [form, setForm] = useState(null); // { id?, nome, sistema }
  const [codigo, setCodigo] = useState(null);
  const logado = nuvem && nuvem.user;
  const jogador = camp.nuvemId && camp.papel === 'jogador';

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
    if (form.id && jogador) { setForm(null); return; }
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
    if (jogador) {
      if (!(await dialog.confirmar({ titulo: 'Sair da campanha', perigo: true, ok: 'Sair',
        mensagem: `Você sai de "${camp.nome}" e deixa de ver a galeria e as fichas dos outros. Suas fichas desta campanha serão apagadas.` }))) return;
    } else if (db.campanhas.length === 1) { dialog.avisar({ titulo: 'Não dá para apagar', mensagem: 'Esta é a única campanha. Crie outra antes de apagar esta.' }); return; }
    if (!(await dialog.confirmar({ titulo: 'Apagar campanha', perigo: true, ok: 'Apagar tudo',
      mensagem: `"${camp.nome}" será apagada com ${n} personagem(ns) e as imagens da galeria dela${camp.nuvemId ? ', para todos os jogadores' : ''}.${camp.nuvemId ? ' Não dá para desfazer.' : ' Isso pode ser desfeito logo depois com "Desfazer", ou por um backup.'}` }))) return;
    if (camp.nuvemId && nuvem) {
      try { await nuvem.apagarCampanha(camp); } catch (e) { dialog.avisar({ titulo: 'Erro', mensagem: e.message }); return; }
    }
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
          {modo === 'mestre' && camp.papel === 'mestre' && <span className="mesa-papel mestre">Mestre</span>}
          <button type="button" className="btn sm" onClick={() => setForm({ nome: '' })}>+ Nova</button>
          {logado && <button type="button" className="btn sm" onClick={() => setCodigo('')}>🎟️ Código</button>}
        </div>
      </div>

      {form && (
        <Modal titulo={form.id ? 'Campanha' : 'Nova campanha'} onClose={() => setForm(null)}
          acoes={<>
            {form.id && <button type="button" className="btn danger" style={{ marginRight: 'auto' }} onClick={apagar}>{jogador ? 'Sair da campanha' : 'Apagar'}</button>}
            <button type="button" className="btn" onClick={() => setForm(null)}>Cancelar</button>
            <button type="submit" form="form-camp" className="btn solid">{form.id ? 'Salvar' : 'Criar'}</button>
          </>}>
          <form id="form-camp" className="stack s" onSubmit={salvar}>
            {jogador && form.id ? <p style={{ margin: 0 }}>Você é jogador em <b>{camp.nome}</b>. Só o mestre pode renomear.</p> : <label className="lbl">Nome<input className="field" data-autofocus value={form.nome} onChange={(ev) => setForm({ ...form, nome: ev.target.value })} placeholder="Ex.: A Ilha do Farol" /></label>}
            <p className="muted small" style={{ margin: 0 }}>Sistema: Ordem Paranormal II. Outros sistemas chegam em breve.</p>
          </form>
        </Modal>
      )}
      {codigo !== null && <EntrarCodigo nuvem={nuvem} fechar={() => setCodigo(null)} />}
    </div>
  );
}

// Modal para entrar numa campanha com o código do mestre
export function EntrarCodigo({ nuvem, fechar, aoEntrar }) {
  const [codigo, setCodigo] = useState('');
  const [erro, setErro] = useState('');
  const [indo, setIndo] = useState(false);
  const enviar = async (ev) => {
    ev.preventDefault(); setErro(''); setIndo(true);
    try { await nuvem.entrarComCodigo(codigo); if (aoEntrar) aoEntrar(); fechar(); location.hash = '#personagens'; } catch (e) { setErro(e.message); setIndo(false); }
  };
  return (
    <Modal titulo="Entrar numa campanha" onClose={fechar}
      acoes={<>
        <button type="button" className="btn" onClick={fechar}>Cancelar</button>
        <button type="submit" form="form-cod" className="btn solid" disabled={indo}>{indo ? 'Entrando…' : 'Entrar'}</button>
      </>}>
      <form id="form-cod" className="stack s" onSubmit={enviar}>
        <label className="lbl">Código que o mestre passou<input className="field cod-input" data-autofocus maxLength={6} required value={codigo} onChange={(ev) => setCodigo(ev.target.value)} placeholder="ex.: a1b2c3" /></label>
        {erro && <p className="err" role="alert">{erro}</p>}
        <p className="muted small" style={{ margin: 0 }}>Você entra como jogador e cria seu personagem dentro da campanha.</p>
      </form>
    </Modal>
  );
}
