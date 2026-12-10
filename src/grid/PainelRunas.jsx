import { useEffect, useRef } from 'react';
import { desenharRuna } from './Cruachan.jsx';
import { NICHOS, naMao, nomeRuna, paredesDe, runasDe, situacao, tipoDe } from './runas.js';

// A bolsa das pedras rúnicas (o que o personagem carrega) e, para o mestre, como está o enigma da parede.

export function IconeRuna({ tipo, tam = 30, cor = '#f3e6cf' }) {
  const c = useRef();
  useEffect(() => { const g = c.current.getContext('2d'), d = window.devicePixelRatio || 1; c.current.width = c.current.height = tam * d; g.scale(d, d); g.clearRect(0, 0, tam, tam); g.strokeStyle = cor; g.lineWidth = Math.max(1.6, tam / 14); g.lineCap = 'round'; g.lineJoin = 'round'; desenharRuna(g, tipo, tam / 2, tam / 2, tam * 0.62); }, [tipo, tam, cor]);
  return <canvas ref={c} style={{ width: tam, height: tam }} aria-hidden="true" />;
}

export default function PainelRunas({ tab, ator, escolhida, onEscolher, onPedir, mestre, aviso }) {
  const mao = ator ? naMao(tab, ator.id) : [], paredes = paredesDe(tab), total = runasDe(tab).length;
  const sit = paredes[0] ? situacao(tab, paredes[0]) : null, mexidas = runasDe(tab).some((p) => p.orig || p.com || p.parede != null);
  if (!mao.length && !mestre && !aviso) return null;
  return <div className="runas-painel" role="region" aria-label="Pedras rúnicas">
    {aviso && <div className="runas-aviso" role="status">{aviso}</div>}
    {mao.length > 0 && <div className="runas-bolsa">
      <span className="runas-titulo small">Na mão</span>
      {mao.map((p) => { const t = tipoDe(p), on = (escolhida || mao[0].id) === p.id; return <span key={p.id} className={'runa-chip' + (on ? ' on' : '')}>
        <button type="button" className="runa-pedra" onClick={() => onEscolher(p.id)} aria-pressed={on} title={nomeRuna(t) + (on ? ' (é esta que você vai encaixar)' : ': escolher para encaixar')}><IconeRuna tipo={t} /><span className="small">{nomeRuna(t).replace('Runa ', '')}</span></button>
        <button type="button" className="runa-largar" onClick={() => onPedir({ acao: 'largar', peca: p.id })} title={'Largar a ' + nomeRuna(t) + ' no chão'} aria-label={'Largar a ' + nomeRuna(t)}>×</button>
      </span>; })}
      <span className="runas-dica small">Chegue perto da parede dos nichos e clique num nicho (ou aperte <kbd>T</kbd>)</span>
    </div>}
    {mestre && sit && <div className="runas-mestre small">
      <span className="runas-nichos" aria-label={'Nichos: ' + sit.n + ' de ' + NICHOS.length}>{sit.nichos.map((t, i) => <span key={i} className={'runas-nicho' + (t ? ' cheio' : '')}>{t ? <IconeRuna tipo={t} tam={18} cor={sit.certo ? '#ffd27a' : '#e9dcc6'} /> : null}</span>)}</span>
      <span>{sit.certo ? <b className="runas-certo">Enigma resolvido</b> : `${sit.n}/${NICHOS.length} nos nichos · ${total - sit.n} soltas`}</span>
      {mexidas && <button type="button" className="btn sm" onClick={() => onPedir({ acao: 'recolocar' })} title="Devolve as seis pedras aos esconderijos de onde saíram">Recolocar runas</button>}
    </div>}
  </div>;
}
