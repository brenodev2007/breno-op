import { useState } from 'react';
import { supabase, subirImagem } from '../nuvem.js';
import { uid, lerImagem, estadoDe, nomeCompleto } from '../store.js';
import { useDialog } from '../components/Modal.jsx';
import { GRAVIDADE_PADRAO } from './Boneco.jsx';

const GRAVIDADES = [[0, 'Sem'], [1.1, 'Lua'], [GRAVIDADE_PADRAO, 'Terra'], [25, 'Pesada']];
import { LANTERNAS } from './lanterna.js';
import { MAX_CASAS, TAMANHOS, casaLivre } from './mapas.js';
import { prepararImagemToken, prepararModelo } from './uploads.js';

const CORES = ['#8a3b2e', '#2f5d7c', '#3f6b51', '#6b4f8a', '#a8752f', '#5a5a5a', '#9c2f4f', '#2e6f6b'];
const CABELOS = ['#2b2118', '#6b4423', '#c9a15a', '#8e8e8e', '#141414', '#7a2e1c'];

// Controles do tabuleiro (painel lateral da Mesa): boneco selecionado, lista, adicionar, mapas
export default function Controles({ tab, editar, visual, limparOrfao = () => {}, naNuvem, euMestre, camp, db, eu, sel, setSel, souDono, podeMover, ferramenta, setFerramenta, area = {}, setArea = () => {}, bib, lanterna, secao = 'bonecos', aoVoltar }) {
  const dialog = useDialog();
  const [novo, setNovo] = useState({ nome: '', tipo: 'npc', cor: CORES[0], altura: 1 });
  const [buscando, setBuscando] = useState(false);
  const [enviando3d, setEnviando3d] = useState(false);

  const atual = tab.tokens.find((t) => t.id === sel);

  const livre = () => casaLivre(tab) || { x: 0, z: 0 };
  const adicionar = (e) => {
    e.preventDefault();
    const nome = novo.nome.trim(); if (!nome) return;
    const p = livre();
    editar((n) => { n.tokens.push({ id: uid('tk'), nome, tipo: novo.tipo, cor: novo.cor, altura: +novo.altura, pele: Math.floor(Math.random() * 5), cabelo: CABELOS[Math.floor(Math.random() * CABELOS.length)], pv: 0, pvMax: 0, x: p.x, z: p.z, olhar: 0 }); });
    setNovo({ ...novo, nome: '' });
    if (aoVoltar) aoVoltar();
  };
  const trazerJogadores = async () => {
    setBuscando(true);
    let fichas = [];
    if (naNuvem) {
      const { data } = await supabase.from('personagens').select('id, dono_id, dados').eq('campanha_id', camp.nuvemId);
      // as fichas do próprio mestre são NPCs: entram pela aba NPCs, não como jogadores
      fichas = (data || []).filter((r) => r.dono_id !== eu).map((r) => ({ ref: r.id, dono: r.dono_id, c: r.dados }));
    } else fichas = db.lista.map((c) => ({ ref: c.id, dono: null, c }));
    setBuscando(false);
    editar((n) => {
      let i = 0;
      fichas.forEach(({ ref, dono, c }) => {
        const e = estadoDe(c);
        const ja = n.tokens.find((t) => t.ref === ref);
        if (ja) { ja.pv = e.pv; ja.pvMax = +c.pv || 0; ja.nome = c.nome || ja.nome; return; }
        const { x, z } = casaLivre(n, { x: Math.floor(n.cols / 2) + (i % 4), z: n.rows - 3 }) || { x: 0, z: 0 }; i++;
        n.tokens.push({ id: uid('tk'), ref, dono, nome: c.nome || nomeCompleto(c) || 'PJ', tipo: 'pj', cor: CORES[(n.tokens.length + 1) % CORES.length], altura: 1, pele: Math.floor(Math.random() * 5), cabelo: CABELOS[n.tokens.length % CABELOS.length], pv: e.pv, pvMax: +c.pv || 0, x, z, olhar: Math.PI });
      });
    });
    if (!fichas.length) dialog.avisar({ titulo: 'Nenhuma ficha', mensagem: naNuvem ? 'Nenhum jogador colocou personagem nesta campanha ainda.' : 'Você não tem personagens neste aparelho.' });
  };
  const mudarToken = (fn) => editar((n) => { const t = n.tokens.find((k) => k.id === sel); if (t) fn(t); });
  const enviarMapa = async (ev) => {
    const f = ev.target.files[0]; ev.target.value = ''; if (!f) return;
    try {
      let url = await lerImagem(f, 2048, 0.85);
      if (naNuvem) url = await subirImagem(eu, url);
      const antigo = tab.mapa;
      editar((n) => { n.mapa = url; });
      limparOrfao(antigo);
    } catch (e) { dialog.avisar({ titulo: 'Não foi possível usar a imagem', mensagem: e.message || 'Use JPG, PNG ou WebP.' }); }
  };

  const enviarMapa3D = async (ev) => {
    const f = ev.target.files[0]; ev.target.value = ''; if (!f) return;
    if (!/\.glb$/i.test(f.name)) { dialog.avisar({ titulo: 'Formato não suportado', mensagem: 'Envie um arquivo .glb (no Blender: Arquivo → Exportar → glTF 2.0, formato "glTF Binary").' }); return; }
    if (f.size > 50 * 1024 * 1024) { dialog.avisar({ titulo: 'Arquivo grande demais', mensagem: 'O limite é 50 MB. Reduza texturas ou polígonos antes de exportar.' }); return; }
    try {
      setEnviando3d(true);
      const url = await prepararModelo(f, naNuvem, eu);
      const antigo3d = tab.mapa3d;
      editar((n) => { n.mapa3d = url; n.m3Escala = 1; n.m3Giro = 0; n.m3Altura = 0; });
      limparOrfao(antigo3d);
    } catch (e) { dialog.avisar({ titulo: 'Não foi possível enviar', mensagem: (e.message || '') + (/mime|type/i.test(e.message || '') ? ' — rode o supabase/005_tabuleiro.sql atualizado para liberar arquivos .glb.' : '') }); }
    setEnviando3d(false);
  };

  return (
    <>
          {secao === 'bonecos' && (<>
          {atual ? (
            <section className="panel stack s">
              <div className="flex" style={{ justifyContent: 'space-between' }}>
                <b className="disp" style={{ fontSize: 22 }}>{atual.nome}</b>
                <span className={'escudo-tipo ' + atual.tipo}>{atual.tipo === 'pj' ? 'PJ' : 'NPC'}</span>
              </div>
              <span className="muted small">{podeMover(atual) ? 'Clique numa casa para mover.' : 'Você não pode mover este boneco.'}</span>
              {euMestre && (
                <>
                  <div className="g-linha">
                    <span className="cap small">PV</span>
                    <button type="button" className="btn sm sq-sm" onClick={() => mudarToken((t) => { t.pv = Math.max(0, t.pv - 1); })} aria-label="Tirar 1 PV">−</button>
                    <input className="field slim" type="number" value={atual.pv} aria-label="PV atual" onChange={(e) => { const v = parseInt(e.target.value, 10) || 0; mudarToken((t) => { t.pv = v; if (v > t.pvMax) t.pvMax = v; }); }} />
                    <span className="muted small">/</span>
                    <input className="field slim" type="number" value={atual.pvMax} aria-label="PV máximo" onChange={(e) => { const v = parseInt(e.target.value, 10) || 0; mudarToken((t) => { t.pvMax = v; }); }} />
                    <button type="button" className="btn sm sq-sm" onClick={() => mudarToken((t) => { t.pv += 1; })} aria-label="Dar 1 PV">+</button>
                  </div>
                  <div className="g-cores" role="radiogroup" aria-label="Cor da roupa">
                    {CORES.map((c) => <button key={c} type="button" role="radio" aria-checked={atual.cor === c} className={atual.cor === c ? 'on' : ''} style={{ background: c }} onClick={() => mudarToken((t) => { t.cor = c; })} aria-label={'Cor ' + c} />)}
                  </div>
                  <label className="lbl">Altura · {Math.round((atual.altura || 1) * 100)}%
                    <input type="range" min="0.6" max="1.8" step="0.05" value={atual.altura || 1} onChange={(e) => { const v = +e.target.value; mudarToken((t) => { t.altura = v; }); }} />
                  </label>
                  <label className="lbl">Porte · {Math.round((atual.porte || 1) * 100)}%
                    <input type="range" min="0.7" max="1.6" step="0.05" value={atual.porte || 1} onChange={(e) => { const v = +e.target.value; mudarToken((t) => { t.porte = v; }); }} />
                  </label>
                  <Lanterna token={atual} onMudar={lanterna} />
                  <Aparencia token={atual} visual={visual} naNuvem={naNuvem} eu={eu} limparOrfao={(u) => limparOrfao(u, bib ? JSON.stringify(bib.itens) : '')} />
                  <label className="lbl">Carrega luz · {atual.luz ? atual.luz + ' casas' : 'não'}
                    <input type="range" min="0" max="10" step="1" value={atual.luz || 0} onChange={(e) => { const v = +e.target.value; mudarToken((t) => { t.luz = v; }); }} />
                  </label>
                  {atual.luz > 0 && (
                    <div className="g-cores" role="radiogroup" aria-label="Cor da luz">
                      {LUZES.map(([c, n]) => <button key={c} type="button" role="radio" aria-checked={(atual.luzCor || '#ffb35c') === c} className={(atual.luzCor || '#ffb35c') === c ? 'on' : ''} style={{ background: c }} title={n} aria-label={n} onClick={() => mudarToken((t) => { t.luzCor = c; })} />)}
                    </div>
                  )}
                  <div className="flex">
                    <button type="button" className="btn sm" onClick={() => mudarToken((t) => { t.olhar = (t.olhar || 0) + Math.PI / 2; })}>Girar</button>
                    {bib && atual.tipo !== 'pj' && <button type="button" className="btn sm" onClick={() => bib.salvar(atual)} title="Guardar este NPC para usar em outras campanhas">Salvar na biblioteca</button>}
                    <button type="button" className="btn sm danger ml" onClick={() => { editar((n) => { n.tokens = n.tokens.filter((t) => t.id !== atual.id); }); setSel(null); }}>Tirar do tabuleiro</button>
                  </div>
                </>
              )}
            </section>
          ) : (
            <section className="panel">
              <p className="muted small" style={{ margin: 0 }}>{tab.tokens.length ? 'Clique num boneco para selecionar.' : euMestre ? 'O tabuleiro está vazio. Adicione bonecos abaixo.' : 'O mestre ainda não colocou ninguém no tabuleiro.'}</p>
            </section>
          )}

          {tab.tokens.length > 0 && (
            <section className="panel stack s">
              <span className="plate">No tabuleiro · {tab.tokens.length}</span>
              <ul className="g-lista">
                {tab.tokens.map((t) => (
                  <li key={t.id}>
                    <button type="button" className={sel === t.id ? 'on' : ''} onClick={() => setSel(t.id)}>
                      <span className="g-bolinha" style={{ background: t.cor }} />
                      <span className="ellipsis">{t.nome}{souDono(t) ? ' (você)' : ''}</span>
                      {t.pvMax > 0 && <span className="muted small">{t.pv}/{t.pvMax}</span>}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          </>)}

          {euMestre && (
            <>
              {secao === 'adicionar' && <section className="panel stack s">
                <span className="plate">Adicionar boneco</span>
                <form className="stack s" onSubmit={adicionar}>
                  <input className="field" value={novo.nome} onChange={(e) => setNovo({ ...novo, nome: e.target.value })} placeholder="Nome (ex.: Cultista)" aria-label="Nome do boneco" />
                  <div className="seg" role="radiogroup" aria-label="Tipo">
                    <button type="button" role="radio" aria-checked={novo.tipo === 'npc'} className={novo.tipo === 'npc' ? 'on' : ''} onClick={() => setNovo({ ...novo, tipo: 'npc' })}>NPC / inimigo</button>
                    <button type="button" role="radio" aria-checked={novo.tipo === 'pj'} className={novo.tipo === 'pj' ? 'on' : ''} onClick={() => setNovo({ ...novo, tipo: 'pj' })}>Personagem</button>
                  </div>
                  <div className="g-cores" role="radiogroup" aria-label="Cor">
                    {CORES.map((c) => <button key={c} type="button" role="radio" aria-checked={novo.cor === c} className={novo.cor === c ? 'on' : ''} style={{ background: c }} onClick={() => setNovo({ ...novo, cor: c })} aria-label={'Cor ' + c} />)}
                  </div>
                  <button type="submit" className="btn solid" disabled={!novo.nome.trim()}>Adicionar</button>
                </form>
                <button type="button" className="btn" onClick={trazerJogadores} disabled={buscando}>{buscando ? 'Buscando…' : naNuvem ? 'Trazer personagens dos jogadores' : 'Trazer meus personagens'}</button>
              </section>}

              {secao === 'nevoa' && <section className="panel stack s">
                <span className="plate">Fumaça</span>
                <div className="seg g-seg2" role="radiogroup" aria-label="Pincel de névoa">
                  <button type="button" role="radio" aria-checked={ferramenta === 'nevoa+'} className={ferramenta === 'nevoa+' ? 'on' : ''} onClick={() => setFerramenta(ferramenta === 'nevoa+' ? null : 'nevoa+')}>Esconder</button>
                  <button type="button" role="radio" aria-checked={ferramenta === 'nevoa-'} className={ferramenta === 'nevoa-' ? 'on' : ''} onClick={() => setFerramenta(ferramenta === 'nevoa-' ? null : 'nevoa-')}>Revelar</button>
                </div>
                <span className="muted small">Escolha o pincel e arraste sobre as casas. Os jogadores não veem nada embaixo da fumaça. Botão direito ainda move a câmera.</span>
                <label className="flex nowrap" style={{ gap: 8 }}><input type="checkbox" className="chk" checked={tab.luzNaNevoa !== false} onChange={(e) => { const v = e.target.checked; editar((n) => { n.luzNaNevoa = v; delete n.fogLanterna; }); }} />A luz dos personagens deixa ver um pouco da fumaça em volta; tocha e lampião a evaporam aos poucos (o que evaporou não volta)</label>
                <div className="flex">
                  <button type="button" className="btn sm" onClick={() => editar((n) => { n.nevoa = []; for (let x = 0; x < n.cols; x++) for (let z = 0; z < n.rows; z++) n.nevoa.push(x + ',' + z); })}>Cobrir tudo</button>
                  <button type="button" className="btn sm" onClick={() => editar((n) => { n.nevoa = []; })}>Revelar tudo</button>
                  {(tab.nevoa || []).length > 0 && <span className="muted small ml">{tab.nevoa.length} casas</span>}
                </div>
              </section>}

              {secao === 'nevoa' && <section className="panel stack s">
                <span className="plate">Marcações</span>
                <div className="seg g-seg3" role="radiogroup" aria-label="Forma">
                  {[['circulo', 'Círculo'], ['cone', 'Cone'], ['seta', 'Seta']].map(([k, l]) => (
                    <button key={k} type="button" role="radio" aria-checked={area.forma === k} className={area.forma === k ? 'on' : ''} onClick={() => setArea({ ...area, forma: k })}>{l}</button>
                  ))}
                </div>
                {area.forma === 'circulo' && (
                  <label className="lbl">Raio · {area.raio} casa{area.raio === 1 ? '' : 's'} ({(area.raio * 1.5).toLocaleString('pt-BR')} m)
                    <input type="range" min="1" max="8" step="0.5" value={area.raio} onChange={(e) => setArea({ ...area, raio: +e.target.value })} />
                  </label>
                )}
                <div className="g-cores" role="radiogroup" aria-label="Cor da marcação">
                  {['#d9b46a', '#c8644a', '#7fa6b8', '#9b7bff', '#7dff9b'].map((c) => <button key={c} type="button" role="radio" aria-checked={area.cor === c} className={area.cor === c ? 'on' : ''} style={{ background: c }} aria-label={'Cor ' + c} onClick={() => setArea({ ...area, cor: c })} />)}
                </div>
                <button type="button" className={'btn' + (ferramenta === 'area' ? ' solid' : '')} onClick={() => setFerramenta(ferramenta === 'area' ? null : 'area')}>{ferramenta === 'area' ? 'Pronto (parar de marcar)' : 'Marcar no mapa'}</button>
                {ferramenta === 'area' && <span className="muted small">{area.forma === 'circulo' ? 'Clique no centro da área.' : 'Clique na origem e depois no destino.'}</span>}
                {(tab.marcas || []).length > 0 && (
                  <div className="flex">
                    <span className="muted small">{tab.marcas.length} marcação(ões)</span>
                    <button type="button" className="btn sm ml" onClick={() => editar((n) => { n.marcas = (n.marcas || []).slice(0, -1); })}>Desfazer última</button>
                    <button type="button" className="btn sm" onClick={() => editar((n) => { n.marcas = []; })}>Apagar todas</button>
                  </div>
                )}
                <span className="muted small">Duplo clique no chão faz um ping que todos veem.</span>
              </section>}

              {secao === 'mapa' && <section className="panel stack s">
                <span className="plate">Gravidade</span>
                <div className="seg" role="radiogroup" aria-label="Gravidade">
                  {GRAVIDADES.map(([v, nome]) => (
                    <button key={nome} type="button" role="radio" aria-checked={(tab.gravidade ?? GRAVIDADE_PADRAO) === v} className={(tab.gravidade ?? GRAVIDADE_PADRAO) === v ? 'on' : ''} onClick={() => editar((n) => { n.gravidade = v; })}>{nome}</button>
                  ))}
                </div>
                <label className="lbl">Força · {(tab.gravidade ?? GRAVIDADE_PADRAO) ? (tab.gravidade ?? GRAVIDADE_PADRAO).toLocaleString('pt-BR') + ' casas/s²' : 'desligada'}
                  <input type="range" min="0" max="40" step="0.5" value={tab.gravidade ?? GRAVIDADE_PADRAO} onChange={(e) => { const v = +e.target.value; editar((n) => { n.gravidade = v; }); }} />
                </label>
                <span className="muted small">Bonecos que entram no tabuleiro ou são soltos depois de arrastar caem e quicam. Em 0 eles só pousam, sem queda.</span>
              </section>}

              {secao === 'mapa' && <section className="panel stack s">
                <span className="plate">Mapa e grid</span>
                <div className="flex">
                  <label className="btn">{tab.mapa ? 'Trocar mapa' : 'Enviar mapa'}<input type="file" accept="image/*" className="sr" onChange={enviarMapa} /></label>
                  {tab.mapa && <button type="button" className="btn" onClick={() => { const a = tab.mapa; editar((n) => { n.mapa = null; }); limparOrfao(a); }}>Tirar mapa</button>}
                </div>
                {tab.preset ? <span className="muted small">Este mapa pronto tem {tab.cols}×{tab.rows} casas. Para outro tamanho, crie um mapa vazio.</span> : <>
                <div className="seg g-seg3" role="radiogroup" aria-label="Tamanho do mapa">
                  {TAMANHOS.map(([nome, c, r]) => <button key={nome} type="button" role="radio" aria-checked={tab.cols === c && tab.rows === r} className={tab.cols === c && tab.rows === r ? 'on' : ''} onClick={() => editar((n) => { n.cols = c; n.rows = r; n.tokens.forEach((t) => { t.x = Math.min(t.x, c - 1); t.z = Math.min(t.z, r - 1); }); })}>{nome}</button>)}
                </div>
                <div className="grid2 keep">
                  <label className="lbl">Colunas<input className="field" type="number" min="4" max={MAX_CASAS} value={tab.cols} onChange={(e) => { const v = Math.max(4, Math.min(MAX_CASAS, parseInt(e.target.value, 10) || 4)); editar((n) => { n.cols = v; n.tokens.forEach((t) => { t.x = Math.min(t.x, v - 1); }); }); }} /></label>
                  <label className="lbl">Linhas<input className="field" type="number" min="4" max={MAX_CASAS} value={tab.rows} onChange={(e) => { const v = Math.max(4, Math.min(MAX_CASAS, parseInt(e.target.value, 10) || 4)); editar((n) => { n.rows = v; n.tokens.forEach((t) => { t.z = Math.min(t.z, v - 1); }); }); }} /></label>
                </div>
                <span className="muted small">Cada casa = 1,5 m. Ajuste colunas e linhas para o mapa encaixar.</span></>}
                <label className="flex nowrap" style={{ gap: 8 }}><input type="checkbox" className="chk" checked={tab.grade !== false} onChange={(e) => { const v = e.target.checked; editar((n) => { n.grade = v; }); }} />Mostrar linhas do grid</label>
                {tab.tokens.length > 0 && <button type="button" className="btn sm danger" style={{ alignSelf: 'flex-start' }} onClick={async () => { if (await dialog.confirmar({ titulo: 'Limpar tabuleiro', mensagem: 'Todos os bonecos saem do tabuleiro. O mapa continua.', ok: 'Limpar', perigo: true })) { editar((n) => { n.tokens = []; }); setSel(null); } }}>Limpar bonecos</button>}
              </section>}

              {secao === 'mapa' && <section className="panel stack s">
                <span className="plate">Cenário 3D</span>
                <span className="muted small">Envie um modelo .glb (casa, floresta, masmorra…). Ele é encaixado no tamanho do grid. Fontes gratuitas: Sketchfab, Poly Pizza, Kenney; ou exporte do Blender.</span>
                <div className="flex">
                  <label className="btn">{enviando3d ? 'Enviando…' : tab.mapa3d ? 'Trocar modelo 3D' : 'Enviar modelo 3D (.glb)'}<input type="file" accept=".glb,model/gltf-binary" className="sr" onChange={enviarMapa3D} disabled={enviando3d} /></label>
                  {tab.mapa3d && <button type="button" className="btn" onClick={() => { const a = tab.mapa3d; editar((n) => { n.mapa3d = null; }); limparOrfao(a); }}>Tirar</button>}
                </div>
                {tab.mapa3d && <>
                  <label className="lbl">Tamanho · {Math.round((tab.m3Escala || 1) * 100)}%<input type="range" min="0.2" max="3" step="0.05" value={tab.m3Escala || 1} onChange={(e) => { const v = +e.target.value; editar((n) => { n.m3Escala = v; }); }} /></label>
                  <label className="lbl">Girar · {Math.round(((tab.m3Giro || 0) * 180) / Math.PI)}°<input type="range" min="0" max={Math.PI * 2} step={Math.PI / 12} value={tab.m3Giro || 0} onChange={(e) => { const v = +e.target.value; editar((n) => { n.m3Giro = v; }); }} /></label>
                  <label className="lbl">Altura do chão · {(tab.m3Altura || 0).toFixed(2)}<input type="range" min="-2" max="2" step="0.02" value={tab.m3Altura || 0} onChange={(e) => { const v = +e.target.value; editar((n) => { n.m3Altura = v; }); }} /></label>
                </>}
              </section>}
            </>
          )}
    </>
  );
}

const LUZES = [['#ffb35c', 'Tocha (fogo)'], ['#fff4d6', 'Lanterna'], ['#8fd3ff', 'Luz fria'], ['#9b7bff', 'Sobrenatural'], ['#7dff9b', 'Esverdeada']];

// Aparência do boneco: imagem recortada (PNG), modelo 3D (.glb) ou o boneco padrão
export function Lanterna({ token, onMudar }) {
  const l = token.lanterna;
  return (
    <div className="g-aparencia">
      <span className="cap small">Lanterna</span>
      <div className="cs-pinceis">
        <button type="button" className={'btn sm' + (!l ? ' solid' : '')} onClick={() => onMudar(token.id, null, false)}>Nenhuma</button>
        {Object.entries(LANTERNAS).map(([k, x]) => <button key={k} type="button" aria-pressed={!!l && l.tipo === k} className={'btn sm' + (l && l.tipo === k ? ' solid' : '')} onClick={() => onMudar(token.id, k, true)}>{x.nome}<span className="small" style={{ opacity: 0.7 }}> {x.epoca}</span></button>)}
      </div>
      {l && <button type="button" className="btn" onClick={() => onMudar(token.id, l.tipo, !l.ligada)}>{l.ligada ? 'Apagar' : 'Acender'} (tecla L)</button>}
    </div>
  );
}
export function Aparencia({ token, visual, naNuvem, eu, limparOrfao = () => {} }) {
  const dialog = useDialog();
  const [enviando, setEnviando] = useState(false);
  const enviar = (tipo) => async (ev) => {
    const f = ev.target.files[0]; ev.target.value = ''; if (!f) return;
    setEnviando(true);
    try {
      const antigos = [token.imagem, token.modelo];
      if (tipo === 'imagem') await visual(token.id, await prepararImagemToken(f, naNuvem, eu), null);
      else await visual(token.id, null, await prepararModelo(f, naNuvem, eu));
      antigos.forEach((u) => limparOrfao(u));
    } catch (e) { dialog.avisar({ titulo: 'Não foi possível usar o arquivo', mensagem: e.message || String(e) }); }
    setEnviando(false);
  };
  const atual = token.modelo ? 'Modelo 3D' : token.imagem ? 'Imagem' : 'Boneco padrão';
  return (
    <div className="g-aparencia">
      <span className="cap small">Aparência · <span className="muted">{enviando ? 'enviando…' : atual}</span></span>
      <div className="flex">
        <label className="btn sm">Imagem (PNG)<input type="file" accept="image/png,image/webp,image/jpeg" className="sr" onChange={enviar('imagem')} disabled={enviando} /></label>
        <label className="btn sm">Modelo 3D (.glb)<input type="file" accept=".glb,model/gltf-binary" className="sr" onChange={enviar('modelo')} disabled={enviando} /></label>
        {(token.imagem || token.modelo) && <button type="button" className="btn sm" onClick={() => { const a = [token.imagem, token.modelo]; visual(token.id, null, null); a.forEach((u) => limparOrfao(u)); }}>Boneco padrão</button>}
      </div>
      <span className="muted small">PNG com fundo transparente vira uma miniatura recortada em pé.</span>
    </div>
  );
}
