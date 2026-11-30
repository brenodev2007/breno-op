import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase, subirImagem } from '../nuvem.js';
import { uid, rnd, lerImagem, estadoDe, nomeCompleto } from '../store.js';
import { FASES, MANOBRAS, CONDICOES, FALHA_CRITICA_D8, REGRAS } from '../regras.js';
import { ESC_PER, ESC_ATR, PAVOR } from '../data.js';
import { Modal, useDialog } from '../components/Modal.jsx';

const ADMIN0 = { descricao: '', proxima: '', sessoes: [], npcs: [], notas: [], docs: [], rascunho: '', combate: { rodada: 1, fase: 0, lista: [] } };
const TIPOS_DOC = ['Carta', 'Relatório', 'Recorte de jornal', 'Diário', 'Mapa', 'Pista', 'Outro'];
const DADOS = [4, 6, 8, 10, 12, 20, 100];

// Escudo do Mestre: tudo o que o mestre consulta durante a sessão, numa tela
export default function Escudo({ db, setDb, camp, nuvem, modo }) {
  const dialog = useDialog();
  const a = { ...ADMIN0, ...(camp.admin || {}) };
  a.combate = { ...ADMIN0.combate, ...(a.combate || {}) };
  const [doc, setDoc] = useState(null);        // documento em edição
  const [mostrar, setMostrar] = useState(null); // documento em apresentação
  const [npcAberto, setNpcAberto] = useState(null);
  const [ref, setRef] = useState('condicoes');

  const salvarAdmin = useCallback((fn) => setDb((d) => ({
    ...d,
    campanhas: d.campanhas.map((k) => {
      if (k.id !== camp.id) return k;
      const n = JSON.parse(JSON.stringify({ ...ADMIN0, ...(k.admin || {}) }));
      n.combate = { ...ADMIN0.combate, ...(n.combate || {}) };
      fn(n);
      return { ...k, admin: n };
    })
  })), [camp.id, setDb]);

  if (modo !== 'mestre' || camp.papel === 'jogador') return <Aviso txt="Só o mestre da campanha acessa o escudo." />;
  if (camp.virtual) return <Aviso txt="Crie uma campanha para usar o Escudo do Mestre." link="#inicio" botao="Criar campanha" />;

  // ---- documentos ----
  const guardarDoc = () => {
    salvarAdmin((n) => { const i = n.docs.findIndex((x) => x.id === doc.id); if (i >= 0) n.docs[i] = doc; else n.docs.unshift(doc); });
    setDoc(null);
  };
  const apagarDoc = async () => {
    if (!(await dialog.confirmar({ titulo: 'Apagar documento', mensagem: `"${doc.titulo || 'Sem título'}" será removido.`, ok: 'Apagar', perigo: true }))) return;
    salvarAdmin((n) => { n.docs = n.docs.filter((x) => x.id !== doc.id); });
    setDoc(null);
  };
  const imagemDoc = async (ev) => {
    const f = ev.target.files[0]; ev.target.value = ''; if (!f) return;
    try {
      let url = await lerImagem(f, 1600, 0.82);
      if (nuvem.user) { try { url = await subirImagem(nuvem.user.id, url); } catch { /* sobe na próxima sincronização */ } }
      setDoc((d) => ({ ...d, imagem: url }));
    } catch { dialog.avisar({ titulo: 'Imagem inválida', mensagem: 'Use JPG, PNG ou WebP.' }); }
  };

  return (
    <div className="stack escudo">
      <section className="head" style={{ marginBottom: 0 }}>
        <h1 className="disp">Escudo do Mestre</h1>
        <span className="muted">{camp.nome}</span>
        <a className="btn ml" href="#mesa">Abrir o mapa</a>
      </section>

      <div className="escudo-grid">
        <Combate a={a} camp={camp} nuvem={nuvem} salvarAdmin={salvarAdmin} />
        <Rolador />

        <section className="panel escudo-painel">
          <div className="escudo-topo">
            <span className="plate">NPCs</span>
            <a className="btn sm ml" href="#campanha" title="Criar e editar NPCs na Campanha">Gerenciar</a>
          </div>
          {!a.npcs.length ? <p className="muted small" style={{ margin: 0 }}>Nenhum NPC. Crie em Campanha → NPCs.</p> : (
            <ul className="escudo-npcs">
              {a.npcs.map((n) => (
                <li key={n.id}>
                  <button type="button" className="escudo-npc" onClick={() => setNpcAberto(npcAberto === n.id ? null : n.id)} aria-expanded={npcAberto === n.id}>
                    <span className={'atitude-dot ' + n.atitude} aria-hidden="true" />
                    <b className="ellipsis">{n.nome || 'Sem nome'}</b>
                    <span className="muted small ellipsis">{n.papel}</span>
                    {n.pv ? <span className="escudo-npc-pv">{n.pv} PV</span> : null}
                  </button>
                  {npcAberto === n.id && (
                    <div className="escudo-npc-det">
                      {n.combate && <p><span className="cap muted small">Combate</span><br />{n.combate}</p>}
                      {n.notas && <p className="muted">{n.notas}</p>}
                      <button type="button" className="btn sm" onClick={() => salvarAdmin((x) => { x.combate.lista.push({ id: uid('cb'), nome: n.nome || 'NPC', tipo: 'npc', pv: +n.pv || 0, pvMax: +n.pv || 0, agiu: false }); })}>Pôr no combate</button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel escudo-painel">
          <div className="escudo-topo">
            <span className="plate">Documentos</span>
            <button type="button" className="btn sm solid ml" onClick={() => setDoc({ id: uid('d'), titulo: '', tipo: 'Carta', texto: '', imagem: null })}>+ Novo</button>
          </div>
          {!a.docs.length ? <p className="muted small" style={{ margin: 0 }}>Cartas, recortes, relatórios e mapas para entregar aos jogadores. Use “Mostrar” para exibir em tela cheia na mesa.</p> : (
            <ul className="escudo-docs">
              {a.docs.map((d) => (
                <li key={d.id}>
                  <span className="escudo-doc-txt">
                    <b className="ellipsis">{d.titulo || 'Sem título'}</b>
                    <span className="cap muted small">{d.tipo}{d.imagem ? ' · imagem' : ''}</span>
                  </span>
                  <button type="button" className="btn sm" onClick={() => setDoc(d)}>Editar</button>
                  <button type="button" className="btn sm solid" onClick={() => setMostrar(d)}>Mostrar</button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel escudo-painel escudo-largo">
          <div className="escudo-topo"><span className="plate">Regras rápidas</span></div>
          <div className="escudo-ref-abas" role="tablist">
            {[['condicoes', 'Condições'], ['combate', 'Combate'], ['manobras', 'Manobras'], ['testes', 'Testes e DTs'], ['falha', 'Falha crítica'], ['pavor', 'Lesão, trauma e pavor']].map(([k, l]) => (
              <button key={k} type="button" role="tab" aria-selected={ref === k} className={ref === k ? 'on' : ''} onClick={() => setRef(k)}>{l}</button>
            ))}
          </div>
          <Referencia ref_={ref} />
        </section>

        <section className="panel escudo-painel escudo-largo">
          <div className="escudo-topo"><span className="plate">Anotações da sessão</span><span className="muted small ml">salva sozinho · só você vê</span></div>
          <textarea className="field escudo-rascunho" rows="7" value={a.rascunho} placeholder="Nomes improvisados, decisões dos jogadores, o que lembrar para depois…"
            onChange={(e) => { const v = e.target.value; salvarAdmin((n) => { n.rascunho = v; }); }} />
        </section>
      </div>

      {doc && (
        <Modal titulo="Documento" onClose={() => setDoc(null)}
          acoes={<>
            {a.docs.some((x) => x.id === doc.id) && <button type="button" className="btn danger" style={{ marginRight: 'auto' }} onClick={apagarDoc}>Apagar</button>}
            <button type="button" className="btn" onClick={() => setDoc(null)}>Cancelar</button>
            <button type="submit" form="form-doc" className="btn solid">Salvar</button>
          </>}>
          <form id="form-doc" className="stack s" onSubmit={(e) => { e.preventDefault(); guardarDoc(); }}>
            <label className="lbl">Título<input className="field" data-autofocus required value={doc.titulo} onChange={(e) => setDoc({ ...doc, titulo: e.target.value })} placeholder="Ex.: Carta encontrada no farol" /></label>
            <label className="lbl">Tipo<select className="field" value={doc.tipo} onChange={(e) => setDoc({ ...doc, tipo: e.target.value })}>{TIPOS_DOC.map((t) => <option key={t}>{t}</option>)}</select></label>
            <label className="lbl">Texto (o que os jogadores leem)<textarea className="field" rows="8" value={doc.texto} onChange={(e) => setDoc({ ...doc, texto: e.target.value })} /></label>
            <div className="flex">
              <label className="btn">{doc.imagem ? 'Trocar imagem' : 'Anexar imagem'}<input type="file" accept="image/*" className="sr" onChange={imagemDoc} /></label>
              {doc.imagem && <button type="button" className="btn" onClick={() => setDoc({ ...doc, imagem: null })}>Remover imagem</button>}
            </div>
            {doc.imagem && <img src={doc.imagem} alt="" className="escudo-doc-prev" />}
          </form>
        </Modal>
      )}

      {mostrar && <Apresentacao doc={mostrar} fechar={() => setMostrar(null)} />}
    </div>
  );
}

// ---- Rastreador de combate em fases (o sistema não usa iniciativa) ----
export function Combate({ a, camp, nuvem, salvarAdmin }) {
  const c = a.combate;
  const [nome, setNome] = useState('');
  const [carregando, setCarregando] = useState(false);
  const mudar = (fn) => salvarAdmin((n) => fn(n.combate));
  const add = (e) => { e.preventDefault(); const v = nome.trim(); if (!v) return; mudar((x) => { x.lista.push({ id: uid('cb'), nome: v, tipo: 'npc', pv: 0, pvMax: 0, agiu: false }); }); setNome(''); };
  const trazerJogadores = async () => {
    if (!camp.nuvemId || !nuvem.user) return;
    setCarregando(true);
    const { data } = await supabase.from('personagens').select('id, dados').eq('campanha_id', camp.nuvemId);
    setCarregando(false);
    mudar((x) => {
      (data || []).forEach((r) => {
        if (x.lista.some((i) => i.ref === r.id)) return;
        const e = estadoDe(r.dados);
        x.lista.unshift({ id: uid('cb'), ref: r.id, nome: nomeCompleto(r.dados) || 'PJ', tipo: 'pj', pv: e.pv, pvMax: +r.dados.pv || 0, agiu: false });
      });
    });
  };
  const proxFase = () => mudar((x) => { if (x.fase < FASES.length - 1) x.fase += 1; else { x.fase = 0; x.rodada += 1; x.lista.forEach((i) => { i.agiu = false; }); } });
  const fase = FASES[c.fase] || FASES[0];
  const ativos = c.lista.filter((i) => !(i.tipo === 'npc' && i.pvMax > 0 && i.pv <= 0)).length;

  return (
    <section className="panel escudo-painel escudo-combate">
      <div className="escudo-topo">
        <span className="plate">Combate</span>
        <span className="escudo-rodada ml">Rodada <b>{c.rodada}</b></span>
      </div>
      <div className="escudo-fases" role="list">
        {FASES.map((f, i) => (
          <button key={f.nome} type="button" role="listitem" className={'escudo-fase' + (i === c.fase ? ' on' : '') + (i < c.fase ? ' feita' : '')} onClick={() => mudar((x) => { x.fase = i; })} title={f.desc}>
            <span className="cap">{i + 1}. {f.nome}</span>
          </button>
        ))}
      </div>
      <p className="muted small" style={{ margin: 0 }}><b style={{ color: 'var(--tx)' }}>{fase.nome}:</b> {fase.desc}. Quem agiu numa fase não age nas seguintes.</p>

      {c.lista.length > 0 && (
        <ul className="escudo-comb">
          {c.lista.map((i) => (
            <li key={i.id} className={(i.agiu ? 'agiu ' : '') + (i.tipo === 'npc' && i.pvMax > 0 && i.pv <= 0 ? 'caido' : '')}>
              <label className="escudo-agiu" title="Já agiu nesta rodada">
                <input type="checkbox" checked={!!i.agiu} onChange={() => mudar((x) => { const t = x.lista.find((y) => y.id === i.id); t.agiu = !t.agiu; })} />
              </label>
              <span className={'escudo-tipo ' + i.tipo}>{i.tipo === 'pj' ? 'PJ' : 'NPC'}</span>
              <b className="ellipsis">{i.nome}</b>
              {i.tipo === 'npc' ? (
                <span className="escudo-pv">
                  <button type="button" className="btn sm sq-sm" aria-label={'Tirar 1 PV de ' + i.nome} onClick={() => mudar((x) => { const t = x.lista.find((y) => y.id === i.id); t.pv = Math.max(0, t.pv - 1); })}>−</button>
                  <input className="field slim" type="number" inputMode="numeric" aria-label={'PV de ' + i.nome} value={i.pv} onChange={(e) => { const v = parseInt(e.target.value, 10) || 0; mudar((x) => { const t = x.lista.find((y) => y.id === i.id); t.pv = v; if (!t.pvMax || v > t.pvMax) t.pvMax = v; }); }} />
                  <button type="button" className="btn sm sq-sm" aria-label={'Dar 1 PV a ' + i.nome} onClick={() => mudar((x) => { const t = x.lista.find((y) => y.id === i.id); t.pv += 1; })}>+</button>
                </span>
              ) : <span className="muted small">{i.pv}/{i.pvMax} PV</span>}
              <button type="button" className="x" aria-label={'Tirar ' + i.nome + ' do combate'} onClick={() => mudar((x) => { x.lista = x.lista.filter((y) => y.id !== i.id); })}>✕</button>
            </li>
          ))}
        </ul>
      )}

      <form className="escudo-add" onSubmit={add}>
        <input className="field slim" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Adicionar inimigo ou NPC" aria-label="Nome do combatente" />
        <button type="submit" className="btn sm">Adicionar</button>
      </form>
      <div className="flex">
        {camp.nuvemId && <button type="button" className="btn sm" onClick={trazerJogadores} disabled={carregando}>{carregando ? 'Buscando…' : 'Trazer jogadores'}</button>}
        <button type="button" className="btn sm solid" onClick={proxFase} disabled={!c.lista.length}>{c.fase < FASES.length - 1 ? 'Próxima fase →' : 'Nova rodada →'}</button>
        {c.lista.length > 0 && <span className="muted small">{ativos} de pé</span>}
        <button type="button" className="btn sm ml" onClick={() => mudar((x) => { x.rodada = 1; x.fase = 0; x.lista = []; })}>Encerrar combate</button>
      </div>
    </section>
  );
}

// ---- Rolador de dados do mestre (rolagens secretas) ----
export function Rolador({ titulo = 'Dados secretos', dica = 'Ninguém vê estas rolagens.', onRolar } = {}) {
  const [qtd, setQtd] = useState(1);
  const [mod, setMod] = useState(0);
  const [hist, setHist] = useState([]);
  const rolar = (d) => {
    const vals = Array.from({ length: qtd }, () => rnd(d));
    const total = vals.reduce((s, v) => s + v, 0) + mod;
    if (onRolar) onRolar({ txt: `${qtd}d${d}${mod ? (mod > 0 ? '+' : '') + mod : ''}`, total, vals });
    setHist((h) => [{ id: Date.now() + Math.random(), txt: `${qtd}d${d}${mod ? (mod > 0 ? '+' : '') + mod : ''}`, vals, total, max: vals.every((v) => v === d), min: vals.every((v) => v === 1) }, ...h].slice(0, 12));
  };
  const u = hist[0];
  return (
    <section className="panel escudo-painel">
      <div className="escudo-topo"><span className="plate">{titulo}</span>{hist.length > 0 && <button type="button" className="btn sm ml" onClick={() => setHist([])}>Limpar</button>}</div>
      <div className="escudo-dados">
        {DADOS.map((d) => <button key={d} type="button" className="btn" onClick={() => rolar(d)}>d{d}</button>)}
      </div>
      <div className="flex">
        <label className="escudo-num">Quantidade<input className="field slim" type="number" min="1" max="20" value={qtd} onChange={(e) => setQtd(Math.max(1, Math.min(20, parseInt(e.target.value, 10) || 1)))} /></label>
        <label className="escudo-num">Modificador<input className="field slim" type="number" value={mod} onChange={(e) => setMod(parseInt(e.target.value, 10) || 0)} /></label>
      </div>
      <div className={'escudo-res' + (u ? '' : ' vazio')} aria-live="polite">
        {u ? <>
          <span className="cap muted small">{u.txt}</span>
          <b className={'disp' + (u.max ? ' bom' : u.min ? ' ruim' : '')}>{u.total}</b>
          {u.vals.length > 1 && <span className="muted small">[{u.vals.join(', ')}]</span>}
        </> : <span className="muted small">{dica}</span>}
      </div>
      {hist.length > 1 && <p className="muted small escudo-hist">{hist.slice(1).map((h) => `${h.txt} → ${h.total}`).join(' · ')}</p>}
    </section>
  );
}

export function Referencia({ ref_ }) {
  if (ref_ === 'condicoes') return <dl className="escudo-dl">{CONDICOES.map((c) => <div key={c.id}><dt>{c.nome}</dt><dd>{c.desc}</dd></div>)}</dl>;
  if (ref_ === 'combate') return (
    <dl className="escudo-dl">
      {FASES.map((f, i) => <div key={f.nome}><dt>{i + 1}. {f.nome}</dt><dd>{f.desc}</dd></div>)}
      <div><dt>Regra geral</dt><dd>Sem iniciativa: a rodada segue as fases em ordem. Quem agiu numa fase não age nas seguintes da mesma rodada.</dd></div>
      <div><dt>Armadura</dt><dd>Gastar 1 ponto reduz {REGRAS.armaduraReduz} de dano (não recupera no playtest).</dd></div>
      <div><dt>Alcance longo</dt><dd>DT +{REGRAS.alcanceLongo}.</dd></div>
    </dl>
  );
  if (ref_ === 'manobras') return <dl className="escudo-dl">{MANOBRAS.map(([n, d]) => <div key={n}><dt>{n}</dt><dd>{d}</dd></div>)}</dl>;
  if (ref_ === 'testes') return (
    <dl className="escudo-dl">
      <div><dt>DT padrão</dt><dd>{REGRAS.dtPadrao}. Escala: {REGRAS.dts.filter(Boolean).join(' · ')}.</dd></div>
      <div><dt>Dados</dt><dd>Máximo de {REGRAS.maxDadosRolados} dados rolados e {REGRAS.maxDadosSomados} somados por teste.</dd></div>
      <div><dt>Atributos</dt><dd>{Object.entries(ESC_ATR).map(([d, t]) => `d${d} ${t}`).join(' · ')}</dd></div>
      <div><dt>Perícias</dt><dd>{Object.entries(ESC_PER).map(([d, t]) => `d${d} ${t}`).join(' · ')}</dd></div>
      <div><dt>Passos</dt><dd>+1 passo sobe o dado (d4→d6→d8→d10→d12); −1 passo desce.</dd></div>
    </dl>
  );
  if (ref_ === 'falha') return <ol className="escudo-ol">{FALHA_CRITICA_D8.map((t, i) => <li key={i}><b>{i + 1}</b> {t}</li>)}</ol>;
  return (
    <dl className="escudo-dl">
      <div><dt>0 PV</dt><dd>Teste de Lesão. DT +{REGRAS.aumentoPorTeste} por teste já feito na cena.</dd></div>
      <div><dt>0 PD</dt><dd>Teste de Trauma. DT +{REGRAS.aumentoPorTeste} por teste já feito na cena.</dd></div>
      <div><dt>Pavor</dt><dd>Ao receber: d{REGRAS.pavorInicial}; de novo: +1 passo (até d12). Reduzir: −1 passo; abaixo de d4, acaba. Escala: {PAVOR.filter(Boolean).map((d) => 'd' + d).join(' → ')}.</dd></div>
    </dl>
  );
}

// ---- Apresentação de documento em tela cheia (para mostrar aos jogadores na mesa) ----
export function Apresentacao({ doc, fechar }) {
  const el = useRef(null);
  const fecharRef = useRef(fechar); fecharRef.current = fechar;
  // Roda uma vez só (antes rodava a cada render da Mesa e derrubava a tela cheia).
  // Se a página já está em tela cheia (botão da Mesa ou F11), não mexe: o documento já cobre tudo.
  useEffect(() => {
    const f = (e) => { if (e.key === 'Escape') fecharRef.current(); };
    window.addEventListener('keydown', f);
    const jaCheia = !!document.fullscreenElement || (window.innerHeight >= screen.height - 2 && window.innerWidth >= screen.width - 2);
    let minha = false;
    if (!jaCheia) {
      try { if (el.current && el.current.requestFullscreen) { minha = true; el.current.requestFullscreen().catch(() => { minha = false; }); } } catch { minha = false; }
    }
    return () => {
      window.removeEventListener('keydown', f);
      // só sai da tela cheia que ela mesma abriu
      try { if (minha && document.fullscreenElement === el.current) document.exitFullscreen(); } catch { /* ok */ }
    };
  }, []);
  return (
    <div className="apresenta" ref={el} role="dialog" aria-modal="true" aria-label={doc.titulo}>
      <button type="button" className="btn apresenta-fechar" onClick={fechar}>Fechar</button>
      <article className="apresenta-papel">
        <span className="cap apresenta-tipo">{doc.tipo}</span>
        <h2 className="disp">{doc.titulo}</h2>
        {doc.imagem && <img src={doc.imagem} alt="" />}
        {doc.texto && <div className="apresenta-texto">{doc.texto}</div>}
      </article>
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

// Dados de administração da campanha (sessões, NPCs, documentos, combate, notas) com valores padrão
export const adminDe = (camp) => { const a = { ...ADMIN0, ...(camp.admin || {}) }; a.combate = { ...ADMIN0.combate, ...(a.combate || {}) }; return a; };
export function useAdmin(camp, setDb) {
  return useCallback((fn) => setDb((d) => ({
    ...d,
    campanhas: d.campanhas.map((k) => {
      if (k.id !== camp.id) return k;
      const n = JSON.parse(JSON.stringify({ ...ADMIN0, ...(k.admin || {}) }));
      n.combate = { ...ADMIN0.combate, ...(n.combate || {}) };
      fn(n);
      return { ...k, admin: n };
    })
  })), [camp.id, setDb]);
}

const ABAS_REGRAS = [['condicoes', 'Condições'], ['combate', 'Combate'], ['manobras', 'Manobras'], ['testes', 'Testes e DTs'], ['falha', 'Falha crítica'], ['pavor', 'Lesão, trauma e pavor']];
// Regras rápidas com abas (usado no Escudo e na barra lateral da Mesa)
export function RegrasRapidas() {
  const [ref, setRef] = useState('condicoes');
  return (
    <div className="stack s">
      <div className="escudo-ref-abas" role="tablist">
        {ABAS_REGRAS.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={ref === k} className={ref === k ? 'on' : ''} onClick={() => setRef(k)}>{l}</button>)}
      </div>
      <Referencia ref_={ref} />
    </div>
  );
}
