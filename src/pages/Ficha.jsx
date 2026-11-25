import { useCallback, useState } from 'react';
import { ATRS, PERICIAS_BASE, CONTADOR, PAVOR, DADOS } from '../data.js';
import { estadoDe, lerImagem } from '../store.js';
import { REGRAS, rolar, rolarPericia, infoArma } from '../regras.js';
import { Die, Stepper, SemPersonagem } from '../ui.jsx';
import DiceOverlay from '../components/DiceOverlay.jsx';

const range = (n) => Array.from({ length: n }, (_, i) => i + 1);

function Recurso({ k, nome, max, atual, mudar }) {
  return (
    <div>
      <div className="flex nowrap" style={{ marginBottom: 10 }}>
        <span className="cap" style={{ fontSize: 16 }}>{nome}</span>
        <span key={atual} className="bump" style={{ fontSize: 22, fontWeight: 700 }}>{atual}</span><span className="muted">/ {max}</span>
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

export default function Ficha({ ativo: c, mudar }) {
  const [roll, setRoll] = useState(null);
  const [historico, setHistorico] = useState([]);
  const [dt, setDt] = useState(0);
  const [lesao, setLesao] = useState('');
  const [dano, setDano] = useState('');
  const [usarArmadura, setUsarArmadura] = useState(false);
  const [hit, setHit] = useState(0);
  const fechar = useCallback(() => setRoll(null), []);
  if (!c) return <SemPersonagem />;

  const e = estadoDe(c), cont = CONTADOR[c.perfil];
  const combate = e.combate || null;
  const armRest = Math.max(0, (c.armadura || 0) - (e.armUsada || 0));
  const situacao = e.morto ? 'morto' : e.pv === 0 ? (e.morte?.estabilizado ? 'estabilizado' : 'morrendo') : 'ok';

  const mostrar = (r) => { setRoll(r); setHistorico((h) => [r, ...h].slice(0, 10)); };
  const testar = (pericia) => mostrar(rolarPericia(c, pericia, { pavor: e.pavor, dt }));
  const armas = (c.inventario || []).filter((i) => i.tipo === 'Arma' && i.qtd > 0);

  const atacar = (arma) => {
    const { pericia, bonus } = infoArma(arma);
    mostrar(rolarPericia(c, pericia, { pavor: e.pavor, dt, bonusDano: bonus, nome: `Ataque · ${arma.nome} (${pericia})` }));
    if (combate) mudar((p, s) => { s.combate.acoes['Ação'] = true; });
  };
  const sofrerDano = (ev) => {
    ev.preventDefault();
    let v = Math.max(0, parseInt(dano, 10) || 0); if (!v) return;
    const gastar = usarArmadura && armRest > 0;
    if (gastar) v = Math.max(0, v - REGRAS.armadura.reducaoPorPonto);
    mudar((p, s) => { s.pv = Math.max(0, s.pv - v); if (gastar) s.armUsada = (s.armUsada || 0) + 1; });
    setDano(''); setUsarArmadura(false); setHit(Date.now());
  };
  const testeMorte = () => {
    const m = REGRAS.morte;
    const r = rolarPericia(c, m.pericia, { pavor: e.pavor, dt: m.dt, nome: 'Teste contra a morte' });
    mostrar(r);
    mudar((p, s) => {
      const mo = s.morte || { sucessos: 0, falhas: 0 };
      if (r.sucesso) mo.sucessos += 1; else mo.falhas += r.falhaCritica ? 2 : 1;
      if (mo.sucessos >= m.sucessosParaEstabilizar) { mo.estabilizado = true; s.pv = m.pvAoEstabilizar; }
      if (mo.falhas >= m.falhasParaMorrer) s.morto = true;
      s.morte = mo;
    });
  };
  const fimDeCena = () => mudar((p, s) => { s.cont = 0; s.combate = null; });
  const fimDeMissao = () => {
    if (!confirm('Encerrar a missão? Relações invocadas, marcadores, pavor e armadura gasta serão zerados.')) return;
    mudar((p, s) => { s.cont = 0; s.combate = null; s.invocadas = {}; s.pavor = 0; s.armUsada = 0; });
  };
  const retrato = async (ev) => {
    const f = ev.target.files[0]; ev.target.value = ''; if (!f) return;
    try { const url = await lerImagem(f); mudar((p) => { p.retrato = url; }); } catch (err) { alert('Não foi possível ler essa imagem.'); }
  };

  return (
    <div className={'ficha sit-' + situacao}>
      <section className="head">
        <h1 className="disp ficha-nome">{c.nome} <span className="cap">{c.sobrenome}</span></h1>
        <div className="flex ml" style={{ paddingBottom: 6 }}>
          {combate && <span className="badge combat">Em combate · R{combate.rodada}</span>}
          {situacao !== 'ok' && <span className={'badge ' + situacao}>{situacao === 'morto' ? 'Morto' : situacao === 'morrendo' ? 'Morrendo' : 'Estabilizado'}</span>}
          <span className="plate">{c.perfil}</span>
          <span className="cap muted" style={{ fontSize: 14 }}>{c.vocacao || '—'}</span>
          <Die d={10} lg>{c.nivel}</Die>
          <a className="btn" href={'#editar/' + c.id}>Editar ficha</a>
        </div>
      </section>

      {/* Barra de cena */}
      <div className="scenebar">
        {!combate
          ? <button type="button" className="btn solid" disabled={situacao === 'morto'} onClick={() => mudar((p, s) => { s.combate = { rodada: 1, acoes: {} }; })}>⚔ Entrar em combate</button>
          : <button type="button" className="btn" onClick={() => mudar((p, s) => { s.combate = null; })}>Sair do combate</button>}
        <button type="button" className="btn" onClick={fimDeCena}>Fim de cena</button>
        <button type="button" className="btn" onClick={fimDeMissao}>Fim de missão</button>
        <label className="flex nowrap ml small muted" style={{ gap: 6 }}>DT dos testes
          <select className="field" style={{ width: 'auto', minHeight: 36, padding: '4px 8px' }} value={dt} onChange={(ev) => setDt(+ev.target.value)}>
            {REGRAS.dts.map((d) => <option key={d} value={d}>{d ? 'DT ' + d : 'Sem DT'}</option>)}
          </select>
        </label>
      </div>

      {/* Morrendo / morto */}
      {situacao === 'morrendo' && (
        <div className="panel alert dying" role="alert">
          <div className="stack s" style={{ flex: 1, minWidth: 220 }}>
            <span className="disp" style={{ fontSize: 30 }}>Morrendo</span>
            <span className="small">0 PV. Faça testes de {REGRAS.morte.pericia} (DT {REGRAS.morte.dt}): {REGRAS.morte.sucessosParaEstabilizar} sucessos estabilizam, {REGRAS.morte.falhasParaMorrer} falhas matam. Falha crítica conta 2. Recuperar PV encerra o estado.</span>
          </div>
          <div className="stack s" style={{ alignItems: 'flex-start' }}>
            <div className="flex nowrap"><span className="cap small" style={{ width: 80 }}>Sucessos</span>{range(REGRAS.morte.sucessosParaEstabilizar).map((i) => <span key={i} className={'mark ok' + (i <= (e.morte?.sucessos || 0) ? ' on' : '')} />)}</div>
            <div className="flex nowrap"><span className="cap small" style={{ width: 80 }}>Falhas</span>{range(REGRAS.morte.falhasParaMorrer).map((i) => <span key={i} className={'mark bad' + (i <= (e.morte?.falhas || 0) ? ' on' : '')} />)}</div>
          </div>
          <button type="button" className="btn solid lg" onClick={testeMorte}>Teste contra a morte</button>
        </div>
      )}
      {situacao === 'estabilizado' && (
        <div className="panel alert stable" role="status">
          <span className="disp" style={{ fontSize: 26 }}>Estabilizado</span>
          <span className="small">Inconsciente, mas fora de perigo. Recupere PV para voltar à ação.</span>
          <button type="button" className="btn ml" onClick={() => mudar((p, s) => { s.pv = 1; })}>Recuperar 1 PV</button>
        </div>
      )}
      {situacao === 'morto' && (
        <div className="panel alert dead" role="alert">
          <span className="disp" style={{ fontSize: 30 }}>✝ {c.nome} morreu</span>
          <button type="button" className="btn ml" onClick={() => mudar((p, s) => { s.morto = false; s.morte = null; })}>Desfazer</button>
        </div>
      )}

      {/* Painel de combate */}
      {combate && situacao !== 'morto' && (
        <div className="panel combat-panel">
          <div className="flex">
            <span className="plate">Combate</span>
            <span className="cap">Rodada <span key={combate.rodada} className="bump" style={{ fontSize: 22 }}>{combate.rodada}</span></span>
            <button type="button" className="btn solid ml" onClick={() => mudar((p, s) => { s.combate.rodada += 1; s.combate.acoes = {}; })}>Próxima rodada →</button>
          </div>
          <div className="flex">
            <span className="cap muted small">Ações nesta rodada:</span>
            {REGRAS.acoesPorRodada.map((a) => (
              <button key={a} type="button" className={'btn sm toggle' + (combate.acoes[a] ? ' used' : '')} aria-pressed={!!combate.acoes[a]}
                onClick={() => mudar((p, s) => { s.combate.acoes[a] = !s.combate.acoes[a]; })}>{combate.acoes[a] ? '✓ ' : ''}{a}</button>
            ))}
          </div>
          <div className="combat-grid">
            <div className="stack s">
              <span className="cap small">Atacar</span>
              {armas.length === 0 && <span className="muted small">Nenhuma arma no inventário.</span>}
              {armas.map((a) => {
                const inf = infoArma(a);
                return (
                  <button key={a.id} type="button" className="row" onClick={() => atacar(a)}>
                    <span style={{ flex: 1 }}><b>{a.nome}</b><br /><span className="muted small">{inf.pericia} · dano RA+{inf.bonus}</span></span>
                    <span className="btn sm solid">Rolar</span>
                  </button>
                );
              })}
            </div>
            <form className="stack s" onSubmit={sofrerDano}>
              <span className="cap small">Sofrer dano</span>
              <div className="flex nowrap" style={{ gap: 6 }}>
                <input className="field slim" type="number" min="0" inputMode="numeric" placeholder="Valor" aria-label="Dano recebido" value={dano} onChange={(ev) => setDano(ev.target.value)} />
                <button type="submit" className="btn">Aplicar</button>
              </div>
              <label className="flex nowrap small" style={{ gap: 8 }}>
                <input type="checkbox" className="chk" checked={usarArmadura} disabled={armRest === 0} onChange={(ev) => setUsarArmadura(ev.target.checked)} />
                Gastar 1 ponto de armadura (–{REGRAS.armadura.reducaoPorPonto}) · restam {armRest}
              </label>
            </form>
          </div>
        </div>
      )}

      <div className="cols">
        <div className="stack">
          <div className="panel portrait">
            {c.retrato && <img src={c.retrato} alt={'Retrato de ' + c.nome} />}
            <div className={'flex' + (c.retrato ? ' over' : '')} style={{ gap: 6 }}>
              <label className="btn">{c.retrato ? 'Trocar' : 'Enviar imagem'}<input type="file" accept="image/*" className="sr" onChange={retrato} /></label>
              {c.retrato && <button type="button" className="btn" onClick={() => mudar((p) => { p.retrato = null; })}>Remover</button>}
            </div>
          </div>

          <div className="panel">
            <div className="plate" style={{ marginBottom: 14 }}>Atributos</div>
            <div className="stack s">
              {ATRS.map((a) => (
                <button key={a} type="button" className="row" onClick={() => mostrar(rolar({ nome: 'Teste de ' + a, dados: [{ lados: c.atr[a], papel: a }], pavor: e.pavor, dt }))}>
                  <span className="disp" style={{ fontSize: 26, flex: 1 }}>{a}</span><Die d={c.atr[a]} lg />
                </button>
              ))}
            </div>
          </div>

          <div key={hit} className={'panel stack' + (hit ? ' hit' : '')} style={{ gap: 18 }}>
            <Recurso k="pv" nome="PV" max={c.pv} atual={e.pv} mudar={mudar} />
            <Recurso k="pd" nome="PD" max={c.pd} atual={e.pd} mudar={mudar} />
            <div className="grid2 keep" style={{ borderTop: '1px solid var(--line)', paddingTop: 14, gap: 10 }}>
              <div><div className="cap muted" style={{ fontSize: 11 }}>Armadura</div><div style={{ fontSize: 20, fontWeight: 700 }}>{armRest}<span className="muted small"> / {c.armadura || 0}</span></div></div>
              <div>
                <div className="cap muted" style={{ fontSize: 11 }}>Dado de pavor</div>
                <div className="flex nowrap" style={{ gap: 6 }}>
                  <span key={e.pavor} className="bump" style={{ fontSize: 20, fontWeight: 700, minWidth: 34 }}>{e.pavor ? 'd' + e.pavor : '—'}</span>
                  <Stepper label="dado de pavor"
                    onMinus={() => mudar((p, s) => { s.pavor = PAVOR[Math.max(0, PAVOR.indexOf(s.pavor) - 1)]; })}
                    onPlus={() => mudar((p, s) => { s.pavor = PAVOR[Math.min(PAVOR.length - 1, PAVOR.indexOf(s.pavor) + 1)]; })} />
                </div>
              </div>
            </div>
            <button type="button" className="btn" onClick={() => mudar((p, s) => { s.pv = p.pv; s.pd = p.pd; s.armUsada = 0; s.morte = null; })}>Descanso completo</button>
          </div>

          <div className="panel stack s">
            <span className="cap" style={{ fontSize: 14 }}>Lesões e traumas</span>
            {e.lesoes.length === 0 && <p className="muted small" style={{ margin: 0 }}>Nenhuma lesão ou trauma.</p>}
            {e.lesoes.map((l, i) => (
              <div key={i} className="flex nowrap fade" style={{ borderBottom: '1px solid var(--line)' }}>
                <span style={{ flex: 1, fontSize: 14 }}>{l}</span>
                <button type="button" className="x" aria-label={'Remover ' + l} onClick={() => mudar((p, s) => { s.lesoes.splice(i, 1); })}>✕</button>
              </div>
            ))}
            <form className="flex nowrap" style={{ gap: 6 }} onSubmit={(ev) => { ev.preventDefault(); const t = lesao.trim(); if (!t) return; mudar((p, s) => { s.lesoes.push(t); }); setLesao(''); }}>
              <input className="field slim" aria-label="Nova lesão ou trauma" placeholder="Ex.: Sem olho (–1 Percepção)" value={lesao} onChange={(ev) => setLesao(ev.target.value)} />
              <button className="btn" type="submit">Registrar</button>
            </form>
          </div>
        </div>

        <div className="panel">
          <div className="flex" style={{ marginBottom: 12 }}><span className="plate">Perícias</span><span className="muted small ml">Toque para rolar{dt ? ` · DT ${dt}` : ''}</span></div>
          {PERICIAS_BASE.map(([n, attr]) => (
            <button key={n} type="button" className="row" aria-label={'Rolar ' + n} onClick={() => testar(n)}>
              <span className="cap" style={{ fontSize: 13, flex: '1 1 auto' }}>{n}{c.esp?.[n] ? ` (${c.esp[n]})` : ''}</span>
              <Die d={c.pericias[n] || 4} /><span className="muted">+</span><Die d={c.atr[attr]} />
              <span className="cap muted" style={{ fontSize: 11, width: 62 }}>{attr}</span>
            </button>
          ))}
          <div className="flex" style={{ marginTop: 14, gap: 6 }}>
            <span className="cap muted" style={{ fontSize: 11 }}>Dado livre:</span>
            {DADOS.concat([20, 100]).map((d) => <button key={d} type="button" className="btn sm" onClick={() => mostrar(rolar({ nome: 'Dado livre', dados: [{ lados: d, papel: 'Livre' }] }))}>d{d}</button>)}
          </div>
          {historico.length > 0 && (
            <div className="stack s" style={{ marginTop: 18 }}>
              <div className="flex"><span className="cap small">Últimas rolagens</span><button type="button" className="btn sm ml" onClick={() => setHistorico([])}>Limpar</button></div>
              {historico.map((r) => (
                <button key={r.id} type="button" className="row fade" onClick={() => setRoll({ ...r })}>
                  <span style={{ flex: 1, minWidth: 0 }} className="ellipsis small">{r.nome}</span>
                  {r.falhaCritica ? <span className="verdict bad sm">Crítica</span> : r.sucesso === true ? <span className="verdict good sm">OK</span> : r.sucesso === false ? <span className="verdict bad sm">Falha</span> : null}
                  {r.dano != null && <span className="muted small">dano {r.dano}</span>}
                  <b style={{ minWidth: 24, textAlign: 'right' }}>{r.total}</b>
                </button>
              ))}
            </div>
          )}
        </div>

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
            {c.habilidades.filter((h) => h.nome || h.texto).length === 0 && <p className="muted" style={{ margin: 0 }}>Nenhuma habilidade cadastrada.</p>}
            {c.habilidades.filter((h) => h.nome || h.texto).map((h, i) => (
              <div key={i}>
                <div className="plate" style={{ marginBottom: 8 }}>{h.nome}</div>
                <p style={{ margin: 0, lineHeight: 1.5, color: 'var(--tx2)', whiteSpace: 'pre-line' }}>{h.texto}</p>
              </div>
            ))}
          </div>

          <div className="panel">
            <div className="flex" style={{ marginBottom: 10 }}><span className="plate">Relações</span><span className="muted ml" style={{ fontSize: 12 }}>Invocada nesta missão</span></div>
            {c.relacoes.length === 0 && <p className="muted small" style={{ margin: 0 }}>Nenhuma relação. Adicione em Editar ficha.</p>}
            {c.relacoes.map((r, i) => (
              <div key={i} className="rel">
                <span className="cap" style={{ fontSize: 13, width: 78, flex: 'none' }}>{r.nome}</span>
                <span className="dots" role="img" aria-label={`Grau ${r.grau || 1} de 3`}>{[1, 2, 3].map((g) => <span key={g} className={'dot' + (g <= (r.grau || 1) ? ' on' : '')} />)}</span>
                <span style={{ flex: 1, minWidth: 0, fontSize: 14 }}><b className="cap" style={{ fontSize: 12 }}>{r.sent}.</b> <span style={{ color: 'var(--tx2)' }}>{r.txt}</span></span>
                <input type="checkbox" className="chk" checked={!!e.invocadas[i]} aria-label={r.nome + ' invocada'} onChange={() => mudar((p, s) => { s.invocadas[i] = !s.invocadas[i]; })} />
              </div>
            ))}
          </div>
        </div>
      </div>

      {roll && <DiceOverlay roll={roll} onClose={fechar} />}
    </div>
  );
}
