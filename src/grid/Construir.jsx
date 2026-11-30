import { useEffect, useState } from 'react';
import { CATALOGO } from './catalogo.js';
import { AGUAS, MATERIAIS, encherDeAgua, inverterAgua, trocarAgua } from './construcao.js';
import { prepararImagemToken, prepararModelo } from './uploads.js';
import { useDialog } from '../components/Modal.jsx';
import { ANIMAIS, pelagens } from './Animais.jsx';

const TEMAS = [['', 'Todos'], ['medieval', 'Medieval'], ['contemporaneo', 'Contemporâneo'], ['terror', 'Terror'], ['pantano', 'Pântano'], ['natureza', 'Natureza'], ['meus', 'Meus']];
const TIPOS = [['casas', 'Casas'], ['vegetacao', 'Vegetação'], ['rochas', 'Rochas'], ['iluminacao', 'Iluminação'], ['moveis', 'Móveis'], ['estruturas', 'Estruturas'], ['objetos', 'Objetos'], ['efeitos', 'Efeitos'], ['animais', 'Animais']];
const PARTES = [['elementos', 'Elementos', 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12L4 7.5'], ['terreno', 'Relevo', 'M2 19l6-11 4 6 3-5 7 10z'], ['agua', 'Água', 'M12 3c3 5 6 8 6 12a6 6 0 0 1-12 0c0-4 3-7 6-12z'], ['piso', 'Piso', 'M3 3h18v18H3zM3 12h18M12 3v18'], ['lista', 'No mapa', 'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01']];
const REC = 'rpgfichas:recentes';
const COLECAO = 'https://sketchfab.com/Joao_F_F_W/collections/ordem-paranormal-785bd644645f4a458cf7f1e5973f0aec';
const miniatura = (m) => `url("${import.meta.env.BASE_URL}texturas/${m}_c.webp")`;

// Mestre: montar o mapa com elementos, paredes, pisos e água
export default function Construir({ tab, editar, ferramenta, setFerramenta, obra, setObra, pecaSel, setPecaSel, pecaAtiva, tirarPeca, naNuvem, eu }) {
  const dialog = useDialog();
  const [cat, setCat] = useState('');
  const [tipo, setTipo] = useState('');
  const [q, setQ] = useState('');
  const [parte, setParte] = useState('elementos');
  const [recentes, setRecentes] = useState(() => { try { return JSON.parse(localStorage.getItem(REC) || '[]').filter((k) => CATALOGO[k]); } catch { return []; } });
  const [enviando, setEnviando] = useState(false);
  const p = (tab.pecas || []).find((x) => x.id === pecaSel);
  const mudar = (fn) => editar((n) => { const x = (n.pecas || []).find((k) => k.id === pecaSel); if (x) fn(x); });
  const usar = (o) => { setObra({ ...obra, ...o }); setFerramenta('peca'); setPecaSel(null); if (CATALOGO[o.k]) { const l = [o.k, ...recentes.filter((k) => k !== o.k)].slice(0, 6); setRecentes(l); try { localStorage.setItem(REC, JSON.stringify(l)); } catch { /* ok */ } } };
  const importar = async (f) => {
    if (!f) return; setEnviando(true);
    try {
      const glb = /\.glb$/i.test(f.name), url = glb ? await prepararModelo(f, naNuvem, eu) : await prepararImagemToken(f, naNuvem, eu);
      const item = { k: glb ? 'glb' : 'img', url, nome: f.name.replace(/\.\w+$/, '').slice(0, 40) };
      editar((n) => { n.meus = [...(n.meus || []), item]; }); usar({ k: item.k, url, nome: item.nome });
    } catch (e) { dialog.avisar({ titulo: 'Não foi possível importar', mensagem: e.message }); }
    setEnviando(false);
  };
  const pincel = (id, l) => <button type="button" aria-pressed={ferramenta === id} className={'btn' + (ferramenta === id ? ' solid' : '')} onClick={() => { setPecaSel(null); setFerramenta(ferramenta === id ? null : id); }}>{l}</button>;
  // Delete tira e R gira o elemento selecionado
  useEffect(() => {
    const f = (e) => {
      if (!pecaAtiva || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) return;
      const s = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
      if (s) { e.preventDefault(); editar((n) => { const k = n.pecas.find((x) => x.id === pecaAtiva.id); if (k) { k.x = Math.max(0, Math.min(n.cols - 1, k.x + s[0])); k.z = Math.max(0, Math.min(n.rows - 1, k.z + s[1])); } }); }
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); tirarPeca(pecaAtiva.id); }
      if (e.key.toLowerCase() === 'r') editar((n) => { const k = n.pecas.find((x) => x.id === pecaAtiva.id); if (k) k.r = (k.r || 0) + (e.shiftKey ? 1 : -1) * Math.PI / 4; });
    };
    window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f);
  });
  const busca = q.trim().toLowerCase();
  const itens = cat === 'meus' ? (tab.meus || []) : Object.entries(CATALOGO).filter(([, c]) => !c.oculto && (!cat || c.temas.includes(cat)) && (!tipo || c.tipo === tipo) && (!busca || c.nome.toLowerCase().includes(busca))).map(([k, c]) => ({ k, nome: c.nome, tipo: c.tipo, ger: c.ger }));
  const cartao = (i) => { const on = ferramenta === 'peca' && obra.k === i.k && obra.url === i.url; return <button key={i.k + (i.url || '')} type="button" aria-pressed={on} className={on ? 'on' : ''} onClick={() => (on ? setFerramenta(null) : usar({ k: i.k, url: i.url, nome: i.nome }))}>{i.k === 'img' ? <img src={i.url} alt="" /> : i.k !== 'glb' ? <img src={import.meta.env.BASE_URL + 'pecas/mini/' + i.k + '.webp'} alt="" loading="lazy" /> : <span className={'cs-sem ' + (i.tipo || '')} aria-hidden="true">{i.nome.charAt(0)}</span>}<span>{i.nome}</span></button>; };
  if (tab.preset) return <section className="panel stack s"><p style={{ margin: 0 }}>Este cenário é fixo. Para construir, crie um mapa vazio ou use um dos modelos prontos em <b>Mapas</b>.</p></section>;
  const noMapa = tab.pecas || [];
  const tipoAgua = obra.agua || 'rio', nAgua = Object.keys(tab.agua || {}).length;
  return (
    <>
      <div className="cs-fixo">
        <div className="cs-sub" role="tablist" aria-label="Construir">{PARTES.map(([k, l, d]) => <button key={k} type="button" role="tab" aria-selected={parte === k} className={parte === k ? 'on' : ''} onClick={() => { setFerramenta(null); setParte(k); }}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>{l}</button>)}</div>
      </div>
      {p && (
        <section className="panel stack s">
          <b className="disp" style={{ fontSize: 20 }}>{(CATALOGO[p.k] || {}).nome || p.nome || 'Elemento'}</b>
          <span className="muted small">Arraste no mapa para mover. Segurando, a roda do mouse gira. Clique com o botão direito para tirar.</span>
          <div className="flex"><button type="button" className="btn sm" onClick={() => mudar((x) => { x.r = (x.r || 0) + Math.PI / 4; })}>Girar ↺</button><button type="button" className="btn sm" onClick={() => mudar((x) => { x.r = (x.r || 0) - Math.PI / 4; })}>Girar ↻</button><button type="button" className="btn sm" onClick={() => editar((n) => { n.pecas.push({ ...p, id: 'pc' + Date.now().toString(36), x: Math.min(n.cols - 1, p.x + 1) }); })}>Duplicar</button><button type="button" className="btn sm danger" onClick={() => tirarPeca(p.id)}>Tirar</button></div>
          <label className="lbl">Tamanho · {Math.round((p.s || 1) * 100)}%<input type="range" min="0.2" max="4" step="0.05" value={p.s || 1} onChange={(e) => { const v = +e.target.value; mudar((x) => { x.s = v; }); }} /></label>
          <label className="lbl">Altura · {((p.y || 0) * 1.35).toFixed(1)} m<input type="range" min="0" max="8" step="0.05" value={p.y || 0} onChange={(e) => { const v = +e.target.value; mudar((x) => { x.y = v; }); }} /></label>
          {ANIMAIS[p.k] && <><div className="flex" style={{ gap: 8 }}><button type="button" className="btn sm" onClick={() => mudar((x) => { x.pelo = ((x.pelo ?? 0) + 1) % pelagens(x.k); })}>Trocar pelagem</button></div><label className="flex nowrap small" style={{ gap: 8 }}><input type="checkbox" className="chk" checked={!p.quieto} onChange={(e) => { const v = e.target.checked; mudar((x) => { x.quieto = !v; }); }} />Passeia pelo mapa</label><span className="muted small">Enquanto você constrói, os animais ficam parados no lugar.</span></>}
          {p.k === 'img' && <div className="seg g-seg2">{[['pe', 'Em pé'], ['chao', 'No chão']].map(([k, l]) => <button key={k} type="button" className={(p.modo || 'pe') === k ? 'on' : ''} onClick={() => mudar((x) => { x.modo = k; })}>{l}</button>)}</div>}
        </section>
      )}
      {parte === 'elementos' && <>
      <section className="panel stack s">
        <span className="plate">Elementos</span>
        <label className="flex nowrap small" style={{ gap: 8 }}><input type="checkbox" className="chk" checked={!!obra.varios} onChange={(e) => setObra({ ...obra, varios: e.target.checked })} />Colocar vários seguidos</label>
        <label className="flex nowrap small" style={{ gap: 8 }}><input type="checkbox" className="chk" checked={!!obra.variar} onChange={(e) => setObra({ ...obra, variar: e.target.checked })} />Variar giro e tamanho (natural)</label>
        <div className="cs-cats" role="tablist">{TEMAS.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={cat === k} className={cat === k ? 'on' : ''} onClick={() => setCat(k)}>{l}</button>)}</div>
        {cat !== 'meus' && <><div className="cs-cats tipos" role="group" aria-label="Tipo de elemento">{[['', 'Tudo'], ...TIPOS].map(([k, l]) => <button key={k} type="button" aria-pressed={tipo === k} className={tipo === k ? 'on' : ''} onClick={() => setTipo(k)}>{l}</button>)}</div><input className="field" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar elemento" aria-label="Buscar elemento" /></>}
        {cat === 'meus' && <>
          <label className="btn solid">{enviando ? 'Enviando…' : 'Importar .glb ou imagem'}<input type="file" className="sr" accept=".glb,model/gltf-binary,image/png,image/webp,image/jpeg" disabled={enviando} onChange={(e) => { const f = e.target.files[0]; e.target.value = ''; importar(f); }} /></label>
          <span className="muted small">No Sketchfab, entre na sua conta, baixe o modelo em GLB e importe aqui. Confira a licença: muitos pedem crédito ao autor. <a href={COLECAO} target="_blank" rel="noreferrer">Abrir a coleção</a> · <a href="https://sketchfab.com/search?features=downloadable&type=models" target="_blank" rel="noreferrer">Buscar modelos</a></span>
        </>}
        {!busca && !cat && !tipo && recentes.length > 0 && <div className="cs-pecas rec"><div className="cs-grupo"><span className="cap small muted">Usados há pouco</span><div>{recentes.map((k) => cartao({ k, nome: CATALOGO[k].nome, tipo: CATALOGO[k].tipo }))}</div></div></div>}
        <div className="cs-pecas">
          {cat === 'meus' ? itens.map(cartao) : TIPOS.map(([t, l]) => { const g = itens.filter((i) => i.tipo === t); return g.length ? <div key={t} className="cs-grupo"><span className="cap small muted">{l} · {g.length}</span><div>{g.map(cartao)}</div></div> : null; })}
          {!itens.length && cat !== 'meus' && <span className="muted small">Nada encontrado com esses filtros.</span>}
        </div>
        <span className="muted small">{ferramenta === 'peca' ? 'Clique no mapa para colocar. Botão direito cancela.' : 'Escolha um elemento, ou clique num que já está no mapa: arraste para mover, botão direito para tirar.'}</span>
      </section>
      </>}
      {parte === 'terreno' && <>
      <section className="panel stack s">
        <span className="plate">Relevo</span>
        <div className="cs-pinceis tres">{pincel('relevo+', 'Elevar')}{pincel('relevo-', 'Rebaixar')}{pincel('relevo=', 'Nivelar')}</div>
        <label className="lbl">Tamanho do pincel · {(obra.raio || 2) * 2 + 1} casas<input type="range" min="0" max="6" step="1" value={obra.raio || 2} onChange={(e) => setObra({ ...obra, raio: +e.target.value })} /></label>
        <label className="lbl">Força · {((obra.forca || 0.5) * 1.35).toFixed(1)} m por passada<input type="range" min="0.25" max="1.5" step="0.25" value={obra.forca || 0.5} onChange={(e) => setObra({ ...obra, forca: +e.target.value })} /></label>
        <button type="button" className="btn sm" disabled={!Object.keys(tab.relevo || {}).length} onClick={() => editar((n) => { n.relevo = {}; })}>Aplainar o mapa todo</button>
        <span className="muted small">Arraste sobre o mapa. Os bonecos sobem rampas suaves, mas não paredões. As montanhas em volta ficam em Ambiente.</span>
      </section>
      </>}
      {parte === 'agua' && <>
      <section className="panel stack s">
        <span className="plate">Água</span>
        <div className="cs-aguas" role="radiogroup" aria-label="Tipo de água">{Object.entries(AGUAS).map(([k, a]) => <button key={k} type="button" role="radio" aria-checked={(obra.agua || 'rio') === k} className={(obra.agua || 'rio') === k ? 'on' : ''} onClick={() => { setObra({ ...obra, agua: k }); setPecaSel(null); setFerramenta('agua+'); }}><i style={{ background: a.cor }} />{a.nome}</button>)}</div>
        <div className="cs-pinceis">{pincel('agua+', 'Pintar água')}{pincel('agua-', 'Secar')}</div>
        <button type="button" className="btn solid" onClick={() => editar((n) => { encherDeAgua(n, tipoAgua); })}>Preencher o mapa todo com {AGUAS[tipoAgua].nome.toLowerCase()}</button>
        <div className="cs-pinceis tres">
          <button type="button" className="btn" disabled={!nAgua} title="Troca o tipo de toda a água, mantendo o desenho" onClick={() => editar((n) => { trocarAgua(n, tipoAgua); })}>Alterar tipo</button>
          <button type="button" className="btn" title="Onde tem água seca; onde está seco enche" onClick={() => editar((n) => { inverterAgua(n, tipoAgua); })}>Inverter</button>
          <button type="button" className="btn" disabled={!nAgua} onClick={() => editar((n) => { n.agua = {}; n.aguaAndar = false; })}>Secar tudo</button>
        </div>
        <label className="flex nowrap small" style={{ gap: 8 }}><input type="checkbox" className="chk" checked={!!tab.aguaAndar} onChange={(e) => { const v = e.target.checked; editar((n) => { n.aguaAndar = v; }); }} />Dá para andar dentro do rio</label>
        <span className="muted small">Arraste para desenhar. Sem a opção acima, o rio só se atravessa por ponte; nas outras águas sempre dá para andar. Errou? Use Desfazer no topo ou Ctrl+Z.</span>
      </section>
      </>}
      {parte === 'piso' && <>
      <section className="panel stack s">
        <span className="plate">Paredes e piso</span>
        <div className="cs-mats" role="radiogroup" aria-label="Material">{Object.entries(MATERIAIS).map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={obra.mat === k} className={obra.mat === k ? 'on' : ''} style={{ backgroundImage: miniatura(k) }} onClick={() => setObra({ ...obra, mat: k })} title={l}><span>{l}</span></button>)}</div>
        <div className="cs-pinceis">{pincel('muro+', 'Erguer parede')}{pincel('muro-', 'Derrubar')}{pincel('piso+', 'Pintar piso')}{pincel('piso-', 'Limpar piso')}</div>
        <button type="button" className="btn" onClick={() => editar((n) => { n.piso = obra.mat; })}>Usar {MATERIAIS[obra.mat]} no chão todo</button>
        <label className="lbl">Altura das paredes · {((tab.muroAlt || 2) * 1.35).toFixed(1)} m<input type="range" min="0.6" max="3.4" step="0.1" value={tab.muroAlt || 2} onChange={(e) => { const v = +e.target.value; editar((n) => { n.muroAlt = v; }); }} /></label>
        <span className="muted small">Escolha o material e o pincel e arraste sobre as casas.</span>
      </section>
      </>}
      {parte === 'lista' && <>
      <section className="panel stack s">
        <span className="plate">No mapa · {noMapa.length}</span>
        <div className="cs-lista">{[...noMapa].reverse().slice(0, 80).map((k) => <div key={k.id} className={k.id === pecaSel ? 'on' : ''}><button type="button" onClick={() => { setFerramenta(null); setPecaSel(k.id); }}>{(CATALOGO[k.k] || {}).nome || k.nome || 'Elemento'}</button><button type="button" className="btn sm" onClick={() => tirarPeca(k.id)}>Tirar</button></div>)}</div>
      </section>
      </>}
    </>
  );
}
