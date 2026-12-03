import { useEffect, useMemo, useRef, useState } from 'react';
import { useAoVivo } from './aoVivo.js';
import { nomeCompleto } from '../store.js';
import { Simbolo } from '../components/Logo.jsx';
import { liberarAudio, pararAmbiente, tocarAmbiente } from './somAmbiente.js';

// Sala de espera: o jogador chega antes da sessão começar e vê quem mais já está ali.
const FRASES = ['Ninguém chega aqui por acaso.', 'Confira sua ficha. Pode ser a última vez que ela está inteira.', 'Algo já sabe que vocês vieram.', 'Respire fundo. Ainda dá tempo.', 'Nem tudo o que se move está vivo.', 'O silêncio daqui não é vazio.', 'Fiquem juntos.', 'Quando a luz falhar, não corra.'];
const foto = (c) => [c && c.retrato, c && c.imagemToken, ...((c && c.imagensToken) || [])].find((u) => typeof u === 'string' && /^https?:/.test(u)) || null;
// só o meu: imagens guardadas no aparelho não são vistas pelos outros
const fotoMinha = (c) => foto(c) || (c && typeof c.retrato === 'string' && c.retrato.startsWith('data:image/') ? c.retrato : null);

// cinzas que sobem e brasas que se apagam
function Cinzas() {
  const ref = useRef(null);
  useEffect(() => {
    const c = ref.current, g = c.getContext('2d'); if (!g || matchMedia('(prefers-reduced-motion:reduce)').matches) return undefined;
    let id, W, D; const tam = () => { W = c.width = innerWidth; D = c.height = innerHeight; }; tam(); window.addEventListener('resize', tam);
    const ps = Array.from({ length: 70 }, () => ({ x: Math.random(), y: Math.random(), v: 0.015 + Math.random() * 0.04, r: 0.6 + Math.random() * 1.9, f: Math.random() * 6.28, b: Math.random() < 0.3 })); let ant = performance.now();
    const f = (t) => { const dt = Math.min(0.05, (t - ant) / 1000); ant = t; g.clearRect(0, 0, W, D); ps.forEach((p) => { p.y -= p.v * dt; p.x += Math.sin(t / 2300 + p.f) * 0.00025; if (p.y < -0.02) { p.y = 1.02; p.x = Math.random(); } const a = Math.min(1, (1 - Math.abs(p.y - 0.5) * 1.8)) * (0.3 + 0.25 * Math.sin(t / 600 + p.f)); if (a <= 0) return; g.fillStyle = p.b ? `rgba(255,120,40,${a})` : `rgba(190,190,180,${a * 0.45})`; g.beginPath(); g.arc(p.x * W, p.y * D, p.r, 0, 6.29); g.fill(); }); id = requestAnimationFrame(f); };
    id = requestAnimationFrame(f); return () => { cancelAnimationFrame(id); window.removeEventListener('resize', tam); };
  }, []);
  return <canvas ref={ref} className="esp-cinzas" aria-hidden="true" />;
}

export default function Espera({ camp, nuvem, ativo, sessao, local, ver }) {
  const nomeUser = (nuvem.user && nuvem.user.user_metadata && nuvem.user.user_metadata.nome) || 'Jogador';
  const meu = useMemo(() => ({ espera: 1, pers: ativo ? nomeCompleto(ativo) || 'Sem nome' : '', foto: foto(ativo) }), [ativo]);
  const { online, ouvir } = useAoVivo({ cid: local ? null : camp.nuvemId, sala: local ? camp.id || 'teste' : null, user: nuvem.user || { id: 'local' }, nome: nomeUser, papel: 'jogador', extra: meu });
  const eu = (nuvem.user && nuvem.user.id) || 'local';
  const [frase, setFrase] = useState(() => Math.floor(Math.random() * FRASES.length));
  useEffect(() => { const t = setInterval(() => setFrase((i) => (i + 1) % FRASES.length), 7000); return () => clearInterval(t); }, []);
  const mestre = online.find((o) => o.papel === 'mestre'), gente = online.filter((o) => o.papel !== 'mestre');
  // o mestre chegou ou iniciou: confere na hora, sem esperar a próxima verificação
  useEffect(() => { ver(); }, [!!mestre]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => ouvir('sessao', () => ver()), [ouvir, ver]);
  useEffect(() => { document.body.classList.add('na-mesa'); return () => document.body.classList.remove('na-mesa'); }, []);
  const [som, setSom] = useState(false);
  const alternarSom = () => { const v = !som; setSom(v); liberarAudio(); if (v) tocarAmbiente('noite', 0.5, ''); else pararAmbiente(); };
  useEffect(() => () => pararAmbiente(), []);
  return (
    <div className="esp">
      <div className="esp-nevoa" aria-hidden="true"><i /><i /></div><Cinzas />
      <header className="esp-topo"><a className="btn" href="#inicio">← Sair da espera</a><button type="button" className="btn" aria-pressed={som} onClick={alternarSom}>{som ? 'Desligar o som' : 'Ligar o som'}</button></header>
      <main className="esp-meio">
        <Simbolo grande className="esp-simbolo" />
        <span className="esp-sessao">{sessao.id ? `Sessão ${sessao.numero}${sessao.titulo ? ' — ' + sessao.titulo : ''}` : 'A sessão ainda não começou'}</span>
        <h1 className="disp esp-nome">{camp.nome}</h1>
        <p className="esp-frase" key={frase} aria-hidden="true">{FRASES[frase]}</p>
        <p className="esp-estado" role="status"><i className={mestre ? 'on' : ''} />{sessao.id ? 'A sessão está aberta. Entrando…' : mestre ? 'O mestre está preparando a cena.' : 'O mestre ainda não abriu a sessão.'} <span>Esta tela entra sozinha.</span></p>
        <ul className="esp-gente" aria-label="Quem já está esperando">
          {gente.map((o) => {
            const im = o.id === eu ? fotoMinha(ativo) : /^https?:/.test(o.foto || '') ? o.foto : null, n = o.pers || o.nome || 'Jogador';
            return <li key={o.id} className={o.id === eu ? 'eu' : ''}><span className="esp-foto">{im ? <img src={im} alt="" /> : <b className="disp">{n.slice(0, 1).toUpperCase()}</b>}</span><b>{n}</b><small>{o.id === eu ? 'Você' : o.nome}</small></li>;
          })}
        </ul>
        <p className="esp-quantos">{gente.length <= 1 ? 'Só você, por enquanto.' : gente.length + ' jogadores esperando.'}</p>
        <div className="flex esp-acoes">{ativo && <a className="btn" href="#ficha">Conferir minha ficha</a>}<a className="btn" href={'#mesas/' + (camp.nuvemId || camp.id)}>Trocar personagem</a></div>
      </main>
    </div>
  );
}

// Abertura da sessão: "Sessão N", o nome do mapa e o título surgem no escuro; quando o mapa termina
// de carregar (e passou o tempo mínimo da animação), tudo se dissolve e revela o cenário.
export function AberturaSessao({ numero, titulo, mapa, pronto, onFim }) {
  const [fase, setFase] = useState('entra'); // entra → sai → fim
  const [minimo, setMinimo] = useState(false);
  useEffect(() => { const t = setTimeout(() => setMinimo(true), 5200), m = setTimeout(() => setMinimo('max'), 25000); return () => { clearTimeout(t); clearTimeout(m); }; }, []);
  useEffect(() => { if (fase === 'entra' && minimo && (pronto || minimo === 'max')) setFase('sai'); }, [fase, minimo, pronto]);
  useEffect(() => { if (fase !== 'sai') return undefined; const t = setTimeout(() => onFim && onFim(), 1700); return () => clearTimeout(t); }, [fase]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className={'ab-sessao' + (fase === 'sai' ? ' sai' : '')} role="status" aria-live="polite">
      <span className="ab-num">{numero ? 'Sessão ' + numero : 'A sessão começa'}</span>
      <i className="ab-linha" aria-hidden="true" />
      <b className="disp ab-mapa">{mapa}</b>
      {titulo && titulo !== mapa && <em className="ab-titulo">{titulo}</em>}
      {!pronto && minimo && <span className="ab-espera">Preparando o cenário…</span>}
    </div>
  );
}

// cortina entre a espera e a mesa
export function Comecou({ camp, sessao }) {
  const [vivo, setVivo] = useState(true);
  useEffect(() => { const t = setTimeout(() => setVivo(false), 4200); return () => clearTimeout(t); }, []);
  return vivo ? <div className="esp-comeca" role="status"><span>{sessao.numero ? 'Sessão ' + sessao.numero : 'A sessão'}</span><b className="disp">{sessao.titulo || camp.nome}</b><em>começou</em></div> : null;
}
