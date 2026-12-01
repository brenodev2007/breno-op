import { useState } from 'react';
import { prepararImagemToken } from '../grid/uploads.js';
import { SemPersonagem } from '../ui.jsx';
import { nomeCompleto } from '../store.js';

// Aba "Token": as formas do personagem na mesa (lista de imagens) e qual está em uso.
// Guarda em imagensToken (lista) e imagemToken (a principal); a mesa usa as mesmas.
export default function Token({ ativo: c, setDb, nuvem }) {
  const [ocupado, setOcupado] = useState(0), [erro, setErro] = useState(''), [arrastando, setArrastando] = useState(false);
  const [ver, setVer] = useState(null); // imagem em destaque (padrão: a principal)
  if (!c) return <SemPersonagem />;

  const lista = (c.imagensToken && c.imagensToken.length ? c.imagensToken : c.imagemToken ? [c.imagemToken] : []);
  const principal = c.imagemToken && lista.includes(c.imagemToken) ? c.imagemToken : lista[0] || null;
  const destaque = ver && lista.includes(ver) ? ver : principal;
  const gravar = (nova, atual) => setDb((d) => ({ ...d, lista: d.lista.map((x) => (x.id === c.id ? { ...x, imagensToken: nova, imagemToken: nova.includes(atual) ? atual : nova[0] || null } : x)) }));

  const enviar = async (arquivos) => {
    const imgs = [...arquivos].filter((f) => /^image\//.test(f.type)); if (!imgs.length) { setErro('Envie imagens PNG, WebP ou JPG.'); return; }
    setErro(''); setOcupado(imgs.length);
    const novas = [];
    for (const f of imgs) {
      try { novas.push(await prepararImagemToken(f, !!(nuvem && nuvem.user), nuvem && nuvem.user && nuvem.user.id)); } catch (e) { setErro(e.message || 'Não deu para usar uma das imagens.'); }
      setOcupado((n) => n - 1);
    }
    if (novas.length) { const nova = [...lista, ...novas.filter((u) => !lista.includes(u))]; gravar(nova, principal || novas[0]); setVer(novas[0]); }
    setOcupado(0);
  };
  const usar = (u) => { gravar(lista, u); setVer(u); };
  const tirar = (u) => { gravar(lista.filter((x) => x !== u), principal === u ? null : principal); if (ver === u) setVer(null); };
  const mover = (u, d) => { const i = lista.indexOf(u), j = i + d; if (j < 0 || j >= lista.length) return; const n = [...lista]; [n[i], n[j]] = [n[j], n[i]]; gravar(n, principal); };
  const soltar = (e) => { e.preventDefault(); setArrastando(false); if (e.dataTransfer.files.length) enviar(e.dataTransfer.files); };

  return (
    <div className="stack token-pg">
      <section className="head" style={{ marginBottom: 0 }}>
        <div><h1 className="disp">Token</h1><p className="muted" style={{ margin: '4px 0 0' }}>Como {nomeCompleto(c) || 'o personagem'} aparece na mesa. As formas extras servem para trocar durante o jogo (tecla V ou 1 a 9).</p></div>
      </section>

      <div className="token-grade">
        {/* palco: prévia grande, como fica em pé no tabuleiro */}
        <section className="panel token-palco" aria-label="Prévia na mesa">
          <div className="token-cena">
            {destaque ? <img key={destaque} src={destaque} alt={'Forma de ' + (c.nome || 'personagem')} /> : <div className="token-vazio"><svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" aria-hidden="true"><path d="M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM5 21v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2" /></svg><span>Boneco padrão</span></div>}
            <i className="token-sombra" aria-hidden="true" />
          </div>
          <div className="token-palco-rodape">
            {destaque ? (destaque === principal ? <span className="token-tag">Em uso na mesa</span> : <button type="button" className="btn sm solid" onClick={() => usar(destaque)}>Usar esta na mesa</button>) : <span className="muted small">Sem imagem: a mesa usa o boneco padrão.</span>}
            <span className="muted small">{lista.length} {lista.length === 1 ? 'forma' : 'formas'}</span>
          </div>
        </section>

        {/* formas: a lista de imagens */}
        <section className="panel stack s token-formas">
          <span className="plate">Formas do personagem</span>
          <div className="token-lista">
            {lista.map((u, i) => (
              <div key={u} className={'token-forma' + (u === destaque ? ' ver' : '') + (u === principal ? ' principal' : '')}>
                <button type="button" className="token-miniatura" onClick={() => setVer(u)} title={'Ver forma ' + (i + 1)} aria-label={'Ver forma ' + (i + 1)}>
                  <img src={u} alt="" draggable={false} />
                  <span className="token-n">{i + 1}</span>
                  {u === principal && <span className="token-estrela" title="Em uso na mesa">Em uso</span>}
                </button>
                <div className="token-acoes">
                  <button type="button" className="token-ic" disabled={i === 0} onClick={() => mover(u, -1)} aria-label="Mover para a esquerda" title="Mover para a esquerda"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M15 6l-6 6 6 6" /></svg></button>
                  {u !== principal && <button type="button" className="token-ic" onClick={() => usar(u)} aria-label="Usar na mesa" title="Usar na mesa"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M5 12l5 5L20 7" /></svg></button>}
                  <button type="button" className="token-ic perigo" onClick={() => tirar(u)} aria-label="Tirar esta forma" title="Tirar esta forma"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></button>
                  <button type="button" className="token-ic" disabled={i === lista.length - 1} onClick={() => mover(u, 1)} aria-label="Mover para a direita" title="Mover para a direita"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg></button>
                </div>
              </div>
            ))}
            <label className={'token-add' + (arrastando ? ' alvo' : '')} onDragOver={(e) => { e.preventDefault(); setArrastando(true); }} onDragLeave={() => setArrastando(false)} onDrop={soltar}>
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
              <span>{ocupado ? `Enviando ${ocupado}…` : 'Adicionar imagens'}</span>
              <span className="muted small">ou solte aqui</span>
              <input type="file" multiple accept="image/png,image/webp,image/jpeg" className="sr" disabled={!!ocupado} onChange={(e) => { const f = e.target.files; enviar(f); e.target.value = ''; }} />
            </label>
          </div>
          {erro && <p className="small" role="alert" style={{ margin: 0, color: 'var(--danger, #d66)' }}>{erro}</p>}
          <p className="muted small" style={{ margin: 0 }}>Dica: PNG com fundo transparente fica recortado em pé no mapa. Frente, costas, ferido ou outra roupa podem ser formas diferentes.</p>
          {lista.length > 0 && <button type="button" className="btn sm" style={{ alignSelf: 'flex-start' }} onClick={() => { gravar([], null); setVer(null); }}>Usar só o boneco padrão</button>}
        </section>
      </div>
    </div>
  );
}
