import { Component, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase, idNuvemDe } from '../nuvem.js';
import { estadoDe, normalizar, nomeCompleto, clone, uid } from '../store.js';
import { ATRS } from '../data.js';
import { condicao } from '../regras.js';
import { Avatar } from '../ui.jsx';
import { useDialog, Modal } from '../components/Modal.jsx';
import { usePrefsMesa, mudarPrefs, restaurarPrefs, lerPrefs as lerPrefsMesa } from '../grid/prefsMesa.js';
import { volumeMesa } from '../som.js';
import { teclaValida } from '../grid/cinema.js';
import { corDe } from '../grid/Apontar.jsx';
import { guardarVolta, lerVolta, limparVolta, quemSaiu } from '../grid/volta.js';
import PainelCinema, { EFEITOS_HORROR } from '../grid/PainelCinema.jsx';
import { preferenciaLeve, definirLeve } from '../grid/leve.js';
import { useProgress } from '@react-three/drei';
import Cena from '../grid/Cena.jsx';
import Controles, { Aparencia, Lanterna } from '../grid/Controles.jsx';
import Ambiente from '../grid/Ambiente.jsx';
import { ALT_MAX, ALT_MIN } from '../grid/relevo.js';
import Construir from '../grid/Construir.jsx';
import Bandeja from '../components/Bandeja.jsx';
import { fumacaViva, aquecer, CALOR } from '../grid/lanterna.js';
import { useTabuleiro } from '../grid/useTabuleiro.js';
import { garantirCenas, novaCena, trocarCena, renomearCena, apagarCena, nomeCenaAtiva } from '../grid/cenas.js';
import { AMBIENTES } from '../grid/Cena.jsx';
import { MAPAS, aplicarPreset, casaLivre } from '../grid/mapas.js';
import { MISSOES } from '../grid/basesCruachan.js';
import { abrirSessao, encerrarSessao, minhaSessao, lerSessoes, usePedidos, codigoMesa, TIPOS_PEDIDO } from '../grid/sessaoMesa.js';
import Espera, { AberturaSessao } from '../grid/Espera.jsx';
import Elenco, { LugaresJogadores, useArquivosNoElenco } from '../grid/Elenco.jsx';
import { casasAbertas, ehOculto, elencoDe, fantasmas, mudarElenco, PREFIXO, proximoNumero, tokenDoElenco, visivelNaCasa } from '../grid/elenco.js';
import { textoDaPlaca } from '../grid/construcao.js';
import { EntrarMesa } from '../components/CampanhaBar.jsx';
import { CATALOGO } from '../grid/catalogo.js';
import { useAoVivo } from '../grid/aoVivo.js';
import { aplicarRuna, naMao, temRunas } from '../grid/runas.js';
import PainelRunas from '../grid/PainelRunas.jsx';
import { DUR_HORROR, dispararHorror } from '../grid/horror.js';
import { tocarAmbiente, pararAmbiente, liberarAudio, somHorror } from '../grid/somAmbiente.js';
import { useBiblioteca, tokenDe, imagensDe } from '../grid/biblioteca.js';
import Arquivos, { TIPO_ARRASTO, TIPO_NPC, TIPO_MEU, Formas, itensDeArquivos, subirImagens } from '../grid/Arquivos.jsx';
import { FASES } from '../regras.js';
import Ficha from './Ficha.jsx';
import { Combate, RegrasRapidas, Apresentacao, adminDe, useAdmin } from './Escudo.jsx';
import Inventario from './Inventario.jsx';
import Anotacoes from './Anotacoes.jsx';

const VIDA = { teste_lesao: ['0 PV · Teste de Lesão', 'danger'], moribundo: ['Moribundo', 'danger'], inconsciente: ['Inconsciente', 'warn'], morte_lenta: ['Morte lenta', 'danger'], morto: ['Morto', 'dead'] };
const MENTE = { teste_trauma: ['0 PD · Teste de Trauma', 'danger'], resistiu: ['Resistiu', 'warn'], colapso: ['Colapso', 'dead'] };

// Porta da mesa: o mestre entra direto; o jogador precisa estar na sessão aberta (dois códigos)
export default function Mesa(props) {
  const { camp, nuvem, modo, db, sessaoId } = props;
  const local = !(camp.nuvemId && nuvem.user);
  const euMestre = modo === 'mestre' && (local || camp.papel === 'mestre');
  const [sessao, setSessao] = useState(null);
  const [erro, setErro] = useState('');
  const ver = useCallback(async () => {
    try {
      if (euMestre) { const a = Object.entries(await lerSessoes(camp, nuvem.user)).find(([, s]) => s.aberta); setSessao(a ? { dentro: true, id: a[0] } : { dentro: true }); } else setSessao(await minhaSessao(camp, nuvem.user));
      setErro('');
    } catch (e) { if (euMestre) setSessao((s) => s || { dentro: true }); else setErro(e.message); }
  }, [euMestre, camp.id, camp.nuvemId, nuvem.user]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    ver(); const t = setInterval(ver, euMestre ? 15000 : 5000); window.addEventListener('storage', ver);
    return () => { clearInterval(t); window.removeEventListener('storage', ver); };
  }, [ver, !!(sessao && sessao.dentro)]); // eslint-disable-line react-hooks/exhaustive-deps
  // preparar o mapa de uma sessão com outra aberta: fecha a aberta. Os jogadores voltam para a espera e não veem o mapa trocar
  const outra = euMestre && sessaoId && sessao && sessao.id && sessao.id !== sessaoId ? sessao.id : null;
  useEffect(() => { if (outra) encerrarSessao(camp, nuvem.user, outra).then(ver).catch((e) => setErro(e.message)); }, [outra]); // eslint-disable-line react-hooks/exhaustive-deps
  // o jogador saiu da mesa (voltou ao início, trocou de tela): o personagem dele sai junto
  const sairRef = useRef(null);
  useEffect(() => () => { if (sairRef.current) sairRef.current(); }, []);
  if (!sessao || !sessao.dentro) sairRef.current = null; // na espera (o mestre pausou) ninguém perde o lugar
  if (erro && !sessao) return <Aviso txt={'Não foi possível abrir a mesa: ' + erro} link="#mesas" botao="← Voltar" />;
  if (outra && erro) return <Aviso txt={'A outra sessão ainda está aberta e não foi possível fechá-la: ' + erro} link="#mesas" botao="← Voltar" />;
  if (!sessao || outra) return <p className="muted">Abrindo a mesa…</p>;
  if (!sessao.dentro && !(local && !sessao.entrou)) return <Espera {...props} sessao={sessao} local={local} ver={ver} />;
  if (!sessao.dentro) return (
    <div className="stack">
      <a className="btn voltar" href="#inicio">← Voltar</a>
      <section className="head" style={{ marginBottom: 0 }}><h1 className="disp">{camp.nome}</h1></section>
      <p className="muted" style={{ margin: 0 }}>{sessao.id ? `Sessão ${sessao.numero}${sessao.titulo ? ' — ' + sessao.titulo : ''} está aberta.` : 'O mestre ainda não abriu a sessão. Esta tela entra sozinha quando ele abrir.'}</p>
      {local && !sessao.entrou && <EntrarMesa db={db} nuvem={nuvem} aoEntrar={ver} />}
    </div>
  );
  return <><Tabuleiro {...props} sairRef={sairRef} sessao={sessao} sessaoId={euMestre ? sessaoId : null} euMestre={euMestre} local={local} verSessao={ver} /></>;
}

// Mesa: o cenário ocupa a tela; no topo, poucos botões que abrem um painel por vez.
function Tabuleiro(props) {
  const { camp, nuvem, db, ativo, sessao, sessaoId, euMestre, local, verSessao, sairRef } = props;
  const dialog = useDialog();
  const eu = nuvem.user && nuvem.user.id;
  const { tab, editar, desfazer, refazer, passos, mover, girar, remover, visual, imagens, lanterna, revelar, sair, deitar, limparOrfao: limparOrfao0, erro, limparErro, naNuvem } = useTabuleiro({ camp, nuvem, mestre: euMestre });
  // abertura da sessão: o jogador vê ao entrar na sessão; o mestre, ao apertar Iniciar sessão
  const [intro, setIntro] = useState(() => (!euMestre && sessao.id ? { numero: sessao.numero, titulo: sessao.titulo } : null));
  const [cenaPronta, setCenaPronta] = useState(false);
  useEffect(() => { const f = (e) => setCenaPronta(!!e.detail); window.addEventListener('rpg:cena', f); return () => window.removeEventListener('rpg:cena', f); }, []);
  const limparOrfao = (u, o = '') => limparOrfao0(u, o + JSON.stringify(camp.admin || {})); // o elenco preparado também usa imagens
  const [tirado, setTirado] = useState(null); // último monstro tirado do tabuleiro (para desfazer)
  useEffect(() => { if (!tirado) return undefined; const t = setTimeout(() => setTirado(null), 6000); return () => clearTimeout(t); }, [tirado]);
  const nomeUser = (nuvem.user && nuvem.user.user_metadata && nuvem.user.user_metadata.nome) || (nuvem.user && nuvem.user.email && nuvem.user.email.split('@')[0]) || (euMestre ? 'Mestre' : (ativo && ativo.nome) || 'Jogador');
  const aoVivo = useAoVivo({ cid: local ? null : camp.nuvemId, sala: local ? camp.id || 'teste' : null, user: nuvem.user || { id: 'local' }, nome: nomeUser, papel: euMestre ? 'mestre' : 'jogador' });
  const perm = usePedidos({ camp, user: nuvem.user, mestre: euMestre, sessao, nome: (ativo && ativo.nome) || nomeUser, meuRef: ativo ? (local ? ativo.id : idNuvemDe(eu, ativo.id)) : null });
  const pendentes = perm.paraMim.filter((p) => p.estado === 'pendente').length;
  // banco sem o 008: não há pedidos, vale a regra antiga
  const pode = (tipo, tok) => euMestre || !!sessao.legado || perm.pode(tipo, tok);
  const pedir = async (tipo, tok) => { try { await perm.pedir(tipo, tok); } catch (e) { dialog.avisar({ titulo: 'Não foi possível pedir', mensagem: e.message }); } };
  // entrou ou saiu alguém, ou o mestre pausou/iniciou: confere a sessão na hora
  useEffect(() => aoVivo.ouvir('sessao', () => verSessao()), [aoVivo.ouvir, verSessao]);
  const quantos = aoVivo.online.length;
  useEffect(() => { if (!euMestre) verSessao(); else if (!sessao.id) aoVivo.enviar('sessao', { on: 0 }); }, [quantos, euMestre]); // eslint-disable-line react-hooks/exhaustive-deps
  const [seguindo, setSeguindo] = useState(false);
  const [verCasas, setVerCasas] = useState(() => { try { return localStorage.getItem('rpgfichas:casas') !== 'off'; } catch { return true; } });
  const alternarCasas = () => setVerCasas((v) => { try { localStorage.setItem('rpgfichas:casas', v ? 'off' : 'on'); } catch { /* ok */ } return !v; });
  const [verNomes, setVerNomes] = useState(() => { try { return localStorage.getItem('rpgfichas:nomes') === 'on'; } catch { return false; } }); // nome e vida em cima dos bonecos: desligado por padrão
  const alternarNomes = () => setVerNomes((v) => { try { localStorage.setItem('rpgfichas:nomes', v ? 'off' : 'on'); } catch { /* ok */ } return !v; });
  const [semAviso, setSemAviso] = useState(false); // fechou o aviso "fora do mapa"
  const [obra, setObra] = useState({ k: 'Barrel_01', mat: 'pedra' });
  const [pecaSel, setPecaSel] = useState(null);
  const [dadosAbertos, setDadosAbertos] = useState(false);
  const [ultima, setUltima] = useState(null); // último elemento colocado (para tirar na hora)
  // botão direito (sem arrastar) ou Esc: solta o boneco, o elemento e a ferramenta
  const soltarTudo = () => { setSel(null); setPecaSel(null); setFerramenta(null); setPendente(null); setUltima(null); setPondo(null); }; // o modo seguir só sai pelo botão dele
  const soltarRef = useRef(soltarTudo); soltarRef.current = soltarTudo;
  // Ctrl+Z / Ctrl+Y no mapa (antes do desfazer geral do app)
  useEffect(() => {
    const f = (e) => {
      if (!(e.ctrlKey || e.metaKey) || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) && document.activeElement.type !== 'range' && document.activeElement.type !== 'checkbox' || document.querySelector('.overlay,.sessao-gaveta')) return;
      const k = e.key.toLowerCase(), r = k === 'y' || (k === 'z' && e.shiftKey); if (k !== 'z' && !r) return;
      e.preventDefault(); e.stopImmediatePropagation(); if (r) refazer(); else desfazer();
    };
    window.addEventListener('keydown', f, true); return () => window.removeEventListener('keydown', f, true);
  }, [euMestre, desfazer, refazer]);
  const [pecaTirada, setPecaTirada] = useState(null);
  useEffect(() => { if (!pecaTirada) return undefined; const x = setTimeout(() => setPecaTirada(null), 6000); return () => clearTimeout(x); }, [pecaTirada]);
  const direito = useRef(null);
  useEffect(() => { const f = (e) => { if (e.key === 'Escape' && !document.querySelector('.overlay,.sessao-gaveta')) soltarRef.current(); if (e.key.toLowerCase() === 'g' && !e.ctrlKey && !e.metaKey && !e.altKey && !document.querySelector('.overlay,.sessao-gaveta') && !(/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) || document.activeElement.isContentEditable)) alternarCasas(); if (e.key.toLowerCase() === 'n' && !e.ctrlKey && !e.metaKey && !e.altKey && !document.querySelector('.overlay,.sessao-gaveta') && !(/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) || document.activeElement.isContentEditable)) alternarNomes(); }; window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f); }, []);
  const [escondido, setEscondido] = useState(true); // põe o elenco escondido
  const [pondo, setPondo] = useState(null); // item do elenco ou jogador sendo colocado
  // modo cinema: só o cenário, sem botões nem nomes
  // 'cinema' = com as bordas de filme (C) · 'limpo' = só esconde os botões (H)
  const [tela, setTela] = useState('');
  const cinema = tela !== '', filme = tela === 'cinema', setCinema = (v) => setTela(v ? 'cinema' : '');
  const [dica, setDica] = useState(false);
  useEffect(() => {
    if (!cinema) return undefined;
    setDica(true); let t = setTimeout(() => setDica(false), 3500);
    const f = (e) => { if (e.pointerType === 'touch') { setDica(true); clearTimeout(t); t = setTimeout(() => setDica(false), 2500); } };
    window.addEventListener('pointerdown', f); return () => { clearTimeout(t); window.removeEventListener('pointerdown', f); };
  }, [cinema]);
  useEffect(() => {
    const f = (e) => {
      const a = document.activeElement;
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || document.querySelector('.overlay,.sessao-gaveta') || (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && !/^(range|checkbox|radio|color)$/.test(a.type)) || a.isContentEditable) return;
      const k = e.key.toLowerCase();
      if (k === 'c' || k === 'h') { setAba(null); setFerramenta(null); setPondo(null); setTela((v) => (v ? '' : k === 'c' ? 'cinema' : 'limpo')); }
      else if (k === lerPrefsMesa().teclaApontar) apontarRef.current();
      else if (e.key === 'Escape') setTela('');
    };
    window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  // preferências de cada pessoa (só neste aparelho)
  const prefs = usePrefsMesa();
  const [config, setConfig] = useState(false);
  const [guia, setGuia] = useState(() => { try { return !euMestre && localStorage.getItem('rpgfichas:guia') !== '1'; } catch { return false; } }); // primeira vez na mesa
  useEffect(() => { volumeMesa(prefs.volGeral * prefs.volEfeitos); return () => volumeMesa(1); }, [prefs.volGeral, prefs.volEfeitos]);
  // direção de cena: o mestre no cinema leva a câmera dos jogadores junto
  const cena0 = useRef(null), largou = useRef(null), filmeRef = useRef(false); filmeRef.current = filme; // largou: a filmagem de que este jogador saiu por conta própria
  useEffect(() => {
    if (!euMestre) return undefined;
    if (!filme) { if (cena0.current) { aoVivo.enviar('cinema', { on: false, fid: cena0.current }); cena0.current = null; } return undefined; }
    const fid = (cena0.current = uid('fl')), avisa = () => aoVivo.enviar('cinema', { on: true, fid }); avisa();
    const t = setInterval(avisa, 4000); // quem entra no meio da cena também acompanha
    return () => clearInterval(t);
  }, [filme, euMestre, aoVivo.enviar]);
  useEffect(() => { if (!euMestre && !filme && cena0.current) largou.current = cena0.current; }, [filme, euMestre]);
  useEffect(() => aoVivo.ouvir('cinema', (c) => {
    if (euMestre || !lerPrefsMesa().seguirMestre) return;
    if (!c.on) { if (cena0.current) { cena0.current = null; setTela(''); } return; }
    if (c.fid && (c.fid === largou.current || c.fid === cena0.current)) return;
    cena0.current = c.fid || 'x'; setAba(null); setFerramenta(null); setTela('cinema');
  }), [aoVivo.ouvir, euMestre]);
  useEffect(() => aoVivo.ouvir('camera', (c) => { if (!euMestre && filmeRef.current && cena0.current && lerPrefsMesa().seguirMestre && Array.isArray(c.p) && Array.isArray(c.a)) window.dispatchEvent(new CustomEvent('rpg:trilho', { detail: c })); }), [aoVivo.ouvir, euMestre]);
  useEffect(() => aoVivo.ouvir('corte', (c) => { if ((euMestre || (filmeRef.current && cena0.current && lerPrefsMesa().seguirMestre)) && Array.isArray(c.p) && Array.isArray(c.a)) window.dispatchEvent(new CustomEvent('rpg:corte', { detail: c })); }), [aoVivo.ouvir, euMestre]);
  // planos de câmera do mestre: Shift+1..9 grava, 1..9 voa até ele (no modo cinema)
  useEffect(() => {
    if (!euMestre) return undefined;
    const f = (e) => {
      if (!cinema || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) return;
      const n = /^Digit([1-9])$/.exec(e.code); if (!n) return;
      e.preventDefault();
      if (e.shiftKey) { const ev = new CustomEvent('rpg:pose', { detail: {} }); window.dispatchEvent(ev); const pose = ev.detail.pose; if (pose) editar((t) => { t.planos = { ...(t.planos || {}), [n[1]]: pose }; }); setAvisoPlano('Plano ' + n[1] + ' gravado'); }
      else { const pl = ((tab || {}).planos || {})[n[1]]; if (pl) { const ev = new CustomEvent('rpg:pose', { detail: {} }); window.dispatchEvent(ev); const q = ev.detail.pose, longe = q ? Math.hypot(...pl.a.map((v, i) => v - q.a[i])) : 0; if (longe > 16 && filme) aoVivo.enviar('corte', pl); else window.dispatchEvent(new CustomEvent('rpg:irPara', { detail: { ...pl, dur: Math.min(4.5, 2.2 + longe * 0.12) } })); setAvisoPlano('Plano ' + n[1]); } else setAvisoPlano('Plano ' + n[1] + ' vazio: Shift+' + n[1] + ' grava'); }
    };
    window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f);
  }, [euMestre, cinema, filme, tab && tab.planos]); // eslint-disable-line react-hooks/exhaustive-deps
  const [avisoPlano, setAvisoPlano] = useState('');
  // cor da seta de cada pessoa: o mestre escolhe para cada pessoa (fica no tabuleiro); sem escolha, uma cor fixa pela conta
  const corMao = (id) => (((tab || {}).coresMao || {})[id]) || corDe(id || '');
  const pintarMao = (id, cor) => editar((t) => { t.coresMao = { ...(t.coresMao || {}), [id]: cor }; });
  // apontar: uma seta no mapa, que todos veem, sem mexer o boneco
  const [setas, setSetas] = useState({});
  useEffect(() => aoVivo.ouvir('apontar', (s) => { const quem = s.deId && s.deId !== 'local' ? s.deId : s.chave; if (!quem || ![s.x, s.y, s.z].every(Number.isFinite)) return; setSetas((m) => ({ ...m, [quem]: { x: s.x, y: s.y, z: s.z, id: quem, nome: s.nome || s.de || 'Jogador', cor: s.cor, em: Date.now() } })); }), [aoVivo.ouvir]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const t = setInterval(() => setSetas((m) => { const l = Object.entries(m).filter(([, v]) => Date.now() - v.em < 7000); return l.length === Object.keys(m).length ? m : Object.fromEntries(l); }), 500); return () => clearInterval(t); }, []);
  const chaveSeta = useRef(uid('st'));
  const apontar = (p) => aoVivo.enviar('apontar', { x: p.x, y: p.y, z: p.z, chave: chaveSeta.current, nome: euMestre ? 'Mestre' : (ativo && ativo.nome) || nomeUser, cor: local ? (euMestre ? '#d9b46a' : '#7fd3ff') : corMao(eu) });
  const minhaSeta = (s) => s.id === eu || s.id === chaveSeta.current;
  const irAte = (s) => { const ev = new CustomEvent('rpg:pose', { detail: {} }); window.dispatchEvent(ev); const q = ev.detail.pose; if (!q) return; const d = [0, 1, 2].map((i) => q.p[i] - q.a[i]), n = Math.hypot(...d) || 1, k = Math.min(n, 11) / n; setSeguindo(false); window.dispatchEvent(new CustomEvent('rpg:irPara', { detail: { a: [s.x, s.y, s.z], p: [s.x + d[0] * k, s.y + Math.max(1.5, d[1] * k), s.z + d[2] * k], dur: 1.1 } })); };
  const apontarRef = useRef(() => {});
  apontarRef.current = () => { setAba(null); setPondo(null); setPendente(null); setPecaSel(null); setFerramenta((f) => (f === 'apontar' ? null : 'apontar')); };
  // abertura de cena: a câmera passeia pelos planos com título e narração; todos veem juntos
  const [abertura, setAbertura] = useState(null); // { titulo, texto, planos, seg, i }
  useEffect(() => aoVivo.ouvir('abertura', (a) => { window.dispatchEvent(new Event('rpg:trilhoFim')); if (a.parar) { setAbertura(null); setCinema(false); return; } setAbertura({ ...a, i: 0, desde: Date.now() }); setCinema(true); }), [aoVivo.ouvir]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!abertura) return undefined;
    const pl = abertura.planos[abertura.i];
    if (!pl) { const t = setTimeout(() => { setAbertura(null); setCinema(false); }, 1200); return () => clearTimeout(t); }
    window.dispatchEvent(new CustomEvent('rpg:irPara', { detail: { ...pl, dur: abertura.i === 0 ? 0.05 : abertura.seg * 0.85 } }));
    const t = setTimeout(() => setAbertura((a) => (a ? { ...a, i: a.i + 1 } : a)), abertura.seg * 1000);
    return () => clearTimeout(t);
  }, [abertura && abertura.i, abertura && abertura.desde]); // eslint-disable-line react-hooks/exhaustive-deps
  const iniciarAbertura = () => {
    if (!tab) return;
    const cfg = tab.abertura || {}, planos = Object.keys(tab.planos || {}).sort().map((k) => tab.planos[k]);
    if (!planos.length) { setAvisoPlano('Grave planos no modo cinema: Shift+1 a 9'); return; }
    aoVivo.enviar('abertura', { titulo: cfg.titulo || nomeCenaAtiva(tab) || camp.nome || '', texto: cfg.texto || '', seg: Math.max(3, +cfg.seg || 6), planos });
    setAba(null);
  };
  const pararAbertura = () => aoVivo.enviar('abertura', { parar: true });
  const enviarPose = euMestre && filme && !abertura ? (pose) => aoVivo.enviar('camera', pose) : null; // na abertura, cada um voa pelos planos sozinho
  useEffect(() => { if (!avisoPlano) return undefined; const t = setTimeout(() => setAvisoPlano(''), 1800); return () => clearTimeout(t); }, [avisoPlano]);
  const bib = useBiblioteca(euMestre ? nuvem.user : null);
  const nuvemOk = !!(nuvem.user && supabase);
  const telaRef = useRef(null); // converte ponto da tela → casa do tabuleiro (para soltar arquivos)
  const [soltando, setSoltando] = useState(false);
  const [pings, setPings] = useState([]);
  const [toastRol, setToastRol] = useState(null);
  const [area, setArea] = useState({ forma: 'circulo', raio: 2, cor: '#d9b46a' });
  const [pendente, setPendente] = useState(null); // origem de seta/cone
  const [somLigado, setSomLigado] = useState(() => { try { return localStorage.getItem('rpgfichas:somMesa') !== 'off'; } catch { return true; } });

  // eventos ao vivo: pings, documentos mostrados pelo mestre, rolagens
  useEffect(() => aoVivo.ouvir('ping', (p) => {
    const ping = { ...p, recebido: Date.now() };
    setPings((l) => [...l, ping]);
    setTimeout(() => setPings((l) => l.filter((x) => x.id !== ping.id)), 2300);
  }), [aoVivo.ouvir]); // eslint-disable-line react-hooks/exhaustive-deps
  // efeitos de horror disparados pelo mestre (todos veem ao mesmo tempo)
  const [horror, setHorror] = useState({});
  const vistos = useRef(new Set());
  const sentir = useCallback((h) => {
    if (!h || !h.hid || vistos.current.has(h.hid)) return; vistos.current.add(h.hid);
    if (h.efeito === 'blackout') { setHorror((x) => ({ ...x, blackout: !!h.ligado })); if (h.ligado) somHorror('blackout'); return; }
    const dur = DUR_HORROR[h.efeito] || 1500, v = Date.now();
    setHorror((x) => ({ ...x, [h.efeito]: v })); somHorror(h.efeito); dispararHorror(h.efeito);
    setTimeout(() => setHorror((x) => (x[h.efeito] === v ? { ...x, [h.efeito]: 0 } : x)), dur);
  }, []);
  useEffect(() => aoVivo.ouvir('horror', sentir), [aoVivo.ouvir, sentir]); // eslint-disable-line react-hooks/exhaustive-deps
  const gravado = tab && tab.horror, viuMapa = useRef(false);
  useEffect(() => {
    if (!tab) return;
    if (!viuMapa.current) { viuMapa.current = true; if (gravado) { vistos.current.add(gravado.hid); setHorror((x) => ({ ...x, blackout: !!gravado.escuro })); } return; } // ao entrar: só o blackout que ainda está ligado
    if (gravado) { sentir(gravado); setHorror((x) => (!!x.blackout === !!gravado.escuro ? x : { ...x, blackout: !!gravado.escuro })); }
  }, [!!tab, gravado && gravado.hid]); // eslint-disable-line react-hooks/exhaustive-deps
  const assustar = (efeito, extra) => { const h = { efeito, hid: uid('hr'), ...extra }; aoVivo.enviar('horror', h); editar((n) => { n.horror = { ...h, escuro: efeito === 'blackout' ? !!h.ligado : !!horror.blackout }; }); };
  // pavor do meu personagem: quanto maior o dado, mais forte a vinheta
  const pavor = !euMestre && ativo ? (estadoDe(ativo).pavor || 0) : 0;
  // tema de vida baixa e sanidade baixa do meu personagem (só na minha tela)
  const meuEstado = !euMestre && ativo ? estadoDe(ativo) : null;
  const vidaBaixa = meuEstado && +ativo.pv > 0 ? Math.max(0, Math.min(1, (0.5 - meuEstado.pv / +ativo.pv) / 0.5)) : 0;
  const sanBaixa = meuEstado && +ativo.pd > 0 ? Math.max(0, Math.min(1, (0.5 - meuEstado.pd / +ativo.pd) / 0.5)) : 0;
  const seguirRef = useRef(null);
  useEffect(() => {
    const f = (e) => { if (e.key.toLowerCase() !== 'p' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('.overlay') || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) || document.activeElement.isContentEditable) return; if (seguirRef.current) { e.preventDefault(); seguirRef.current(); } };
    window.addEventListener('keydown', f); return () => window.removeEventListener('keydown', f);
  }, []);
  useEffect(() => aoVivo.ouvir('doc', (p) => { if (p.doc) setDoc(p.doc); }), [aoVivo.ouvir]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => aoVivo.ouvir('rolagem', (r) => {
    setToastRol(r);
    clearTimeout(toastTimer.current); toastTimer.current = setTimeout(() => setToastRol(null), 4500);
  }), [aoVivo.ouvir]); // eslint-disable-line react-hooks/exhaustive-deps
  const toastTimer = useRef(null);
  // rolagens feitas na ficha (dentro da mesa) vão para todos
  useEffect(() => {
    const f = (e) => aoVivo.enviar('rolagem', e.detail || {});
    window.addEventListener('rpg:rolagem', f);
    return () => window.removeEventListener('rpg:rolagem', f);
  }, [aoVivo.enviar]); // eslint-disable-line react-hooks/exhaustive-deps

  // som ambiente do mapa (cada um pode silenciar só para si)
  const somTipo = tab ? tab.som || 'nenhum' : 'nenhum';
  const somVol = tab ? tab.somVol ?? 0.5 : 0.5;
  const somClima = (tab && tab.clima) || '';
  useEffect(() => { if (somLigado) tocarAmbiente(somTipo, somVol, somClima); else pararAmbiente(); }, [somTipo, somVol, somClima, somLigado]);
  useEffect(() => () => pararAmbiente(), []);
  useEffect(() => {
    const liberar = () => { liberarAudio(); if (somLigado) tocarAmbiente(somTipo, somVol, somClima); };
    window.addEventListener('pointerdown', liberar, { once: true });
    return () => window.removeEventListener('pointerdown', liberar);
  }, [somLigado, somTipo, somVol, somClima]);
  const alternarSom = () => { const v = !somLigado; setSomLigado(v); try { localStorage.setItem('rpgfichas:somMesa', v ? 'on' : 'off'); } catch { /* ok */ } liberarAudio(); };
  const [ferramenta, setFerramenta] = useState(null); // 'luz' = pôr tochas
  const [cheia, setCheia] = useState(false);
  const raizRef = useRef(null);
  const salvarAdmin = useAdmin(camp, props.setDb);
  const [doc, setDoc] = useState(null); // documento sendo mostrado
  const [transicao, setTransicao] = useState(null);
  const cenaAnterior = useRef(undefined);
  const cenaAtual = tab ? tab.cenaAtiva : undefined;
  useEffect(() => {
    if (cenaAtual === undefined) { if (tab) cenaAnterior.current = null; return undefined; }
    const antes = cenaAnterior.current; cenaAnterior.current = cenaAtual;
    if (antes === undefined || antes === cenaAtual || !tab) return undefined;
    setTransicao(nomeCenaAtiva(tab) || 'Novo lugar');
    const t = setTimeout(() => setTransicao(null), 1800);
    return () => clearTimeout(t);
  }, [cenaAtual]); // eslint-disable-line react-hooks/exhaustive-deps

  // tela cheia do navegador (a mesa já ocupa a janela inteira)
  useEffect(() => {
    const f = () => setCheia(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', f);
    document.body.classList.add('na-mesa');
    return () => { document.removeEventListener('fullscreenchange', f); document.body.classList.remove('na-mesa'); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); };
  }, []);
  const alternarCheia = () => { (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen ? document.documentElement.requestFullscreen() : Promise.resolve()).catch(() => {}); };
  // sessão aberta pela aba Mesas: carrega (ou monta) o mapa dela, uma vez
  const montada = useRef(null);
  useEffect(() => {
    if (!sessaoId || !tab || montada.current === sessaoId) return undefined;
    const s = adminDe(camp).sessoes.find((x) => x.id === sessaoId); if (!s) return undefined;
    // espera a carga do tabuleiro terminar, senão ela sobrescreve o mapa recém-montado
    const espera = setTimeout(() => { montada.current = sessaoId; editar((t) => {
      garantirCenas(t);
      const c = t.cenas.find((x) => x.sessaoId === sessaoId);
      if (c) { trocarCena(t, c.id); return; }
      novaCena(t, s.titulo || 'Sessão ' + s.numero);
      if (MAPAS[s.mapa]) aplicarPreset(t, s.mapa);
      t.cenas.find((x) => x.id === t.cenaAtiva).sessaoId = sessaoId;
    }); }, 60);
    return () => clearTimeout(espera);
  }, [sessaoId, !!tab]); // eslint-disable-line react-hooks/exhaustive-deps
  const [sel, setSel] = useState(null);
  const [aba, setAba] = useState(null); // item do painel aberto (null = só o mapa)
  const [fichaAberta, setFichaAberta] = useState(null); // 'ficha' | 'inventario' | 'anotacoes'
  const [fichas, setFichas] = useState([]);
  const [entrando, setEntrando] = useState(false);
  const cid = camp.nuvemId;

  // mestre: fichas da campanha ao vivo (o banco só libera para o mestre)
  const carregar = useCallback(async () => {
    if (!cid || !euMestre || !nuvem.user) return;
    const { data } = await supabase.from('personagens').select('id, dono_id, dados, atualizado_em').eq('campanha_id', cid);
    const ids = [...new Set((data || []).map((r) => r.dono_id))];
    const perf = ids.length ? await supabase.from('perfis').select('id, nome').in('id', ids) : { data: [] };
    const nomes = Object.fromEntries((perf.data || []).map((x) => [x.id, x.nome]));
    setFichas((data || []).map((r) => ({ ...r, jogador: nomes[r.dono_id] || '—' })).sort((a, b) => (a.dados.nome || '').localeCompare(b.dados.nome || '')));
  }, [cid, euMestre, nuvem.user]);
  useEffect(() => {
    if (!cid || !euMestre || !nuvem.user) return undefined;
    carregar();
    let t;
    const ch = supabase.channel('mesa-' + cid)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'personagens', filter: 'campanha_id=eq.' + cid }, () => { clearTimeout(t); t = setTimeout(carregar, 250); })
      .subscribe();
    return () => { clearTimeout(t); supabase.removeChannel(ch); };
  }, [cid, euMestre, nuvem.user, carregar]);

  // id na nuvem do meu personagem ativo (liga a ficha ao boneco)
  const meuRef = ativo ? (local ? ativo.id : idNuvemDe(eu, ativo.id)) : null;

  // PV/PD ao vivo por ficha, para os bonecos mostrarem a barra certa
  // fichas de NPC que o mestre criou em Personagens para esta campanha
  const fichasNpc = useMemo(() => (euMestre && !camp.virtual ? props.doGrupo || [] : []), [euMestre, camp.virtual, props.doGrupo]);
  const refNpc = (c) => (local ? c.id : idNuvemDe(eu, c.id) || c.id);
  const vivo = useMemo(() => {
    const m = {};
    fichas.forEach((r) => { const e = estadoDe(r.dados); m[r.id] = { pv: e.pv, pvMax: +r.dados.pv || 0 }; });
    if (local) db.lista.forEach((c) => { const e = estadoDe(c); m[c.id] = { pv: e.pv, pvMax: +c.pv || 0 }; });
    // fichas de NPC do mestre: a cópia deste aparelho é a mais atual
    fichasNpc.forEach((c) => { const e = estadoDe(c); const v = { pv: e.pv, pvMax: +c.pv || 0 }; m[c.id] = v; const nid = idNuvemDe(eu, c.id); if (nid) m[nid] = v; });
    if (ativo && meuRef) { const e = estadoDe(ativo); m[meuRef] = { pv: e.pv, pvMax: +ativo.pv || 0 }; }
    return m;
  }, [fichas, local, db.lista, ativo, meuRef, fichasNpc, eu]);

  // ao (re)abrir a mesa: se o personagem aberto não está no mapa mas outro meu está, continua com o que já está jogando
  const conferiu = useRef(false);
  useEffect(() => {
    if (euMestre || local || !tab || conferiu.current) return;
    conferiu.current = true;
    if (tab.tokens.some((t) => t.ref && t.ref === meuRef)) return;
    const meus = tab.tokens.filter((t) => t.dono && t.dono === eu);
    const c = db.lista.find((x) => x.campanhaId === camp.id && meus.some((t) => t.ref === idNuvemDe(eu, x.id)));
    if (c) props.setDb((d) => ({ ...d, ativo: c.id }), { semDesfazer: true });
  }, [!!tab, meuRef]); // eslint-disable-line react-hooks/exhaustive-deps

  const admH = adminDe(camp), sidH = euMestre && tab ? [sessaoId, sessao.id, ((tab.cenas || []).find((c) => c.id === tab.cenaAtiva) || {}).sessaoId, (admH.sessoes[0] || {}).id].find((s) => s && admH.sessoes.some((x) => x.id === s)) : null;
  useArquivosNoElenco(euMestre ? bib : null, sidH, sidH ? elencoDe(admH, sidH) : [], salvarAdmin);
  // o calor da tocha evapora a névoa aos poucos (física em grid/lanterna.js). Todo aparelho simula, para ver a névoa
  // ralear; grava quem leva a tocha, e o mestre grava pelos NPCs e por quem não está online
  const calorRef = useRef({ tab: null, meu: () => false, pend: new Set(), pausa: 0, fila: new Map(), envio: 0, nevoa: null });
  calorRef.current.revelar = revelar;
  useEffect(() => {
    let antes = performance.now();
    const passo = () => {
      const c = calorRef.current, t = c.tab, agora = performance.now(), dt = Math.min(0.5, (agora - antes) / 1000); antes = agora;
      if (!t) return;
      if (c.nevoa !== t.nevoa) { c.nevoa = t.nevoa; const tem = new Set(t.nevoa || []); c.pend.forEach((cs) => { if (!tem.has(cs)) c.pend.delete(cs); }); } // o mestre pode cobrir de novo
      Object.entries(aquecer(t, dt)).forEach(([id, casas]) => { const k = t.tokens.find((x) => x.id === id); if (k && c.meu(k)) casas.forEach((cs) => { if (!c.pend.has(cs)) { c.pend.add(cs); c.fila.set(cs, id); } }); });
      if (!c.fila.size || agora < c.pausa || agora - c.envio < 900) return;
      c.envio = agora;
      const porDono = new Map(); c.fila.forEach((id, cs) => { if (!porDono.has(id)) porDono.set(id, []); if (porDono.get(id).length < 50) porDono.get(id).push(cs); });
      porDono.forEach((casas, id) => { casas.forEach((cs) => c.fila.delete(cs)); c.revelar(id, casas).then((ok) => { if (!ok) { c.pausa = performance.now() + 15000; casas.forEach((cs) => c.pend.delete(cs)); } }); });
    };
    const i = setInterval(passo, 120);
    return () => { clearInterval(i); CALOR.m.clear(); CALOR.v++; };
  }, []);

  // volta do jogador: o personagem reaparece onde estava, com a lanterna que carregava
  const voltarRef = useRef(null), meuNoMapa = tab && meuRef ? tab.tokens.find((t) => t.ref === meuRef) : null;
  useEffect(() => {
    const v = euMestre || !tab || !meuRef ? null : lerVolta(camp, meuRef); if (!v) return undefined;
    if (!meuNoMapa) { const t = setTimeout(() => voltarRef.current && voltarRef.current(v), 500); return () => clearTimeout(t); }
    if (v.lanterna && !meuNoMapa.lanterna) lanterna(meuNoMapa.id, v.lanterna.tipo, v.lanterna.ligada);
    if (v.deitado && !meuNoMapa.deitado) deitar(meuNoMapa.id, true);
    const t = setTimeout(() => limparVolta(camp), 12000); return () => clearTimeout(t);
  }, [!!tab, meuRef, meuNoMapa && meuNoMapa.id]); // eslint-disable-line react-hooks/exhaustive-deps
  // fechou a aba ou o navegador: o aviso vai ao banco mesmo com a página se fechando
  const credencial = useRef(null);
  useEffect(() => {
    if (euMestre) return undefined;
    const pega = () => { if (!local && supabase) supabase.auth.getSession().then(({ data }) => { credencial.current = (data.session || {}).access_token || null; }).catch(() => {}); };
    const some = () => { if (sairRef.current) sairRef.current(true); }, volta = (e) => { if (e.persisted) location.reload(); };
    pega(); const t = setInterval(pega, 60000); window.addEventListener('pagehide', some); window.addEventListener('pageshow', volta);
    return () => { clearInterval(t); window.removeEventListener('pagehide', some); window.removeEventListener('pageshow', volta); };
  }, [euMestre, local]); // eslint-disable-line react-hooks/exhaustive-deps
  // mestre: tira do mapa o personagem de quem caiu ou fechou sem avisar, e guarda o lugar para a volta
  const vistosNaMesa = useRef(new Map()), vigia = useRef(null);
  vigia.current = () => {
    if (!sessao.id) { vistosNaMesa.current.clear(); return; }
    const fora = new Set(quemSaiu(vistosNaMesa.current, aoVivo.online, eu, Date.now())), seus = (t) => t.tipo === 'pj' && t.dono && fora.has(t.dono);
    if (!tab || !tab.tokens.some(seus)) return;
    editar((n) => { n.lugares = { ...(n.lugares || {}) }; n.tokens.filter(seus).forEach((t) => { if (t.ref) n.lugares[t.ref] = { x: t.x, z: t.z }; }); n.tokens = n.tokens.filter((t) => !seus(t)); });
  };
  useEffect(() => { if (!euMestre || local) return undefined; const t = setInterval(() => vigia.current(), 1000); return () => clearInterval(t); }, [euMestre, local]);

  // ---- o enigma das runas: quem acha pega, carrega e encaixa nos nichos. O pedido vai pelo canal da sessão e quem grava
  // no tabuleiro é o mestre (confere se o boneco é de quem pediu e se está perto); sem nuvem, cada aba grava direto ----
  const runaRef = useRef({}); runaRef.current = { tab, euMestre, naNuvem, eu, editar };
  const [runaEscolhida, setRunaEscolhida] = useState(null), [avisoRuna, setAvisoRuna] = useState('');
  useEffect(() => { if (!avisoRuna) return undefined; const t = setTimeout(() => setAvisoRuna(''), 3200); return () => clearTimeout(t); }, [avisoRuna]);
  useEffect(() => aoVivo.ouvir('runa', (ped) => {
    const c = runaRef.current; if (!c.tab || !ped || (c.naNuvem && !c.euMestre)) return;
    if (ped.acao === 'recolocar') { if (c.naNuvem && ped.deId !== c.eu) return; }
    else { const tok = c.tab.tokens.find((t) => t.id === ped.t); if (!tok || (c.naNuvem && ped.deId !== c.eu && tok.dono !== ped.deId)) return; }
    if (aplicarRuna(structuredClone({ pecas: c.tab.pecas || [], tokens: c.tab.tokens }), ped)) return; // já mudou (ou não pode): nada a gravar
    c.editar((n) => { aplicarRuna(n, ped); });
  }), [aoVivo.ouvir]); // eslint-disable-line react-hooks/exhaustive-deps
  const pedirRunaRef = useRef(() => {});
  const pedirRuna = useCallback((a) => pedirRunaRef.current(a), []);
  if (!local && !camp.nuvemId) return <Aviso txt="Esta campanha ainda está sendo enviada para a nuvem. Aguarde alguns segundos…" />;
  if (!euMestre && camp.virtual) return <Aviso txt="Seu personagem não está em nenhuma campanha. Entre com o código do mestre para jogar." link="#mesas" botao="Entrar com o código" />;
  if (!tab) return <div className="stack"><a className="btn voltar" href="#mesas">← Voltar</a><p className="muted">{erro || 'Abrindo o mapa…'}</p></div>;

  const souDono = (t) => !!(t.dono && t.dono === eu) || (local && !euMestre && t.ref === meuRef);
  // personagem de outro jogador: só com a permissão dele. NPC: com a do mestre
  const podeMover = (t) => euMestre || souDono(t) || (!sessao.legado && (t.tipo === 'pj' ? perm.podePersonagem(t.id) : perm.pode('boneco', t.id)));
  const podeVestir = (t) => euMestre || souDono(t);
  // ---- elenco preparado pelo mestre ----
  const adminM = adminDe(camp), cenaId = tab.cenaAtiva || 'base';
  const sidElenco = euMestre ? [sessaoId, sessao.id, ((tab.cenas || []).find((c) => c.id === tab.cenaAtiva) || {}).sessaoId, (adminM.sessoes[0] || {}).id].find((s) => s && adminM.sessoes.some((x) => x.id === s)) : null;
  const elenco = sidElenco ? elencoDe(adminM, sidElenco) : [];
  const ocultos = euMestre ? fantasmas(elenco, cenaId) : [];
  const salvarElenco = (fn) => salvarAdmin((n) => mudarElenco(n, sidElenco, (l) => l.map(fn)));
  const tabCheio = ocultos.length ? { ...tab, tokens: [...tab.tokens, ...ocultos] } : tab;
  const porElenco = (it, casa, some) => {
    const c = casaLivre(tabCheio, casa); if (!c) return;
    if (some) salvarElenco((x) => (x.id === it.id ? { ...x, lugares: [...(x.lugares || []), { id: uid('lg'), cena: cenaId, x: c.x, z: c.z, olhar: 0 }] } : x));
    else editar((n) => { n.tokens.push(tokenDoElenco(it, uid('tk'), c.x, c.z, proximoNumero(it, n))); });
  };
  const revelarElenco = (ids) => {
    const s = new Set(ids);
    editar((n) => { elenco.forEach((it) => (it.lugares || []).forEach((l) => { if (!s.has(l.id)) return; const c = casaLivre(n, l) || l; n.tokens.push(tokenDoElenco(it, uid('tk'), c.x, c.z, proximoNumero(it, n), l.olhar || 0)); })); });
    salvarElenco((x) => ({ ...x, lugares: (x.lugares || []).filter((l) => !s.has(l.id)) })); setSel(null);
  };
  const enquadrar = (t) => { const x = t.x - tab.cols / 2 + 0.5, z = t.z - tab.rows / 2 + 0.5, y = +(tab.relevo || {})[t.x + ',' + t.z] || 0, o = t.olhar || 0, h = t.altura || 1; window.dispatchEvent(new CustomEvent('rpg:irPara', { detail: { a: [x, y + h, z], p: [x + Math.sin(o + 0.4) * 5 * h, y + 1.9 * h, z + Math.cos(o + 0.4) * 5 * h], dur: 2.4 } })); };
  const mexerOculto = (id, campos) => salvarElenco((x) => ({ ...x, lugares: (x.lugares || []).map((l) => (PREFIXO + l.id === id ? { ...l, ...campos } : l)) }));
  const moverT = (id, x, z) => { if (!ehOculto(id)) { mover(id, x, z); return; } const t = ocultos.find((k) => k.id === id); if (t) mexerOculto(id, { x, z, olhar: Math.atan2(x - t.x, z - t.z) }); };
  const girarT = (id, p) => { if (!ehOculto(id)) { girar(id, p); return; } const t = ocultos.find((k) => k.id === id); if (t) mexerOculto(id, { olhar: (t.olhar || 0) + p }); };
  // ---- lugar de cada jogador ----
  const pessoas = !euMestre ? [] : local ? db.lista.filter((c) => c.campanhaId === camp.id && !c.npc).map((c) => ({ ref: c.id, dono: null, nome: nomeCompleto(c) || 'Sem nome', c })) : fichas.filter((r) => r.dono_id !== eu).map((r) => ({ ref: r.id, dono: r.dono_id, nome: nomeCompleto(r.dados) || 'Sem nome', jogador: r.jogador, c: r.dados }));
  const porJogador = (p, casa) => editar((n) => {
    const t = n.tokens.find((k) => k.ref === p.ref), c = casaLivre(n, casa, t && t.id) || casa;
    n.lugares = { ...(n.lugares || {}), [p.ref]: { x: c.x, z: c.z } };
    if (t) { t.x = c.x; t.z = c.z; return; }
    const e = estadoDe(p.c), forms = formasFicha(p.c), pr = p.c.imagemToken && forms.includes(p.c.imagemToken) ? p.c.imagemToken : forms[0];
    n.tokens.push({ id: uid('tk'), ref: p.ref, dono: p.dono, nome: p.c.nome || 'PJ', tipo: 'pj', cor: ['#2f5d7c', '#3f6b51', '#6b4f8a', '#a8752f', '#2e6f6b'][n.tokens.length % 5], altura: 1, pele: n.tokens.length % 5, pv: e.pv, pvMax: +p.c.pv || 0, x: c.x, z: c.z, olhar: 0, ...(forms.length ? { imagens: forms, imagem: pr } : {}) });
  });
  const tirarJogador = (id, ref) => { editar((n) => { n.tokens = n.tokens.filter((t) => t.id !== id); if (n.lugares) { n.lugares = { ...n.lugares }; delete n.lugares[ref]; } }); if (sel === id) setSel(null); };
  const preparando = euMestre && !sessao.id && adminM.sessoes.find((s) => s.id === (sessaoId || sidElenco));
  const pausar = async () => { try { await encerrarSessao(camp, nuvem.user, sessao.id); aoVivo.enviar('sessao', { on: 0 }); verSessao(); } catch (e) { dialog.avisar({ titulo: 'Não foi possível pausar', mensagem: e.message }); } };
  // a sessão começa com a cortina aberta: a espera é a sala de espera; a cortina é só para pausar no meio da sessão
  const iniciarSessao = async () => { try { if (tab && tab.cortina) editar((n) => { n.cortina = false; }); await abrirSessao(camp, nuvem.user, preparando); setIntro({ numero: preparando.numero, titulo: preparando.titulo }); aoVivo.enviar('sessao', { on: 1 }); verSessao(); } catch (e) { dialog.avisar({ titulo: 'Não foi possível iniciar', mensagem: e.message }); } };
  // só o mestre, e só monstros/NPCs (personagens dos jogadores ficam)
  const apagarToken = (id) => {
    if (ehOculto(id)) { salvarElenco((it) => ({ ...it, lugares: (it.lugares || []).filter((l) => PREFIXO + l.id !== id) })); if (sel === id) setSel(null); return; }
    const tok = remover(id); if (!tok) return;
    if (sel === id) setSel(null);
    setTirado(tok);
  };
  const desfazerTirar = () => {
    const tok = tirado; setTirado(null); if (!tok) return;
    editar((n) => { if (!n.tokens.some((t) => t.id === tok.id)) n.tokens.push(tok); });
  };
  const selTok = sel ? tabCheio.tokens.find((t) => t.id === sel) : null;

  // ---- biblioteca → tabuleiro (estilo tabletop) ----
  // põe itens da biblioteca a partir de uma casa (ou do centro), cada um na casa livre mais próxima
  const porItens = (lista, casa) => {
    let primeiro = null;
    editar((n) => {
      lista.forEach((it) => {
        if (it.ref && n.tokens.some((t) => t.ref === it.ref)) return; // ficha ligada: um boneco só
        const achou = casaLivre(n, casa); if (!achou) return;
        const t = tokenDe(it, uid('tk'), achou.x, achou.z);
        n.tokens.push(t); if (!primeiro) primeiro = t.id;
      });
    });
    setTimeout(() => { if (primeiro) setSel(primeiro); }, 0);
  };
  const soltarNoTabuleiro = async (e) => {
    setSoltando(false);
    e.preventDefault();
    const casa = telaRef.current ? telaRef.current(e.clientX, e.clientY) : null;
    // jogador (ou mestre testando): o próprio personagem
    if ([...(e.dataTransfer.types || [])].includes(TIPO_MEU)) {
      if (meuToken && alvoSeguir) return;
      if (meuToken) { const c = casaLivre(tab, casa, meuToken.id); if (c) mover(meuToken.id, c.x, c.z); setSel(meuToken.id); } else entrarNoTabuleiro(casa);
      return;
    }
    if (!euMestre) return;
    const npc = e.dataTransfer.getData(TIPO_NPC);
    if (npc) { try { const d = JSON.parse(npc), it = d.fonte === 'elenco' && elenco.find((x) => x.id === d.id); if (it) { if (it.nome) porElenco(it, casa, escondido); return; } } catch { /* não é do elenco */ } }
    if (npc) { const it = itemDoArrasto(npc, admin, fichasNpc, refNpc); if (it) porItens([it], casa); return; }
    const id = e.dataTransfer.getData(TIPO_ARRASTO);
    if (id) { const it = bib.itens.find((x) => x.id === id); if (it) porItens([it], casa); return; }
    const arquivos = [...e.dataTransfer.files].filter((f) => /^image\//.test(f.type));
    if (!arquivos.length) { if (e.dataTransfer.files.length) dialog.avisar({ titulo: 'Formato não suportado', mensagem: 'Solte imagens PNG, WebP ou JPG.' }); return; }
    let juntar = false;
    if (arquivos.length > 1) juntar = await dialog.confirmar({ titulo: `Soltar ${arquivos.length} imagens`, ok: 'Um personagem só', cancelar: 'Personagens separados', mensagem: 'Essas imagens são variações do mesmo personagem ou cada uma é um personagem diferente?' });
    try {
      const novos = (await itensDeArquivos(arquivos, { juntar, pasta: 'Importados', nuvemOk, userId: eu })).map((n) => ({ ...n, id: 'b' + uid('i') }));
      bib.adicionar(novos); // ficam guardados na pasta "Importados" da biblioteca
      porItens(novos, casa);
    } catch (err) { dialog.avisar({ titulo: 'Não foi possível usar a imagem', mensagem: err.message || String(err) }); }
  };
  // troca a variação do boneco (qualquer um que possa mexer nele):
  // com "indice" vai direto para aquela imagem (teclas 1–9); senão anda "dir" (V / Shift+V)
  const variar = (id, dir, indice) => {
    const t = tab.tokens.find((k) => k.id === id); if (!t || !podeVestir(t)) return;
    const l = imagensDe(t); if (l.length < 2) return;
    const url = indice !== undefined ? l[indice] : l[(Math.max(0, l.indexOf(t.imagem)) + dir + l.length) % l.length];
    if (url && url !== t.imagem) visual(id, url, null);
  };
  // mestre: adiciona imagens como variações de um boneco (e do item da biblioteca dele)
  const addVariacaoToken = async (t, arquivos) => {
    try {
      const urls = await subirImagens(arquivos.filter((f) => /^image\//.test(f.type)), nuvemOk, eu);
      if (!urls.length) return;
      editar((n) => { const k = n.tokens.find((x) => x.id === t.id); if (k) { k.imagens = [...imagensDe(k), ...urls]; if (!k.imagem) { k.imagem = urls[0]; k.modelo = null; } } });
      if (t.bib && bib.itens.some((x) => x.id === t.bib)) bib.atualizar(t.bib, (m) => { m.imagens = [...imagensDe(m), ...urls]; if (!m.imagem) m.imagem = urls[0]; });
    } catch (err) { dialog.avisar({ titulo: 'Não foi possível usar a imagem', mensagem: err.message || String(err) }); }
  };
  const nevoaSet = fumacaViva(tab).fechadas;
  // telhados abertos: onde está o meu personagem (para o mestre, onde há personagem de jogador ou o boneco escolhido)
  const abertasL = casasAbertas(tab, tabCheio.tokens.filter((t) => (euMestre ? (t.tipo === 'pj' && !cinema) || t.id === sel : souDono(t))));
  const visiveis = euMestre && !cinema ? tabCheio.tokens : tab.tokens.filter((t) => souDono(t) || (euMestre && t.tipo === 'pj') || (!nevoaSet.has(t.x + ',' + t.z) && (euMestre || visivelNaCasa(tab, t, abertasL))));
  const tokensVivos = { ...tab, tokens: visiveis.map((t) => (t.ref && vivo[t.ref] ? { ...t, ...vivo[t.ref] } : t)) };
  const combate = tab.combate && tab.combate.ativo ? tab.combate : null;
  const cortina = !!tab.cortina; // mestre monta a cena sem os jogadores verem
  const agiram = new Set(combate ? combate.agiram || [] : []);
  const onlineIds = new Set(aoVivo.online.filter((o) => !o.espera).map((o) => o.id));
  calorRef.current.tab = tab; calorRef.current.meu = (t) => souDono(t) || (euMestre && !(t.dono && onlineIds.has(t.dono)));

  // cliques com ferramenta: tochas e marcações
  const clicarCasa = (c) => {
    if (ferramenta === 'apontar') return;
    if (ferramenta === 'colocar') { setFerramenta(null); if (casaLivre(tab, c)) entrarNoTabuleiro(c); return; }
    if (ferramenta === 'elenco' && pondo) { const it = elenco.find((x) => x.id === pondo.id); if (it) porElenco(it, c, escondido); return; }
    if (ferramenta === 'jogador' && pondo) { porJogador(pondo, c); setFerramenta(null); setPondo(null); return; }
    if (ferramenta === 'chegada') { editar((n) => { n.entrada = [c.x, c.z]; }); setFerramenta(null); return; }
    if (ferramenta === 'peca') { const id = uid('pc'); setUltima(id); editar((n) => { n.pecas = [...(n.pecas || []), { id, k: obra.k, ...(obra.url ? { url: obra.url, nome: obra.nome } : {}), x: c.x, z: c.z, r: obra.variar ? Math.random() * 6.28 : 0, s: obra.variar ? Math.round((0.8 + Math.random() * 0.45) * 20) / 20 : 1, y: (CATALOGO[obra.k] || {}).alto || 0 }]; }); if (!obra.varios) { setFerramenta(null); setPecaSel(id); setSel(null); } return; }
    if (!ferramenta && pecaSel) { setPecaSel(null); return; }
    if (ferramenta === 'luz') { editar((n) => { n.luzes = n.luzes || []; if (!n.luzes.some((l) => l.x === c.x && l.z === c.z)) n.luzes.push({ id: uid('luz'), x: c.x, z: c.z, cor: '#ffb35c', raio: 5 }); }); return; }
    if (ferramenta === 'area') {
      if (area.forma === 'circulo') { editar((n) => { n.marcas = [...(n.marcas || []), { id: uid('mk'), tipo: 'circulo', x: c.x, z: c.z, raio: area.raio, cor: area.cor }]; }); return; }
      if (!pendente) { setPendente(c); return; }
      if (pendente.x !== c.x || pendente.z !== c.z) editar((n) => { n.marcas = [...(n.marcas || []), { id: uid('mk'), tipo: area.forma, x: pendente.x, z: pendente.z, x2: c.x, z2: c.z, cor: area.cor }]; });
      setPendente(null);
    }
  };
  const pintar = (c) => editar((n) => {
    if (ferramenta.startsWith('relevo')) {
      n.relevo = n.relevo || {}; const R = obra.raio || 2, op = ferramenta[6];
      const meio = +n.relevo[c.x + ',' + c.z] || 0;
      for (let dx = -R; dx <= R; dx++) for (let dz = -R; dz <= R; dz++) {
        const x = c.x + dx, z = c.z + dz, d = Math.hypot(dx, dz); if (d > R + 0.3 || x < 0 || z < 0 || x >= n.cols || z >= n.rows) continue;
        const k = x + ',' + z, a = +n.relevo[k] || 0, f = (obra.forca || 0.5) * (1 - (d / (R + 1)) ** 2);
        let v = op === '+' ? a + f : op === '-' ? a - f : a + (meio - a) * 0.6;
        v = Math.round(Math.max(ALT_MIN, Math.min(ALT_MAX, v)) * 8) / 8; if (v) n.relevo[k] = v; else delete n.relevo[k];
      }
      return;
    }
    if (ferramenta.startsWith('agua')) { n.agua = n.agua || {}; if (ferramenta === 'agua+') n.agua[c.x + ',' + c.z] = obra.agua || 'rio'; else delete n.agua[c.x + ',' + c.z]; return; }
    const obraEm = { muro: 'muros', piso: 'pisos' }[ferramenta.slice(0, 4)];
    if (obraEm) { n[obraEm] = n[obraEm] || {}; if (ferramenta.endsWith('+')) { if (obraEm === 'pisos' || !n.tokens.some((t) => t.x === c.x && t.z === c.z)) n[obraEm][c.x + ',' + c.z] = obra.mat; } else delete n[obraEm][c.x + ',' + c.z]; return; }
    const st = new Set(n.nevoa || []); const k = c.x + ',' + c.z;
    if (ferramenta === 'nevoa+') st.add(k); else st.delete(k);
    n.nevoa = [...st];
  });
  const mudarCombate = (fn) => editar((n) => { n.combate = { ativo: true, rodada: 1, fase: 0, agiram: [], ...(n.combate || {}) }; fn(n.combate); });
  const mostrarDoc = (d) => {
    const doc = d.imagem && d.imagem.startsWith('data:') && d.imagem.length > 180000 ? { ...d, imagem: null } : d;
    if (euMestre) aoVivo.enviar('doc', { doc }); else setDoc(doc);
  };
  // meu boneco: o do personagem aberto. Se a ligação com a ficha se perdeu, vale o boneco que é meu
  const doMeu = tab.tokens.find((t) => meuRef && t.ref === meuRef);
  const meuToken = doMeu || (!euMestre && !local ? tab.tokens.find((t) => t.dono && t.dono === eu && !db.lista.some((x) => idNuvemDe(eu, x.id) === t.ref)) : undefined);
  const atorRuna = (selTok && selTok.tipo !== 'objeto' && podeMover(selTok) ? selTok : meuToken) || null;
  pedirRunaRef.current = (a) => {
    if (!a) return; const ped = a.acao === 'recolocar' ? { acao: 'recolocar' } : { ...a, t: atorRuna && atorRuna.id };
    if (ped.acao !== 'recolocar' && !atorRuna) { setAvisoRuna('Escolha o seu personagem no mapa primeiro.'); return; }
    const motivo = aplicarRuna(structuredClone({ pecas: tab.pecas || [], tokens: tab.tokens }), ped); if (motivo) { setAvisoRuna(motivo); return; }
    if (ped.acao === 'por' || ped.acao === 'largar') setRunaEscolhida(null);
    if (ped.acao === 'pegar') setRunaEscolhida(ped.peca);
    aoVivo.enviar('runa', ped);
  };
  const tirarMeu = async (id) => { limparVolta(camp); if (sel === id) setSel(null); setSeguindo(false); setSemAviso(false); await sair(id); };

  // formas (imagens) do meu personagem: ficam na ficha e vão junto para o boneco
  const minhasFormas = ativo ? (formasFicha(ativo).length ? formasFicha(ativo) : meuToken ? imagensDe(meuToken) : []) : [];
  const mudarMinhasFormas = (lista, atual) => {
    if (!ativo) return;
    props.setDb((d) => ({ ...d, lista: d.lista.map((x) => (x.id === ativo.id ? { ...x, imagensToken: lista, imagemToken: atual || lista[0] || null } : x)) }));
    if (meuToken) imagens(meuToken.id, lista, atual);
  };

  sairRef.current = euMestre ? null : (fechando) => {
    if ((aoVivo.online.find((o) => o.id === eu) || {}).abertas > 1) return; // continua na mesa noutra aba ou aparelho
    const meus = tab.tokens.filter((t) => t.tipo === 'pj' && (t === meuToken || (!local && t.dono === eu)));
    if (meuToken) guardarVolta(camp, meuToken, tab.cenaAtiva);
    meus.forEach((t) => {
      if (!fechando || local) { sair(t.id); return; }
      if (credencial.current) fetch(supabase.supabaseUrl + '/rest/v1/rpc/sair_tabuleiro', { method: 'POST', keepalive: true, headers: { apikey: supabase.supabaseKey, authorization: 'Bearer ' + credencial.current, 'content-type': 'application/json' }, body: JSON.stringify({ c: cid, t: t.id }) }).catch(() => {});
    });
  };
  voltarRef.current = (v) => { if (entrando) return; entrarNoTabuleiro(v.cena === (tab.cenaAtiva || 'base') ? { x: v.x, z: v.z } : undefined).then((ok) => { if (!ok) limparVolta(camp); }); };
  // entra no tabuleiro (na casa onde soltou, se arrastou) já com as formas
  const entrarNoTabuleiro = async (casa) => {
    if (!ativo || !meuRef) return false;
    if (tab.tokens.some((t) => t.ref === meuRef)) return true;
    const lug = (tab.lugares || {})[meuRef];
    const c = casaLivre(tab, casa || lug || (tab.entrada ? { x: tab.entrada[0], z: tab.entrada[1] } : null)) || { x: 1, z: 1 };
    const forms = minhasFormas; const principal = ativo.imagemToken && forms.includes(ativo.imagemToken) ? ativo.imagemToken : forms[0];
    const ordem = principal ? [principal, ...forms.filter((u) => u !== principal)] : forms;
    if (local) {
      const e = estadoDe(ativo);
      editar((n) => { n.tokens.push({ id: uid('tk'), ref: meuRef, dono: eu, nome: ativo.nome || 'PJ', tipo: 'pj', cor: '#2f5d7c', altura: 1, pele: 1, pv: e.pv, pvMax: +ativo.pv || 0, x: c.x, z: c.z, olhar: 0, ...(forms.length ? { imagens: forms, imagem: principal } : {}) }); });
      return true;
    }
    setEntrando(true);
    if (nuvem.enviarAgora) await nuvem.enviarAgora(); // a ficha precisa estar na campanha também no banco
    let { error } = await supabase.rpc('entrar_tabuleiro', { c: cid, p: meuRef, nx: c.x, nz: c.z, imgs: ordem.length ? ordem : null });
    // banco sem o 007: entra do jeito antigo (canto do mapa, sem as formas)
    if (error && (error.code === 'PGRST202' || /could not find the function/i.test(error.message))) ({ error } = await supabase.rpc('entrar_tabuleiro', { c: cid, p: meuRef }));
    setEntrando(false);
    if (error) dialog.avisar({ titulo: 'Não foi possível entrar', mensagem: error.message });
    return !error;
  };

  // mestre altera PV/PD de uma ficha direto na nuvem
  const alterar = async (r, fn) => {
    const dados = clone(r.dados); dados.estado = estadoDe(dados); fn(dados.estado, dados); normalizar(dados.estado);
    const atualizado_em = new Date().toISOString();
    setFichas((fs) => fs.map((x) => (x.id === r.id ? { ...x, dados, atualizado_em } : x)));
    const { error } = await supabase.from('personagens').update({ dados, atualizado_em }).eq('id', r.id);
    if (error) { dialog.avisar({ titulo: 'Não foi possível salvar', mensagem: error.message }); carregar(); }
  };

  const admin = adminDe(camp);
  const comCampanha = !camp.virtual;
  // topo: poucos grupos; cada um abre um painel com no máximo quatro abas
  const ORDEM_P = ['bonecos', 'inimigos', 'npcs', 'lugares', 'arquivos'];
  const GRUPOS = euMestre ? [
    ['personagens', 'Personagens', ICONES.npcs, [['bonecos', 'No mapa'], comCampanha && ['inimigos', 'Inimigos'], comCampanha && ['npcs', 'NPCs'], ['lugares', 'Jogadores'], ['arquivos', 'Arquivos']].sort((a, b) => ORDEM_P.indexOf((a || [])[0]) - ORDEM_P.indexOf((b || [])[0]))],
    ['cenario', 'Cenário', ICONES.mapas, [['mapas', 'Mapas'], ['construir', 'Construir'], ['nevoa', 'Fumaça'], ['ambiente', 'Ambiente'], ['mapa', 'Ajustes']]],
    ['sessao', 'Sessão', ICONES.dados, [['rolagens', 'Rolagens'], ['combate', 'Combate'], ['teste', 'Teste'], ['abertura', 'Abertura'], ['horror', 'Horror'], comCampanha && ['docs', 'Docs'], comCampanha && ['notas', 'Notas'], ['regras', 'Regras']]],
    ['jogadores', 'Jogadores', ICONES.grupo, [['grupo', 'Grupo'], ['pedidos', 'Pedidos']]],
    ['codigo', 'Código', 'M4 9h16M4 15h16M10 3L8 21M16 3l-2 18', [['codigos', 'Código']]]
  ] : [
    ['personagem', 'Personagem', ICONES.ficha, [['ficha', 'Ficha'], ['boneco', 'No mapa'], ['lanterna', 'Lanterna'], ['pedir', 'Permissões']]],
    ['sessao', 'Sessão', ICONES.dados, [['rolagens', 'Rolagens'], ['regras', 'Regras'], ['mesa', 'Na mesa']]]
  ];
  GRUPOS.forEach((g) => { g[3] = g[3].filter(Boolean); });
  const grupo = GRUPOS.find((g) => g[3].some(([k]) => k === aba));
  const construindo = euMestre && aba === 'construir';
  const voltarPainel = () => { setPecaSel(null); setFerramenta(null); setPendente(null); if (grupo && grupo[3][0][0] !== aba) setAba(grupo[3][0][0]); else setAba(null); };
  const tirarPeca = (id) => { editar((n) => { n.pecas = (n.pecas || []).filter((k) => k.id !== id); }); if (pecaSel === id) setPecaSel(null); if (ultima === id) setUltima(null); };
  const tirarComAviso = (id) => { const p = (tab.pecas || []).find((k) => k.id === id); if (!p) return; tirarPeca(id); setPecaTirada({ ...p, nome: (CATALOGO[p.k] || {}).nome || p.nome || 'Elemento' }); };
  const pecaAtiva = construindo ? (tab.pecas || []).find((k) => k.id === (pecaSel || (ferramenta === 'peca' ? ultima : null))) : null;
  seguirRef.current = (meuToken || (selTok && selTok.tipo !== 'objeto' && podeMover(selTok))) ? () => setSeguindo((v) => !v) : null;
  const alvoSeguir = seguindo ? (selTok && selTok.tipo !== 'objeto' && podeMover(selTok) ? selTok : meuToken) : null;
  const irCriar = () => { location.hash = '#mesas/' + (camp.nuvemId || camp.id); };

  return (
    <div className={'sessao tt' + (grupo && !cinema ? ' com-painel' : '') + (cinema ? ' cinema' : '') + (filme ? ' filme' : '') + (ferramenta === 'apontar' ? ' apontando' : '')}>
      <div className={'tt-barras' + (filme ? ' on' : '')} aria-hidden="true"><i /><i /></div>
      <div className={'tt-cinema-tela' + (filme ? ' on' : '')} aria-hidden="true" />
      {avisoPlano && <div className="tt-plano" role="status">{avisoPlano}</div>}
      {abertura && (
        <div className="tt-abertura" key={abertura.desde}>
          {abertura.titulo && <h2 className="disp tt-ab-titulo">{abertura.titulo}</h2>}
          {abertura.texto && <p className="tt-ab-texto" style={{ '--dur': Math.max(4, abertura.planos.length * abertura.seg - 2) + 's' }}>{abertura.texto}</p>}
          {euMestre && <button type="button" className="btn sm tt-ab-pular" onClick={pararAbertura}>Encerrar abertura</button>}
        </div>
      )}
      {prefs.jogadores && !cinema && <NaMesa online={aoVivo.online} local={local} eu={eu} nomeEu={nuvem.user ? null : 'Você'} corMao={corMao} pintar={euMestre && !local ? pintarMao : null} />}
      {config && <ConfigMesa fechar={() => setConfig(false)} prefs={prefs} euMestre={euMestre} verNomes={verNomes} alternarNomes={alternarNomes} verCasas={verCasas} alternarCasas={alternarCasas} ajuda={() => { setConfig(false); setGuia(true); }} />}
      {guia && !cinema && <Guia euMestre={euMestre} tecla={prefs.teclaApontar.toUpperCase()} fechar={() => { setGuia(false); try { localStorage.setItem('rpgfichas:guia', '1'); } catch { /* ok */ } }} />}
      {euMestre && filme && !abertura && <PainelCinema tab={tab} ocultos={ocultos} editar={editar} revelar={(l) => revelarElenco(l.map((t) => t.id.slice(PREFIXO.length)))} enquadrar={enquadrar} horror={horror} assustar={assustar} />}
      {cinema && <button type="button" className={'tt-sair-cinema' + (dica ? ' on' : '')} onClick={() => setTela('')}>{filme ? 'Sair do cinema' : 'Mostrar os botões'} <kbd>{filme ? 'C' : 'H'}</kbd></button>}
      <div className={'g-palco sessao-palco' + (soltando ? ' g-soltando' : '') + (horror.tremor ? ' horror-tremor' : '')}
          onDragOver={(e) => { const ts = [...(e.dataTransfer.types || [])]; if (!(euMestre ? ts.includes(TIPO_ARRASTO) || ts.includes(TIPO_NPC) || ts.includes('Files') : ts.includes(TIPO_MEU))) return; e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; if (!soltando) setSoltando(true); }}
          onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setSoltando(false); }}
          onDrop={soltarNoTabuleiro}
          onContextMenu={(e) => e.preventDefault()}
          onMouseDownCapture={(e) => { direito.current = e.button === 2 ? [e.clientX, e.clientY] : null; }}
          onMouseUpCapture={(e) => { const d = direito.current; if (e.button !== 2 || !d) return; direito.current = null; if (Math.hypot(e.clientX - d[0], e.clientY - d[1]) < 6) soltarTudo(); }}>
          {horror.piscar ? <div key={'p' + horror.piscar} className="horror-camada horror-piscar" aria-hidden="true" /> : null}
          {horror.vulto ? <div key={'v' + horror.vulto} className="horror-camada horror-vulto" aria-hidden="true"><i /></div> : null}
          {horror.sussurro ? <div key={'s' + horror.sussurro} className="horror-camada horror-sussurro" aria-hidden="true" /> : null}
          {horror.tremor ? <div key={'t' + horror.tremor} className="horror-camada horror-po" aria-hidden="true" /> : null}
          {horror.blackout && <div className={"horror-camada horror-blackout" + (euMestre && !cinema ? " mestre" : "")} aria-hidden="true">{euMestre && <span className="small">Blackout ligado (os jogadores não veem nada)</span>}</div>}
          {vidaBaixa > 0 && <div className="horror-camada tema-vida" aria-hidden="true" style={{ '--v': vidaBaixa.toFixed(2) }} />}
          {sanBaixa > 0 && <div className="horror-camada tema-sanidade" aria-hidden="true" style={{ '--s': sanBaixa.toFixed(2) }} />}
          {pavor > 0 && <div className="horror-camada horror-pavor" aria-hidden="true" style={{ '--pavor': Math.min(1, pavor / 12) }} />}
          {cortina && !euMestre && <div className="tt-veludo" role="status"><i className="e" /><i className="d" /><span><b className="disp">A cortina está fechada</b><span className="small">O mestre está preparando a cena. Ela abre em instantes.</span></span></div>}
          {/* cortina: só dentro da sessão aberta (antes dela os jogadores já estão na sala de espera) */}
          {euMestre && !cinema && sessao.id && <div className={'tt-cortina-mestre' + (cortina ? ' on' : '')}>{cortina && <span className="small"><b>Cortina fechada.</b> Os jogadores não veem o mapa: monte a cena à vontade.</span>}<button type="button" className={'btn sm' + (cortina ? ' solid' : '')} onClick={() => editar((n) => { n.cortina = !n.cortina; })}>{cortina ? 'Abrir cortina' : 'Fechar cortina'}</button></div>}
          {(!cortina || euMestre) && <Cena tab={tokensVivos} selecionado={sel} podeMover={podeMover} souDono={souDono} onSelecionar={setSel} onMover={moverT}
            limpo={cinema} filme={filme} espia={euMestre && !cinema} abertas={abertasL.join(' ')} marcos={euMestre && !cinema && aba === 'lugares' ? [...(tab.entrada ? [{ id: 'ent', x: tab.entrada[0], z: tab.entrada[1], nome: 'Chegada' }] : []), ...pessoas.filter((p) => (tab.lugares || {})[p.ref] && !tab.tokens.some((t) => t.ref === p.ref)).map((p) => ({ id: p.ref, ...tab.lugares[p.ref], nome: p.nome }))] : null}
            onGirar={girarT} onApagar={euMestre ? apagarToken : null} onVariar={variar} telaRef={telaRef}
            ferramenta={euMestre || ferramenta === 'colocar' || ferramenta === 'apontar' ? ferramenta : null} setas={Object.values(setas)} onApontar={ferramenta === 'apontar' ? apontar : null} verCasas={verCasas} verNomes={verNomes} onPose={enviarPose} seguirId={alvoSeguir ? alvoSeguir.id : null} obra={obra} pecaSel={construindo ? pecaSel : null} onPeca={construindo ? (id) => { setPecaSel(id); setSel(null); } : null} onTirarPeca={construindo ? tirarComAviso : null} onGirarPeca={(id, a) => editar((n) => { const p = (n.pecas || []).find((k) => k.id === id); if (p) p.r = (p.r || 0) + a; })} onMoverPeca={(id, x, z) => editar((n) => { const p = (n.pecas || []).find((k) => k.id === id); if (p) { p.x = x; p.z = z; } })} onLanterna={lanterna}
            onCasa={clicarCasa} onPintar={pintar} pendente={pendente} pings={pings} agiram={agiram}
            verNevoa={euMestre && !cinema ? 'mestre' : 'jogador'}
            runas={{ ator: atorRuna ? atorRuna.id : null, escolhida: runaEscolhida, pedir: pedirRuna }}
            onPing={(c) => pode('ping') && aoVivo.enviar('ping', { x: c.x, z: c.z, cor: euMestre ? '#d9b46a' : '#7fd3ff' })}
            onLuz={(id) => editar((n) => { n.luzes = (n.luzes || []).filter((l) => l.id !== id); })}
            onErroMapa={() => dialog.avisar({ titulo: 'Cenário 3D não carregou', mensagem: 'O arquivo pode estar corrompido ou o link expirou.' })} />}
          {(!cortina || euMestre) && !cinema && temRunas(tab) && <PainelRunas tab={tab} ator={atorRuna} escolhida={runaEscolhida && atorRuna && naMao(tab, atorRuna.id).some((p) => p.id === runaEscolhida) ? runaEscolhida : null} onEscolher={setRunaEscolhida} onPedir={pedirRuna} mestre={euMestre} aviso={avisoRuna} />}

          {combate && (
            <div className="sessao-combate" role="status">
              <span className="cap">Combate · Rodada <b>{combate.rodada}</b></span>
              <div className="sessao-fases">
                {FASES.map((f, i) => <span key={f.nome} className={i === combate.fase ? 'on' : i < combate.fase ? 'feita' : ''} title={f.desc}>{f.nome}</span>)}
              </div>
              {euMestre && (
                <div className="flex" style={{ gap: 6 }}>
                  {sel && <button type="button" className="btn sm" onClick={() => mudarCombate((c) => { const s2 = new Set(c.agiram || []); if (s2.has(sel)) s2.delete(sel); else s2.add(sel); c.agiram = [...s2]; })}>{agiram.has(sel) ? 'Desmarcar' : 'Marcar'} “{(tab.tokens.find((t) => t.id === sel) || {}).nome}” como já agiu</button>}
                  <button type="button" className="btn sm solid" onClick={() => mudarCombate((c) => { if (c.fase < FASES.length - 1) c.fase += 1; else { c.fase = 0; c.rodada += 1; c.agiram = []; } })}>{combate.fase < FASES.length - 1 ? 'Próxima fase' : 'Nova rodada'}</button>
                  <button type="button" className="btn sm" onClick={() => editar((n) => { n.combate = null; })}>Encerrar</button>
                </div>
              )}
            </div>
          )}
          {tab.teste && tab.teste.on ? <div className={'tt-teste' + (tab.teste.soma >= tab.teste.alvo ? ' feito' : '')} role="status"><span>{tab.teste.nome || 'Teste do grupo'}</span><b className="disp" key={tab.teste.soma}>{tab.teste.soma}<small>/{tab.teste.alvo}</small></b><i><em style={{ width: Math.min(100, (tab.teste.soma / tab.teste.alvo) * 100) + '%' }} /></i></div> : null}
          {toastRol && (
            <div className={'sessao-rol ' + (toastRol.veredito ? (/Falha/.test(toastRol.veredito) ? 'ruim' : 'bom') : '')} role="status" aria-live="polite">
              <span className="cap">{toastRol.quem || toastRol.de} · {toastRol.nome}</span>
              <b className="disp">{toastRol.total}</b>
              {toastRol.veredito && <span>{toastRol.veredito}{toastRol.dt ? ` (DT ${toastRol.dt})` : ''}</span>}
            </div>
          )}
          {euMestre && (ferramenta === 'nevoa+' || ferramenta === 'nevoa-') && <div className="sessao-ferramenta">Pincel de névoa: {ferramenta === 'nevoa+' ? 'esconder' : 'revelar'} · arraste sobre as casas <button type="button" className="btn sm" onClick={() => setFerramenta(null)}>Pronto</button></div>}
          {euMestre && ferramenta === 'area' && <div className="sessao-ferramenta">{area.forma === 'circulo' ? 'Clique no centro da área' : pendente ? 'Agora clique no destino' : 'Clique na origem'} <button type="button" className="btn sm" onClick={() => { setFerramenta(null); setPendente(null); }}>Pronto</button></div>}
          {ferramenta === 'apontar' && <div className="sessao-ferramenta"><span><b>Apontando.</b> Clique no que quer mostrar, ou segure e arraste. Todos veem a seta.</span> <button type="button" className="btn sm" onClick={() => setFerramenta(null)}>Parar <kbd>{prefs.teclaApontar.toUpperCase()}</kbd></button></div>}
          {Object.values(setas).some((s) => !minhaSeta(s)) && <div className="tt-apontou" role="status">{Object.values(setas).filter((s) => !minhaSeta(s)).map((s) => <button key={s.id} type="button" style={{ '--cor': s.cor }} onClick={() => irAte(s)}><i /><span><b>{s.nome}</b> está apontando</span><em>Ver</em></button>)}</div>}
          {ferramenta === 'colocar' && <div className="sessao-ferramenta">Clique na casa onde {ativo ? ativo.nome : 'o personagem'} vai ficar <button type="button" className="btn sm" onClick={() => setFerramenta(null)}>Cancelar</button></div>}
          {euMestre && ferramenta === 'elenco' && pondo && <div className="sessao-ferramenta">{pondo.nome}: clique nas casas onde ele fica{escondido ? ' (escondido)' : ''} <button type="button" className="btn sm" onClick={() => { setFerramenta(null); setPondo(null); }}>Pronto</button></div>}
          {euMestre && ((ferramenta === 'jogador' && pondo) || ferramenta === 'chegada') && <div className="sessao-ferramenta">{ferramenta === 'chegada' ? 'Clique onde o grupo chega neste mapa' : 'Clique onde ' + pondo.nome + ' fica'} <button type="button" className="btn sm" onClick={() => { setFerramenta(null); setPondo(null); }}>Cancelar</button></div>}
          {preparando && !ferramenta && !grupo && !cinema && <div className="sessao-entrar"><span><b>Preparando a sessão {preparando.numero}.</b> {'Os jogadores estão na espera e não veem nada.'}{(() => { const q = aoVivo.online.filter((o) => o.espera); return q.length ? <b className="tt-esperando">{q.length === 1 ? (q[0].pers || q[0].nome) + ' está na espera.' : q.length + ' jogadores na espera: ' + q.map((o) => o.pers || o.nome).join(', ') + '.'}</b> : null; })()}</span><button type="button" className="btn solid" onClick={iniciarSessao}>Iniciar sessão</button></div>}
          {/* com a cortina fechada o jogador não monta o mapa: a abertura não espera por ele */}
          {intro && <AberturaSessao numero={intro.numero} titulo={intro.titulo} mapa={nomeCenaAtiva(tab) || camp.nome} pronto={cenaPronta || (cortina && !euMestre)} onFim={() => setIntro(null)} />}
          {transicao && <div className="sessao-transicao" aria-live="polite"><span className="cap">Novo lugar</span><b className="disp">{transicao}</b></div>}
          {ferramenta === 'luz' && euMestre && <div className="sessao-ferramenta">Pondo tochas: clique numa casa · clique numa tocha para tirar <button type="button" className="btn sm" onClick={() => setFerramenta(null)}>Pronto</button></div>}

      </div>

      <header className="tt-topo">
        <div className="tt-esq">
          <a className="tt-voltar" href={euMestre ? '#mesas' : '#inicio'} title="Sair da mesa">← <span>Voltar</span></a>
          <div className="tt-nome"><b className="disp ellipsis">{camp.virtual ? 'Mesa de teste' : camp.nome}</b><span className="small ellipsis">{euMestre ? 'Mestre' : 'Jogador'}{nomeCenaAtiva(tab) ? ' · ' + nomeCenaAtiva(tab) : ''}{!local && aoVivo.online.length ? ` · ${aoVivo.online.length} online` : ''}</span></div>
        </div>
        <nav className="tt-menu" aria-label="Painéis da mesa">
          {GRUPOS.map((g) => (
            <button key={g[0]} type="button" className={g === grupo ? 'on' : ''} aria-expanded={g === grupo} onClick={() => setAba(g === grupo ? null : pendentes && g[0] === (euMestre ? 'jogadores' : 'personagem') ? (euMestre ? 'pedidos' : 'pedir') : g[3][0][0])}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={g[2]} /></svg>
              <span>{g[0] === 'codigo' && !camp.virtual && codigoMesa(camp, nuvem.user) ? <b className="tt-cod">{codigoMesa(camp, nuvem.user)}</b> : g[1]}</span>{g[0] === (euMestre ? 'jogadores' : 'personagem') && pendentes > 0 && <i className="tt-n">{pendentes}</i>}
            </button>
          ))}
          <button type="button" onClick={() => { setAba(null); setFerramenta(null); setPondo(null); setTela('limpo'); }} title="Esconder os botões, sem bordas (H)"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 3l18 18M10.6 6.2A9.9 9.9 0 0 1 12 6c5 0 8.5 4 9.5 6a14 14 0 0 1-3 3.7M6.5 7.7A14 14 0 0 0 2.5 12c1 2 4.5 6 9.5 6a9.5 9.5 0 0 0 4-.9M10 10.2a2.8 2.8 0 0 0 4 3.9" /></svg><span>Esconder</span></button>
          {<button type="button" onClick={() => { setAba(null); setFerramenta(null); setPondo(null); setTela('cinema'); }} title={euMestre ? 'Modo cinema: bordas de filme, e você dirige a câmera dos jogadores (C)' : 'Modo cinema: bordas de filme (C)'}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 5h18v14H3zM7 5v14M17 5v14M3 9.5h4M3 14.5h4M17 9.5h4M17 14.5h4" /></svg><span>Cinema</span></button>}
        </nav>
        <div className="tt-dir">
          <button type="button" onClick={() => setConfig(true)} title="Configurações da mesa" aria-label="Configurações da mesa"><Icone d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></button>
          <button type="button" className={verNomes ? 'on' : ''} aria-pressed={verNomes} onClick={alternarNomes} title={verNomes ? 'Esconder nomes e vida (N)' : 'Mostrar nomes e vida (N)'} aria-label={verNomes ? 'Esconder nomes e vida' : 'Mostrar nomes e vida'}><Icone d={'M3 8h18v8H3zM6 12h7' + (verNomes ? '' : 'M3 21L21 3')} /></button>
          {(meuToken || (selTok && selTok.tipo !== 'objeto' && podeMover(selTok))) && <button type="button" className={seguindo ? 'on' : ''} aria-pressed={seguindo} onClick={() => setSeguindo(!seguindo)} title={seguindo ? 'Câmera livre (P)' : 'Primeira pessoa: câmera no boneco; WASD anda com ele (P)'} aria-label={seguindo ? 'Câmera livre' : 'Seguir'}><Icone d="M12 5a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM9 22l2-8-3-3 2-5h4l2 4 3 1M14 14l3 8" /></button>}
          <button type="button" onClick={alternarSom} aria-pressed={somLigado} title={somLigado ? 'Silenciar (só para você)' : 'Ligar o som'} aria-label={somLigado ? 'Silenciar' : 'Ligar o som'}><Icone d={somLigado ? 'M11 5L6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14' : 'M11 5L6 9H2v6h4l5 4zM22 9l-6 6M16 9l6 6'} /></button>
          <button type="button" onClick={alternarCheia} title={cheia ? 'Sair da tela cheia' : 'Tela cheia'} aria-label={cheia ? 'Sair da tela cheia' : 'Tela cheia'}><Icone d={cheia ? 'M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7' : 'M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7'} /></button>
        </div>
      </header>
      {erro && <div className="backup-banner tt-erro" role="alert"><span>{erro}</span><button type="button" className="btn sm" onClick={limparErro}>Ok</button></div>}

      {/* cortina fechada: o jogador não monta a cena, então o aviso de "pronta" nunca viria */}
      {(!cortina || euMestre) && <Carregando />}
      {grupo && (
        <aside className="tt-painel" aria-label={grupo[1]}>
          <div className="tt-painel-topo"><button type="button" className="btn sm" onClick={voltarPainel}>← Voltar</button><b className="disp">{grupo[1]}</b><button type="button" className="x" aria-label="Fechar painel" onClick={() => { setFerramenta(null); setPendente(null); setPondo(null); setAba(null); }}>✕</button></div>
          {euMestre && grupo[0] === 'cenario' && <div className="tt-voltas"><button type="button" className="btn sm" disabled={!passos.volta} onClick={desfazer} title="Ctrl+Z" aria-label="Desfazer no mapa">↶ Desfazer</button><button type="button" className="btn sm" disabled={!passos.ida} onClick={refazer} title="Ctrl+Y" aria-label="Refazer no mapa">↷ Refazer</button></div>}
          {grupo[3].length > 1 && <div className="tt-abas" role="tablist">{grupo[3].map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={aba === k} className={aba === k ? 'on' : ''} onClick={() => setAba(k)}>{l}{(k === 'pedidos' || k === 'pedir') && pendentes > 0 ? ' · ' + pendentes : ''}</button>)}</div>}
          <div className="sessao-conteudo" key={aba}>
            {aba === 'ficha' && <ResumoFicha c={ativo} abrir={setFichaAberta} />}
            {aba === 'boneco' && (ativo ? <>
              <MeuBoneco ativo={ativo} meuToken={meuToken} formas={minhasFormas} onMudar={mudarMinhasFormas} nuvemOk={nuvemOk} eu={eu} 
                entrando={entrando} pronto={!!meuRef} onEntrar={() => entrarNoTabuleiro()} onEscolher={() => { setAba(null); setSel(null); setFerramenta('colocar'); }} onTirar={() => meuToken && tirarMeu(meuToken.id)} outros={db.lista.filter((x) => x.campanhaId === camp.id && x.id !== ativo.id)} usar={(id) => props.setDb((d) => ({ ...d, ativo: id }), { semDesfazer: true })} onSelecionar={() => meuToken && setSel(meuToken.id)} />
              {meuToken && <Aparencia token={meuToken} visual={visual} naNuvem={naNuvem} eu={eu} />}
            </> : <button type="button" className="btn solid" onClick={irCriar}>Criar personagem</button>)}
            {aba === 'lanterna' && (meuToken ? <Lanterna token={meuToken} onMudar={lanterna} /> : <p className="muted small" style={{ margin: 0 }}>Entre no mapa para usar uma lanterna.</p>)}
            {aba === 'construir' && <Construir tab={tab} editar={editar} ferramenta={ferramenta} setFerramenta={setFerramenta} obra={obra} setObra={setObra} pecaSel={pecaSel} setPecaSel={setPecaSel} pecaAtiva={pecaAtiva} tirarPeca={tirarComAviso} naNuvem={naNuvem} eu={eu} />}
            {aba === 'mesa' && cortina && !euMestre && <p className="muted small" style={{ margin: 0 }}>A cortina está fechada.</p>}
            {aba === 'mesa' && !(cortina && !euMestre) && <ListaMesa tab={tokensVivos} sel={sel} setSel={setSel} souDono={souDono} vivo={vivo} />}
            {(aba === 'pedidos' || aba === 'pedir') && <Pedidos perm={perm} sessao={sessao} mestre={euMestre} />}
            {aba === 'pedir' && <PedirPermissao perm={perm} pedir={pedir} tokens={visiveis.filter((t) => !souDono(t))} legado={sessao.legado} />}
            {aba === 'boneco' && !euMestre && sessao.id && perm.paraMim.some((p) => p.estado === 'aceito') && <Pedidos perm={perm} sessao={sessao} mestre={false} soPermitidos />}
            {aba === 'codigos' && <section className="panel stack s"><span className="plate">Código da mesa</span><div className="ms-cod"><b>{camp.virtual ? '—' : codigoMesa(camp)}</b></div><span className="small">{sessao.id ? 'Sessão aberta: os jogadores entram com este código.' : 'Nenhuma sessão aberta. Inicie uma em Sessões e mapas para os jogadores entrarem.'}</span>{!camp.virtual && <button type="button" className="btn solid" onClick={async (e) => { const b = e.currentTarget; try { await navigator.clipboard.writeText(codigoMesa(camp)); b.textContent = 'Copiado'; setTimeout(() => { b.textContent = 'Copiar código'; }, 1600); } catch { dialog.avisar({ titulo: 'Código da mesa', mensagem: codigoMesa(camp) }); } }}>Copiar código</button>}<span className="muted small">Inicie e encerre sessões em Sessões e mapas.</span>{sessao.id && <><button type="button" className="btn" onClick={pausar}>Pausar e preparar o mapa</button><span className="muted small">Os jogadores vão para a sala de espera até você iniciar de novo.</span></>}<a className="btn" href="#mesas">Gerenciar sessões</a></section>}
            {aba === 'grupo' && <Grupo fichas={fichas} local={local} alterar={alterar} eu={eu} online={onlineIds} />}
            {aba === 'rolagens' && <Rolagens lista={aoVivo.rolagens} />}
            {aba === 'combate' && <section className="panel stack s"><span className="plate">Combate</span><p className="muted small" style={{ margin: 0 }}>{combate ? `Rodada ${combate.rodada}. As fases aparecem no alto da mesa para todos.` : 'Mostra a rodada e as fases no alto da mesa, para todos.'}</p>{combate ? <button type="button" className="btn" onClick={() => editar((n) => { n.combate = null; })}>Encerrar combate</button> : <button type="button" className="btn solid" onClick={() => editar((n) => { n.combate = { ativo: true, rodada: 1, fase: 0, agiram: [] }; })}>Iniciar combate</button>}</section>}
            {aba === 'teste' && <section className="panel stack s"><span className="plate">Teste do grupo</span><p className="muted small" style={{ margin: 0 }}>Todos somam para chegar na dificuldade. O contador aparece na tela de todos, também no cinema.</p>
              <label className="lbl">Nome<input className="field" maxLength={40} value={(tab.teste || {}).nome || ''} placeholder="Ex.: Segurar a porta" onChange={(e) => { const v = e.target.value; editar((n) => { n.teste = { soma: 0, alvo: 20, ...n.teste, nome: v }; }); }} /></label>
              <label className="lbl">Dificuldade total<input className="field" type="number" min="1" max="999" value={(tab.teste || {}).alvo || 20} onChange={(e) => { const v = Math.max(1, Math.min(999, +e.target.value || 1)); editar((n) => { n.teste = { soma: 0, ...n.teste, alvo: v }; }); }} /></label>
              {tab.teste && tab.teste.on ? <><b className="disp">{tab.teste.soma} / {tab.teste.alvo}</b><div className="flex" style={{ gap: 8 }}>{aoVivo.rolagens[0] && <button type="button" className="btn solid" disabled={tab.teste.ultima === aoVivo.rolagens[0].id} onClick={() => { const x = aoVivo.rolagens[0]; editar((n) => { n.teste = { ...n.teste, soma: n.teste.soma + (+x.total || 0), ultima: x.id }; }); }}>Somar a última rolagem ({aoVivo.rolagens[0].total})</button>}{[1, 5, -1].map((d) => <button key={d} type="button" className="btn" onClick={() => editar((n) => { n.teste = { ...n.teste, soma: Math.max(0, n.teste.soma + d) }; })}>{d > 0 ? '+' + d : d}</button>)}</div><button type="button" className="btn" onClick={() => editar((n) => { n.teste = { ...n.teste, on: 0 }; })}>Encerrar teste</button></> : <button type="button" className="btn solid" onClick={() => editar((n) => { n.teste = { alvo: 20, ...n.teste, soma: 0, on: 1 }; })}>Mostrar o contador</button>}</section>}
            {aba === 'abertura' && (
              <section className="panel stack s">
                <span className="plate">Abertura de cena</span>
                <p className="muted small">A câmera de todos passeia pelos planos gravados ({Object.keys(tab.planos || {}).length} agora), com o título e a narração na tela. Para gravar planos: modo cinema (C) e Shift+1 a 9.</p>
                <label className="lbl">Título<input className="field" value={(tab.abertura || {}).titulo || ''} placeholder={nomeCenaAtiva(tab) || 'Capítulo 1'} onChange={(e) => editar((t) => { t.abertura = { ...(t.abertura || {}), titulo: e.target.value }; })} /></label>
                <label className="lbl">Narração<textarea className="field" rows={4} value={(tab.abertura || {}).texto || ''} placeholder="A chuva não parou desde que vocês chegaram à vila..." onChange={(e) => editar((t) => { t.abertura = { ...(t.abertura || {}), texto: e.target.value }; })} /></label>
                <label className="lbl">Tempo em cada plano · {(tab.abertura || {}).seg || 6} s<input type="range" min="3" max="15" step="1" value={(tab.abertura || {}).seg || 6} onChange={(e) => editar((t) => { t.abertura = { ...(t.abertura || {}), seg: +e.target.value }; })} /></label>
                <button type="button" className="btn solid" onClick={iniciarAbertura}>Começar a abertura</button>
              </section>
            )}
            {aba === 'horror' && (
              <section className="panel stack s">
                <span className="plate">Efeitos de horror</span>
                <p className="muted small">Todos na mesa veem o efeito na hora.</p>
                <div className="horror-grade">{EFEITOS_HORROR.map(([k, n, d]) => <button key={k} type="button" className={'btn' + (horror[k] ? ' on' : '')} onClick={() => assustar(k)}><b>{n}</b><span className="muted small">{d}</span></button>)}</div>
                <button type="button" className={'btn' + (horror.blackout ? ' on' : '')} aria-pressed={!!horror.blackout} onClick={() => assustar('blackout', { ligado: !horror.blackout })}>{horror.blackout ? 'Acender as luzes' : 'Blackout'}</button>
              </section>
            )}
            {aba === 'ambiente' && <Ambiente tab={tab} editar={editar} naNuvem={naNuvem} eu={eu} limparOrfao={limparOrfao} />}
            {['bonecos', 'nevoa', 'mapa'].includes(aba) && (
              <Controles lanterna={lanterna} secao={aba} aoVoltar={() => setAba('bonecos')} tab={tab} editar={editar} visual={visual} limparOrfao={limparOrfao} naNuvem={naNuvem} euMestre={euMestre} camp={camp} db={db} eu={eu} sel={sel} setSel={setSel} souDono={souDono} podeMover={podeMover}
                ferramenta={ferramenta} setFerramenta={(f) => { setFerramenta(f); setPendente(null); }} area={area} setArea={setArea} bib={bib} />
            )}
            {aba === 'mapas' && <MapasPainel tab={tab} editar={editar} />}
            {aba === 'arquivos' && <Arquivos bib={bib} nuvemOk={nuvemOk} userId={eu} onPor={(it) => porItens([it])} limparOrfao={limparOrfao} />}
            {aba === 'regras' && <section className="panel stack s"><span className="plate">Regras rápidas</span><RegrasRapidas /></section>}
            {(aba === 'inimigos' || aba === 'npcs') && (sidElenco ? <section className="panel stack s"><span className="plate">{aba === 'npcs' ? 'NPCs da sessão' : 'Inimigos da sessão'}</span><Elenco key={aba + sidElenco} tipo={aba === 'npcs' ? 'npc' : 'inimigo'} sid={sidElenco} elenco={elenco} bib={bib} salvarAdmin={salvarAdmin} nuvemOk={nuvemOk} eu={eu} mesa={{ tab, cena: cenaId, escondido, setEscondido, por: (it) => { setSel(null); setPondo(it); setFerramenta('elenco'); }, revelar: revelarElenco }} /></section> : <section className="panel stack s"><p className="muted small" style={{ margin: 0 }}>Crie uma sessão em Sessões e mapas para preparar inimigos e NPCs.</p><a className="btn" href="#mesas">Sessões e mapas</a></section>)}
            {aba === 'lugares' && <LugaresJogadores pessoas={pessoas} tab={tab} escolher={(p) => { setSel(null); setPondo(p); setFerramenta('jogador'); }} entrada={() => { setSel(null); setFerramenta('chegada'); }} tirar={tirarJogador} arquivos={bib.itens.filter((i) => i.classe === 'pj')} porArquivo={(it) => porItens([it])} />}
            {aba === 'npcs' && (adminM.npcs.length > 0 || fichasNpc.length > 0) && <NpcsRapido a={admin} tab={tab} editar={editar} salvarAdmin={salvarAdmin} fichasNpc={fichasNpc} refDe={refNpc} nuvemOk={nuvemOk} eu={eu} setDb={props.setDb} porItens={porItens} />}
            {aba === 'docs' && <DocsRapido a={admin} mostrar={mostrarDoc} paraTodos={!local} />}
            {aba === 'notas' && (
              <section className="panel stack s">
                <div className="escudo-topo"><span className="plate">Notas da sessão</span><span className="muted small ml">só você vê</span></div>
                <textarea className="field escudo-rascunho" rows="12" value={admin.rascunho} placeholder="Nomes improvisados, decisões dos jogadores, o que lembrar…"
                  onChange={(e) => { const v = e.target.value; salvarAdmin((n) => { n.rascunho = v; }); }} />
              </section>
            )}
          </div>
        </aside>
      )}

      {!euMestre && !meuToken && !semAviso && !lerVolta(camp, meuRef) && !grupo && ferramenta !== 'colocar' && (
        <div className="sessao-entrar">
          <span>{ativo ? nomeCompleto(ativo) + ' está fora do mapa.' : 'Você ainda não tem personagem nesta mesa.'}</span>
          {ativo ? <><button type="button" className="btn solid" onClick={() => entrarNoTabuleiro()} disabled={entrando || !meuRef}>{entrando ? 'Colocando…' : meuRef ? 'Colocar no mapa' : 'Sincronizando ficha…'}</button><button type="button" className="btn" disabled={entrando || !meuRef} onClick={() => setFerramenta('colocar')}>Escolher o lugar</button><button type="button" className="x" aria-label="Fechar aviso" title="Só assistir (coloque depois em Personagem → No mapa)" onClick={() => setSemAviso(true)}>✕</button></> : <button type="button" className="btn solid" onClick={irCriar}>Escolher personagem</button>}
        </div>
      )}
      {pecaAtiva && (
        <div className="g-giro" role="group" aria-label="Ações do elemento">
          <span className="small">{(CATALOGO[pecaAtiva.k] || {}).nome || pecaAtiva.nome || 'Elemento'}</span>
          <button type="button" className="btn sm" aria-label="Girar para a esquerda" onClick={() => editar((n) => { const k = n.pecas.find((x) => x.id === pecaAtiva.id); if (k) k.r = (k.r || 0) + Math.PI / 4; })}>↺</button>
          <button type="button" className="btn sm" aria-label="Girar para a direita" title="R" onClick={() => editar((n) => { const k = n.pecas.find((x) => x.id === pecaAtiva.id); if (k) k.r = (k.r || 0) - Math.PI / 4; })}>↻</button>
          {pecaAtiva.k === 'placa' && <input className="field slim" style={{ width: 170 }} maxLength={60} aria-label="Texto da placa" placeholder="Texto da placa" value={textoDaPlaca(pecaAtiva, tab)} onChange={(e) => { const v = e.target.value; editar((n) => { const k = n.pecas.find((x) => x.id === pecaAtiva.id); if (k) k.texto = v; }); }} />}
          <button type="button" className="btn sm danger" title="Delete" onClick={() => tirarComAviso(pecaAtiva.id)}>Tirar</button>
        </div>
      )}
          {selTok && selTok.oculto && !ferramenta && !pecaAtiva && !cinema && <div className="g-giro" role="group" aria-label={'Ações de ' + selTok.nome}><span className="small">{selTok.nome}</span><button type="button" className="btn sm" aria-label="Girar para a esquerda" onClick={() => girarT(selTok.id, Math.PI / 4)}>↺</button><button type="button" className="btn sm" aria-label="Girar para a direita" onClick={() => girarT(selTok.id, -Math.PI / 4)}>↻</button><button type="button" className="btn sm solid" onClick={() => revelarElenco([selTok.id.slice(PREFIXO.length)])}>Revelar</button><button type="button" className="btn sm danger" onClick={() => apagarToken(selTok.id)}>Tirar</button></div>}
          {selTok && !selTok.oculto && podeMover(selTok) && !ferramenta && !pecaAtiva && (
            <div className="g-giro" role="group" aria-label={'Ações de ' + selTok.nome}>
              {((imagensDe(selTok).length > 1 && podeVestir(selTok)) || euMestre) && (
                <span className="g-var" role="radiogroup" aria-label="Variação (tecla V)">
                  {imagensDe(selTok).length > 1 && podeVestir(selTok) && imagensDe(selTok).map((u, i) => (
                    <button key={u} type="button" role="radio" aria-checked={selTok.imagem === u} className={selTok.imagem === u ? 'on' : ''} onClick={() => visual(selTok.id, u, null)} title={'Variação ' + (i + 1) + (i < 9 ? ' (tecla ' + (i + 1) + ')' : '')}><img src={u} alt="" />{i < 9 && <span className="g-var-n">{i + 1}</span>}</button>
                  ))}
                  {euMestre && (
                    <label className="btn sm" title="Adicionar variação (imagem) a este boneco">{imagensDe(selTok).length ? '+' : '+ Imagem'}
                      <input type="file" multiple accept="image/png,image/webp,image/jpeg" className="sr" onChange={(e) => { const f = [...e.target.files]; e.target.value = ''; addVariacaoToken(selTok, f); }} />
                    </label>
                  )}
                </span>
              )}
              <button type="button" className="btn sm" onClick={() => girar(selTok.id, Math.PI / 4)} title="Girar para a esquerda (Shift+R)" aria-label="Girar para a esquerda"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7M3 3v6h6" /></svg></button>
              <button type="button" className="btn sm" onClick={() => girar(selTok.id, Math.PI)} title="Virar para trás" aria-label="Virar para trás"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 4v16M3 8l4-4 4 4M17 20V4M13 16l4 4 4-4" /></svg></button>
              <button type="button" className="btn sm" onClick={() => girar(selTok.id, -Math.PI / 4)} title="Girar para a direita (R)" aria-label="Girar para a direita"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-3-6.7M21 3v6h-6" /></svg></button>
              {(euMestre || souDono(selTok)) && <button type="button" className={'btn sm' + (selTok.deitado ? ' on' : '')} aria-pressed={!!selTok.deitado} onClick={() => deitar(selTok.id, !selTok.deitado)} title={selTok.deitado ? 'Levantar o boneco' : 'Deitar o boneco no chão (morrendo, inconsciente)'}>{selTok.deitado ? 'Levantar' : 'Deitar'}</button>}
              {euMestre && selTok.tipo !== 'pj' && <button type="button" className="btn sm danger" onClick={() => apagarToken(selTok.id)} title="Tirar do tabuleiro (Delete)">Tirar</button>}
              {!euMestre && souDono(selTok) && <button type="button" className="btn sm danger" onClick={() => tirarMeu(selTok.id)} title="Tirar o seu personagem do mapa (dá para colocar de volta)">Tirar do mapa</button>}
            </div>
          )}
          {construindo && !ferramenta && !cinema && <div className="sessao-ferramenta dica-mouse"><span><b>Arraste</b> move</span><span><b>Roda</b>, segurando, gira</span><span><b>Botão direito</b> tira</span></div>}
          {pecaTirada && <div className="undo-toast" role="status"><span className="small">{pecaTirada.nome} saiu do mapa</span><button type="button" className="btn sm solid" onClick={() => { const { nome, ...p } = pecaTirada; editar((n) => { n.pecas = n.pecas || []; if (!n.pecas.some((k) => k.id === p.id)) n.pecas.push(p.k === 'glb' || p.k === 'img' ? { ...p, nome } : p); }); setPecaTirada(null); }}>↶ Desfazer</button><button type="button" className="x" aria-label="Fechar" onClick={() => setPecaTirada(null)}>✕</button></div>}
          {tirado && (
            <div className="undo-toast" role="status">
              <span className="small">“{tirado.nome}” saiu do tabuleiro</span>
              <button type="button" className="btn sm solid" onClick={desfazerTirar}>↶ Desfazer</button>
              <button type="button" className="x" aria-label="Fechar" onClick={() => setTirado(null)}>✕</button>
            </div>
          )}

      {!euMestre && !sessao.legado && selTok && !podeMover(selTok) && <div className="g-giro"><span className="small">{selTok.nome}</span><button type="button" className="btn sm" disabled={perm.pendente('boneco', selTok.id)} onClick={() => pedir('boneco', selTok)}>{perm.pendente('boneco', selTok.id) ? (selTok.tipo === 'pj' ? 'Aguardando o jogador…' : 'Aguardando o mestre…') : selTok.tipo === 'pj' ? 'Pedir ao jogador para mover' : 'Pedir ao mestre para mover'}</button></div>}
      {!euMestre && perm.paraMim.filter((p) => p.estado === 'pendente').slice(0, 1).map((p) => <div key={p.id} className="tt-pede" role="alert"><span><b>{p.nome}</b> quer mover {p.alvo || 'seu personagem'}.</span><button type="button" className="btn sm solid" onClick={() => perm.responder(p.id, 'aceito').catch((x) => dialog.avisar({ titulo: 'Não foi possível', mensagem: x.message }))}>Permitir</button><button type="button" className="btn sm" onClick={() => perm.responder(p.id, 'negado').catch((x) => dialog.avisar({ titulo: 'Não foi possível', mensagem: x.message }))}>Negar</button></div>)}
      <div className={'tt-dados' + (dadosAbertos ? ' aberto' : '')}>
        {dadosAbertos && <section className="tt-bandeja" aria-label="Rolar dados"><div className="tt-painel-topo"><b className="disp">Dados</b><button type="button" className="x" aria-label="Fechar dados" onClick={() => setDadosAbertos(false)}>✕</button></div><Bandeja secreta={euMestre} onRolar={(r) => aoVivo.enviar('rolagem', { quem: euMestre ? 'Mestre' : (ativo && ativo.nome) || nomeUser, ...r })} /></section>}
        <button type="button" className="tt-dado-btn" aria-expanded={dadosAbertos} onClick={() => setDadosAbertos(!dadosAbertos)}><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true"><path d={ICONES.dados} /></svg>Rolar dados</button>
      </div>
      <details className="tt-ajuda"><summary aria-label="Ajuda">?</summary><p>Clique no boneco e depois na casa, ou arraste. Botão direito ou Esc solta o boneco. Arraste o chão para girar, arraste com o botão direito para deslizar, roda para aproximar. WASD move a câmera (ou anda, em primeira pessoa: tecla P liga e desliga), Q/E gira, G mostra ou esconde as casas ao andar, N mostra ou esconde nomes e vida, R vira o boneco, L acende ou apaga a lanterna.{euMestre ? ' Delete tira um NPC. C liga o modo cinema: mexa o mouse para revelar criaturas e mudar o cenário.' : ''}</p></details>

      {doc && <Apresentacao doc={doc} fechar={() => setDoc(null)} />}

      {fichaAberta && ativo && (
        <div className="sessao-gaveta" role="dialog" aria-modal="true" aria-label="Ficha do personagem">
          <div className="sessao-gaveta-fundo" onClick={() => setFichaAberta(null)} />
          <div className="sessao-gaveta-caixa">
            <div className="sessao-gaveta-topo">
              <nav className="sessao-abas" role="tablist">
                {[['ficha', 'Ficha'], ['inventario', 'Inventário'], ['anotacoes', 'Anotações']].map(([k, l]) => (
                  <button key={k} type="button" role="tab" aria-selected={fichaAberta === k} className={fichaAberta === k ? 'on' : ''} onClick={() => setFichaAberta(k)}>{l}</button>
                ))}
              </nav>
              <button type="button" className="btn sm" onClick={() => setFichaAberta(null)}>Voltar à mesa</button>
            </div>
            <div className="sessao-gaveta-corpo">
              <Protecao chave={fichaAberta}>
                {fichaAberta === 'ficha' && <Ficha {...props} />}
                {fichaAberta === 'inventario' && <Inventario {...props} />}
                {fichaAberta === 'anotacoes' && <Anotacoes {...props} />}
              </Protecao>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Resumo da ficha do jogador no painel lateral
function ResumoFicha({ c, abrir }) {
  if (!c) return <p className="muted small" style={{ margin: 0 }}>Nenhum personagem aberto. Escolha um em Personagens.</p>;
  const e = estadoDe(c);
  const barra = (v, max, cls, rot) => (
    <div className="sessao-rec">
      <span className="cap">{rot}</span>
      <div className={'pbar ' + cls}><i style={{ width: (max ? Math.max(0, Math.min(100, (v / max) * 100)) : 0) + '%' }} /></div>
      <b>{v}/{max || 0}</b>
    </div>
  );
  return (
    <div className="stack s">
      <div className="flex nowrap" style={{ gap: 12 }}>
        <Avatar c={c} size={52} />
        <div style={{ minWidth: 0 }}>
          <div className="disp ellipsis" style={{ fontSize: 21 }}>{nomeCompleto(c)}</div>
          <div className="muted small">{c.perfil} · {c.vocacao || '—'} · Nv {c.nivel}</div>
        </div>
      </div>
      {barra(e.pv, c.pv, 'pv', 'PV')}
      {barra(e.pd, c.pd, 'pd', 'PD')}
      <div className="flex" style={{ gap: 6 }}>
        {VIDA[e.vida] && <span className={'badge ' + VIDA[e.vida][1]}>{VIDA[e.vida][0]}</span>}
        {MENTE[e.mente] && <span className={'badge ' + MENTE[e.mente][1]}>{MENTE[e.mente][0]}</span>}
        {e.condicoes.map((id) => condicao(id) && <span key={id} className="badge cond">{condicao(id).nome}</span>)}
        {!VIDA[e.vida] && !MENTE[e.mente] && !e.condicoes.length && <span className="muted small">Sem condições</span>}
      </div>
      <div className="mesa-atr">{ATRS.map((a) => <span key={a}><span className="cap muted">{a}</span> d{c.atr[a]}</span>)}<span><span className="cap muted">Arm.</span> {c.armadura || 0}</span></div>
      {(c.habilidades || []).length > 0 && (
        <div><span className="cap muted small">Habilidades</span>
          <ul className="sessao-habs">{c.habilidades.map((h, i) => <li key={i} title={h.texto}>{h.nome}</li>)}</ul></div>
      )}
      <div className="sessao-acoes">
        <button type="button" className="btn solid" onClick={() => abrir('ficha')}>Rolar e agir</button>
        <button type="button" className="btn" onClick={() => abrir('inventario')}>Inventário</button>
        <button type="button" className="btn" onClick={() => abrir('anotacoes')}>Anotações</button>
      </div>
    </div>
  );
}

// Jogador: quem está no tabuleiro
function ListaMesa({ tab, sel, setSel, souDono, vivo }) {
  if (!tab.tokens.length) return <p className="muted small" style={{ margin: 0 }}>O mestre ainda não colocou ninguém no tabuleiro.</p>;
  return (
    <ul className="g-lista">
      {tab.tokens.map((t0) => {
        const t = t0.ref && vivo[t0.ref] ? { ...t0, ...vivo[t0.ref] } : t0;
        return (
          <li key={t.id}>
            <button type="button" className={sel === t.id ? 'on' : ''} onClick={() => setSel(t.id)}>
              <span className="g-bolinha" style={{ background: t.cor }} />
              <span className="ellipsis">{t.nome}{souDono(t) ? ' (você)' : ''}</span>
              <span className={'escudo-tipo ' + t.tipo}>{t.tipo === 'pj' ? 'PJ' : 'NPC'}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

// Mestre: o grupo com PV/PD ao vivo e ajustes rápidos
function Grupo({ fichas, local, alterar, eu, online = new Set() }) {
  if (local) return <p className="muted small" style={{ margin: 0 }}>Na mesa de teste não há jogadores conectados. Use a aba Tabuleiro.</p>;
  if (!fichas.length) return <p className="muted small" style={{ margin: 0 }}>Nenhum personagem na campanha ainda. Convide os jogadores (código no topo) e peça para colocarem o personagem nela.</p>;
  return (
    <ul className="sessao-grupo">
      {fichas.map((r) => {
        const c = r.dados, e = estadoDe(c);
        const perigo = VIDA[e.vida] || MENTE[e.mente];
        const linha = (rot, cls, v, max, menos, mais) => (
          <div className="mesa-rec">
            <span className="cap">{rot}</span>
            <button type="button" className="btn sm sq-sm" aria-label={'Tirar 1 ' + rot + ' de ' + c.nome} onClick={menos}>−</button>
            <div className={'pbar ' + cls}><i style={{ width: (max ? Math.max(0, Math.min(100, (v / max) * 100)) : 0) + '%' }} /></div>
            <button type="button" className="btn sm sq-sm" aria-label={'Dar 1 ' + rot + ' a ' + c.nome} onClick={mais}>+</button>
            <b className="pbar-v">{v}/{max || 0}</b>
          </div>
        );
        return (
          <li key={r.id} className={perigo ? 'perigo' : ''}>
            <div className="flex nowrap" style={{ gap: 10 }}>
              <Avatar c={c} size={38} />
              <div style={{ minWidth: 0, flex: 1 }}>
                <b className="ellipsis" style={{ display: 'block' }}>{nomeCompleto(c) || 'Sem nome'}</b>
                <span className="muted small"><i className={'sessao-dot' + (online.has(r.dono_id) ? ' on' : '')} title={online.has(r.dono_id) ? 'Online' : 'Offline'} />{r.dono_id === eu ? 'Seu personagem' : r.jogador}</span>
              </div>
            </div>
            {linha('PV', 'pv', e.pv, c.pv, () => alterar(r, (s) => { s.pv = Math.max(0, s.pv - 1); }), () => alterar(r, (s, p) => { s.pv = Math.min(p.pv, s.pv + 1); }))}
            {linha('PD', 'pd', e.pd, c.pd, () => alterar(r, (s) => { s.pd = Math.max(0, s.pd - 1); }), () => alterar(r, (s, p) => { s.pd = Math.min(p.pd, s.pd + 1); }))}
            {(perigo || e.condicoes.length > 0) && (
              <div className="flex" style={{ gap: 6 }}>
                {VIDA[e.vida] && <span className={'badge ' + VIDA[e.vida][1]}>{VIDA[e.vida][0]}</span>}
                {MENTE[e.mente] && <span className={'badge ' + MENTE[e.mente][1]}>{MENTE[e.mente][0]}</span>}
                {e.condicoes.map((id) => condicao(id) && <span key={id} className="badge cond">{condicao(id).nome}</span>)}
              </div>
            )}
          </li>
        );
      })}
    </ul>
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

// Se algo quebrar dentro da ficha, mostra um aviso em vez de derrubar a mesa inteira
class Protecao extends Component {
  constructor(p) { super(p); this.state = { erro: null }; }
  static getDerivedStateFromError(erro) { return { erro }; }
  componentDidUpdate(prev) { if (prev.chave !== this.props.chave && this.state.erro) this.setState({ erro: null }); }
  render() {
    if (!this.state.erro) return this.props.children;
    return <div className="panel"><p style={{ margin: 0 }}>Não foi possível abrir esta parte da ficha. Feche e tente de novo, ou abra pela aba Ficha.</p></div>;
  }
}

// Ícones da barra lateral (traço simples, 24x24)
const ICONES = {
  grupo: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
  tabuleiro: 'M3 3h18v18H3zM3 9h18M3 15h18M9 3v18M15 3v18',
  combate: 'M14.5 17.5L3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2',
  dados: 'M12 2l9 5v10l-9 5-9-5V7zM12 2v6l9-1M12 8L3 7M12 8l5 9H7zM12 22v-5',
  npcs: 'M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM3 22a9 9 0 0 1 18 0',
  docs: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h5',
  regras: 'M4 19.5A2.5 2.5 0 0 1 6.5 17H20V2H6.5A2.5 2.5 0 0 0 4 4.5zM4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5',
  notas: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z',
  ficha: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M9 13a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM6 18c.6-1.8 1.8-3 3-3s2.4 1.2 3 3',
  itens: 'M20 7H4v13h16zM16 7V4H8v3M4 12h16',
  rolagens: 'M3 5h18M3 12h18M3 19h12M18 17l3 3-3 3',
  mapas: 'M1 6v16l7-4 8 4 7-4V2l-7 4-8-4zM8 2v16M16 6v16',
  arquivos: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z'
};

// Jogador: o próprio personagem. Arraste o cartão para o tabuleiro e escolha as formas (imagens).
function MeuBoneco({ ativo, meuToken, formas, onMudar, nuvemOk, eu, entrando, pronto, onEntrar, onEscolher, onTirar, outros = [], usar, onSelecionar }) {
  const atual = meuToken && meuToken.imagem && formas.includes(meuToken.imagem) ? meuToken.imagem : ativo.imagemToken;
  const capa = atual && formas.includes(atual) ? atual : formas[0] || ativo.retrato;
  return (
    <section className="panel stack s">
      <span className="plate">Meu personagem no mapa</span>
      <div className={'npc-linha meu' + (pronto ? '' : ' ja')} draggable={pronto}
        onDragStart={(e) => { e.dataTransfer.setData(TIPO_MEU, ativo.id); e.dataTransfer.setData('text/plain', ativo.nome || ''); e.dataTransfer.effectAllowed = 'move'; }}
        title={meuToken ? 'Arraste para mover o seu boneco' : 'Arraste para o mapa'}>
        <span className="npc-capa">{capa ? <img src={capa} alt="" draggable={false} /> : <span className="g-bolinha" style={{ background: '#2f5d7c' }} />}</span>
        <button type="button" className="npc-txt" onClick={onSelecionar}>
          <b className="ellipsis">{ativo.nome || nomeCompleto(ativo) || 'Meu personagem'}</b>
          <span className="muted small">{meuToken ? 'No mapa · arraste para mover' : 'Fora do mapa · arraste até a casa'}</span>
        </button>
      </div>
      {meuToken
        ? <button type="button" className="btn danger" onClick={onTirar}>Tirar do mapa</button>
        : <div className="flex" style={{ gap: 8 }}><button type="button" className="btn solid" onClick={onEntrar} disabled={entrando || !pronto}>{entrando ? 'Colocando…' : pronto ? 'Colocar no mapa' : 'Sincronizando…'}</button><button type="button" className="btn" onClick={onEscolher} disabled={entrando || !pronto}>Escolher o lugar</button></div>}
      {outros.length > 0 && <label className="lbl">Jogar com outro personagem<select className="field" value={ativo.id} onChange={(e) => usar(e.target.value)}><option value={ativo.id}>{nomeCompleto(ativo)}</option>{outros.map((c) => <option key={c.id} value={c.id}>{nomeCompleto(c) || 'Sem nome'}</option>)}</select></label>}
      <Formas lista={formas} atual={atual} onMudar={onMudar} nuvemOk={nuvemOk} userId={eu} />
    </section>
  );
}

// Mestre: pedidos dos jogadores
function Pedidos({ perm, sessao, mestre, soPermitidos }) {
  const dialog = useDialog();
  const responder = async (id, e) => { try { await perm.responder(id, e); } catch (x) { dialog.avisar({ titulo: 'Não foi possível', mensagem: x.message }); } };
  if (!sessao.id) return <section className="panel"><p className="muted small" style={{ margin: 0 }}>{mestre ? 'Inicie uma sessão para receber pedidos.' : 'Nenhuma sessão aberta.'}</p></section>;
  const pend = perm.paraMim.filter((p) => p.estado === 'pendente'), ok = perm.paraMim.filter((p) => p.estado === 'aceito');
  const texto = (p) => (p.tipo === 'boneco' ? 'Mover ' + (p.alvo || 'um boneco') : TIPOS_PEDIDO[p.tipo]);
  const retirarTodos = async () => { for (const p of ok) await responder(p.id, 'negado'); };
  const permitidos = ok.length > 0 && <section className="panel stack s"><span className="plate">{mestre ? 'Permitidos nesta sessão' : 'Podem mexer no seu personagem'}</span>
    {!mestre && <span className="muted small">Você deu essas permissões. Retire quando quiser: a pessoa para de mexer na hora.</span>}
    {ok.map((p) => <div key={p.id} className="tt-pedido"><span><b>{p.nome}</b><span className="muted small">{texto(p)}</span></span><button type="button" className="btn sm danger" onClick={() => responder(p.id, 'negado')}>Retirar</button></div>)}
    {ok.length > 1 && <button type="button" className="btn sm" onClick={retirarTodos}>Retirar de todos</button>}
  </section>;
  if (soPermitidos) return permitidos || null;
  return <>
    {!mestre && permitidos}
    <section className="panel stack s"><span className="plate">Esperando resposta</span>
      <span className="muted small">{mestre ? 'Pedidos para mover NPCs e marcar o mapa. Mover o personagem de um jogador, só ele pode permitir.' : 'Outros jogadores só movem o seu personagem se você permitir. Dá para retirar quando quiser.'}</span>
      {!pend.length && <span className="muted small">Nenhum pedido.</span>}
      {pend.map((p) => <div key={p.id} className="tt-pedido"><span><b>{p.nome}</b><span className="muted small">{texto(p)}</span></span><button type="button" className="btn sm solid" onClick={() => responder(p.id, 'aceito')}>Permitir</button><button type="button" className="btn sm" onClick={() => responder(p.id, 'negado')}>Negar</button></div>)}
    </section>
    {mestre && permitidos}
  </>;
}

// Jogador: pede permissão para o que vai além do próprio personagem
function PedirPermissao({ perm, pedir, tokens, legado }) {
  if (legado) return <section className="panel"><p className="muted small" style={{ margin: 0 }}>O mestre ainda não ativou os pedidos nesta mesa.</p></section>;
  const linha = (tipo, tok) => {
    const id = tok && tok.id, ok = tok && tok.tipo === 'pj' ? perm.podePersonagem(id) : perm.pode(tipo, id), pend = perm.pendente(tipo, id);
    return <div key={tipo + (id || '')} className="tt-pedido"><span><b>{tok ? 'Mover ' + tok.nome : TIPOS_PEDIDO[tipo]}</b><span className="muted small">{tok && tok.tipo === 'pj' ? 'Quem decide é o jogador' : 'Quem decide é o mestre'}</span></span><button type="button" className="btn sm" disabled={ok || pend} onClick={() => pedir(tipo, tok)}>{ok ? 'Permitido' : pend ? 'Aguardando…' : 'Pedir'}</button></div>;
  };
  return <section className="panel stack s"><span className="muted small">Você pode andar pelo mapa e mudar a aparência e a lanterna do seu personagem. Para mover o personagem de outra pessoa, peça a ela; para mover um NPC, peça ao mestre. A permissão vale até ser retirada ou a sessão mudar.</span>{linha('ping')}{tokens.map((t) => linha('boneco', t))}</section>;
}

// NPCs da aba NPCs → item no formato da biblioteca (para pôr no tabuleiro com porItens)
const corAtitude = (a) => (a === 'aliado' ? '#3f6b51' : a === 'hostil' ? '#8a3b2e' : '#5a5a5a');
const formasNpc = (n) => imagensDe({ imagem: n.imagem, imagens: n.imagens });
const formasFicha = (c) => imagensDe({ imagem: c.imagemToken, imagens: c.imagensToken });
const itemDeNpc = (n) => {
  const l = formasNpc(n);
  return { id: n.id, npc: n.id, nome: n.nome || 'NPC', tipo: 'npc', cor: corAtitude(n.atitude), altura: 1, pele: Math.floor(Math.random() * 5), pvMax: +n.pv || 0, imagens: l, imagem: n.imagem || l[0] || null };
};
const itemDeFicha = (c, ref) => {
  const l = formasFicha(c);
  return { id: c.id, ref, nome: c.nome || nomeCompleto(c) || 'NPC', tipo: 'npc', cor: '#8a3b2e', altura: 1, pele: Math.floor(Math.random() * 5), pvMax: +c.pv || 0, imagens: l, imagem: c.imagemToken || l[0] || null };
};
// acha o NPC de um arrasto da aba NPCs
const itemDoArrasto = (dado, admin, fichasNpc, refDe) => {
  try {
    const { fonte, id } = JSON.parse(dado);
    if (fonte === 'npc') { const n = admin.npcs.find((x) => x.id === id); return n ? itemDeNpc(n) : null; }
    const c = fichasNpc.find((x) => x.id === id); return c ? itemDeFicha(c, refDe(c)) : null;
  } catch { return null; }
};

// NPCs da campanha: arraste para o tabuleiro (ou "Pôr no tabuleiro"); cada um pode ter várias formas
function NpcsRapido({ a, tab, editar, salvarAdmin, fichasNpc = [], refDe, nuvemOk, eu, setDb, porItens }) {
  const [aberto, setAberto] = useState(null);
  // muda as formas de um NPC e dos bonecos dele que já estão no tabuleiro
  const nosBonecos = (bate, lista, atual) => {
    if (!tab.tokens.some(bate)) return;
    editar((t) => { t.tokens.forEach((k) => { if (bate(k)) { k.imagens = lista; k.imagem = atual || lista[0] || null; if (k.imagem) k.modelo = null; } }); });
  };
  const formasDaFicha = (c, lista, atual) => {
    setDb((d) => ({ ...d, lista: d.lista.map((x) => (x.id === c.id ? { ...x, imagensToken: lista, imagemToken: atual || lista[0] || null } : x)) }));
    const ref = refDe(c); nosBonecos((k) => k.ref === ref || k.ref === c.id, lista, atual);
  };
  const formasDoNpc = (n, lista, atual) => {
    salvarAdmin((x) => { const k = x.npcs.find((y) => y.id === n.id); if (k) { k.imagens = lista; k.imagem = atual || lista[0] || null; } });
    nosBonecos((k) => k.npc === n.id, lista, atual);
  };
  if (!a.npcs.length && !fichasNpc.length) return <section className="panel"><p className="muted small" style={{ margin: 0 }}>Nenhum NPC. Crie em Campanha → NPCs ou em Personagens (fichas de NPC).</p></section>;

  const linha = ({ chave, fonte, id, nome, sub, pv, cor, formas, atual, ja, item, detalhes, mudar }) => {
    const capa = atual && formas.includes(atual) ? atual : formas[0];
    return (
      <li key={chave} className="npc-li">
        <div className={'npc-linha' + (ja ? ' ja' : '')} draggable={!ja}
          onDragStart={(e) => { e.dataTransfer.setData(TIPO_NPC, JSON.stringify({ fonte, id })); e.dataTransfer.setData('text/plain', nome); e.dataTransfer.effectAllowed = 'copy'; }}
          title={ja ? 'Já está no tabuleiro' : 'Arraste para o tabuleiro'}>
          <span className="npc-capa">{capa ? <img src={capa} alt="" draggable={false} /> : <span className="g-bolinha" style={{ background: cor }} />}</span>
          <button type="button" className="npc-txt" onClick={() => setAberto(aberto === chave ? null : chave)} aria-expanded={aberto === chave}>
            <b className="ellipsis">{nome}</b>
            {sub && <span className="muted small ellipsis">{sub}</span>}
          </button>
          {formas.length > 1 && <span className="arq-cont npc-n" title={formas.length + ' formas'}>×{formas.length}</span>}
          {pv && <span className="escudo-npc-pv">{pv}</span>}
          <button type="button" className="btn sm solid" disabled={ja} onClick={() => porItens([item()])} title="Pôr no tabuleiro (ou arraste)">{ja ? 'Na mesa' : 'Pôr'}</button>
        </div>
        {aberto === chave && (
          <div className="escudo-npc-det stack s">
            {detalhes}
            <Formas lista={formas} atual={atual} onMudar={mudar} nuvemOk={nuvemOk} userId={eu} />
          </div>
        )}
      </li>
    );
  };

  return (
    <section className="panel stack s">
      <span className="muted small">Arraste um NPC para uma casa do tabuleiro. Clique no nome para ver as formas (imagens).</span>
      {fichasNpc.length > 0 && <>
        <span className="plate">Fichas de NPC</span>
        <ul className="escudo-npcs">
          {fichasNpc.map((c) => linha({
            chave: 'f:' + c.id, fonte: 'ficha', id: c.id, nome: c.nome || nomeCompleto(c) || 'Sem nome', cor: '#8a3b2e',
            pv: +c.pv > 0 ? `${estadoDe(c).pv}/${c.pv} PV` : null, formas: formasFicha(c), atual: c.imagemToken,
            ja: tab.tokens.some((k) => k.ref === refDe(c)), item: () => itemDeFicha(c, refDe(c)), mudar: (l, u) => formasDaFicha(c, l, u)
          }))}
        </ul>
      </>}
      {a.npcs.length > 0 && <span className="plate">NPCs da campanha</span>}
      <ul className="escudo-npcs">
        {a.npcs.map((n) => linha({
          chave: 'n:' + n.id, fonte: 'npc', id: n.id, nome: n.nome || 'Sem nome', sub: n.papel, cor: corAtitude(n.atitude),
          pv: n.pv ? n.pv + ' PV' : null, formas: formasNpc(n), atual: n.imagem, ja: false, item: () => itemDeNpc(n), mudar: (l, u) => formasDoNpc(n, l, u),
          detalhes: <>
            {n.combate && <p style={{ margin: 0 }}><span className="cap muted small">Combate</span><br />{n.combate}</p>}
            {n.notas && <p className="muted" style={{ margin: 0 }}>{n.notas}</p>}
          </>
        }))}
      </ul>
      {tab.tokens.length > 0 && <span className="muted small">{tab.tokens.filter((t) => t.tipo === 'npc').length} NPC(s) no tabuleiro agora.</span>}
    </section>
  );
}

// Documentos para mostrar aos jogadores em tela cheia
function DocsRapido({ a, mostrar, paraTodos }) {
  if (!a.docs.length) return <section className="panel"><p className="muted small" style={{ margin: 0 }}>Nenhum documento. Crie no Escudo → Documentos.</p></section>;
  return (
    <section className="panel stack s">
      <span className="plate">Documentos</span>
      <ul className="escudo-docs">
        {a.docs.map((d) => (
          <li key={d.id}>
            <span className="escudo-doc-txt"><b className="ellipsis">{d.titulo || 'Sem título'}</b><span className="cap muted small">{d.tipo}</span></span>
            <button type="button" className="btn sm solid" onClick={() => mostrar(d)} title={paraTodos ? 'Abre na tela de todos os jogadores' : 'Mostrar em tela cheia'}>{paraTodos ? 'Mostrar a todos' : 'Mostrar'}</button>
          </li>
        ))}
      </ul>
      <a className="btn sm" href="#escudo" style={{ alignSelf: 'flex-start' }}>Criar e editar no Escudo</a>
    </section>
  );
}

// Mestre: mapas (cenas) da campanha — trocar de lugar com um clique, sem perder nada
const Icone = ({ d }) => <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
// aviso enquanto modelos e texturas chegam
function Carregando() {
  const { active, progress } = useProgress();
  const [pronta, setPronta] = useState(false);
  useEffect(() => { const f = (e) => setPronta(e.detail); window.addEventListener('rpg:cena', f); return () => window.removeEventListener('rpg:cena', f); }, []);
  const ocupado = active || !pronta;
  return (
    <>
      <div className={'tt-cortina' + (pronta ? ' fim' : '')} aria-hidden="true" />
      <div className={'tt-carga' + (ocupado ? '' : ' fim') + (pronta ? '' : ' meio')} role="status" aria-hidden={!ocupado}><span>{active ? 'Carregando cenário' : 'Preparando a luz'}</span><i className={active ? '' : 'indo'}><b style={{ width: (active ? Math.round(progress) : 100) + '%' }} /></i></div>
    </>
  );
}

function MapasPainel({ tab, editar }) {
  const dialog = useDialog();
  const [nome, setNome] = useState('');
  const [editando, setEditando] = useState(null); // { id, nome }
  const cenas = garantirCenas(JSON.parse(JSON.stringify(tab))).cenas;
  const ativa = tab.cenaAtiva || cenas[0].id;
  const criar = (duplicar) => { const n = nome.trim(); editar((t) => { novaCena(t, n, duplicar); }); setNome(''); };
  const apagar = async (c) => {
    if (!(await dialog.confirmar({ titulo: 'Apagar mapa', perigo: true, ok: 'Apagar', mensagem: `"${c.nome}" e os NPCs dele serão removidos. Os personagens dos jogadores não são afetados.` }))) return;
    editar((t) => { apagarCena(t, c.id); });
  };
  return (
    <section className="panel stack s">
      <span className="plate">Mapas da campanha</span>
      <span className="muted small">Troque de lugar quando o grupo se mover. Os personagens dos jogadores vão junto; cenário, luz, tochas e NPCs ficam guardados em cada mapa.</span>
      <ul className="mapas-lista">
        {cenas.map((c) => {
          const emUso = c.id === ativa;
          const npcs = emUso ? tab.tokens.filter((t) => t.tipo !== 'pj').length : (c.npcs || []).length;
          const mapa = emUso ? tab.mapa : c.mapa;
          const amb = AMBIENTES[(emUso ? tab.ambiente : c.ambiente) || 'dia'] || AMBIENTES.dia;
          return (
            <li key={c.id} className={emUso ? 'on' : ''}>
              <div className="mapas-miniatura" style={mapa ? { backgroundImage: `url("${mapa}")` } : { background: `linear-gradient(135deg, ${amb.fundo}, #3b3a34)` }}>
                {(emUso ? tab.mapa3d : c.mapa3d) && <span className="mapas-3d">3D</span>}
              </div>
              <div className="mapas-info">
                {editando && editando.id === c.id ? (
                  <form onSubmit={(e) => { e.preventDefault(); const v = editando.nome.trim(); if (v) editar((t) => { renomearCena(t, c.id, v); }); setEditando(null); }} className="flex nowrap" style={{ gap: 6 }}>
                    <input className="field slim" autoFocus value={editando.nome} onChange={(e) => setEditando({ ...editando, nome: e.target.value })} aria-label="Nome do mapa" />
                    <button type="submit" className="btn sm">Ok</button>
                  </form>
                ) : <b className="ellipsis">{c.nome}</b>}
                <span className="muted small">{(emUso ? tab.cols : c.cols) || 20}×{(emUso ? tab.rows : c.rows) || 14} · {amb.nome} · {npcs} NPC{npcs === 1 ? '' : 's'}</span>
                <div className="flex" style={{ gap: 6 }}>
                  {emUso ? <span className="mapas-uso">Em uso</span> : <button type="button" className="btn sm solid" onClick={() => editar((t) => { trocarCena(t, c.id); })}>Ir para este mapa</button>}
                  <button type="button" className="btn sm" onClick={() => setEditando({ id: c.id, nome: c.nome })}>Renomear</button>
                  {!emUso && <button type="button" className="btn sm danger" onClick={() => apagar(c)} aria-label={'Apagar ' + c.nome}>Apagar</button>}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      <div className="mapas-modelos">
        <span className="cap small">Missões prontas</span>
        {Object.entries(MISSOES).map(([k, m]) => (
          <button key={k} type="button" className="mapas-modelo" onClick={async () => {
            if (!(await dialog.confirmar({ titulo: m.nome, ok: 'Criar os mapas', mensagem: `Cria ${m.cenas.length} mapas, um para cada cena (${m.cenas.map((c) => c[1]).join(', ')}). Os mapas que você já tem continuam aqui.` }))) return;
            editar((t) => { let primeiro = null; m.cenas.forEach(([mapa, nomeCena]) => { novaCena(t, nomeCena); aplicarPreset(t, mapa); if (!primeiro) primeiro = t.cenaAtiva; }); trocarCena(t, primeiro); });
          }}>
            <span className={'ms-arte mini ' + m.cenas[1][0]} aria-hidden="true" />
            <span><b>{m.nome}</b><span className="muted small">{m.cenas.length} mapas, um para cada cena · Ordem Paranormal II</span></span>
          </button>
        ))}
        <span className="cap small">Modelos prontos</span>
        {Object.entries(MAPAS).filter(([, pr]) => pr.editavel).map(([k, pr]) => (
          <button key={k} type="button" className="mapas-modelo" onClick={() => editar((t) => { novaCena(t, nome.trim() || pr.nome); aplicarPreset(t, k);
          })}>
            <span className={'ms-arte mini ' + k} aria-hidden="true" />
            <span><b>{pr.nome}</b><span className="muted small">{pr.desc} · {pr.cols}×{pr.rows}</span></span>
          </button>
        ))}
      </div>
      <div className="mapas-novo">
        <input className="field" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nome do novo mapa (ex.: Floresta)" aria-label="Nome do novo mapa" />
        <div className="flex">
          <button type="button" className="btn solid" onClick={() => criar(false)}>Novo mapa vazio</button>
          <button type="button" className="btn" onClick={() => criar(true)}>Duplicar o atual</button>
        </div>
      </div>
    </section>
  );
}

// Registro de rolagens da mesa (todos veem)
function Rolagens({ lista }) {
  if (!lista.length) return <section className="panel"><p className="muted small" style={{ margin: 0 }}>Nenhuma rolagem ainda. Quando alguém rolar na ficha ou nos dados, aparece aqui para todos.</p></section>;
  return (
    <section className="panel stack s">
      <span className="plate">Rolagens da mesa</span>
      <ul className="sessao-rolagens">
        {lista.map((r) => (
          <li key={r.id}>
            <div className="flex nowrap" style={{ justifyContent: 'space-between', gap: 8 }}>
              <span className="ellipsis"><b>{r.quem || r.de}</b> <span className="muted small">· {r.nome}</span></span>
              <b className={'disp sessao-rol-total' + (r.veredito ? (/Falha/.test(r.veredito) ? ' ruim' : ' bom') : '')}>{r.total}</b>
            </div>
            <span className="muted small">
              {(r.dados || []).map((d, i) => <span key={i} className={d.fora || d.anulado ? 'sessao-dado-fora' : ''}>{i ? ' · ' : ''}{d.lados ? 'd' + d.lados + ':' : ''}{d.valor}</span>)}
              {r.veredito ? ' — ' + r.veredito : ''}{r.dt ? ' (DT ' + r.dt + ')' : ''}{r.dano != null ? ' · dano ' + r.dano : ''}
              {' · '}{new Date(r.em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

// Quem está na mesa agora (canto inferior direito). A lista muda sozinha quando alguém entra ou sai.
// guia curto: abre sozinho na primeira vez do jogador e fica em Configurações
function Guia({ euMestre, fechar, tecla }) {
  const linhas = [
    ['Andar', 'Clique no seu personagem e depois na casa. Ou ligue o botão do bonequinho: a câmera segue e só o WASD anda.'],
    ['Olhar em volta', 'Arraste para girar, use a roda do mouse para aproximar e WASD para passear pelo mapa.'],
    ['Mostrar algo', 'Aperte ' + tecla + ' e clique no objeto: uma seta aparece para todos. Seu personagem não sai do lugar.'],
    ['Ficha e dados', euMestre ? 'As fichas do grupo ficam em Jogadores.' : 'Ficam em Personagem, no alto da tela.'],
    ['Só o cenário', 'H esconde os botões. C liga o modo cinema, com bordas. Esc volta.']
  ];
  const teclas = [[tecla, 'Apontar'], ['H', 'Esconder botões'], ['C', 'Cinema'], ['N', 'Nomes e vida'], ['G', 'Casas'], ['R', 'Girar o boneco'], ['V', 'Trocar a forma'], ['L', 'Lanterna'], ['Q E', 'Girar a câmera'], ['Esc', 'Soltar tudo']];
  return <Modal titulo="Como jogar" largura={560} onClose={fechar} acoes={<button type="button" className="btn solid" onClick={fechar}>Entendi</button>}><div className="guia"><dl>{linhas.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl><div className="guia-teclas">{teclas.map(([k, n]) => <span key={k}><kbd>{k}</kbd>{n}</span>)}</div></div></Modal>;
}
function NaMesa({ online, local, eu, nomeEu, corMao = () => null, pintar }) {
  const lista = local ? [{ id: 'eu', nome: nomeEu || 'Você', papel: '' }] : [...online].sort((a, b) => (a.papel === 'mestre' ? -1 : b.papel === 'mestre' ? 1 : (a.nome || '').localeCompare(b.nome || '', 'pt-BR')));
  if (!lista.length) return null;
  return (
    <aside className="tt-online" aria-label="Na mesa agora">
      <span className="cap">Na mesa · {lista.length}</span>
      <ul>{lista.map((o) => <li key={o.id}>{pintar ? <label className="tt-cor-mao" title={'Cor da seta de ' + (o.nome || 'Jogador')} style={{ background: corMao(o.id) }}><input type="color" className="sr" value={corMao(o.id)} onChange={(e) => pintar(o.id, e.target.value)} /></label> : <i className="tt-cor-mao" style={{ background: local ? undefined : corMao(o.id) }} />}<span>{o.nome || 'Jogador'}{o.id === eu ? ' (você)' : ''}</span>{o.papel === 'mestre' ? <em>Mestre</em> : o.espera ? <em>Esperando</em> : null}</li>)}</ul>
    </aside>
  );
}

// Configurações da mesa: valem só para quem está neste aparelho (não mudam a mesa dos outros)
function ConfigMesa({ fechar, prefs, euMestre, verNomes, alternarNomes, verCasas, alternarCasas, ajuda }) {
  const [leve, setLeveP] = useState(preferenciaLeve);
  const barra = (rot, k, min, max, pct = true) => (
    <label className="lbl">{rot} · {pct ? Math.round(prefs[k] * 100) + '%' : prefs[k]}
      <input type="range" min={min} max={max} step="0.05" value={prefs[k]} onChange={(e) => mudarPrefs({ [k]: +e.target.value })} />
    </label>
  );
  const chave = (rot, k, desc) => (
    <label className="cfg-chave"><input type="checkbox" checked={!!prefs[k]} onChange={(e) => mudarPrefs({ [k]: e.target.checked })} /><span><b>{rot}</b>{desc && <span className="muted small">{desc}</span>}</span></label>
  );
  return (
    <Modal titulo="Configurações da mesa" onClose={fechar} largura={560} acoes={<><button type="button" className="btn" onClick={restaurarPrefs}>Restaurar padrão</button><button type="button" className="btn solid" onClick={fechar}>Pronto</button></>}>
      <div className="stack s cfg-mesa">
        <p className="muted small">Valem só para você, neste aparelho. Não mudam nada na tela dos outros.</p>
        <div className="flex" style={{ gap: 8 }}><button type="button" className="btn" onClick={() => { window.dispatchEvent(new Event('rpg:centro')); fechar(); }}>Centralizar a câmera</button><button type="button" className="btn" onClick={ajuda}>Como jogar e atalhos</button></div>
        <label className="lbl">Tecla de apontar<input className="field slim" style={{ width: 74, textAlign: 'center', textTransform: 'uppercase' }} maxLength={1} value={prefs.teclaApontar} onFocus={(e) => e.target.select()} onChange={(e) => { const k = e.target.value.toLowerCase(); if (teclaValida(k)) mudarPrefs({ teclaApontar: k }); }} /><span className="muted small">Qualquer letra que a mesa ainda não use.</span></label>
        <span className="plate">Mouse e câmera</span>
        {barra('Sensibilidade ao girar', 'girar', 0.2, 3)}
        {barra('Velocidade do zoom', 'zoom', 0.2, 3)}
        {barra('Velocidade ao deslizar o mapa', 'arrastar', 0.2, 3)}
        {barra('Velocidade do WASD', 'velCam', 0.3, 3)}
        {barra('Suavidade da câmera', 'suave', 0.3, 3)}
        <span className="plate">Som</span>
        {barra('Volume geral', 'volGeral', 0, 1)}
        {barra('Efeitos (dados e horror)', 'volEfeitos', 0, 1)}
        {barra('Som ambiente', 'volAmbiente', 0, 1)}
        <span className="plate">Tela</span>
        <label className="cfg-chave"><input type="checkbox" checked={verNomes} onChange={alternarNomes} /><span><b>Nomes e vida em cima dos bonecos</b><span className="muted small">Tecla N</span></span></label>
        <label className="cfg-chave"><input type="checkbox" checked={verCasas} onChange={alternarCasas} /><span><b>Casas ao andar</b><span className="muted small">Mostra até onde o boneco alcança. Tecla G</span></span></label>
        {chave('Lista de quem está na mesa', 'jogadores', 'Canto inferior direito')}
        {!euMestre && chave('Acompanhar a câmera do mestre', 'seguirMestre', 'No modo cinema, sua câmera segue os planos que o mestre mostra')}
        <div className="lbl">Qualidade dos gráficos
          <div className="seg" role="radiogroup" aria-label="Qualidade dos gráficos">
            {[['auto', 'Automático'], ['sim', 'Leve'], ['nao', 'Completo']].map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={leve === k} className={leve === k ? 'on' : ''} onClick={() => { definirLeve(k); setLeveP(k); }}>{l}</button>)}
          </div>
          <span className="muted small">A troca vale ao abrir a mesa de novo.</span>
        </div>
        {euMestre && <><span className="plate">Modo cinema</span><p className="muted small">Tecla C liga e desliga (H só esconde os botões, sem bordas). No cinema, os jogadores acompanham a sua câmera e o movimento fica mais lento e macio; ao sair, volta o que está acima. Dois cliques num boneco fazem um plano próximo do rosto. Mexa o mouse para ver os botões de revelar criaturas, mudar o cenário e o clima. Shift+1 a 9 grava um plano; 1 a 9 faz a câmera voar até ele.</p></>}
      </div>
    </Modal>
  );
}
