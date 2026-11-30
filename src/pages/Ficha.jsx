import { useCallback, useState } from 'react';
import { ATRS, PERICIAS_BASE, CONTADOR, DADOS } from '../data.js';
import { estadoDe, lerImagem, rnd, novaMarca } from '../store.js';
import {
  REGRAS, FASES, MANOBRAS, CONDICOES, BENEFICIO_REL, rolarTeste, baseDaPericia, infoArma,
  lesaoD20, traumaD20, pavorMais, pavorMenos, ajustePassos, condicao
} from '../regras.js';
import { prepararImagemToken } from '../grid/uploads.js';
import { Die, Stepper, SemPersonagem, Avatar } from '../ui.jsx';
import DiceOverlay from '../components/DiceOverlay.jsx';
import TestModal from '../components/TestModal.jsx';
import { Modal, useDialog } from '../components/Modal.jsx';
import Evolucao from '../components/Evolucao.jsx';
import Marcas from '../components/Marcas.jsx';
import Habilidades from '../components/Habilidades.jsx';

const range = (n) => Array.from({ length: n }, (_, i) => i + 1);
const VIDA = {
  teste_lesao: ['0 PV — Teste de Lesão', 'danger'], moribundo: ['Moribundo', 'danger'], inconsciente: ['Inconsciente', 'warn'],
  morte_lenta: ['Morte lenta', 'danger'], morto: ['Morto', 'dead']
};

function Recurso({ k, nome, max, atual, mudar }) {
  return (
    <div>
      <div className="flex nowrap" style={{ marginBottom: 8 }}>
        <span className="cap" style={{ fontSize: 16 }}>{nome}</span>
        <span key={atual} className="bump" style={{ fontSize: 24, fontWeight: 700 }}>{atual}</span><span className="muted">/ {max}</span>
        <span className="ml"><Stepper label={nome} onMinus={() => mudar((p, s) => { s[k] = Math.max(0, s[k] - 1); })} onPlus={() => mudar((p, s) => { s[k] = Math.min(p[k], s[k] + 1); })} /></span>
      </div>
      <div className="bar" aria-hidden="true"><span className={'bar-fill ' + k} style={{ width: (max ? (atual / max) * 100 : 0) + '%' }} /></div>
      <div className="pips">
        {range(max).map((i) => <button key={i} type="button" aria-label={`${nome} ${i}`} className={`pip ${k}${i <= atual ? ' on' : ''}`}
          onClick={() => mudar((p, s) => { s[k] = s[k] === i ? i - 1 : i; })} />)}
      </div>
    </div>
  );
}

// Token do personagem na mesa: prévia + trocar imagem (vai junto para o boneco)
function TokenFicha({ c, setDb, nuvem }) {
  const [ocupado, setOcupado] = useState(false), [erro, setErro] = useState('');
  const trocar = async (arq) => {
    if (!arq) return; setOcupado(true); setErro('');
    try {
      const url = await prepararImagemToken(arq, !!(nuvem && nuvem.user), nuvem && nuvem.user && nuvem.user.id);
      setDb((d) => ({ ...d, lista: d.lista.map((x) => (x.id === c.id ? { ...x, imagemToken: url, imagensToken: [url, ...(x.imagensToken || []).filter((u) => u !== url)] } : x)) }));
    } catch (e) { setErro(e.message || 'Não deu para usar essa imagem.'); }
    setOcupado(false);
  };
  const tirar = () => setDb((d) => ({ ...d, lista: d.lista.map((x) => (x.id === c.id ? { ...x, imagemToken: null, imagensToken: (x.imagensToken || []).filter((u) => u !== c.imagemToken) } : x)) }));
  return (
    <div className="ficha-token">
      <div className="ficha-token-prev" aria-label="Prévia do token na mesa">{c.imagemToken ? <img src={c.imagemToken} alt="" /> : <span className="muted small">Boneco padrão</span>}</div>
      <span className="cap muted small">Token na mesa</span>
      <label className="btn sm">{ocupado ? 'Enviando…' : c.imagemToken ? 'Trocar imagem' : 'Escolher imagem'}
        <input type="file" accept="image/png,image/webp,image/jpeg" className="sr" disabled={ocupado} onChange={(e) => { const f = e.target.files[0]; e.target.value = ''; trocar(f); }} />
      </label>
      {c.imagemToken && <button type="button" className="btn sm" onClick={tirar}>Usar boneco padrão</button>}
      {erro && <span className="small" role="alert" style={{ color: 'var(--danger, #d66)' }}>{erro}</span>}
    </div>
  );
}

export default function Ficha({ ativo: c, mudar, salvar, setDb, nuvem }) {
  const dialog = useDialog();
  const [roll, setRoll] = useState(null);
  const [prep, setPrep] = useState(null);
  const [historico, setHistorico] = useState([]);
  const [rapida, setRapida] = useState(false);
  const [evoluir, setEvoluir] = useState(false);
  const [dano, setDano] = useState({ valor: '', alvo: 'pv', naoLetal: false, armadura: false });
  const [hit, setHit] = useState(0);
  const [relModal, setRelModal] = useState(null);
  const [ajuda, setAjuda] = useState(false);
  const fechar = useCallback(() => setRoll(null), []);
  if (!c) return <SemPersonagem salvar={salvar} />;

  const e = estadoDe(c), cont = CONTADOR[c.perfil], combate = e.combate;
  const armRest = Math.max(0, (c.armadura || 0) - (e.armUsada || 0));
  const fora = ['morto', 'morte_lenta'].includes(e.vida) || e.mente === 'colapso';

  const mostrar = (r) => {
    setRoll(r); setHistorico((h) => [r, ...h].slice(0, 12));
    // avisa a Mesa (se aberta) para mostrar a rolagem a todos
    try {
      window.dispatchEvent(new CustomEvent('rpg:rolagem', { detail: {
        quem: c.nome || 'Personagem', nome: r.nome, total: r.total, dt: r.dt || null,
        dados: (r.dados || []).map((d) => ({ lados: d.lados, valor: d.valor, fora: !!d.fora, anulado: !!d.anulado })),
        veredito: r.falhaCritica ? 'Falha crítica' : r.sucessoCritico ? 'Sucesso crítico' : r.sucesso === true ? 'Sucesso' : r.sucesso === false ? 'Falha' : null,
        dano: r.dano ?? null
      } }));
    } catch { /* ok */ }
  };

  // ---- Executa um teste já preparado (toda a aleatoriedade acontece aqui fora do estado) ----
  const executar = (cfg, op) => {
    let pavor = e.pavor, pd = 0;
    if (op.pavorModo === '1pd') { pavor = pavorMenos(pavor); pd = 1; }
    if (op.pavorModo === '5pd') pd = 5;
    const r = rolarTeste({ nome: cfg.titulo, base: cfg.base, extras: op.extras, passos: op.passos, dt: op.dt, pavor, pavorBonus: op.pavorModo === '5pd', modDano: cfg.modDano ?? null });
    let perdePV = 0, perdePD = 0;
    if (r.consequencia?.v === 5) { perdePV = rnd(4); r.consequencia.texto += ` (−${perdePV} PV)`; }
    if (r.consequencia?.v === 6) { perdePD = rnd(4); r.consequencia.texto += ` (−${perdePD} PD)`; }
    const depois = cfg.depois ? cfg.depois(r) : null;
    const consumir = (cfg.ajuste?.fontes || []).filter((f) => f.proximo).map((f) => f.id);
    if (cfg.ajuste?.fontes.length) r.ajustes = cfg.ajuste.fontes;
    mostrar(r);
    mudar((p, s) => {
      s.pd = Math.max(0, s.pd - pd - perdePD);
      s.pv = Math.max(0, s.pv - perdePV);
      if (op.pavorModo === '1pd') s.pavor = pavor;
      if (r.pavorAcabou) s.pavor = 0;
      if (op.usouRel) s.bonusRel = null;
      if (op.usouMira) s.mira = false;
      if (cfg.fase != null && s.combate && s.combate.agiu == null) s.combate.agiu = cfg.fase;
      if (consumir.length) s.condicoes = s.condicoes.filter((id) => !consumir.includes(id));
      if (depois) depois(s, p);
    });
  };
  const testar = (cfg0) => {
    const cfg = { ...cfg0, ajuste: ajustePassos({ condicoes: e.condicoes, marcas: c.marcas, attr: cfg0.base[0]?.papel, ataque: cfg0.modDano != null }) };
    if (rapida && cfg.dtFixo == null) executar(cfg, { dt: cfg.dt ?? REGRAS.dtPadrao, passos: cfg.ajuste.passos, extras: cfg.extrasFixos || [], pavorModo: 'normal' });
    else setPrep(cfg);
  };
  const testePericia = (n, extra = {}) => testar({ titulo: n + (c.esp?.[n] ? ` (${c.esp[n]})` : ''), base: baseDaPericia(c, n), ...extra });

  // ---- Ferimentos e medo ----
  const aplicarLesao = (r, v0) => {
    const v = v0 + REGRAS.bonusPatamar;
    const res = lesaoD20(v);
    r.tabela = { titulo: 'Tabela de lesões (d20)', v, texto: res.texto, ruim: res.tipo !== 'recupera' };
    if (res.tipo === 'sequela' || res.tipo === 'contusao') r.resultado = 'Registrada em Lesões e traumas. Defina o efeito com o mestre.';
    const marca = res.tipo === 'sequela' ? novaMarca({ tipo: 'lesao', nome: 'Sequela permanente', efeito: 'Definir com o mestre' })
      : res.tipo === 'contusao' ? novaMarca({ tipo: 'lesao', nome: 'Contusão', efeito: 'Definir com o mestre' }) : null;
    return (s, p) => {
      if (res.tipo === 'morte') s.vida = 'morto';
      else if (res.tipo === 'morteLenta') s.vida = 'morte_lenta';
      else if (marca) { p.marcas.push(marca); s.vida = 'inconsciente'; }
      else s.pv = 1;
    };
  };
  const rolarD20Lesao = () => (e.naoLetal ? Math.max(rnd(20), rnd(20)) : rnd(20));
  const testeLesao = (morte) => testar({
    titulo: morte ? 'Teste de morte' : 'Teste de Lesão',
    base: baseDaPericia(c, 'Vigor'),
    dtFixo: REGRAS.dtPadrao + REGRAS.aumentoPorTeste * e.testesLesao,
    extrasFixos: e.naoLetal ? [{ lados: 6, papel: 'Não letal' }] : [],
    info: morte
      ? 'Moribundo: teste no fim de cada rodada. Sucesso: continua moribundo. Falha: tabela de lesões. Falha crítica: morre. (CONFERIR com o livro)'
      : 'Físico + Vigor. Crítico: recupera 1 PV · Sucesso: inconsciente e moribundo · Falha: tabela de lesões (d20) · Falha crítica: morre.',
    depois: (r) => {
      let fx;
      if (r.falhaCritica) { r.resultado = 'Falha crítica: o personagem morre.'; fx = (s) => { s.vida = 'morto'; }; }
      else if (r.sucessoCritico) { r.resultado = 'Sucesso crítico: recupera 1 PV.'; fx = (s) => { s.pv = 1; }; }
      else if (r.sucesso) { r.resultado = morte ? 'Sobreviveu a esta rodada — continua moribundo.' : 'Inconsciente e moribundo.'; fx = (s) => { s.vida = 'moribundo'; }; }
      else fx = aplicarLesao(r, rolarD20Lesao());
      return (s, p) => { s.testesLesao += 1; fx(s, p); };
    }
  });
  const testeTrauma = () => testar({
    titulo: 'Teste de Trauma',
    base: baseDaPericia(c, 'Disciplina'),
    dtFixo: REGRAS.dtPadrao + REGRAS.aumentoPorTeste * e.testesTrauma,
    info: 'Emoção + Disciplina. Falhou: tabela de traumas (d20).',
    depois: (r) => {
      let fx;
      if (r.sucesso) { r.resultado = 'Resistiu ao trauma.'; fx = (s) => { s.mente = 'resistiu'; }; }
      else {
        const v = rnd(20) + REGRAS.bonusPatamar, res = traumaD20(v);
        r.tabela = { titulo: 'Tabela de traumas (d20)', v, texto: res.texto, ruim: res.tipo !== 'recupera' };
        const marca = res.tipo === 'trauma' ? novaMarca({ tipo: 'trauma', nome: 'Trauma', efeito: 'Até ser curado — definir com o mestre' }) : null;
        if (marca) r.resultado = 'Registrado em Lesões e traumas.';
        fx = (s, p) => {
          s.mente = 'resistiu';
          if (res.tipo === 'colapso') s.mente = 'colapso';
          else if (marca) p.marcas.push(marca);
          else if (res.tipo === 'pavor') s.pavor = pavorMais(s.pavor);
          else if (res.tipo === 'perdeAcao') s.perdeAcao = true;
          else s.pd = 1;
        };
      }
      return (s, p) => { s.testesTrauma += 1; fx(s, p); };
    }
  });

  // ---- Dano ----
  const sofrerDano = (ev) => {
    ev.preventDefault();
    let v = Math.max(0, parseInt(dano.valor, 10) || 0); if (!v) return;
    const gastar = dano.alvo === 'pv' && dano.armadura && armRest > 0;
    if (gastar) v = Math.max(0, v - REGRAS.armaduraReduz);
    mudar((p, s) => {
      s[dano.alvo] = Math.max(0, s[dano.alvo] - v);
      if (gastar) s.armUsada = (s.armUsada || 0) + 1;
      if (dano.alvo === 'pv' && s.pv === 0 && dano.naoLetal && s.vida === 'normal') s.naoLetal = true;
    });
    setDano({ ...dano, valor: '', armadura: false }); setHit(Date.now());
  };

  // ---- Combate ----
  const armas = (c.inventario || []).filter((i) => i.tipo === 'Arma' && i.qtd > 0).map((a) => ({ ...a, ...infoArma(a) }));
  const podeAgir = (fase) => combate && !fora && combate.agiu == null && !e.perdeAcao && combate.fase <= fase;
  const atacar = (a) => testar({ titulo: `Ataque · ${a.nome}`, base: baseDaPericia(c, a.pericia), modDano: a.mod, distancia: a.distancia, fase: a.distancia ? 1 : 2,
    info: `${a.pericia} contra DT 7. Dano = RA + ${a.mod}. Sucesso crítico soma as duas maiores rolagens.${a.distancia ? ' Atirar em quem está em corpo a corpo: −2 passos.' : ' Contra outro ataque corpo a corpo vira teste oposto (use "Sem DT").'}` });

  const fimDeCena = () => mudar((p, s) => { s.cont = 0; s.combate = null; s.testesLesao = 0; s.testesTrauma = 0; s.mira = false; s.condicoes = []; });
  const fimDeMissao = async () => {
    if (!(await dialog.confirmar({ titulo: 'Encerrar missão', ok: 'Encerrar',
      mensagem: 'As relações voltam a poder ser invocadas e os marcadores da cena são zerados. Pontos de armadura gastos não recuperam neste playtest.' }))) return;
    mudar((p, s) => { s.cont = 0; s.combate = null; s.invocadas = {}; s.bonusRel = null; s.testesLesao = 0; s.testesTrauma = 0; s.mira = false; s.condicoes = []; });
    if (await dialog.confirmar({ titulo: 'Missão encerrada', mensagem: `Quer registrar a evolução de ${c.nome} agora?`, ok: 'Evoluir', cancelar: 'Depois' })) setEvoluir(true);
  };
  const retrato = async (ev) => {
    const f = ev.target.files[0]; ev.target.value = ''; if (!f) return;
    try { const url = await lerImagem(f); mudar((p) => { p.retrato = url; }); }
    catch (err) { dialog.avisar({ titulo: 'Imagem inválida', mensagem: 'Não foi possível ler essa imagem. Tente um arquivo JPG ou PNG.' }); }
  };

  const rel = relModal != null ? c.relacoes[relModal] : null;
  const ben = rel ? BENEFICIO_REL[rel.grau || 1] : null;
  const invocar = (tipo) => {
    const i = relModal;
    if (tipo === 'outro') {
      const [a, b] = ben.outro.dados, x = rnd(a), y = rnd(b);
      mostrar({ nome: `${rel.nome} recupera PD`, dados: [{ lados: a, papel: 'PD', valor: x }, { lados: b, papel: 'PD', valor: y }], total: x + y, ra: Math.max(x, y), rb: Math.min(x, y), id: Date.now(), resultado: `${rel.nome} recupera ${x + y} PD.` });
    }
    mudar((p, s) => {
      s.invocadas[i] = true;
      if (tipo === 'teste') s.bonusRel = { lados: ben.lados, nome: rel.nome };
    });
    setRelModal(null);
    if (tipo === 'ajudar') dialog.avisar({ titulo: 'Relação invocada', mensagem: `Ao ajudar ${rel.nome}, ela recebe +1d${ben.lados} no teste.` });
  };

  return (
    <div className={'ficha vida-' + e.vida + (e.mente === 'colapso' ? ' vida-morto' : '')}>
      {/* ---------- Cabeçalho ---------- */}
      <section className="hero">
        <Avatar c={c} size={96} />
        <div className="hero-main">
          <h1 className="disp ficha-nome">{c.nome} <span className="cap">{c.sobrenome}</span></h1>
          <div className="flex" style={{ gap: 8 }}>
            <span className="plate">{c.perfil}</span>
            <span className="cap muted small">{c.vocacao || '—'}</span>
            <span className="cap muted small">· Nível {c.nivel}</span>
            {combate && <span className="badge combat">Combate · R{combate.rodada}</span>}
            {VIDA[e.vida] && <span className={'badge ' + VIDA[e.vida][1]}>{VIDA[e.vida][0]}</span>}
            {e.mente === 'teste_trauma' && <span className="badge danger">0 PD — Teste de Trauma</span>}
            {e.mente === 'colapso' && <span className="badge dead">Colapso total</span>}
            {e.pavor > 0 && <span className="badge pavor">Pavor d{e.pavor}</span>}
            {e.condicoes.map((id) => condicao(id) && <span key={id} className="badge cond">{condicao(id).nome}</span>)}
          </div>
        </div>
        <TokenFicha c={c} setDb={setDb} nuvem={nuvem} />
        <div className="hero-stats">
          <div className="mini"><span className="cap">PV</span><b>{e.pv}<small>/{c.pv}</small></b><span className="bar"><span className="bar-fill pv" style={{ width: (c.pv ? e.pv / c.pv * 100 : 0) + '%' }} /></span></div>
          <div className="mini"><span className="cap">PD</span><b>{e.pd}<small>/{c.pd}</small></b><span className="bar"><span className="bar-fill pd" style={{ width: (c.pd ? e.pd / c.pd * 100 : 0) + '%' }} /></span></div>
          <div className="flex nowrap" style={{ gap: 6 }}>
            <button type="button" className="btn" onClick={() => setEvoluir(true)}>Evoluir</button>
            <a className="btn" href={'#editar/' + c.id}>Editar ficha</a>
          </div>
        </div>
      </section>

      {/* ---------- Barra de cena ---------- */}
      <div className="scenebar">
        {!combate
          ? <button type="button" className="btn solid" disabled={fora} onClick={() => mudar((p, s) => { s.combate = { rodada: 1, fase: 0, agiu: null }; })}>Iniciar combate</button>
          : <button type="button" className="btn" onClick={() => mudar((p, s) => { s.combate = null; })}>Encerrar combate</button>}
        <button type="button" className="btn" onClick={fimDeCena}>Fim de cena</button>
        <button type="button" className="btn" onClick={fimDeMissao}>Fim de missão</button>
        <button type="button" className="btn ml" onClick={() => setAjuda(true)}>Regras rápidas</button>
      </div>

      {/* ---------- Ferimentos ---------- */}
      {e.vida === 'teste_lesao' && (
        <div className="panel alert dying" role="alert">
          <div className="alert-text"><span className="disp alert-title">0 PV</span>
            <span className="small">Faça o <b>Teste de Lesão</b>: Físico + Vigor, DT {REGRAS.dtPadrao + REGRAS.aumentoPorTeste * e.testesLesao}{e.naoLetal ? ' (+1d6 por dano não letal; tabela com 2d20, pega o melhor)' : ''}.</span></div>
          <button type="button" className="btn solid lg" onClick={() => testeLesao(false)}>Teste de Lesão</button>
        </div>
      )}
      {e.vida === 'moribundo' && (
        <div className="panel alert dying" role="alert">
          <div className="alert-text"><span className="disp alert-title">Moribundo</span>
            <span className="small">Inconsciente. Teste de morte no fim de cada rodada — próxima DT {REGRAS.dtPadrao + REGRAS.aumentoPorTeste * e.testesLesao}. Recuperar PV encerra o estado.</span></div>
          <button type="button" className="btn solid lg" onClick={() => testeLesao(true)}>Teste de morte</button>
        </div>
      )}
      {e.vida === 'inconsciente' && (
        <div className="panel alert warn" role="status">
          <div className="alert-text"><span className="disp alert-title">Inconsciente</span><span className="small">Fora de perigo imediato, com 0 PV. Recupere PV para voltar à ação.</span></div>
          <button type="button" className="btn" onClick={() => mudar((p, s) => { s.pv = 1; })}>Recuperar 1 PV</button>
        </div>
      )}
      {e.vida === 'morte_lenta' && (
        <div className="panel alert dying" role="alert">
          <div className="alert-text"><span className="disp alert-title">Morte lenta</span><span className="small">Resta 1 última rodada. Se for curado (PV &gt; 0) antes do fim, sobrevive.</span></div>
          <button type="button" className="btn danger" onClick={() => mudar((p, s) => { s.vida = 'morto'; })}>Fim da rodada: morreu</button>
        </div>
      )}
      {e.vida === 'morto' && (
        <div className="panel alert dead" role="alert">
          <div className="alert-text"><span className="disp alert-title">{c.nome} morreu</span></div>
          <button type="button" className="btn ml" onClick={() => mudar((p, s) => { s.vida = s.pv > 0 ? 'normal' : 'inconsciente'; })}>Desfazer</button>
        </div>
      )}
      {e.mente === 'teste_trauma' && (
        <div className="panel alert fear" role="alert">
          <div className="alert-text"><span className="disp alert-title">0 PD</span>
            <span className="small">Faça o <b>Teste de Trauma</b>: Emoção + Disciplina, DT {REGRAS.dtPadrao + REGRAS.aumentoPorTeste * e.testesTrauma}.</span></div>
          <button type="button" className="btn solid lg" onClick={testeTrauma}>Teste de Trauma</button>
        </div>
      )}
      {e.mente === 'colapso' && (
        <div className="panel alert dead" role="alert">
          <div className="alert-text"><span className="disp alert-title">Colapso total</span><span className="small">A mente de {c.nome} se partiu — personagem perdido.</span></div>
          <button type="button" className="btn ml" onClick={() => mudar((p, s) => { s.mente = 'resistiu'; })}>Desfazer</button>
        </div>
      )}

      {/* ---------- Combate em fases ---------- */}
      {combate && !fora && (
        <div className="panel combat-panel">
          <div className="flex">
            <span className="plate">Combate</span>
            <span className="cap">Rodada <span key={combate.rodada} className="bump" style={{ fontSize: 22 }}>{combate.rodada}</span></span>
            <span className="muted small">Sem iniciativa: 1 ação por rodada, na fase certa.</span>
            <button type="button" className="btn solid ml" onClick={() => mudar((p, s) => {
              s.combate.rodada += 1; s.combate.fase = 0; s.combate.agiu = null;
              if (s.perdeAcao) { s.perdeAcao = false; s.combate.agiu = 'perdida'; }
            })}>Nova rodada →</button>
          </div>
          <ol className="fases">
            {FASES.map((f, i) => (
              <li key={f.nome}>
                <button type="button" className={'fase' + (combate.fase === i ? ' on' : '') + (combate.fase > i ? ' passou' : '') + (combate.agiu === i ? ' agiu' : '')}
                  onClick={() => mudar((p, s) => { s.combate.fase = i; })}>
                  <span className="fase-n">{i + 1}</span><span><b>{f.nome}</b><br /><span className="muted small">{f.desc}</span></span>
                  {combate.agiu === i && <span className="chip">agiu</span>}
                </button>
              </li>
            ))}
          </ol>
          {combate.agiu === 'perdida' && <p className="err" style={{ margin: 0 }}>Você perdeu a ação desta rodada (tabela de traumas).</p>}
          {e.perdeAcao && <p className="err" style={{ margin: 0 }}>Você vai perder a próxima ação.</p>}
          {combate.agiu != null && combate.agiu !== 'perdida' && <p className="muted small" style={{ margin: 0 }}>Você já agiu nesta rodada (fase {combate.agiu + 1}). Avance para a próxima rodada.</p>}
          {e.vida === 'moribundo' && <p className="err" style={{ margin: 0 }}>Moribundo: faça o teste de morte no fim desta rodada.</p>}

          <div className="combat-grid">
            <div className="stack s">
              <span className="cap small">1 · Suporte</span>
              <button type="button" className="btn" disabled={!podeAgir(0)} onClick={() => testePericia('Acrobacia', { titulo: 'Defender-se (Acrobacia +1d6)', extrasFixos: [{ lados: 6, papel: 'Defender-se' }], dt: 0, fase: 0, info: 'Oposto a um ataque escolhido antes. Venceu = não sofre dano.' })}>Defender-se · Acrobacia +1d6</button>
              <button type="button" className="btn" disabled={!podeAgir(0)} onClick={() => testePericia('Luta', { titulo: 'Defender-se (Luta +1d6)', extrasFixos: [{ lados: 6, papel: 'Defender-se' }], dt: 0, fase: 0, info: 'Contra ataque corpo a corpo. Venceu = não sofre dano.' })}>Defender-se · Luta +1d6</button>
              <button type="button" className="btn" disabled={!podeAgir(0)} onClick={() => testePericia('Enganação', { titulo: 'Fintar (Enganação × Intuição)', dt: 0, fase: 0, info: 'Venceu: +2 passos no próximo ataque contra o alvo (até o fim da próxima rodada).', depois: (r) => (r.sucesso ? (s) => { if (!s.condicoes.includes('finta')) s.condicoes.push('finta'); } : null) })}>Fintar · Enganação</button>
              <button type="button" className={'btn' + (e.mira ? ' used' : '')} disabled={!podeAgir(0) || e.mira} onClick={() => mudar((p, s) => { s.mira = true; s.combate.agiu = 0; })}>{e.mira ? '✓ Mirando (+1d6 no próximo tiro)' : 'Mirar · +1d6 no próximo tiro'}</button>
            </div>
            <div className="stack s">
              <span className="cap small">2 · Distância &nbsp;·&nbsp; 3 · Corpo a corpo</span>
              {armas.length === 0 && <span className="muted small">Nenhuma arma no inventário.</span>}
              {armas.map((a) => (
                <button key={a.id} type="button" className="row weapon" disabled={!podeAgir(a.distancia ? 1 : 2)} onClick={() => atacar(a)}>
                  <span className="fase-n sm">{a.distancia ? 2 : 3}</span>
                  <span style={{ flex: 1 }}><b>{a.nome}</b><br /><span className="muted small">{a.pericia} · dano RA+{a.mod}</span></span>
                  <span className="btn sm solid" aria-hidden="true">Atacar</span>
                </button>
              ))}
              <button type="button" className="btn" disabled={!podeAgir(2)} onClick={() => testePericia('Luta', { titulo: 'Manobra (Luta)', dt: 0, fase: 2, info: 'Oposto à Acrobacia ou Luta do alvo. ' + MANOBRAS.map((m) => m[0]).join(', ') + '.' })}>Manobra · Luta</button>
            </div>
            <div className="stack s">
              <span className="cap small">4 · Final</span>
              <button type="button" className="btn" disabled={!podeAgir(3)} onClick={() => mudar((p, s) => { s.combate.agiu = 3; s.combate.fase = 3; })}>Mover / fugir / investigar</button>
              <span className="muted small">Jogar-se no chão é ação livre. Sacar item: ação, ou livre com −1 passo na rodada.</span>
            </div>
          </div>
        </div>
      )}

      <div className="cols">
        {/* ---------- Coluna 1 ---------- */}
        <div className="stack">
          <div className="panel portrait">
            {c.retrato && <img src={c.retrato} alt={'Retrato de ' + c.nome} />}
            <div className={'flex' + (c.retrato ? ' over' : '')} style={{ gap: 6 }}>
              <label className="btn">{c.retrato ? 'Trocar' : 'Enviar imagem'}<input type="file" accept="image/*" className="sr" onChange={retrato} /></label>
              {c.retrato && <button type="button" className="btn" onClick={() => mudar((p) => { p.retrato = null; })}>Remover</button>}
            </div>
          </div>

          <div key={hit} className={'panel stack' + (hit ? ' hit' : '')} style={{ gap: 18 }}>
            <Recurso k="pv" nome="PV" max={c.pv} atual={e.pv} mudar={mudar} />
            <Recurso k="pd" nome="PD" max={c.pd} atual={e.pd} mudar={mudar} />
            <form className="dmg" onSubmit={sofrerDano}>
              <span className="cap small">Sofrer dano</span>
              <div className="flex nowrap" style={{ gap: 6 }}>
                <input className="field slim" type="number" min="0" inputMode="numeric" placeholder="Valor" aria-label="Valor do dano" value={dano.valor} onChange={(ev) => setDano({ ...dano, valor: ev.target.value })} />
                <select className="field slim" style={{ width: 80 }} aria-label="Em" value={dano.alvo} onChange={(ev) => setDano({ ...dano, alvo: ev.target.value })}><option value="pv">PV</option><option value="pd">PD</option></select>
                <button type="submit" className="btn">Aplicar</button>
              </div>
              {dano.alvo === 'pv' && <>
                <label className="flex nowrap small" style={{ gap: 8 }}><input type="checkbox" className="chk" checked={dano.armadura} disabled={armRest === 0} onChange={(ev) => setDano({ ...dano, armadura: ev.target.checked })} />Gastar 1 ponto de armadura (−{REGRAS.armaduraReduz}) · restam {armRest}</label>
                <label className="flex nowrap small" style={{ gap: 8 }}><input type="checkbox" className="chk" checked={dano.naoLetal} onChange={(ev) => setDano({ ...dano, naoLetal: ev.target.checked })} />Dano não letal (socos etc.)</label>
              </>}
            </form>
            <div className="grid2 keep" style={{ borderTop: '1px solid var(--line)', paddingTop: 14, gap: 10 }}>
              <div><div className="cap muted" style={{ fontSize: 11 }}>Armadura</div><div style={{ fontSize: 20, fontWeight: 700 }}>{armRest}<span className="muted small"> / {c.armadura || 0}</span></div><div className="muted" style={{ fontSize: 11 }}>não recupera</div></div>
              <div>
                <div className="cap muted" style={{ fontSize: 11 }}>Dado de pavor</div>
                <div className="flex nowrap" style={{ gap: 6 }}>
                  <span key={e.pavor} className="bump" style={{ fontSize: 20, fontWeight: 700, minWidth: 34 }}>{e.pavor ? 'd' + e.pavor : '—'}</span>
                  <Stepper label="dado de pavor" onMinus={() => mudar((p, s) => { s.pavor = pavorMenos(s.pavor); })} onPlus={() => mudar((p, s) => { s.pavor = pavorMais(s.pavor); })} />
                </div>
                <div className="muted" style={{ fontSize: 11 }}>receber: d6, depois +1 passo</div>
              </div>
            </div>
            <button type="button" className="btn" onClick={() => mudar((p, s) => { s.pv = p.pv; s.pd = p.pd; })}>Recuperar PV e PD (mestre)</button>
          </div>

          <div className="panel">
            <div className="plate" style={{ marginBottom: 14 }}>Atributos</div>
            <div className="stack s">
              {ATRS.map((a) => (
                <div key={a} className="flex"><span className="disp" style={{ fontSize: 26, flex: 1 }}>{a}</span><Die d={c.atr[a]} lg /></div>
              ))}
            </div>
          </div>

          <Marcas c={c} mudar={mudar} />
        </div>

        {/* ---------- Coluna 2: Perícias ---------- */}
        <div className="panel">
          <div className="flex" style={{ marginBottom: 12 }}>
            <span className="plate">Perícias</span>
            <label className="flex nowrap small muted ml" style={{ gap: 6 }}><input type="checkbox" className="chk" checked={rapida} onChange={(ev) => setRapida(ev.target.checked)} />Rolagem rápida (DT 7)</label>
          </div>
          <div className="conds" role="group" aria-label="Condições">
            <span className="cap muted" style={{ fontSize: 11 }}>Condições:</span>
            {CONDICOES.map((k) => {
              const on = e.condicoes.includes(k.id);
              return <button key={k.id} type="button" title={k.desc} aria-pressed={on} className={'chip-t' + (on ? ' on' : '') + (k.passos > 0 ? ' pos' : k.passos < 0 ? ' neg' : '')}
                onClick={() => mudar((p, st) => { st.condicoes = on ? st.condicoes.filter((x) => x !== k.id) : [...st.condicoes, k.id]; })}>
                {k.nome}{k.passos ? ` ${k.passos > 0 ? '+' : ''}${k.passos}` : ''}</button>;
            })}
          </div>
          {e.bonusRel && <div className="status" style={{ marginBottom: 10 }}><span className="small">Bônus pronto: +1d{e.bonusRel.lados} da relação com <b>{e.bonusRel.nome}</b></span></div>}
          {PERICIAS_BASE.map(([n, attr]) => (
            <button key={n} type="button" className="row skill" aria-label={'Rolar ' + n} onClick={() => testePericia(n)}>
              <span className="cap" style={{ fontSize: 13, flex: '1 1 auto' }}>{n}{c.esp?.[n] ? ` (${c.esp[n]})` : ''}</span>
              <Die d={c.atr[attr]} /><span className="muted">+</span><Die d={c.pericias[n] || 4} />
              <span className="cap muted" style={{ fontSize: 11, width: 62 }}>{attr}</span>
            </button>
          ))}
          <div className="flex" style={{ marginTop: 14, gap: 6 }}>
            <span className="cap muted" style={{ fontSize: 11 }}>Dado livre:</span>
            {DADOS.concat([20]).map((d) => <button key={d} type="button" className="btn sm" onClick={() => { const v = rnd(d); mostrar({ nome: 'Dado livre d' + d, dados: [{ lados: d, papel: 'Livre', valor: v }], total: v, ra: v, rb: v, id: Date.now() }); }}>d{d}</button>)}
          </div>
          {historico.length > 0 && (
            <div className="stack s" style={{ marginTop: 18 }}>
              <div className="flex"><span className="cap small">Últimas rolagens</span><button type="button" className="btn sm ml" onClick={() => setHistorico([])}>Limpar</button></div>
              {historico.map((r) => (
                <button key={r.id} type="button" className="row fade" onClick={() => setRoll({ ...r })}>
                  <span style={{ flex: 1, minWidth: 0 }} className="ellipsis small">{r.nome}</span>
                  {r.falhaCritica ? <span className="verdict bad sm">Crít.</span> : r.sucessoCritico ? <span className="verdict crit sm">Crít.</span> : r.sucesso === true ? <span className="verdict good sm">OK</span> : r.sucesso === false ? <span className="verdict bad sm">Falha</span> : null}
                  {r.dano != null && <span className="muted small">dano {r.dano}</span>}
                  <b style={{ minWidth: 24, textAlign: 'right' }}>{r.total}</b>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* ---------- Coluna 3 ---------- */}
        <div className="stack">
          <div className="panel stack" style={{ gap: 18 }}>
            {cont && (
              <div className="status" style={{ border: 0 }}>
                <span className="cap" style={{ fontSize: 13 }}>{cont.nome}</span>
                <div className="flex ml" style={{ gap: 6 }}>
                  {range(cont.max).map((i) => <button key={i} type="button" aria-label={`${cont.nome} ${i}`} className={'pip mk' + (i <= e.cont ? ' on' : '')} onClick={() => mudar((p, s) => { s.cont = s.cont === i ? i - 1 : i; })} />)}
                </div>
              </div>
            )}
            <Habilidades c={c} mudar={mudar} />
          </div>

          <div className="panel">
            <div className="flex" style={{ marginBottom: 10 }}><span className="plate">Relações</span><span className="muted ml" style={{ fontSize: 12 }}>1× por missão</span></div>
            {c.relacoes.length === 0 && <p className="muted small" style={{ margin: 0 }}>Nenhuma relação. Adicione em Editar ficha.</p>}
            {c.relacoes.map((r, i) => (
              <div key={i} className="rel">
                <span className="cap" style={{ fontSize: 13, width: 78, flex: 'none' }}>{r.nome}</span>
                <span className="dots" role="img" aria-label={`Grau ${r.grau || 1} de 3`}>{[1, 2, 3].map((g) => <span key={g} className={'dot' + (g <= (r.grau || 1) ? ' on' : '')} />)}</span>
                <span style={{ flex: 1, minWidth: 0, fontSize: 14 }}><b className="cap" style={{ fontSize: 12 }}>{r.sent}.</b> <span style={{ color: 'var(--tx2)' }}>{r.txt}</span></span>
                {e.invocadas[i]
                  ? <button type="button" className="chip used" title="Desfazer" onClick={() => mudar((p, s) => { s.invocadas[i] = false; })}>Invocada</button>
                  : <button type="button" className="btn sm" onClick={() => setRelModal(i)}>Invocar</button>}
              </div>
            ))}
          </div>
        </div>
      </div>

      {prep && <TestModal cfg={prep} e={e} onClose={() => setPrep(null)} onRolar={(op) => { const cfg = prep; setPrep(null); executar(cfg, op); }} />}
      {roll && <DiceOverlay roll={roll} onClose={fechar} />}
      {evoluir && <Evolucao c={c} mudar={mudar} onClose={() => setEvoluir(false)} />}

      {rel && (
        <Modal titulo={`Invocar ${rel.nome}`} onClose={() => setRelModal(null)}>
          <div className="stack s">
            <p className="muted small" style={{ margin: 0 }}>Descreva o que sente por {rel.nome} ({rel.sent || 'sem sentimento'}). Grau {rel.grau || 1} · {ben.nome}. Escolha um benefício:</p>
            <button type="button" className="opt" onClick={() => invocar('teste')}><b>+1d{ben.lados} em teste ligado à pessoa</b><span className="muted small">Fica pronto para o próximo teste que você rolar.</span></button>
            <button type="button" className="opt" onClick={() => invocar('ajudar')}><b>+1d{ben.lados} ao ajudar {rel.nome}</b><span className="muted small">O bônus vai para o teste dela.</span></button>
            {ben.outro && <button type="button" className="opt" onClick={() => invocar('outro')}><b>{ben.outro.texto}</b><span className="muted small">Rola os dados agora.</span></button>}
          </div>
        </Modal>
      )}

      {ajuda && (
        <Modal titulo="Regras rápidas" onClose={() => setAjuda(false)} largura={640}>
          <div className="stack s rules">
            <p><b>Teste:</b> atributo + perícia, ≥ DT (padrão 7). Máx. 4 dados rolados, somam os 3 maiores.</p>
            <p><b>Sucesso crítico:</b> 2+ dados iguais com valor ≥ 6 — passa automaticamente; em ataque soma as duas maiores.</p>
            <p><b>Falha crítica:</b> todos os dados em 1 (ou o pavor anulou tudo) — falha + consequência no 1d8.</p>
            <p><b>Pavor:</b> anula dados menores que ele. Tirou 1 = acaba. 1 PD: −1 passo. 5 PD: vira bônus.</p>
            <p><b>Combate:</b> 1 ação por rodada em fases — Suporte → Distância → Corpo a corpo → Final. Dano = RA + arma. Alcance longo DT +3.</p>
            <p><b>0 PV:</b> Teste de Lesão (Físico + Vigor, DT 7, +3 por teste na cena). <b>0 PD:</b> Teste de Trauma (Emoção + Disciplina).</p>
            <span className="cap small">Condições</span>
            {CONDICOES.map((k) => <p key={k.id}><b>{k.nome}:</b> {k.desc}</p>)}
            <span className="cap small">Manobras</span>
            {MANOBRAS.map(([n, t]) => <p key={n}><b>{n}:</b> {t}</p>)}
          </div>
        </Modal>
      )}
    </div>
  );
}
