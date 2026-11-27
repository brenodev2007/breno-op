import { useEffect, useState } from 'react';
import { lerImagem, uid, agora, tamanhoDB } from '../store.js';
import { Modal, useDialog } from '../components/Modal.jsx';

const TAGS = ['Mapa', 'Pista', 'NPC', 'Lugar', 'Criatura', 'Outro'];
const LIMITE = 5 * 1024 * 1024; // ~5 MB, limite típico do localStorage
const mb = (b) => (b / 1024 / 1024).toFixed(1).replace('.', ',') + ' MB';

// Galeria de imagens da campanha (mapas, pistas, NPCs…)
export default function Galeria({ db, setDb, camp, doGrupo }) {
  const dialog = useDialog();
  const [filtro, setFiltro] = useState('Todas');
  const [q, setQ] = useState('');
  const [aberta, setAberta] = useState(null);
  const [enviando, setEnviando] = useState(0);

  const todas = db.galeria.filter((g) => g.campanhaId === camp.id);
  const busca = q.toLowerCase();
  const vis = todas.filter((g) => (filtro === 'Todas' || g.tag === filtro) && (!busca || (g.titulo + ' ' + g.legenda).toLowerCase().includes(busca)));
  const usado = tamanhoDB(db);
  const atual = vis.find((g) => g.id === aberta);
  const idx = atual ? vis.indexOf(atual) : -1;
  const sessoes = doGrupo.flatMap((c) => (c.sessoes || []).map((s) => ({ v: `${c.nome} · Sessão ${s.numero}${s.titulo ? ' — ' + s.titulo : ''}` })));

  useEffect(() => {
    if (!atual) return undefined;
    const f = (e) => { if (e.key === 'ArrowRight' && idx < vis.length - 1) setAberta(vis[idx + 1].id); if (e.key === 'ArrowLeft' && idx > 0) setAberta(vis[idx - 1].id); };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  });

  const enviar = async (ev) => {
    const files = [...ev.target.files]; ev.target.value = ''; if (!files.length) return;
    setEnviando(files.length);
    const novas = [];
    for (const f of files) {
      try {
        const url = await lerImagem(f, 1280, 0.78);
        novas.push({ id: uid('g'), campanhaId: camp.id, url, titulo: f.name.replace(/\.[^.]+$/, ''), legenda: '', tag: filtro === 'Todas' ? 'Outro' : filtro, sessao: '', quando: agora() });
      } catch (e) { /* ignora arquivo inválido */ }
    }
    setEnviando(0);
    if (novas.length < files.length) dialog.avisar({ titulo: 'Algumas imagens falharam', mensagem: `${files.length - novas.length} arquivo(s) não puderam ser lidos. Use JPG, PNG ou WebP.` });
    const total = usado + novas.reduce((s, g) => s + g.url.length, 0);
    if (total > LIMITE * 0.95 && !(await dialog.confirmar({ titulo: 'Espaço quase cheio', ok: 'Adicionar mesmo assim',
      mensagem: `O navegador guarda cerca de 5 MB. Com essas imagens ficaria em ${mb(total)} e pode não salvar. Faça um backup antes ou remova imagens antigas.` }))) return;
    setDb((d) => ({ ...d, galeria: [...novas, ...d.galeria] }));
  };
  const editar = (k) => (ev) => { const v = ev.target.value; setDb((d) => ({ ...d, galeria: d.galeria.map((g) => (g.id === atual.id ? { ...g, [k]: v } : g)) })); };
  const apagar = async () => {
    if (!(await dialog.confirmar({ titulo: 'Apagar imagem', mensagem: `"${atual.titulo || 'Sem título'}" será removida da galeria.`, ok: 'Apagar', perigo: true }))) return;
    const prox = vis[idx + 1] || vis[idx - 1];
    setDb((d) => ({ ...d, galeria: d.galeria.filter((g) => g.id !== atual.id) }));
    setAberta(prox ? prox.id : null);
  };
  const baixar = () => { const a = document.createElement('a'); a.href = atual.url; a.download = (atual.titulo || 'imagem') + '.jpg'; a.click(); };

  if (camp.virtual) {
    return (
      <div className="narrow stack">
        <section className="head" style={{ marginBottom: 0 }}><h1 className="disp">Galeria</h1></section>
        <div className="panel stack s" style={{ maxWidth: 560 }}>
          <b>A galeria é da campanha.</b>
          <span className="muted">O personagem aberto não está em nenhuma campanha. Coloque-o numa campanha (Personagens → ⋯ → Colocar na campanha) para ver e enviar mapas, pistas e imagens da mesa.</span>
          <a className="btn" style={{ alignSelf: 'flex-start' }} href="#personagens">Ir para Personagens</a>
        </div>
      </div>
    );
  }
  return (
    <>
      <section className="head">
        <h1 className="disp">Galeria</h1>
        <span className="muted">{camp.nome}</span>
        <label className="btn solid ml lg">{enviando ? `Lendo ${enviando}…` : '+ Adicionar imagens'}<input type="file" accept="image/*" multiple className="sr" onChange={enviar} /></label>
      </section>

      <div className="flex" style={{ marginBottom: 18 }}>
        <input className="field" style={{ maxWidth: 260 }} aria-label="Buscar imagens" placeholder="Buscar…" value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="chips-scroll" style={{ marginBottom: 0 }}>
          {['Todas', ...TAGS].map((t) => <button key={t} type="button" className={'btn sm' + (filtro === t ? ' solid' : '')} onClick={() => setFiltro(t)}>{t}</button>)}
        </div>
        <span className={'muted small ml' + (usado > LIMITE * 0.8 ? ' err' : '')} title="Espaço usado no navegador por todos os dados">Espaço usado: {mb(usado)} de ~5 MB</span>
      </div>

      {todas.length === 0 ? (
        <div className="panel stack s" style={{ maxWidth: 560 }}>
          <p style={{ margin: 0 }}>Nenhuma imagem nesta campanha.</p>
          <p className="muted small" style={{ margin: 0 }}>Guarde mapas, pistas, retratos de NPCs e lugares. As imagens são reduzidas para caber no navegador.</p>
        </div>
      ) : vis.length === 0 ? <p className="muted">Nada encontrado.</p> : (
        <div className="gallery">
          {vis.map((g) => (
            <button key={g.id} type="button" className="g-item fade" onClick={() => setAberta(g.id)}>
              <img src={g.url} alt={g.titulo} loading="lazy" />
              <span className="g-cap"><b className="ellipsis">{g.titulo || 'Sem título'}</b><span className="g-tag">{g.tag}</span></span>
            </button>
          ))}
        </div>
      )}

      {atual && (
        <Modal titulo={atual.titulo || 'Imagem'} onClose={() => setAberta(null)} largura={980}
          acoes={<>
            <button type="button" className="btn" style={{ marginRight: 'auto' }} onClick={apagar}>Apagar</button>
            <button type="button" className="btn" onClick={baixar}>Baixar</button>
            <button type="button" className="btn" disabled={idx <= 0} onClick={() => setAberta(vis[idx - 1].id)} aria-label="Anterior">←</button>
            <button type="button" className="btn" disabled={idx >= vis.length - 1} onClick={() => setAberta(vis[idx + 1].id)} aria-label="Próxima">→</button>
          </>}>
          <div className="lightbox">
            <img src={atual.url} alt={atual.titulo} />
            <div className="stack s">
              <label className="lbl">Título<input className="field" value={atual.titulo} onChange={editar('titulo')} /></label>
              <label className="lbl">Categoria
                <select className="field" value={atual.tag} onChange={editar('tag')}>{TAGS.map((t) => <option key={t}>{t}</option>)}</select>
              </label>
              <label className="lbl">Sessão
                <input className="field" list="g-sessoes" value={atual.sessao} onChange={editar('sessao')} placeholder="Ex.: Sessão 3" />
                <datalist id="g-sessoes">{sessoes.map((s) => <option key={s.v} value={s.v} />)}</datalist>
              </label>
              <label className="lbl">Legenda / anotações<textarea className="field" rows="4" value={atual.legenda} onChange={editar('legenda')} placeholder="O que é, onde foi encontrada…" /></label>
              <span className="muted small">Adicionada {atual.quando} · {idx + 1} de {vis.length}</span>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
