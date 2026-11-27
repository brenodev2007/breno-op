import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../nuvem.js';
import { estadoDe, normalizar, nomeCompleto, clone } from '../store.js';
import { ATRS, PERICIAS_BASE } from '../data.js';
import { condicao } from '../regras.js';
import { Avatar } from '../ui.jsx';
import { useDialog } from '../components/Modal.jsx';
import { sairOuApagar } from '../components/CampanhaBar.jsx';

const VIDA = { teste_lesao: ['0 PV · Teste de Lesão', 'danger'], moribundo: ['Moribundo', 'danger'], inconsciente: ['Inconsciente', 'warn'], morte_lenta: ['Morte lenta', 'danger'], morto: ['Morto', 'dead'] };
const MENTE = { teste_trauma: ['0 PD · Teste de Trauma', 'danger'], resistiu: ['Resistiu', 'warn'], colapso: ['Colapso', 'dead'] };

// Painel do mestre: todos os personagens da campanha, ao vivo
export default function Mesa({ camp, nuvem, setDb, db }) {
  const dialog = useDialog();
  const [fichas, setFichas] = useState([]);
  const [membros, setMembros] = useState([]);
  const [carregando, setCarregando] = useState(true);
  const [aberta, setAberta] = useState(null);
  const [copiado, setCopiado] = useState(false);
  const cid = camp.nuvemId;
  const eu = nuvem.user && nuvem.user.id;

  const carregar = useCallback(async () => {
    if (!cid) return;
    const [p, m] = await Promise.all([
      supabase.from('personagens').select('id, dono_id, dados, atualizado_em').eq('campanha_id', cid),
      supabase.from('membros').select('usuario_id, papel').eq('campanha_id', cid)
    ]);
    const ids = (m.data || []).map((x) => x.usuario_id);
    const perf = ids.length ? await supabase.from('perfis').select('id, nome').in('id', ids) : { data: [] };
    const nomes = Object.fromEntries((perf.data || []).map((x) => [x.id, x.nome]));
    setMembros((m.data || []).map((x) => ({ ...x, nome: nomes[x.usuario_id] || 'Jogador' })));
    setFichas((p.data || []).map((r) => ({ ...r, jogador: nomes[r.dono_id] || '—' })).sort((a, b) => (a.dados.nome || '').localeCompare(b.dados.nome || '')));
    setCarregando(false);
  }, [cid]);

  useEffect(() => {
    if (!cid || !nuvem.user) return undefined;
    carregar();
    let t;
    const ch = supabase.channel('mesa-' + cid)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'personagens', filter: 'campanha_id=eq.' + cid }, () => { clearTimeout(t); t = setTimeout(carregar, 250); })
      .subscribe();
    return () => { clearTimeout(t); supabase.removeChannel(ch); };
  }, [cid, nuvem.user, carregar]);

  if (!nuvem.user) return <Aviso txt="Entre na sua conta para usar a Mesa do Mestre." link="#ajustes" botao="Ir para a conta" />;
  if (!cid) return <Aviso txt="Esta campanha ainda está sendo enviada para a nuvem. Aguarde alguns segundos…" />;
  if (camp.papel !== 'mestre') return <Aviso txt="Só o mestre da campanha vê esta tela." link="#ficha" botao="Ir para a ficha" />;

  // altera a ficha de um jogador direto na nuvem
  const alterar = async (r, fn) => {
    const dados = clone(r.dados); dados.estado = estadoDe(dados); fn(dados.estado, dados); normalizar(dados.estado);
    const atualizado_em = new Date().toISOString();
    setFichas((fs) => fs.map((x) => (x.id === r.id ? { ...x, dados, atualizado_em } : x)));
    const { error } = await supabase.from('personagens').update({ dados, atualizado_em }).eq('id', r.id);
    if (error) { dialog.avisar({ titulo: 'Não foi possível salvar', mensagem: error.message }); carregar(); }
  };
  const link = location.origin + location.pathname + '#entrar/' + camp.codigo;
  const copiar = async () => { try { await navigator.clipboard.writeText(link); setCopiado(true); setTimeout(() => setCopiado(false), 2000); } catch { dialog.avisar({ titulo: 'Link do convite', mensagem: link }); } };
  const novoCodigo = async () => {
    if (!(await dialog.confirmar({ titulo: 'Gerar novo código', mensagem: 'O código e o link antigos param de funcionar. Quem já entrou continua na campanha.', ok: 'Gerar' }))) return;
    const { data, error } = await supabase.rpc('novo_codigo', { c: cid });
    if (error) { dialog.avisar({ titulo: 'Erro', mensagem: error.message }); return; }
    setDb((d) => ({ ...d, campanhas: d.campanhas.map((k) => (k.id === camp.id ? { ...k, codigo: data } : k)) }), { semDesfazer: true });
  };
  const remover = async (m) => {
    if (!(await dialog.confirmar({ titulo: 'Remover jogador', perigo: true, ok: 'Remover', mensagem: `${m.nome} sai da campanha e deixa de ver as fichas e a galeria. As fichas dele continuam com ele.` }))) return;
    const { error } = await supabase.from('membros').delete().eq('campanha_id', cid).eq('usuario_id', m.usuario_id);
    if (error) dialog.avisar({ titulo: 'Erro', mensagem: error.message }); else carregar();
  };

  const vivos = fichas.filter((r) => estadoDe(r.dados).vida !== 'morto');
  const alerta = fichas.filter((r) => { const e = estadoDe(r.dados); return VIDA[e.vida] || MENTE[e.mente]; }).length;

  return (
    <div className="stack">
      <section className="head" style={{ marginBottom: 0 }}>
        <h1 className="disp">Mesa do Mestre</h1>
        <span className="muted">{camp.nome}</span>
        <span className="mesa-resumo ml">
          <b>{vivos.length}</b> de pé · <b>{fichas.length}</b> fichas{alerta > 0 && <> · <b className="mesa-alerta">{alerta} em perigo</b></>}
        </span>
      </section>

      <div className="mesa-topo">
        <section className="panel mesa-convite">
          <span className="plate">Convidar jogadores</span>
          <div className="mesa-codigo">
            <span className="cap muted small">Código</span>
            <span className="disp mesa-cod">{camp.codigo || '……'}</span>
          </div>
          <div className="flex">
            <button type="button" className="btn solid" onClick={copiar}>{copiado ? '✓ Link copiado' : '🔗 Copiar link de convite'}</button>
            <button type="button" className="btn" onClick={novoCodigo}>Gerar novo código</button>
          </div>
          <p className="muted small" style={{ margin: 0 }}>O jogador abre o link (ou digita o código em “Entrar com código”), faz login e já cai na campanha.</p>
        </section>
        <section className="panel mesa-membros">
          <span className="plate">Na mesa · {membros.length}</span>
          <ul>
            {membros.map((m) => (
              <li key={m.usuario_id}>
                <span className={'mesa-papel ' + m.papel}>{m.papel === 'mestre' ? 'Mestre' : 'Jogador'}</span>
                <span className="ellipsis">{m.nome}{m.usuario_id === eu && ' (você)'}</span>
                <span className="muted small ml">{fichas.filter((f) => f.dono_id === m.usuario_id).length} ficha(s)</span>
                {m.usuario_id !== eu && <button type="button" className="x" aria-label={'Remover ' + m.nome} title="Remover da campanha" onClick={() => remover(m)}>✕</button>}
              </li>
            ))}
          </ul>
        </section>
      </div>

      {carregando ? <p className="muted">Carregando a mesa…</p> : fichas.length === 0 ? (
        <div className="panel"><p style={{ margin: 0 }}>Nenhuma ficha na campanha ainda. Convide os jogadores e peça para criarem os personagens dentro dela.</p></div>
      ) : (
        <div className="pcards mesa-grid">
          {fichas.map((r) => {
            const c = r.dados, e = estadoDe(c);
            const perigo = VIDA[e.vida] || MENTE[e.mente];
            return (
              <article key={r.id} className={'pcard mesa-pcard' + (perigo ? ' perigo' : '') + (e.vida === 'morto' ? ' morto' : '')}>
                <div className="pcard-art">
                  {c.retrato ? <img src={c.retrato} alt="" /> : <span className="disp">{(c.nome || '?').charAt(0).toUpperCase()}</span>}
                  <span className="pcard-nv cap">Nv {c.nivel}</span>
                  <span className={'pcard-dono cap' + (r.dono_id === eu ? ' meu' : '')}>{r.dono_id === eu ? 'Seu personagem' : '🎲 ' + r.jogador}</span>
                </div>
                <div className="pcard-body">
                  <span className="disp pcard-nome ellipsis">{nomeCompleto(c) || 'Sem nome'}</span>
                  <span className="cap muted pcard-meta ellipsis">{c.perfil} · {c.vocacao || 'sem vocação'}</span>
                  <Recurso rot="PV" cls="pv" v={e.pv} max={c.pv} onMenos={() => alterar(r, (s) => { s.pv = Math.max(0, s.pv - 1); })} onMais={() => alterar(r, (s, p) => { s.pv = Math.min(p.pv, s.pv + 1); })} />
                  <Recurso rot="PD" cls="pd" v={e.pd} max={c.pd} onMenos={() => alterar(r, (s) => { s.pd = Math.max(0, s.pd - 1); })} onMais={() => alterar(r, (s, p) => { s.pd = Math.min(p.pd, s.pd + 1); })} />
                  <div className="flex mesa-conds">
                    {VIDA[e.vida] && <span className={'badge ' + VIDA[e.vida][1]}>{VIDA[e.vida][0]}</span>}
                    {MENTE[e.mente] && <span className={'badge ' + MENTE[e.mente][1]}>{MENTE[e.mente][0]}</span>}
                    {e.condicoes.map((id) => condicao(id) && <span key={id} className="badge cond">{condicao(id).nome}</span>)}
                    {!perigo && !e.condicoes.length && <span className="muted small">Sem condições</span>}
                  </div>
                  <div className="mesa-atr">
                    {ATRS.map((a) => <span key={a}><span className="cap muted">{a}</span> d{c.atr[a]}</span>)}
                    <span><span className="cap muted">Arm.</span> {c.armadura || 0}</span>
                  </div>
                  {aberta === r.id && <Detalhes c={c} />}
                  <div className="mesa-pe">
                    <button type="button" className="pcard-cta cap mesa-ver" onClick={() => setAberta(aberta === r.id ? null : r.id)}>{aberta === r.id ? 'Fechar detalhes ↑' : 'Ver detalhes ↓'}</button>
                    <span className="muted small">{new Date(r.atualizado_em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
      <section className="panel zona-perigo">
        <div>
          <b>Apagar esta campanha</b>
          <p className="muted small" style={{ margin: '4px 0 0' }}>Remove a campanha, as fichas e a galeria para todos. Os jogadores saem da mesa.</p>
        </div>
        <button type="button" className="btn danger" onClick={() => sairOuApagar({ camp, db, setDb, nuvem, dialog })}>Apagar campanha</button>
      </section>
    </div>
  );
}

function Recurso({ rot, cls, v, max, onMenos, onMais }) {
  const pct = max ? Math.max(0, Math.min(100, (v / max) * 100)) : 0;
  return (
    <div className="mesa-rec">
      <span className="cap">{rot}</span>
      <button type="button" className="btn sm sq-sm" aria-label={'Tirar 1 ' + rot} onClick={onMenos}>−</button>
      <div className={'pbar ' + cls}><i style={{ width: pct + '%' }} /></div>
      <button type="button" className="btn sm sq-sm" aria-label={'Dar 1 ' + rot} onClick={onMais}>+</button>
      <b className="pbar-v">{v}/{max || 0}</b>
    </div>
  );
}

function Detalhes({ c }) {
  const trein = PERICIAS_BASE.filter(([n]) => c.pericias && c.pericias[n] > 4);
  return (
    <div className="mesa-det">
      {c.conceito && <p style={{ margin: 0 }}><i>{c.conceito}</i></p>}
      <div><span className="cap muted small">Perícias treinadas</span>
        <p style={{ margin: '4px 0 0' }}>{trein.length ? trein.map(([n]) => `${n}${c.esp?.[n] ? ' (' + c.esp[n] + ')' : ''} d${c.pericias[n]}`).join(' · ') : '—'}</p></div>
      <div><span className="cap muted small">Habilidades</span>
        {(c.habilidades || []).length ? <ul>{c.habilidades.map((h, i) => <li key={i}><b>{h.nome}</b>{h.texto && ' — ' + h.texto}</li>)}</ul> : <p style={{ margin: '4px 0 0' }}>—</p>}</div>
      <div><span className="cap muted small">Inventário</span>
        <p style={{ margin: '4px 0 0' }}>{(c.inventario || []).length ? c.inventario.map((i) => i.nome + (i.qtd > 1 ? ' ×' + i.qtd : '')).join(' · ') : '—'}</p></div>
      {(c.marcas || []).filter((m) => !m.curada).length > 0 && (
        <div><span className="cap muted small">Lesões e traumas</span>
          <p style={{ margin: '4px 0 0' }}>{c.marcas.filter((m) => !m.curada).map((m) => m.nome).join(' · ')}</p></div>
      )}
    </div>
  );
}

function Aviso({ txt, link, botao }) {
  return (
    <div className="narrow"><div className="panel stack s" style={{ maxWidth: 560 }}>
      <p style={{ margin: 0 }}>{txt}</p>
      {link && <a className="btn solid" style={{ alignSelf: 'flex-start' }} href={link}>{botao}</a>}
    </div></div>
  );
}
