import { useState } from 'react';
import { SISTEMA, uid, migrar } from '../store.js';
import { Modal, useDialog } from './Modal.jsx';
import { supabase } from '../nuvem.js';
import { gravarDado, lerDado } from '../armazem.js';
import { codigoMesa, entrarMesa } from '../grid/sessaoMesa.js';

// Faixa abaixo do cabeçalho: abas de sistema de RPG + campanha ativa
export default function CampanhaBar({ db, setDb, camp, nuvem, semCodigo }) {
  const dialog = useDialog();
  const [form, setForm] = useState(null); // { id?, nome, sistema }
  const jogador = camp.nuvemId && camp.papel === 'jogador';

  const trocar = (id) => setDb((d) => {
    const primeiro = d.lista.find((c) => c.campanhaId === id);
    const manter = d.lista.some((c) => c.id === d.ativo && c.campanhaId === id);
    return { ...d, campanhaAtiva: id, ativo: manter ? d.ativo : primeiro ? primeiro.id : null };
  });
  const salvar = (ev) => {
    ev.preventDefault();
    const nome = form.nome.trim(); if (!nome) return;
    if (form.id && jogador) { setForm(null); return; }
    if (form.id) setDb((d) => ({ ...d, campanhas: d.campanhas.map((k) => (k.id === form.id ? { ...k, nome } : k)) }));
    else {
      const id = uid('camp');
      setDb((d) => ({ ...d, campanhas: [...d.campanhas, { id, nome, sistema: 'op2', papel: 'mestre' }], campanhaAtiva: id, ativo: null }));
      location.hash = '#mesas';
    }
    setForm(null);
  };
  const apagar = async () => { if (await sairOuApagar({ camp, db, setDb, nuvem, dialog })) setForm(null); };

  return (
    <div className="campbar">
      <div className="wrap campbar-in">
        <div className="flex nowrap camp-sel">
          <label className="sr" htmlFor="camp">Campanha</label>
          <span className="cap muted" style={{ fontSize: 11 }}>Campanha</span>
          <select id="camp" className="field slim" value={camp.id || ''} onChange={(ev) => trocar(ev.target.value)}>
            {db.campanhas.filter((k) => k.papel === 'mestre' || !k.nuvemId).map((k) => <option key={k.id} value={k.id}>{k.nome}</option>)}
          </select>
          {!camp.virtual && <button type="button" className="btn sm" onClick={() => setForm({ id: camp.id, nome: camp.nome })} aria-label="Gerenciar campanha" title="Renomear ou apagar"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" /></svg></button>}
          <button type="button" className="btn sm" onClick={() => setForm({ nome: '' })}>+ Nova campanha</button>
        </div>
        {!camp.virtual && !semCodigo && <CodigoRapido camp={camp} nuvem={nuvem} />}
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
            <p className="muted small" style={{ margin: 0 }}>Sistema: {SISTEMA.nome}.</p>
          </form>
        </Modal>
      )}
    </div>
  );
}

// Código da campanha sempre à vista do mestre
function CodigoRapido({ camp, nuvem }) {
  const dialog = useDialog();
  const [ok, setOk] = useState(false);
  const cod = codigoMesa(camp, nuvem.user);
  const copiar = async () => { try { await navigator.clipboard.writeText(cod); setOk(true); setTimeout(() => setOk(false), 1600); } catch { dialog.avisar({ titulo: 'Código da campanha', mensagem: cod }); } };
  if (nuvem.disponivel && !nuvem.user) return <a className="small" href="#ajustes">Entre na sua conta para convidar jogadores</a>;
  return <span className="cod-rapido"><span className="cap muted">Código dos jogadores</span><b>{cod || 'enviando…'}</b>{cod && <button type="button" className="btn sm" onClick={copiar}>{ok ? 'Copiado' : 'Copiar'}</button>}</span>;
}

// Formulário único para entrar numa campanha com o código (Início e Jogar)
export function EntrarMesa({ db, nuvem, aoEntrar, compacto }) {
  const [cod, setCod] = useState('');
  const [erro, setErro] = useState('');
  const [indo, setIndo] = useState(false);
  const enviar = async (e) => {
    e.preventDefault(); setErro(''); setIndo(true);
    try {
      const r = await entrarMesa({ codigo: cod, campanhas: db.campanhas, nuvem });
      if (aoEntrar) aoEntrar(r); else location.hash = '#mesas/' + (r.nuvemId || r.id);
    } catch (x) { setErro(x.message); setIndo(false); return; }
    setIndo(false);
  };
  const semConta = nuvem.disponivel && !nuvem.user;
  return (
    <form className={'panel stack s ms-entrar' + (compacto ? ' compacto' : '')} onSubmit={enviar}>
      <span className="plate">Entrar com o código do mestre</span>
      <div className="ms-entrar-linha">
        <input className="field cod-input" aria-label="Código que o mestre passou" required value={cod} onChange={(e) => { setCod(e.target.value); setErro(''); }} placeholder="a1b2c3" autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false} />
        <button type="submit" className="btn solid lg" disabled={indo || !cod.trim()}>{indo ? 'Entrando…' : 'Entrar'}</button>
      </div>
      {erro && <p className="err" role="alert" style={{ margin: 0 }}>{erro}</p>}
      <span className="muted small">{semConta ? <>Para entrar na campanha de outra pessoa, <a href="#ajustes">entre na sua conta</a> primeiro.</> : 'Pode colar o código, o link ou a mensagem inteira do convite.'}</span>
    </form>
  );
}

// Apaga a campanha (dono/local) ou sai dela (jogador convidado). Devolve true se concluiu.
export async function sairOuApagar({ camp, db, setDb, nuvem, dialog, comoJogador }) {
  if (comoJogador && !(camp.nuvemId && camp.papel === 'jogador')) {
    if (!(await dialog.confirmar({ titulo: 'Sair da campanha', perigo: true, ok: 'Sair da campanha', mensagem: `Seus personagens saem de "${camp.nome}" e continuam com você, sem campanha. A campanha não é apagada.` }))) return false;
    const meus = new Set(db.lista.filter((c) => c.campanhaId === camp.id && !c.npc).map((c) => c.id));
    if (!camp.nuvemId) try { localStorage.removeItem('rpgfichas:dentro:' + camp.id); const k = 'rpgfichas:tabuleiro:' + camp.id, t = JSON.parse(lerDado(k)); if (t) { t.tokens = (t.tokens || []).filter((x) => !meus.has(x.ref)); gravarDado(k, JSON.stringify(t)); } } catch { /* ok */ }
    setDb((d) => ({ ...d, lista: d.lista.map((c) => (meus.has(c.id) ? { ...c, campanhaId: null } : c)) }));
    location.hash = '#inicio';
    return true;
  }
  const jogador = camp.nuvemId && camp.papel === 'jogador';
  const minhas = db.lista.filter((c) => c.campanhaId === camp.id);
  if (jogador) {
    if (!(await dialog.confirmar({ titulo: 'Sair da campanha', perigo: true, ok: 'Sair da campanha',
      mensagem: `Você sai de "${camp.nome}" e deixa de ver a mesa, a galeria e as fichas dos outros.` +
        (minhas.length ? ` Seus ${minhas.length} personagem(ns) daqui ficam com você, sem campanha. Nada se perde.` : '') }))) return false;
  } else if (!(await dialog.confirmar({ titulo: 'Apagar campanha', perigo: true, ok: 'Apagar tudo',
    mensagem: `"${camp.nome}" será apagada com ${minhas.length} personagem(ns) e as imagens da galeria` +
      (camp.nuvemId ? ', para você e para todos os jogadores. Os jogadores saem da mesa. Não dá para desfazer.' : '. Dá para desfazer logo depois com "Desfazer" ou por um backup.') }))) return false;

  // tira o boneco do mapa antes de sair (depois o banco não deixa mais; com a sessão fechada, o 012 cuida disso)
  if (jogador && nuvem && nuvem.user && supabase) { try { const { data } = await supabase.from('tabuleiros').select('dados').eq('campanha_id', camp.nuvemId).maybeSingle(); for (const t of ((data && data.dados.tokens) || []).filter((x) => x.dono === nuvem.user.id)) await supabase.rpc('sair_tabuleiro', { c: camp.nuvemId, t: t.id }); } catch { /* sem sessão aberta */ } }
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
