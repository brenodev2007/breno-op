import { useState } from 'react';
import { SISTEMAS, uid, migrar } from '../store.js';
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
      setDb((d) => ({ ...d, campanhas: [...d.campanhas, { id, nome, sistema: 'op2', papel: 'mestre' }], campanhaAtiva: id, ativo: null }));
      location.hash = '#personagens';
    }
    setForm(null);
  };
  const apagar = async () => { if (await sairOuApagar({ camp, db, setDb, nuvem, dialog })) setForm(null); };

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
            {db.campanhas.filter((k) => k.papel === 'mestre' || !k.nuvemId).map((k) => <option key={k.id} value={k.id}>{k.nome}</option>)}
          </select>
          <button type="button" className="btn sm" onClick={() => setForm({ id: camp.id, nome: camp.nome })} aria-label="Gerenciar campanha" title="Renomear ou apagar"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></svg></button>
          {modo === 'mestre' && camp.papel === 'mestre' && <span className="mesa-papel mestre">Mestre</span>}
          <button type="button" className="btn sm" onClick={() => setForm({ nome: '' })}>+ Nova</button>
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

// Apaga a campanha (dono/local) ou sai dela (jogador convidado). Devolve true se concluiu.
export async function sairOuApagar({ camp, db, setDb, nuvem, dialog }) {
  const jogador = camp.nuvemId && camp.papel === 'jogador';
  const minhas = db.lista.filter((c) => c.campanhaId === camp.id);
  if (jogador) {
    if (!(await dialog.confirmar({ titulo: 'Sair da campanha', perigo: true, ok: 'Sair da campanha',
      mensagem: `Você sai de "${camp.nome}" e deixa de ver a mesa, a galeria e as fichas dos outros.` +
        (minhas.length ? ` Seus ${minhas.length} personagem(ns) daqui ficam com você, sem campanha. Nada se perde.` : '') }))) return false;
  } else if (!(await dialog.confirmar({ titulo: 'Apagar campanha', perigo: true, ok: 'Apagar tudo',
    mensagem: `"${camp.nome}" será apagada com ${minhas.length} personagem(ns) e as imagens da galeria` +
      (camp.nuvemId ? ', para você e para todos os jogadores. Os jogadores saem da mesa. Não dá para desfazer.' : '. Dá para desfazer logo depois com "Desfazer" ou por um backup.') }))) return false;

  if (camp.nuvemId && nuvem && nuvem.user) {
    try { await nuvem.apagarCampanha(camp); } catch (e) { dialog.avisar({ titulo: 'Não foi possível', mensagem: e.message }); return false; }
  }
  setDb((d) => {
    const campanhas = d.campanhas.filter((k) => k.id !== camp.id);
    let lista = d.lista;
    if (jogador) {
      lista = lista.map((c) => (c.campanhaId === camp.id ? { ...c, campanhaId: null } : c));
    } else lista = lista.filter((c) => c.campanhaId !== camp.id);
    const ativa = campanhas[0] ? campanhas[0].id : null;
    const manter = lista.some((c) => c.id === d.ativo) ? d.ativo : null;
    const primeiro = lista.find((c) => c.campanhaId === ativa);
    return migrar({ ...d, campanhas, lista, galeria: d.galeria.filter((g) => g.campanhaId !== camp.id), campanhaAtiva: ativa, ativo: manter || (primeiro ? primeiro.id : null) });
  });
  location.hash = '#inicio';
  return true;
}
