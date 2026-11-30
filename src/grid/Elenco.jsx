import { useEffect, useState } from 'react';
import { uid } from '../store.js';
import { useDialog } from '../components/Modal.jsx';
import { Formas, TIPO_NPC } from './Arquivos.jsx';
import { imagensDe } from './biblioteca.js';
import { elencoComArquivos, mudarElenco, noMapa, novoItem } from './elenco.js';

const NOME = { inimigo: ['inimigo', 'Novo inimigo'], npc: ['NPC', 'Novo NPC'] };

// mantém o elenco da sessão em dia com o que foi classificado em Arquivos
export function useArquivosNoElenco(bib, sid, elenco, salvarAdmin) {
  useEffect(() => { if (sid && bib && elencoComArquivos(elenco, bib.itens, () => uid('el'))) salvarAdmin((n) => mudarElenco(n, sid, (l) => elencoComArquivos(l, bib.itens, () => uid('el')) || l)); }, [bib && bib.itens, sid, elenco.length]); // eslint-disable-line react-hooks/exhaustive-deps
}

// Lista de inimigos ou NPCs de uma sessão. Na tela da sessão serve para preparar;
// dentro da mesa ("mesa") também põe, esconde e revela no mapa.
export default function Elenco({ tipo, sid, elenco, salvarAdmin, nuvemOk, eu, mesa, bib }) {
  const dialog = useDialog();
  const [aberto, setAberto] = useState(null);
  const lista = elenco.filter((x) => x.tipo === tipo);
  const mudar = (fn) => salvarAdmin((n) => mudarElenco(n, sid, fn));
  const editar = (id, campos) => { const x = elenco.find((k) => k.id === id); if (x && x.bib && bib) bib.atualizar(x.bib, (n) => { if (campos.nome !== undefined) n.nome = campos.nome; if (campos.imagens) { n.imagens = campos.imagens; n.imagem = campos.imagem; } if (campos.pv !== undefined) n.pvMax = +campos.pv || 0; }); mudar((l) => l.map((k) => (k.id === id ? { ...k, ...campos, ...(campos.pv !== undefined && k.bib ? { arqPv: +campos.pv || 0 } : {}) } : k))); };
  const criar = () => { const it = novoItem(uid('el'), tipo); mudar((l) => [...l, it]); setAberto(it.id); };
  const copiar = (it) => mudar((l) => [...l, { ...it, bib: undefined, id: uid('el'), nome: it.nome + ' (cópia)', lugares: [] }]);
  const apagar = async (it) => { if (await dialog.confirmar({ titulo: 'Apagar ' + (it.nome || NOME[tipo][0]), perigo: true, ok: 'Apagar', mensagem: 'Sai da preparação desta sessão. Quem já está visível no mapa continua lá.' + (it.bib ? ' O arquivo continua em Arquivos, sem classificação.' : '') })) { if (it.bib && bib) bib.atualizar(it.bib, (n) => { n.classe = null; }); mudar((l) => l.filter((x) => x.id !== it.id)); } };
  const escondidos = lista.reduce((s, x) => s + (x.lugares || []).filter((l) => !mesa || l.cena === mesa.cena).length, 0);
  return (
    <section className="stack s elenco">
      {!lista.length && <p className="muted" style={{ margin: 0 }}>{tipo === 'inimigo' ? 'Nenhum inimigo preparado. Adicione aqui e eles já estarão prontos na mesa.' : 'Nenhum NPC preparado para esta sessão.'}</p>}
      {mesa && lista.length > 0 && <label className="elenco-modo"><input type="checkbox" checked={mesa.escondido} onChange={(e) => mesa.setEscondido(e.target.checked)} /><span><b>Pôr escondido</b><span className="muted small">Os jogadores não recebem nada até você revelar.</span></span></label>}
      <ul className="elenco-lista">
        {lista.map((it) => {
          const capa = imagensDe(it)[0] && (it.imagem || imagensDe(it)[0]), vis = mesa ? noMapa(it, mesa.tab).length : 0, esc = (it.lugares || []).filter((l) => !mesa || l.cena === mesa.cena).length, on = aberto === it.id;
          return (
            <li key={it.id}>
              <div className="npc-linha" draggable={!!mesa} onDragStart={(e) => { e.dataTransfer.setData(TIPO_NPC, JSON.stringify({ fonte: 'elenco', id: it.id })); e.dataTransfer.setData('text/plain', it.nome || ''); e.dataTransfer.effectAllowed = 'copy'; }}>
                <span className="npc-capa">{capa ? <img src={capa} alt="" draggable={false} /> : <span className="g-bolinha" style={{ background: it.cor }} />}</span>
                <button type="button" className="npc-txt" aria-expanded={on} onClick={() => setAberto(on ? null : it.id)}><b className="ellipsis">{it.nome || 'Sem nome'}</b><span className="muted small">{[+it.pv > 0 && it.pv + ' PV', it.apelido && `os jogadores veem “${it.apelido}”`, vis && vis + ' no mapa', esc && esc + (esc > 1 ? ' escondidos' : ' escondido')].filter(Boolean).join(' · ') || 'Toque para editar'}</span></button>
                {mesa && <button type="button" className="btn sm solid" disabled={!it.nome} onClick={() => mesa.por(it)}>Pôr</button>}
                {mesa && esc > 0 && <button type="button" className="btn sm" onClick={() => mesa.revelar(it.lugares.filter((l) => l.cena === mesa.cena).map((l) => l.id))}>Revelar</button>}
              </div>
              {on && (
                <div className="elenco-form stack s">
                  <label className="lbl">Nome<input className="field" autoFocus={!it.nome} value={it.nome} maxLength={80} placeholder={tipo === 'inimigo' ? 'Ex.: Criatura do lodo' : 'Ex.: Barqueiro'} onChange={(e) => editar(it.id, { nome: e.target.value })} /></label>
                  <label className="lbl">Nome que os jogadores veem<input className="field" value={it.apelido} maxLength={80} placeholder="Vazio = o próprio nome" onChange={(e) => editar(it.id, { apelido: e.target.value })} /></label>
                  <div className="elenco-dupla">
                    <label className="lbl">PV<input className="field" type="number" min="0" max="999" value={it.pv} onChange={(e) => editar(it.id, { pv: e.target.value })} /></label>
                    <label className="lbl">Tamanho<select className="field" value={String(it.altura)} onChange={(e) => editar(it.id, { altura: +e.target.value })}>{[['0.7', 'Pequeno'], ['1', 'Normal'], ['1.3', 'Grande'], ['1.8', 'Enorme'], ['2.6', 'Colossal']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
                    <label className="lbl">Cor<input type="color" className="field elenco-cor" value={it.cor} onChange={(e) => editar(it.id, { cor: e.target.value })} /></label>
                  </div>
                  <Formas titulo="Aparência" lista={imagensDe(it)} atual={it.imagem} onMudar={(l, u) => editar(it.id, { imagens: l, imagem: u || l[0] || null })} nuvemOk={nuvemOk} userId={eu} />
                  <label className="lbl">Anotações do mestre<textarea className="field" rows="3" value={it.notas} placeholder="Ataques, fraquezas, o que ele sabe…" onChange={(e) => editar(it.id, { notas: e.target.value })} /></label>
                  <div className="flex" style={{ gap: 8 }}><button type="button" className="btn sm" onClick={() => setAberto(null)}>Pronto</button><button type="button" className="btn sm" onClick={() => copiar(it)}>Duplicar</button><button type="button" className="btn sm danger ml" onClick={() => apagar(it)}>Apagar</button></div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <div className="flex" style={{ gap: 8 }}>
        <button type="button" className="btn" onClick={criar}>+ {NOME[tipo][1]}</button>
        {mesa && escondidos > 1 && <button type="button" className="btn" onClick={() => mesa.revelar(lista.flatMap((x) => (x.lugares || []).filter((l) => l.cena === mesa.cena).map((l) => l.id)))}>Revelar todos ({escondidos})</button>}
      </div>
    </section>
  );
}

// Mestre: onde cada personagem dos jogadores fica neste mapa. Definir o lugar já põe o boneco lá.
export function LugaresJogadores({ pessoas, tab, escolher, entrada, tirar, arquivos = [], porArquivo }) {
  return (
    <section className="panel stack s">
      <span className="muted small">Defina onde cada um fica. O personagem já aparece no lugar e o jogador só entra e joga.</span>
      {!pessoas.length && <p className="muted small" style={{ margin: 0 }}>Nenhum personagem na campanha ainda. Quem entrar depois aparece na chegada do grupo.</p>}
      {pessoas.map((p) => { const t = tab.tokens.find((k) => k.ref === p.ref); return (
        <div key={p.ref} className="tt-pedido"><span><b className="ellipsis">{p.nome}</b><span className="muted small">{p.jogador ? p.jogador + ' · ' : ''}{t ? 'no mapa' : 'fora do mapa'}</span></span><button type="button" className="btn sm solid" onClick={() => escolher(p)}>{t ? 'Mudar lugar' : 'Definir lugar'}</button>{t && <button type="button" className="btn sm" onClick={() => tirar(t.id, p.ref)}>Tirar</button>}</div>
      ); })}
      {arquivos.length > 0 && <span className="plate">Dos arquivos</span>}
      {arquivos.map((a) => { const n = tab.tokens.filter((t) => t.bib === a.id).length, img = a.imagem || imagensDe(a)[0]; return <div key={a.id} className="tt-pedido">{img && <img className="arq-mini" src={img} alt="" />}<span><b className="ellipsis">{a.nome}</b><span className="muted small">{n ? 'no mapa' : 'fora do mapa'}</span></span><button type="button" className="btn sm solid" onClick={() => porArquivo(a)}>Pôr</button></div>; })}
      <div className="tt-pedido"><span><b>Chegada do grupo</b><span className="muted small">{tab.entrada ? 'Definida neste mapa' : 'Meio do mapa'}</span></span><button type="button" className="btn sm" onClick={entrada}>Mudar</button></div>
    </section>
  );
}
