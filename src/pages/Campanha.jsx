import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../nuvem.js';
import { uid } from '../store.js';
import { Modal, useDialog } from '../components/Modal.jsx';
import { sairOuApagar } from '../components/CampanhaBar.jsx';

const ATITUDES = [['aliado', 'Aliado'], ['neutro', 'Neutro'], ['hostil', 'Hostil'], ['desconhecido', 'Desconhecido']];
const TAGS_NOTA = ['Segredo', 'Gancho', 'Lugar', 'Regra da casa', 'Outro'];
const hoje = () => new Date().toISOString().slice(0, 10);
const dataBR = (d) => (d ? new Date(d + 'T12:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }) : '');

// Administração da campanha (modo Mestre): visão geral, convite, jogadores, sessões, NPCs e notas secretas
export default function Campanha({ db, setDb, camp, nuvem, modo }) {
  const dialog = useDialog();
  const [aba, setAba] = useState('geral');
  const [edit, setEdit] = useState(null); // { tipo: 'sessao'|'npc'|'nota', item }
  const a = { descricao: '', proxima: '', sessoes: [], npcs: [], notas: [], ...(camp.admin || {}) };

  const salvarAdmin = (fn) => setDb((d) => ({
    ...d,
    campanhas: d.campanhas.map((k) => {
      if (k.id !== camp.id) return k;
      const n = JSON.parse(JSON.stringify({ descricao: '', proxima: '', sessoes: [], npcs: [], notas: [], ...(k.admin || {}) }));
      fn(n);
      return { ...k, admin: n };
    })
  }));
  const renomear = (nome) => setDb((d) => ({ ...d, campanhas: d.campanhas.map((k) => (k.id === camp.id ? { ...k, nome } : k)) }));

  if (modo !== 'mestre' || camp.papel === 'jogador') {
    return <div className="narrow"><div className="panel"><p style={{ margin: 0 }}>Só o mestre da campanha acessa esta tela.</p></div></div>;
  }
  if (camp.virtual) {
    return (
      <div className="narrow"><div className="panel stack s" style={{ maxWidth: 560 }}>
        <b>Nenhuma campanha ainda.</b>
        <span className="muted">Crie sua primeira mesa para convidar jogadores e organizar sessões, NPCs e segredos.</span>
        <a className="btn solid" style={{ alignSelf: 'flex-start' }} href="#inicio">Criar campanha</a>
      </div></div>
    );
  }

  const listas = {
    sessao: { chave: 'sessoes', vazio: () => ({ id: uid('s'), numero: (a.sessoes.reduce((m, s) => Math.max(m, s.numero || 0), 0) + 1), data: hoje(), titulo: '', plano: '', resumo: '' }) },
    npc: { chave: 'npcs', vazio: () => ({ id: uid('n'), nome: '', papel: '', atitude: 'neutro', pv: '', combate: '', notas: '' }) },
    nota: { chave: 'notas', vazio: () => ({ id: uid('t'), tag: 'Segredo', titulo: '', texto: '' }) }
  };
  const guardar = () => {
    const { tipo, item } = edit; const ch = listas[tipo].chave;
    salvarAdmin((n) => { const i = n[ch].findIndex((x) => x.id === item.id); if (i >= 0) n[ch][i] = item; else n[ch].unshift(item); });
    setEdit(null);
  };
  const remover = async () => {
    const { tipo, item } = edit; const ch = listas[tipo].chave;
    if (!(await dialog.confirmar({ titulo: 'Apagar', mensagem: 'Isso será removido da campanha.', ok: 'Apagar', perigo: true }))) return;
    salvarAdmin((n) => { n[ch] = n[ch].filter((x) => x.id !== item.id); });
    setEdit(null);
  };
  const novo = (tipo) => setEdit({ tipo, item: listas[tipo].vazio(), novo: true });
  const campo = (k) => (e) => setEdit({ ...edit, item: { ...edit.item, [k]: e.target.value } });

  const ABAS = [['geral', 'Visão geral'], ['jogadores', 'Jogadores'], ['sessoes', `Sessões · ${a.sessoes.length}`], ['npcs', `NPCs · ${a.npcs.length}`], ['notas', `Notas secretas · ${a.notas.length}`]];

  return (
    <div className="stack">
      <section className="head" style={{ marginBottom: 0 }}>
        <h1 className="disp">{camp.nome}</h1>
        <span className="mesa-papel mestre">Mestre</span>
        <a className="btn ml" href="#escudo">Escudo do Mestre</a>
        <a className="btn solid" href="#mesas">Mesas e sessões</a>
      </section>

      <nav className="camp-abas" aria-label="Seções da campanha">
        {ABAS.map(([k, l]) => <button key={k} type="button" className={'camp-aba' + (aba === k ? ' on' : '')} aria-pressed={aba === k} onClick={() => setAba(k)}>{l}</button>)}
      </nav>

      {aba === 'geral' && (
        <div className="camp-grid">
          <section className="panel stack s">
            <span className="plate">Sobre a campanha</span>
            <label className="lbl">Nome<input className="field" value={camp.nome} onChange={(e) => renomear(e.target.value)} /></label>
            <label className="lbl">Premissa (só você vê)<textarea className="field" rows="5" value={a.descricao} placeholder="Do que se trata, tom, temas, o que está em jogo…" onChange={(e) => { const v = e.target.value; salvarAdmin((n) => { n.descricao = v; }); }} /></label>
            <label className="lbl">Próxima sessão<input className="field" type="date" value={a.proxima} onChange={(e) => { const v = e.target.value; salvarAdmin((n) => { n.proxima = v; }); }} /></label>
          </section>
          <div className="stack s">
            <Convite camp={camp} setDb={setDb} />
            <section className="panel stack s">
              <span className="plate">Resumo</span>
              <div className="camp-nums">
                <button type="button" onClick={() => setAba('sessoes')}><b>{a.sessoes.length}</b><span>sessões</span></button>
                <button type="button" onClick={() => setAba('npcs')}><b>{a.npcs.length}</b><span>NPCs</span></button>
                <button type="button" onClick={() => setAba('notas')}><b>{a.notas.length}</b><span>notas</span></button>
              </div>
              {a.proxima && <p style={{ margin: 0 }}>Próxima sessão: <b>{dataBR(a.proxima)}</b></p>}
              {a.sessoes[0] && <p className="muted small" style={{ margin: 0 }}>Última registrada: Sessão {a.sessoes[0].numero}{a.sessoes[0].titulo ? ' — ' + a.sessoes[0].titulo : ''}</p>}
            </section>
          </div>
          <section className="panel zona-perigo camp-full">
            <div>
              <b>Apagar esta campanha</b>
              <p className="muted small" style={{ margin: '6px 0 0' }}>Remove a campanha, a galeria e as notas para todos. Os jogadores saem da mesa e ficam com os personagens deles.</p>
            </div>
            <button type="button" className="btn danger" onClick={() => sairOuApagar({ camp, db, setDb, nuvem, dialog })}>Apagar campanha</button>
          </section>
        </div>
      )}

      {aba === 'jogadores' && <Jogadores camp={camp} nuvem={nuvem} />}

      {aba === 'sessoes' && (
        <Lista titulo="Registro de sessões" botao="+ Nova sessão" onNovo={() => novo('sessao')} vazio="Nenhuma sessão registrada. Anote o plano antes e o que aconteceu depois.">
          {a.sessoes.map((s) => (
            <button key={s.id} type="button" className="camp-item" onClick={() => setEdit({ tipo: 'sessao', item: s })}>
              <span className="camp-item-n disp">{s.numero}</span>
              <span className="camp-item-txt">
                <b>{s.titulo || 'Sessão ' + s.numero}</b>
                <span className="muted small">{dataBR(s.data)}</span>
                {(s.resumo || s.plano) && <span className="small camp-item-desc">{s.resumo || 'Plano: ' + s.plano}</span>}
              </span>
            </button>
          ))}
        </Lista>
      )}

      {aba === 'npcs' && (
        <Lista titulo="NPCs" botao="+ Novo NPC" onNovo={() => novo('npc')} vazio="Nenhum NPC ainda. Registre aliados, vilões e figurantes importantes — sem precisar de ficha completa." grade>
          {a.npcs.map((n) => (
            <button key={n.id} type="button" className="camp-npc panel" onClick={() => setEdit({ tipo: 'npc', item: n })}>
              <span className="flex" style={{ justifyContent: 'space-between' }}>
                <b className="disp" style={{ fontSize: 20 }}>{n.nome || 'Sem nome'}</b>
                <span className={'atitude ' + n.atitude}>{(ATITUDES.find((x) => x[0] === n.atitude) || [])[1]}</span>
              </span>
              {n.papel && <span className="cap muted small">{n.papel}</span>}
              {n.notas && <span className="small camp-item-desc">{n.notas}</span>}
            </button>
          ))}
        </Lista>
      )}

      {aba === 'notas' && (
        <Lista titulo="Notas secretas" botao="+ Nova nota" onNovo={() => novo('nota')} vazio="Segredos, ganchos e regras da casa. Os jogadores nunca veem isto." grade>
          {a.notas.map((n) => (
            <button key={n.id} type="button" className="camp-npc panel" onClick={() => setEdit({ tipo: 'nota', item: n })}>
              <span className="chip" style={{ alignSelf: 'flex-start' }}>{n.tag}</span>
              <b>{n.titulo || 'Sem título'}</b>
              {n.texto && <span className="small camp-item-desc">{n.texto}</span>}
            </button>
          ))}
        </Lista>
      )}

      {edit && (
        <Modal titulo={{ sessao: 'Sessão', npc: 'NPC', nota: 'Nota secreta' }[edit.tipo]} onClose={() => setEdit(null)}
          acoes={<>
            {!edit.novo && <button type="button" className="btn danger" style={{ marginRight: 'auto' }} onClick={remover}>Apagar</button>}
            <button type="button" className="btn" onClick={() => setEdit(null)}>Cancelar</button>
            <button type="submit" form="form-admin" className="btn solid">Salvar</button>
          </>}>
          <form id="form-admin" className="stack s" onSubmit={(e) => { e.preventDefault(); guardar(); }}>
            {edit.tipo === 'sessao' && <>
              <div className="grid2 keep">
                <label className="lbl">Número<input className="field" type="number" min="1" value={edit.item.numero} onChange={(e) => setEdit({ ...edit, item: { ...edit.item, numero: parseInt(e.target.value, 10) || 1 } })} /></label>
                <label className="lbl">Data<input className="field" type="date" value={edit.item.data} onChange={campo('data')} /></label>
              </div>
              <label className="lbl">Título<input className="field" data-autofocus value={edit.item.titulo} onChange={campo('titulo')} placeholder="Ex.: O farol apagado" /></label>
              <label className="lbl">Plano (antes)<textarea className="field" rows="3" value={edit.item.plano} onChange={campo('plano')} placeholder="Cenas, encontros, pistas a revelar…" /></label>
              <label className="lbl">O que aconteceu (depois)<textarea className="field" rows="4" value={edit.item.resumo} onChange={campo('resumo')} placeholder="Decisões dos jogadores, consequências, pendências…" /></label>
            </>}
            {edit.tipo === 'npc' && <>
              <label className="lbl">Nome<input className="field" data-autofocus required value={edit.item.nome} onChange={campo('nome')} /></label>
              <label className="lbl">Papel na história<input className="field" value={edit.item.papel} onChange={campo('papel')} placeholder="Ex.: Taverneiro, informante da Ordem" /></label>
              <label className="lbl">Atitude com o grupo
                <select className="field" value={edit.item.atitude} onChange={campo('atitude')}>{ATITUDES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
              </label>
              <label className="lbl">PV<input className="field" type="number" min="0" inputMode="numeric" value={edit.item.pv || ''} onChange={campo('pv')} placeholder="—" /></label>
              <label className="lbl">Como luta (aparece no Escudo)<textarea className="field" rows="2" value={edit.item.combate || ''} onChange={campo('combate')} placeholder="Ex.: Faca d6+1 · Luta d8 · foge com metade dos PV" /></label>
              <label className="lbl">Notas<textarea className="field" rows="4" value={edit.item.notas} onChange={campo('notas')} placeholder="Motivação, segredos, como fala…" /></label>
            </>}
            {edit.tipo === 'nota' && <>
              <label className="lbl">Tipo
                <select className="field" value={edit.item.tag} onChange={campo('tag')}>{TAGS_NOTA.map((t) => <option key={t}>{t}</option>)}</select>
              </label>
              <label className="lbl">Título<input className="field" data-autofocus value={edit.item.titulo} onChange={campo('titulo')} /></label>
              <label className="lbl">Texto<textarea className="field" rows="6" value={edit.item.texto} onChange={campo('texto')} /></label>
            </>}
          </form>
        </Modal>
      )}
    </div>
  );
}

function Lista({ titulo, botao, onNovo, vazio, grade, children }) {
  const vazioMesmo = !children || (Array.isArray(children) && children.length === 0);
  return (
    <section className="stack s">
      <div className="flex" style={{ justifyContent: 'space-between' }}>
        <span className="plate">{titulo}</span>
        <button type="button" className="btn solid" onClick={onNovo}>{botao}</button>
      </div>
      {vazioMesmo ? <div className="panel"><p className="muted" style={{ margin: 0 }}>{vazio}</p></div> : <div className={grade ? 'camp-cards' : 'camp-lista'}>{children}</div>}
    </section>
  );
}

// Código e link de convite
export function Convite({ camp, setDb }) {
  const dialog = useDialog();
  const [copiado, setCopiado] = useState(false);
  if (!camp.nuvemId) return <section className="panel"><p className="muted" style={{ margin: 0 }}>Entre na sua conta para gerar o convite desta campanha.</p></section>;
  const link = location.origin + location.pathname + '#entrar/' + camp.codigo;
  const copiar = async () => { try { await navigator.clipboard.writeText(link); setCopiado(true); setTimeout(() => setCopiado(false), 2000); } catch { dialog.avisar({ titulo: 'Link do convite', mensagem: link }); } };
  const novoCodigo = async () => {
    if (!(await dialog.confirmar({ titulo: 'Gerar novo código', mensagem: 'O código e o link antigos param de funcionar. Quem já entrou continua na campanha.', ok: 'Gerar' }))) return;
    const { data, error } = await supabase.rpc('novo_codigo', { c: camp.nuvemId });
    if (error) { dialog.avisar({ titulo: 'Erro', mensagem: error.message }); return; }
    setDb((d) => ({ ...d, campanhas: d.campanhas.map((k) => (k.id === camp.id ? { ...k, codigo: data } : k)) }), { semDesfazer: true });
  };
  return (
    <section className="panel stack s">
      <span className="plate">Convidar jogadores</span>
      <div className="mesa-codigo"><span className="cap muted small">Código</span><span className="disp mesa-cod">{camp.codigo || '……'}</span></div>
      <div className="flex">
        <button type="button" className="btn solid" onClick={copiar}>{copiado ? 'Link copiado' : 'Copiar link de convite'}</button>
        <button type="button" className="btn" onClick={novoCodigo}>Gerar novo código</button>
      </div>
    </section>
  );
}

// Jogadores da campanha e seus personagens
function Jogadores({ camp, nuvem }) {
  const dialog = useDialog();
  const [membros, setMembros] = useState(null);
  const eu = nuvem.user && nuvem.user.id;
  const carregar = useCallback(async () => {
    if (!camp.nuvemId) return;
    const [m, p] = await Promise.all([
      supabase.from('membros').select('usuario_id, papel').eq('campanha_id', camp.nuvemId),
      supabase.from('personagens').select('dono_id, dados').eq('campanha_id', camp.nuvemId)
    ]);
    const ids = (m.data || []).map((x) => x.usuario_id);
    const perf = ids.length ? await supabase.from('perfis').select('id, nome').in('id', ids) : { data: [] };
    const nomes = Object.fromEntries((perf.data || []).map((x) => [x.id, x.nome]));
    setMembros((m.data || []).map((x) => ({ ...x, nome: nomes[x.usuario_id] || 'Jogador', pers: (p.data || []).filter((r) => r.dono_id === x.usuario_id).map((r) => r.dados.nome || 'Sem nome') }))
      .sort((x, y) => (x.papel === 'mestre' ? -1 : y.papel === 'mestre' ? 1 : x.nome.localeCompare(y.nome))));
  }, [camp.nuvemId]);
  useEffect(() => { carregar(); }, [carregar]);
  if (!camp.nuvemId || !nuvem.user) return <div className="panel"><p className="muted" style={{ margin: 0 }}>Entre na sua conta para ver os jogadores.</p></div>;
  const remover = async (m) => {
    if (!(await dialog.confirmar({ titulo: 'Remover jogador', perigo: true, ok: 'Remover', mensagem: `${m.nome} sai da campanha e deixa de ver a mesa e a galeria. Os personagens continuam com ele, sem campanha.` }))) return;
    const { error } = await supabase.from('membros').delete().eq('campanha_id', camp.nuvemId).eq('usuario_id', m.usuario_id);
    if (error) dialog.avisar({ titulo: 'Erro', mensagem: error.message }); else carregar();
  };
  return (
    <section className="stack s">
      <div className="flex" style={{ justifyContent: 'space-between' }}>
        <span className="plate">Jogadores · {membros ? membros.filter((m) => m.papel !== 'mestre').length : '…'}</span>
        <button type="button" className="btn" onClick={carregar}>Atualizar</button>
      </div>
      {!membros ? <p className="muted">Carregando…</p> : membros.length <= 1 ? (
        <div className="panel"><p className="muted" style={{ margin: 0 }}>Ninguém entrou ainda. Envie o link de convite na Visão geral.</p></div>
      ) : (
        <div className="camp-lista">
          {membros.map((m) => (
            <div key={m.usuario_id} className="camp-item estatico">
              <span className="conta-av disp">{m.nome.charAt(0).toUpperCase()}</span>
              <span className="camp-item-txt">
                <b>{m.nome}{m.usuario_id === eu && ' (você)'}</b>
                <span className="muted small">{m.pers.length ? m.pers.join(', ') : 'Ainda sem personagem na campanha'}</span>
              </span>
              <span className={'mesa-papel ' + m.papel}>{m.papel === 'mestre' ? 'Mestre' : 'Jogador'}</span>
              {m.usuario_id !== eu && <button type="button" className="btn sm" onClick={() => remover(m)}>Remover</button>}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
