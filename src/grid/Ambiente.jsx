import { useState } from 'react';
import { subirImagem } from '../nuvem.js';
import { lerImagem } from '../store.js';
import { useDialog } from '../components/Modal.jsx';
import { AMBIENTES } from './Cena.jsx';
import { SONS } from './somAmbiente.js';
import { ATMOSFERAS, CLIMAS, PANORAMAS } from './clima.js';
import { TONS } from './cinema.js';
import { TEMPOS_LUZ } from './luzCeu.js';
import { ENTORNOS } from './relevo.js';

const ICONE = {
  limpo: 'M12 4V2M12 22v-2M4 12H2M22 12h-2M5.6 5.6L4.2 4.2M19.8 19.8l-1.4-1.4M5.6 18.4l-1.4 1.4M19.8 4.2l-1.4 1.4M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10z',
  chuvoso: 'M7 15a4 4 0 1 1 .6-8A5.5 5.5 0 0 1 18 8.5 3.3 3.3 0 0 1 17 15zM8 18l-1 3M12 18l-1 3M16 18l-1 3', tempestade: 'M7 14a4 4 0 1 1 .6-8A5.5 5.5 0 0 1 18 7.5 3.3 3.3 0 0 1 17 14M13 11l-3 5h4l-3 5',
  neblina: 'M4 8h13M7 12h13M4 16h11M9 20h9', quente: 'M14 14.8V5a2 2 0 1 0-4 0v9.8a4 4 0 1 0 4 0zM12 9v8', frio: 'M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9 4l3 2 3-2M9 20l3-2 3 2', nevando: 'M7 14a4 4 0 1 1 .6-8A5.5 5.5 0 0 1 18 7.5 3.3 3.3 0 0 1 17 14zM8 18h.01M12 20h.01M16 18h.01M10 22h.01M14 22h.01',
  mofo: 'M5 10c0-4 3-7 7-7s7 3 7 7zM10 10v9M14 10v9M8 6h.01M14 6h.01M3 20h18', cinzas: 'M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 1-3-1-5 1-9zM4 20h.01M20 18h.01M19 5h.01', sangue: 'M12 3c3 5 6 8 6 12a6 6 0 0 1-12 0c0-4 3-7 6-12z', abismo: 'M2 8h6l2 12M22 8h-6l-2 12M11 12h2',
  plano: 'M2 16h20', colinas: 'M2 18c3-6 6-6 9 0M9 18c3-9 8-9 13 0', montanhas: 'M2 19l6-11 4 6 3-5 7 10z', vale: 'M2 5c5 1 5 12 10 12S17 6 22 5M2 20h20', precipicio: 'M2 8h11v12M13 20h9', ilha: 'M6 14c2-5 10-5 12 0zM2 17c3 2 5-2 8 0s5-2 8 0 3 0 4 0', caverna: 'M3 20V11c2-6 16-6 18 0v9M8 20v-4M16 20v-5M12 7v3'
};
const Ic = ({ k }) => <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONE[k]} /></svg>;

// Mestre: clima, iluminação, paisagem em volta e som
export default function Ambiente({ tab, editar, naNuvem, eu, limparOrfao = () => {} }) {
  const dialog = useDialog();
  const [enviando, setEnviando] = useState(false);
  const [tempo, setTempo] = useState(15); // duração da passagem de luz
  const por = (o) => editar((n) => { Object.assign(n, o); });
  const enviar = async (f) => {
    if (!f) return; setEnviando(true);
    try { let url = await lerImagem(f, naNuvem ? 4096 : 2048, 0.8); if (naNuvem) url = await subirImagem(eu, url); const a = tab.panorama; por({ panorama: url }); limparOrfao(a); } catch (e) { dialog.avisar({ titulo: 'Não foi possível usar a imagem', mensagem: e.message || 'Use JPG, PNG ou WebP.' }); }
    setEnviando(false);
  };
  const barra = (rot, k, min, max, pad) => { const v = tab[k] ?? pad; return <label className="lbl">{rot} · {Math.round(v * 100)}%<input type="range" min={min} max={max} step="0.05" value={v} onChange={(e) => por({ [k]: +e.target.value })} /></label>; };
  const clima = tab.clima || 'limpo', entorno = tab.entorno || 'plano', pano = tab.panorama || '';
  return (
    <>
      <section className="panel stack s">
        <span className="plate">Atmosfera pronta</span>
        <div className="cs-cats">{Object.entries(ATMOSFERAS).map(([k, a]) => <button key={k} type="button" onClick={() => por(a.v)}>{a.nome}</button>)}</div>
      </section>
      <section className="panel stack s">
        <span className="plate">Clima</span>
        <div className="am-grade" role="radiogroup" aria-label="Clima">{Object.entries(CLIMAS).map(([k, c]) => <button key={k} type="button" role="radio" aria-checked={clima === k} className={clima === k ? 'on' : ''} title={c.desc} onClick={() => por({ clima: k, ...(c.som ? { som: c.som } : {}) })}><Ic k={k} />{c.nome}</button>)}</div>
        <span className="muted small">{CLIMAS[clima].desc}.</span>
      </section>
      <section className="panel stack s">
        <span className="plate">Movimento</span>
        {barra('Velocidade das árvores, plantas e flores', 'ventoVel', 0, 3, 1)}
        {barra('Força do vento', 'vento', 0, 2.5, 1)}
        {barra('Velocidade da respiração', 'respira', 0, 3, 1)}
      </section>
      <section className="panel stack s">
        <span className="plate">Iluminação</span>
        <div className="g-ambientes" role="radiogroup" aria-label="Iluminação">{Object.entries(AMBIENTES).map(([k, a]) => <button key={k} type="button" role="radio" aria-checked={(tab.ambiente || 'dia') === k} className={(tab.ambiente || 'dia') === k ? 'on' : ''} onClick={() => por({ ambiente: k })}><span className="g-amb-cor" style={{ background: a.fundo, boxShadow: 'inset 0 0 0 6px ' + a.sol + '55' }} />{a.nome}</button>)}</div>
        <div className="lbl">Mudar aos poucos, para todos
          <div className="cs-cats">{[['dia', 'Amanhecer'], ['entardecer', 'Entardecer'], ['noite', 'Anoitecer']].map(([k, n]) => <button key={k} type="button" disabled={(tab.ambiente || 'dia') === k} onClick={() => por({ ambiente: k, passagem: { id: Date.now(), para: k, seg: tempo } })}>{n}</button>)}</div>
        </div>
        <label className="lbl">Duração<select className="field" value={tempo} onChange={(e) => setTempo(+e.target.value)}>{TEMPOS_LUZ.map(([s, n]) => <option key={s} value={s}>{n}</option>)}</select></label>
        <span className="muted small">Só acontece quando você clica. Os botões de cima trocam a luz na hora.</span>
        {barra('Intensidade', 'brilho', 0.2, 1.8, 1)}
        <div className="lbl">Cor da cena<div className="cs-cats" role="radiogroup" aria-label="Cor da cena">{Object.entries(TONS).map(([k, c]) => <button key={k} type="button" role="radio" aria-checked={(tab.tom || 'natural') === k} className={(tab.tom || 'natural') === k ? 'on' : ''} onClick={() => por({ tom: k })}>{c.nome}</button>)}</div></div>
        {(tab.luzes || []).length > 0 && <button type="button" className="btn sm" onClick={() => por({ luzes: [] })}>Tirar as {tab.luzes.length} tochas antigas</button>}
      </section>
      {!tab.preset && <section className="panel stack s">
        <span className="plate">Paisagem em volta</span>
        <div className="am-grade" role="radiogroup" aria-label="Relevo em volta do mapa">{Object.entries(ENTORNOS).map(([k, c]) => <button key={k} type="button" role="radio" aria-checked={entorno === k} className={entorno === k ? 'on' : ''} title={c.desc} onClick={() => por({ entorno: k })}><Ic k={k} />{c.nome}</button>)}</div>
        {entorno !== 'plano' && entorno !== 'ilha' && entorno !== 'caverna' && barra('Altura', 'entAlt', 0.2, 2, 1)}
        <label className="lbl">Tipo de mata em volta<select className="field" value={tab.mataTipo || 'mista'} onChange={(e) => por({ mataTipo: e.target.value })}><option value="mista">Mista</option><option value="coniferas">Só pinheiros</option><option value="frondosa">Frondosa</option><option value="retorcida">Árvores retorcidas e moitas</option></select></label>
        {barra('Árvores em volta', 'mataDens', 0, 2, 1)}
        {barra('Capim e plantas no chão', 'vegeta', 0, 2, 1)}
      </section>}
      <section className="panel stack s">
        <span className="plate">Imagem do horizonte</span>
        <div className="am-panos" role="radiogroup" aria-label="Imagem do horizonte"><button type="button" role="radio" aria-checked={!pano} className={!pano ? 'on' : ''} onClick={() => por({ panorama: null })}><span>Só o céu</span></button>{Object.entries(PANORAMAS).map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={pano === 'pano:' + k} className={pano === 'pano:' + k ? 'on' : ''} style={{ backgroundImage: `url("${import.meta.env.BASE_URL}panoramas/mini-${k}.webp")` }} onClick={() => por({ panorama: 'pano:' + k })}><span>{l}</span></button>)}</div>
        <div className="flex"><label className="btn">{enviando ? 'Enviando…' : 'Usar minha imagem'}<input type="file" accept="image/*" className="sr" disabled={enviando} onChange={(e) => { const f = e.target.files[0]; e.target.value = ''; enviar(f); }} /></label></div>
        {pano && <label className="lbl">Girar<input type="range" min="0" max="6.28" step="0.05" value={tab.panoGiro || 0} onChange={(e) => por({ panoGiro: +e.target.value })} /></label>}
        <span className="muted small">Foto 360° envolve o mapa inteiro; foto comum vira uma faixa no horizonte. Combine com “Plano” para a foto aparecer mais.</span>
      </section>
      <section className="panel stack s">
        <span className="plate">Som</span>
        <select className="field" value={tab.som || 'nenhum'} onChange={(e) => por({ som: e.target.value })} aria-label="Som ambiente">{Object.entries(SONS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        {barra('Volume para todos', 'somVol', 0, 1, 0.5)}
      </section>
    </>
  );
}
