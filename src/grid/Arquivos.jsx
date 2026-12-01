import { useMemo, useState } from 'react';
import { useDialog } from '../components/Modal.jsx';
import { prepararImagemToken } from './uploads.js';
import { CLASSES } from './elenco.js';
import { limparPasta, paiDe, nomeDaPasta, imagensDe } from './biblioteca.js';

// Tipo usado no arrastar-e-soltar de um item da biblioteca (para o tabuleiro ou para uma pasta)
export const TIPO_ARRASTO = 'application/x-rpg-bib';

const ehImagem = (f) => /^image\/(png|webp|jpeg)$/.test(f.type);
// "kael_frente-01.png" → "Kael frente 01"
export const nomeDoArquivo = (f) => {
  const s = f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim() || 'Sem nome';
  return s.charAt(0).toUpperCase() + s.slice(1);
};
// parte comum do nome de vários arquivos ("kael frente", "kael costas" → "Kael")
const nomeComum = (nomes) => {
  const partes = nomes.map((n) => n.toLowerCase().split(' '));
  const comum = [];
  for (let i = 0; i < partes[0].length; i++) { const p = partes[0][i]; if (partes.every((x) => x[i] === p)) comum.push(nomes[0].split(' ')[i]); else break; }
  return comum.join(' ') || nomes[0];
};

// Envia imagens (nuvem, se tiver conta; senão ficam neste aparelho) e devolve os links
export async function subirImagens(arquivos, nuvemOk, userId) {
  const urls = [];
  for (const f of arquivos) urls.push(await prepararImagemToken(f, nuvemOk, userId));
  return urls;
}

// Monta itens da biblioteca a partir de arquivos: um por arquivo, ou um só com variações
export async function itensDeArquivos(arquivos, { juntar, pasta, nuvemOk, userId }) {
  const imgs = [...arquivos].filter(ehImagem);
  if (!imgs.length) throw new Error('Envie imagens PNG, WebP ou JPG (PNG com fundo transparente fica melhor).');
  const urls = await subirImagens(imgs, nuvemOk, userId);
  if (juntar) return [{ nome: nomeComum(imgs.map(nomeDoArquivo)), pasta, imagens: urls, imagem: urls[0], tipo: 'npc', cor: '#8a3b2e' }];
  return imgs.map((f, i) => ({ nome: nomeDoArquivo(f), pasta, imagens: [urls[i]], imagem: urls[i], tipo: 'npc', cor: '#8a3b2e' }));
}

// NPC da aba NPCs ({ fonte: 'npc' | 'ficha', id }) e o personagem do próprio jogador
export const TIPO_NPC = 'application/x-rpg-npc';
export const TIPO_MEU = 'application/x-rpg-meu';

// Formas (variações) de um boneco: miniaturas numeradas (= teclas 1–9), + para adicionar, ✕ para tirar.
// onMudar(lista, atual) recebe sempre a lista inteira.
export function Formas({ lista = [], atual, onMudar, nuvemOk, userId, titulo = 'Formas' }) {
  const dialog = useDialog();
  const [enviando, setEnviando] = useState(false);
  const emUso = atual && lista.includes(atual) ? atual : lista[0];
  const adicionar = async (arquivos) => {
    const imgs = [...arquivos].filter(ehImagem); if (!imgs.length) return;
    setEnviando(true);
    try { const urls = await subirImagens(imgs, nuvemOk, userId); onMudar([...lista, ...urls], emUso || urls[0]); } catch (e) { dialog.avisar({ titulo: 'Não foi possível usar a imagem', mensagem: e.message || String(e) }); }
    setEnviando(false);
  };
  return (
    <div className="stack s" style={{ gap: 6 }}>
      <span className="cap small">{titulo} · <span className="muted">{enviando ? 'enviando…' : lista.length ? 'clique para usar · teclas 1–9 no tabuleiro' : 'nenhuma imagem (usa o boneco padrão)'}</span></span>
      <div className="arq-var">
        {lista.map((u, i) => (
          <span key={u} className={'arq-var-it' + (emUso === u ? ' on' : '')}>
            <button type="button" onClick={() => onMudar(lista, u)} aria-label={'Usar forma ' + (i + 1)}><img src={u} alt="" />{i < 9 && <span className="g-var-n">{i + 1}</span>}</button>
            <button type="button" className="x" onClick={() => { const l = lista.filter((x) => x !== u); onMudar(l, emUso === u ? l[0] || null : emUso); }} aria-label={'Tirar forma ' + (i + 1)}>✕</button>
          </span>
        ))}
        <label className="arq-var-add" title="Adicionar imagens (PNG com fundo transparente fica melhor)">+<input type="file" multiple accept="image/png,image/webp,image/jpeg" className="sr" disabled={enviando} onChange={(e) => { const f = [...e.target.files]; e.target.value = ''; adicionar(f); }} /></label>
      </div>
    </div>
  );
}

const IconePasta = () => (
  <svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" opacity=".85" /></svg>
);

// Painel "Arquivos" da Mesa: navegador de pastas da biblioteca do mestre
export default function Arquivos({ bib, nuvemOk, userId, onPor, limparOrfao = () => {} }) {
  const dialog = useDialog();
  const [pasta, setPasta] = useState('');
  const [como, setComo] = useState('inimigo'); // o que as próximas imagens são
  const [ver, setVer] = useState('');
  const [busca, setBusca] = useState('');
  const [sel, setSel] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [alvo, setAlvo] = useState(null); // onde algo está sendo arrastado por cima (destaque)
  const [nomeando, setNomeando] = useState(null); // { modo: 'nova' | 'renomear', valor }
  const item = bib.itens.find((i) => i.id === sel);

  const q = busca.trim().toLowerCase();
  const subpastas = q ? [] : bib.pastas.filter((p) => paiDe(p) === pasta);
  const itens = useMemo(() => (q
    ? bib.itens.filter((i) => (i.nome || '').toLowerCase().includes(q) || (i.pasta || '').toLowerCase().includes(q))
    : bib.itens.filter((i) => (i.pasta || '') === pasta)
  ).filter((i) => !ver || (i.classe || '') === ver).slice().sort((a, b) => (a.nome || '').localeCompare(b.nome || '', 'pt-BR')), [bib.itens, pasta, q, ver]);
  const contar = (p) => bib.itens.filter((i) => (i.pasta || '') === p || (i.pasta || '').startsWith(p + '/')).length;

  const aviso = (e) => dialog.avisar({ titulo: 'Não foi possível importar', mensagem: e.message || String(e) });
  const importar = async (arquivos, destino = pasta) => {
    const lista = [...arquivos].filter(ehImagem);
    if (!lista.length) { aviso(new Error('Envie imagens PNG, WebP ou JPG (PNG com fundo transparente fica melhor).')); return; }
    let juntar = false;
    if (lista.length > 1) {
      juntar = await dialog.confirmar({ titulo: `Importar ${lista.length} imagens`, ok: 'Um personagem só', cancelar: 'Personagens separados',
        mensagem: 'Essas imagens são variações do mesmo personagem (frente, costas, outra roupa…) ou cada uma é um personagem diferente?' });
    }
    setEnviando(true);
    try { const novos = await itensDeArquivos(lista, { juntar, pasta: destino, nuvemOk, userId }); bib.adicionar(novos.map((n) => ({ ...n, classe: como, tipo: como === 'pj' ? 'pj' : como === 'objeto' ? 'objeto' : 'npc' }))); } catch (e) { aviso(e); }
    setEnviando(false);
  };
  const addVariacoes = async (id, arquivos) => {
    const lista = [...arquivos].filter(ehImagem); if (!lista.length) return;
    setEnviando(true);
    try {
      const urls = await subirImagens(lista, nuvemOk, userId);
      bib.atualizar(id, (n) => { n.imagens = [...imagensDe(n), ...urls]; if (!n.imagem) n.imagem = n.imagens[0]; });
    } catch (e) { aviso(e); }
    setEnviando(false);
  };

  // arrastar: arquivos do computador ou itens da própria biblioteca
  const temArquivos = (e) => [...(e.dataTransfer.types || [])].includes('Files');
  const temItem = (e) => [...(e.dataTransfer.types || [])].includes(TIPO_ARRASTO);
  const sobre = (chave, aceita) => (e) => { if (!aceita(e)) return; e.preventDefault(); e.stopPropagation(); e.dataTransfer.dropEffect = temItem(e) ? 'move' : 'copy'; if (alvo !== chave) setAlvo(chave); };
  const soltarEmPasta = (destino) => (e) => {
    e.preventDefault(); e.stopPropagation(); setAlvo(null);
    const id = e.dataTransfer.getData(TIPO_ARRASTO);
    if (id) { bib.atualizar(id, (n) => { n.pasta = destino; }); return; }
    if (e.dataTransfer.files.length) importar(e.dataTransfer.files, destino);
  };
  const soltarNoItem = (id) => (e) => {
    if (!temArquivos(e)) return; // item sobre item: deixa cair na pasta atual
    e.preventDefault(); e.stopPropagation(); setAlvo(null);
    addVariacoes(id, e.dataTransfer.files);
  };

  const confirmarNome = (e) => {
    e.preventDefault();
    const nome = (nomeando && nomeando.valor || '').trim(); const modo = nomeando && nomeando.modo; setNomeando(null);
    if (!nome) return;
    if (modo === 'nova') { const p = bib.criarPasta(pasta ? pasta + '/' + nome : nome); if (p) setPasta(p); return; }
    const nova = limparPasta((paiDe(pasta) ? paiDe(pasta) + '/' : '') + nome.replace(/\//g, ' '));
    bib.renomearPasta(pasta, nova); setPasta(nova);
  };
  const apagarPasta = async () => {
    if (!(await dialog.confirmar({ titulo: 'Apagar pasta', perigo: true, ok: 'Apagar pasta', mensagem: `A pasta "${nomeDaPasta(pasta)}" some, mas nada é perdido: o que estava dentro vai para ${paiDe(pasta) ? '"' + nomeDaPasta(paiDe(pasta)) + '"' : 'a pasta principal'}.` }))) return;
    bib.apagarPasta(pasta); setPasta(paiDe(pasta));
  };
  const apagarItem = async (it) => {
    if (!(await dialog.confirmar({ titulo: 'Apagar da biblioteca', perigo: true, ok: 'Apagar', mensagem: `"${it.nome}" sai da biblioteca. Bonecos que já estão no tabuleiro continuam lá.` }))) return;
    bib.remover(it.id); setSel(null);
    const resto = JSON.stringify(bib.itens.filter((x) => x.id !== it.id));
    imagensDe(it).forEach((u) => limparOrfao(u, resto));
  };
  const tirarVariacao = (it, url) => {
    bib.atualizar(it.id, (n) => { n.imagens = imagensDe(n).filter((u) => u !== url); if (n.imagem === url) n.imagem = n.imagens[0] || null; });
    limparOrfao(url, JSON.stringify(bib.itens.map((x) => (x.id === it.id ? { ...x, imagens: imagensDe(x).filter((u) => u !== url), imagem: null } : x))));
  };

  const caminho = pasta ? pasta.split('/') : [];
  return (
    <section className={'panel stack s arq' + (alvo === 'painel' ? ' arq-alvo' : '')}
      onDragOver={sobre('painel', temArquivos)} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setAlvo(null); }} onDrop={soltarEmPasta(pasta)}>
      <div className="flex" style={{ justifyContent: 'space-between' }}>
        <span className="plate">Arquivos · {bib.itens.length}</span>
        {enviando && <span className="muted small">Enviando…</span>}
      </div>

      <div className="lbl">Importar como<div className="seg arq-tres" role="radiogroup" aria-label="Importar como">{Object.entries(CLASSES).map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={como === k} className={como === k ? 'on' : ''} onClick={() => setComo(k)}>{l}</button>)}</div></div>
      <div className="cs-cats" role="tablist" aria-label="Mostrar">{[['', 'Todos'], ['inimigo', 'Inimigos'], ['npc', 'NPCs'], ['pj', 'Personagens']].map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={ver === k} className={ver === k ? 'on' : ''} onClick={() => setVer(k)}>{l}</button>)}</div>
      <nav className="arq-trilha" aria-label="Pasta atual">
        <button type="button" onClick={() => { setPasta(''); setBusca(''); }} className={!pasta ? 'on' : ''}>Biblioteca</button>
        {caminho.map((p, i) => {
          const ate = caminho.slice(0, i + 1).join('/');
          return <span key={ate}>›<button type="button" onClick={() => setPasta(ate)} className={ate === pasta ? 'on' : ''}>{p}</button></span>;
        })}
      </nav>

      <div className="flex arq-barra">
        <input className="field slim" type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar em tudo…" aria-label="Buscar na biblioteca" />
        <button type="button" className="btn sm" onClick={() => setNomeando({ modo: 'nova', valor: '' })}>+ Pasta</button>
        <label className="btn sm solid">Importar<input type="file" multiple accept="image/png,image/webp,image/jpeg" className="sr" onChange={(e) => { const f = [...e.target.files]; e.target.value = ''; importar(f); }} /></label>
      </div>
      {nomeando && (
        <form className="flex nowrap arq-barra" onSubmit={confirmarNome}>
          <input className="field slim" autoFocus value={nomeando.valor} onChange={(e) => setNomeando({ ...nomeando, valor: e.target.value })}
            onKeyDown={(e) => { if (e.key === 'Escape') setNomeando(null); }}
            placeholder={nomeando.modo === 'nova' ? 'Nome da pasta (ex.: Vilões)' : 'Novo nome'} aria-label="Nome da pasta" />
          <button type="submit" className="btn sm solid">{nomeando.modo === 'nova' ? 'Criar' : 'Salvar'}</button>
          <button type="button" className="btn sm" onClick={() => setNomeando(null)}>Cancelar</button>
        </form>
      )}
      {pasta && !q && !nomeando && (
        <div className="flex arq-barra">
          <button type="button" className="btn sm" onClick={() => setNomeando({ modo: 'renomear', valor: nomeDaPasta(pasta) })}>Renomear pasta</button>
          <button type="button" className="btn sm danger" onClick={apagarPasta}>Apagar pasta</button>
        </div>
      )}

      <div className="arq-grade">
        {pasta && !q && (
          <button type="button" className={'arq-tile arq-pasta' + (alvo === 'acima' ? ' arq-alvo' : '')} onClick={() => setPasta(paiDe(pasta))}
            onDragOver={sobre('acima', (e) => temItem(e) || temArquivos(e))} onDragLeave={() => setAlvo(null)} onDrop={soltarEmPasta(paiDe(pasta))} title="Voltar (solte aqui para mover para a pasta de cima)">
            <span className="arq-thumb">↩</span><span className="arq-nome">Voltar</span>
          </button>
        )}
        {subpastas.map((p) => (
          <button key={p} type="button" className={'arq-tile arq-pasta' + (alvo === 'p:' + p ? ' arq-alvo' : '')} onClick={() => setPasta(p)}
            onDragOver={sobre('p:' + p, (e) => temItem(e) || temArquivos(e))} onDragLeave={() => setAlvo(null)} onDrop={soltarEmPasta(p)}>
            <span className="arq-thumb"><IconePasta /></span>
            <span className="arq-nome">{nomeDaPasta(p)}</span>
            <span className="arq-cont">{contar(p)}</span>
          </button>
        ))}
        {itens.map((it) => {
          const imgs = imagensDe(it);
          return (
            <button key={it.id} type="button" draggable className={'arq-tile' + (sel === it.id ? ' on' : '') + (alvo === 'i:' + it.id ? ' arq-alvo' : '')}
              onClick={() => setSel(sel === it.id ? null : it.id)} onDoubleClick={() => onPor(it)}
              onDragStart={(e) => { e.dataTransfer.setData(TIPO_ARRASTO, it.id); e.dataTransfer.setData('text/plain', it.nome || ''); e.dataTransfer.effectAllowed = 'copyMove'; }}
              onDragOver={sobre('i:' + it.id, temArquivos)} onDragLeave={() => setAlvo(null)} onDrop={soltarNoItem(it.id)}
              title={`${it.nome}${q && it.pasta ? ' · ' + it.pasta : ''}\nArraste para o tabuleiro · duplo clique põe no centro`}>
              <span className="arq-thumb">{it.imagem || imgs[0] ? <img src={it.imagem || imgs[0]} alt="" draggable={false} /> : <span className="g-bolinha" style={{ background: it.cor || '#5a5a5a', width: 22, height: 22 }} />}</span>
              <span className="arq-nome">{it.nome}</span>
              {it.classe && <span className={'arq-classe ' + it.classe}>{CLASSES[it.classe]}</span>}
              {imgs.length > 1 && <span className="arq-cont" title={imgs.length + ' variações'}>×{imgs.length}</span>}
            </button>
          );
        })}
      </div>

      {!subpastas.length && !itens.length && (
        <div className="arq-vazio muted small">
          {q ? 'Nada encontrado.' : <>Arraste imagens do seu computador para cá ou use <b>Importar</b>.<br />Depois arraste o personagem para o tabuleiro.</>}
        </div>
      )}

      {item && (
        <div className="arq-det stack s">
          <input className="field" value={item.nome || ''} onChange={(e) => { const v = e.target.value; bib.atualizar(item.id, (n) => { n.nome = v; }); }} aria-label="Nome" />
          <div className="flex nowrap" style={{ gap: 8 }}>
            <label className="lbl" style={{ flex: 1 }}>Pasta
              <select className="field slim" value={item.pasta || ''} onChange={(e) => { const v = e.target.value; bib.atualizar(item.id, (n) => { n.pasta = v; }); }}>
                <option value="">(principal)</option>
                {bib.pastas.map((p) => <option key={p} value={p}>{p.replace(/\//g, ' › ')}</option>)}
              </select>
            </label>
            <label className="lbl" style={{ width: 80 }}>PV máx.
              <input className="field slim" type="number" min="0" value={item.pvMax || 0} onChange={(e) => { const v = parseInt(e.target.value, 10) || 0; bib.atualizar(item.id, (n) => { n.pvMax = v; }); }} />
            </label>
          </div>
          <div className="lbl">O que é<div className="seg arq-tres" role="radiogroup" aria-label="O que é">{Object.entries(CLASSES).map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={item.classe === k} className={item.classe === k ? 'on' : ''} onClick={() => bib.atualizar(item.id, (n) => { n.classe = k; n.tipo = k === 'pj' ? 'pj' : 'npc'; })}>{l}</button>)}</div></div>
          <span className="muted small">{item.classe === 'pj' ? 'Está em Personagens → Jogadores.' : item.classe ? `Está em Personagens → ${item.classe === 'npc' ? 'NPCs' : 'Inimigos'}, pronto para pôr no mapa.` : 'Escolha para ele aparecer na aba certa.'}</span>
          <span className="cap small">Variações · <span className="muted">clique para escolher a principal</span></span>
          <div className="arq-var">
            {imagensDe(item).map((u) => (
              <span key={u} className={'arq-var-it' + ((item.imagem || imagensDe(item)[0]) === u ? ' on' : '')}>
                <button type="button" onClick={() => bib.atualizar(item.id, (n) => { n.imagem = u; })} aria-label="Usar como principal"><img src={u} alt="" /></button>
                <button type="button" className="x" onClick={() => tirarVariacao(item, u)} aria-label="Tirar variação">✕</button>
              </span>
            ))}
            <label className="arq-var-add" title="Adicionar variações (ou arraste imagens em cima do personagem)">+<input type="file" multiple accept="image/png,image/webp,image/jpeg" className="sr" onChange={(e) => { const f = [...e.target.files]; e.target.value = ''; addVariacoes(item.id, f); }} /></label>
          </div>
          <div className="flex">
            <button type="button" className="btn sm solid" onClick={() => onPor(item)}>Pôr no tabuleiro</button>
            <button type="button" className="btn sm danger ml" onClick={() => apagarItem(item)}>Apagar</button>
          </div>
        </div>
      )}
      <span className="muted small">Arraste um personagem para o tabuleiro, ou para uma pasta para mover. Imagens soltas em cima de um personagem viram variações dele.{!nuvemOk && ' Sem conta, as imagens ficam só neste aparelho.'}</span>
    </section>
  );
}
