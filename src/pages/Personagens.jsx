import { useEffect, useState } from "react";
import {
  ATRS,
  PERICIAS_BASE,
  COM_ESP,
  PERFIS,
  ESC_ATR,
  PRONTOS,
  GRAUS,
} from "../data.js";
import {
  clone,
  vazio,
  nomeCompleto,
  estadoDe,
  lerImagem,
  lerBackup,
  migrar,
} from "../store.js";
import { DicePicker, Avatar } from "../ui.jsx";
import { useDialog } from "../components/Modal.jsx";

const PASSOS = [
  "Início",
  "Identidade",
  "Atributos",
  "Perícias",
  "Habilidades",
  "Revisão",
];
const INICIO = { step: 0, c: null, erro: "", ok: false };

export default function Personagens({
  db,
  setDb,
  salvar,
  editId,
  doGrupo,
  camp,
  exportar,
  modo,
}) {
  const [w, setW] = useState(INICIO);
  const dialog = useDialog();

  useEffect(() => {
    const p = editId && db.lista.find((x) => x.id === editId);
    if (p)
      setW({
        step: 1,
        c: Object.assign(vazio(), clone(p)),
        erro: "",
        ok: false,
      });
    else setW(INICIO);
  }, [editId]); // eslint-disable-line react-hooks/exhaustive-deps

  const iniciar = (c) => {
    setW({ step: 1, c, erro: "", ok: false });
    window.scrollTo(0, 0);
  };
  const upd = (fn) =>
    setW((s) => {
      const c = clone(s.c);
      fn(c);
      return { ...s, c, ok: false, mudou: true };
    });
  const campo = (k, num) => (e) => {
    const v = e.target.value;
    upd((c) => {
      c[k] = num ? (v === "" ? "" : Math.max(0, parseInt(v, 10) || 0)) : v;
    });
  };
  // sai da criação; avisa se há algo não salvo e volta para onde a pessoa estava (ex.: a mesa)
  const sair = async () => {
    if (!w.ok && w.mudou && !(await dialog.confirmar({ titulo: "Sair sem salvar?", mensagem: "O que você preencheu neste personagem será perdido.", ok: "Sair sem salvar", cancelar: "Continuar editando", perigo: true }))) return;
    let destino = null;
    try { destino = sessionStorage.getItem("rpg:voltar"); sessionStorage.removeItem("rpg:voltar"); } catch { /* ok */ }
    setW(INICIO);
    if (destino) location.hash = destino;
    else if (editId) location.hash = "#personagens";
  };
  const ir = (n) => {
    if (n <= 0) {
      sair();
      return;
    }
    if (n >= 2 && !w.c.nome.trim()) {
      setW({ ...w, step: 1, erro: "Dê um nome ao personagem para continuar." });
      return;
    }
    setW({ ...w, step: Math.min(5, n), erro: "" });
    window.scrollTo(0, 0);
  };
  const salvarPers = () => {
    const n = clone(w.c);
    if (!n.id) {
      n.id = "p" + Date.now();
      n.estado = null;
    }
    n.pv = +n.pv || 0;
    n.pd = +n.pd || 0;
    n.armadura = +n.armadura || 0;
    salvar(n);
    setW({ ...w, c: n, ok: true });
  };

  if (w.step === 0)
    return (
      <Inicio
        db={db}
        setDb={setDb}
        iniciar={iniciar}
        lista={doGrupo}
        camp={camp}
        exportar={exportar}
        modo={modo}
      />
    );
  const c = w.c;

  return (
    <div className="narrow">
      <button type="button" className="btn voltar" onClick={sair}>← Voltar</button>
      <section className="head" style={{ marginBottom: 8 }}>
        <h1 className="disp">
          {c.id ? "Editar personagem" : "Criar personagem"}
        </h1>
      </section>
      <nav className="steps" aria-label="Etapas">
        {PASSOS.map((p, i) => (
          <button
            key={p}
            type="button"
            onClick={() => ir(i)}
            className={
              "step" + (i === w.step ? " on" : "") + (i < w.step ? " done" : "")
            }
          >
            {i + 1}. {p}
          </button>
        ))}
      </nav>

      {w.step === 1 && (
        <div className="stack">
          <div className="flex" style={{ gap: 16 }}>
            <Avatar c={c} size={96} />
            <div className="stack s" style={{ gap: 8 }}>
              <span className="cap" style={{ fontSize: 13 }}>
                Imagem do personagem
              </span>
              <div className="flex" style={{ gap: 8 }}>
                <label className="btn">
                  {c.retrato ? "Trocar imagem" : "Enviar imagem"}
                  <input
                    type="file"
                    accept="image/*"
                    className="sr"
                    onChange={async (e) => {
                      const f = e.target.files[0];
                      e.target.value = "";
                      if (!f) return;
                      try {
                        const url = await lerImagem(f);
                        upd((x) => {
                          x.retrato = url;
                        });
                      } catch (err) {
                        dialog.avisar({
                          titulo: "Imagem inválida",
                          mensagem:
                            "Não foi possível ler essa imagem. Tente um arquivo JPG ou PNG.",
                        });
                      }
                    }}
                  />
                </label>
                {c.retrato && (
                  <button
                    type="button"
                    className="btn"
                    onClick={() =>
                      upd((x) => {
                        x.retrato = null;
                      })
                    }
                  >
                    Remover
                  </button>
                )}
              </div>
              <span className="muted small">
                JPG ou PNG. A imagem é reduzida e salva no navegador.
              </span>
            </div>
          </div>
          <div className="grid2">
            <label className="lbl">
              Nome
              <input
                className="field"
                value={c.nome}
                onChange={campo("nome")}
                placeholder="Ex.: Rhiona"
              />
            </label>
            <label className="lbl">
              Sobrenome ou título
              <input
                className="field"
                value={c.sobrenome}
                onChange={campo("sobrenome")}
                placeholder="Ex.: Mac Tuirenn"
              />
            </label>
            <label className="lbl">
              Vocação
              <input
                className="field"
                value={c.vocacao}
                onChange={campo("vocacao")}
                placeholder="Ex.: Ferreira, Herborista, Viking"
              />
            </label>
            <div className="grid2 keep">
              <label className="lbl">
                Idade
                <input
                  className="field"
                  value={c.idade}
                  onChange={campo("idade")}
                  placeholder="Ex.: 23"
                />
              </label>
              <div className="lbl">
                Nível
                <div className="flex nowrap">
                  <button
                    type="button"
                    className="btn sq"
                    aria-label="Diminuir nível"
                    onClick={() =>
                      upd((x) => {
                        x.nivel = Math.max(1, x.nivel - 1);
                      })
                    }
                  >
                    −
                  </button>
                  <span className="big">{c.nivel}</span>
                  <button
                    type="button"
                    className="btn sq"
                    aria-label="Aumentar nível"
                    onClick={() =>
                      upd((x) => {
                        x.nivel = Math.min(20, x.nivel + 1);
                      })
                    }
                  >
                    +
                  </button>
                </div>
              </div>
            </div>
          </div>
          {w.erro && (
            <p className="err" role="alert">
              {w.erro}
            </p>
          )}
          <label className="lbl">
            Conceito (uma linha)
            <input
              className="field"
              value={c.conceito}
              onChange={campo("conceito")}
              placeholder="Quem é essa pessoa, em poucas palavras"
            />
          </label>
          <div>
            <span className="plate">Perfil</span>
            <div className="grid3" style={{ marginTop: 14 }}>
              {Object.keys(PERFIS).map((p) => (
                <button
                  key={p}
                  type="button"
                  aria-pressed={c.perfil === p}
                  className={"opt" + (c.perfil === p ? " on" : "")}
                  onClick={() =>
                    upd((x) => {
                      x.perfil = p;
                    })
                  }
                >
                  <span className="disp" style={{ fontSize: 24 }}>
                    {p}
                  </span>
                  <span
                    style={{
                      fontSize: 14,
                      lineHeight: 1.45,
                      color: "var(--tx2)",
                    }}
                  >
                    {PERFIS[p]}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {w.step === 2 && (
        <div className="stack s">
          <p className="muted" style={{ margin: 0 }}>
            Escolha o dado de cada atributo. d6 é a média humana; d12 é o ápice
            humano.
          </p>
          {ATRS.map((a) => (
            <div key={a} className="panel flex" style={{ gap: 16 }}>
              <span className="disp atr-nome">{a}</span>
              <DicePicker
                value={c.atr[a]}
                label={"Dado de " + a}
                onPick={(d) =>
                  upd((x) => {
                    x.atr[a] = d;
                  })
                }
              />
              <span className="ml" style={{ color: "var(--tx2)" }}>
                {ESC_ATR[c.atr[a]]}
              </span>
            </div>
          ))}
        </div>
      )}

      {w.step === 3 && (
        <div className="stack s">
          <p className="muted" style={{ margin: 0 }}>
            d4 = destreinado · d6 treinado · d8 especialista · d10 mestre · d12
            grão-mestre. O dado do atributo-base é somado na rolagem.
          </p>
          <div
            className="panel grid2"
            style={{ columnGap: 32, rowGap: 0, padding: "8px 20px" }}
          >
            {PERICIAS_BASE.map(([n, a]) => (
              <div key={n} className="pericia-edit">
                <div
                  style={{ flex: "1 1 auto", minWidth: 0 }}
                  className="stack s"
                >
                  <span>
                    <span className="cap" style={{ fontSize: 13 }}>
                      {n}
                    </span>{" "}
                    <span className="cap muted" style={{ fontSize: 10 }}>
                      {a}
                    </span>
                  </span>
                  {COM_ESP[n] && (
                    <input
                      className="field slim"
                      aria-label={"Especialidade de " + n}
                      placeholder="Especialidade"
                      value={c.esp[n] || ""}
                      onChange={(e) => {
                        const v = e.target.value;
                        upd((x) => {
                          x.esp[n] = v;
                        });
                      }}
                    />
                  )}
                </div>
                <DicePicker
                  small
                  value={c.pericias[n]}
                  label={"Dado de " + n}
                  onPick={(d) =>
                    upd((x) => {
                      x.pericias[n] = d;
                    })
                  }
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {w.step === 4 && (
        <div className="stack">
          <div className="grid3">
            <label className="lbl">
              Pontos de vida (PV)
              <input
                className="field"
                type="number"
                min="0"
                inputMode="numeric"
                value={c.pv}
                onChange={campo("pv", true)}
                placeholder="Combine com o mestre"
              />
            </label>
            <label className="lbl">
              Pontos de determinação (PD)
              <input
                className="field"
                type="number"
                min="0"
                inputMode="numeric"
                value={c.pd}
                onChange={campo("pd", true)}
                placeholder="Combine com o mestre"
              />
            </label>
            <label className="lbl">
              Pontos de armadura
              <input
                className="field"
                type="number"
                min="0"
                inputMode="numeric"
                value={c.armadura}
                onChange={campo("armadura", true)}
              />
            </label>
          </div>
          <section>
            <div className="flex" style={{ marginBottom: 12 }}>
              <span className="plate">Habilidades</span>
              <button
                type="button"
                className="btn ml"
                onClick={() =>
                  upd((x) => {
                    x.habilidades.push({ nome: "", texto: "" });
                  })
                }
              >
                + Habilidade
              </button>
            </div>
            {c.habilidades.length === 0 && (
              <p className="muted" style={{ margin: 0 }}>
                Nenhuma ainda. Seu perfil e sua vocação costumam dar uma
                habilidade cada.
              </p>
            )}
            <div className="stack s">
              {c.habilidades.map((h, i) => (
                <div key={i} className="panel habrow">
                  <input
                    className="field"
                    aria-label={`Nome da habilidade ${i + 1}`}
                    placeholder="Nome"
                    value={h.nome}
                    onChange={(e) => {
                      const v = e.target.value;
                      upd((x) => {
                        x.habilidades[i].nome = v;
                      });
                    }}
                  />
                  <textarea
                    className="field"
                    rows="3"
                    aria-label={`Descrição da habilidade ${i + 1}`}
                    placeholder="O que ela faz"
                    value={h.texto}
                    onChange={(e) => {
                      const v = e.target.value;
                      upd((x) => {
                        x.habilidades[i].texto = v;
                      });
                    }}
                  />
                  <button
                    type="button"
                    className="btn sq"
                    aria-label={`Remover habilidade ${i + 1}`}
                    onClick={() =>
                      upd((x) => {
                        x.habilidades.splice(i, 1);
                      })
                    }
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          </section>
          <section>
            <div className="flex" style={{ marginBottom: 12 }}>
              <span className="plate">Relações</span>
              <button
                type="button"
                className="btn ml"
                onClick={() =>
                  upd((x) => {
                    x.relacoes.push({ nome: "", sent: "", txt: "", grau: 1 });
                  })
                }
              >
                + Relação
              </button>
            </div>
            {c.relacoes.length === 0 && (
              <p className="muted" style={{ margin: 0 }}>
                Nenhuma ainda.
              </p>
            )}
            <div className="stack s">
              {c.relacoes.map((r, i) => {
                const set = (k, num) => (e) => {
                  const v = num
                    ? parseInt(e.target.value, 10) || 1
                    : e.target.value;
                  upd((x) => {
                    x.relacoes[i][k] = v;
                  });
                };
                return (
                  <div key={i} className="panel relrow">
                    <input
                      className="field"
                      aria-label={`Nome ${i + 1}`}
                      placeholder="Nome"
                      value={r.nome}
                      onChange={set("nome")}
                    />
                    <input
                      className="field"
                      aria-label={`Sentimento ${i + 1}`}
                      placeholder="Sentimento"
                      value={r.sent}
                      onChange={set("sent")}
                    />
                    <select
                      className="field"
                      aria-label={`Grau ${i + 1}`}
                      value={r.grau || 1}
                      onChange={set("grau", true)}
                    >
                      {[1, 2, 3].map((g) => (
                        <option key={g} value={g}>
                          {g} · {GRAUS[g]}
                        </option>
                      ))}
                    </select>
                    <input
                      className="field"
                      aria-label={`Descrição ${i + 1}`}
                      placeholder="Por quê?"
                      value={r.txt}
                      onChange={set("txt")}
                    />
                    <button
                      type="button"
                      className="btn sq"
                      aria-label={`Remover relação ${i + 1}`}
                      onClick={() =>
                        upd((x) => {
                          x.relacoes.splice(i, 1);
                        })
                      }
                    >
                      ✕
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
          <p className="muted small" style={{ margin: 0 }}>
            Itens e equipamento você ajusta depois, na aba Inventário.
          </p>
        </div>
      )}

      {w.step === 5 && <Revisao c={c} ok={w.ok} />}

      <div className="flex footer-bar">
        <button type="button" className="btn lg" onClick={() => ir(w.step - 1)}>
          {w.step === 1 ? "Voltar" : "Etapa anterior"}
        </button>
        {w.step < 5 ? (
          <button
            type="button"
            className="btn solid lg ml"
            onClick={() => ir(w.step + 1)}
          >
            Próximo
          </button>
        ) : (
          <button
            type="button"
            className="btn solid lg ml"
            onClick={salvarPers}
          >
            Salvar personagem
          </button>
        )}
      </div>
    </div>
  );
}

function Revisao({ c, ok }) {
  const trein =
    PERICIAS_BASE.filter(([n]) => c.pericias[n] > 4)
      .map(
        ([n]) =>
          n + (c.esp[n] ? " (" + c.esp[n] + ")" : "") + " d" + c.pericias[n],
      )
      .join(", ") || "Nenhuma acima de d4";
  const linhas = [
    ["Atributos", ATRS.map((a) => a + " d" + c.atr[a]).join(" · ")],
    [
      "Recursos",
      `PV ${c.pv === "" ? "—" : c.pv} · PD ${c.pd === "" ? "—" : c.pd} · Armadura ${c.armadura || 0}`,
    ],
    ["Perícias treinadas", trein],
    [
      "Habilidades",
      c.habilidades
        .map((h) => h.nome)
        .filter(Boolean)
        .join(", ") || "Nenhuma",
    ],
    [
      "Relações",
      c.relacoes.length + (c.relacoes.length === 1 ? " relação" : " relações"),
    ],
  ];
  return (
    <div className="panel stack s" style={{ padding: 28 }}>
      <div>
        <div className="disp" style={{ fontSize: 40, lineHeight: 1.1 }}>
          {nomeCompleto(c) || "Sem nome"}
        </div>
        <div className="cap muted" style={{ fontSize: 14, marginTop: 6 }}>
          {c.perfil} · {c.vocacao || "sem vocação"} · Nível {c.nivel}
        </div>
      </div>
      <dl className="rev">
        {linhas.map(([k, v]) => [
          <dt key={k} className="cap muted">
            {k}
          </dt>,
          <dd key={k + "v"}>{v}</dd>,
        ])}
      </dl>
      {(c.pv === "" || c.pd === "") && (
        <p style={{ margin: 0, color: "var(--err)" }}>
          PV ou PD em branco: vão ficar 0 até você editar.
        </p>
      )}
      {ok && (
        <div
          className="status"
          role="status"
          style={{ borderColor: "var(--tx)" }}
        >
          <b>Personagem salvo neste navegador.</b>
          {voltarPara() ? <a className="btn solid ml" href={voltarPara()} onClick={() => { try { sessionStorage.removeItem("rpg:voltar"); } catch { /* ok */ } }}>Continuar para a mesa</a> : <a className="btn solid ml" href="#ficha">Abrir ficha</a>}
        </div>
      )}
    </div>
  );
}

function Inicio({ db, setDb, iniciar, lista, camp, exportar, modo }) {
  const mestre = modo === "mestre";
  const dialog = useDialog();
  const abrir = (id) => {
    setDb((d) => ({ ...d, ativo: id }));
    location.hash = "#ficha";
  };
  const apagar = async (p) => {
    if (
      !(await dialog.confirmar({
        titulo: "Apagar personagem",
        mensagem: `${nomeCompleto(p)} será apagado junto com inventário, anotações e sessões. Dá para desfazer logo em seguida.`,
        ok: "Apagar",
        perigo: true,
      }))
    )
      return;
    setDb((d) => {
      const resto = d.lista.filter((x) => x.id !== p.id);
      const prox = mestre ? resto.find((x) => x.campanhaId === d.campanhaAtiva) : resto[0];
      return {
        ...d,
        lista: resto,
        ativo: d.ativo === p.id ? (prox ? prox.id : null) : d.ativo,
      };
    });
  };
  const mover = (p, campanhaId) =>
    setDb((d) => ({
      ...d,
      lista: d.lista.map((x) => (x.id === p.id ? { ...x, campanhaId } : x)),
    }));
  const importar = async (e) => {
    const f = e.target.files[0];
    e.target.value = "";
    if (!f) return;
    try {
      const d = await lerBackup(f);
      if (
        await dialog.confirmar({
          titulo: "Importar backup",
          mensagem: `O backup tem ${d.lista.length} personagem(ns). Todos os dados atuais deste navegador serão substituídos.`,
          ok: "Substituir",
          perigo: true,
        })
      )
        setDb(migrar({ ...d, seeded: true }));
    } catch (err) {
      dialog.avisar({
        titulo: "Backup inválido",
        mensagem: "Esse arquivo não é um backup do RPG Fichas.",
      });
    }
  };

  return (
    <div className="narrow stack">
      <section className="head" style={{ marginBottom: 0 }}>
        <h1 className="disp">{mestre ? "Fichas de NPC" : "Personagens"}</h1>
        <span className="muted ml">{mestre ? camp.nome + " · seus NPCs" : "Todos os seus personagens"}</span>
      </section>
      {lista.length === 0 && (
        <div className="panel vazio-pers">
          <b>{mestre ? "Nenhum NPC nesta campanha ainda." : "Você ainda não tem personagens."}</b>
          <span className="muted small">
            {mestre
              ? "Crie NPCs abaixo. As fichas dos jogadores aparecem na Mesa."
              : "Crie um abaixo. Ele não precisa estar numa campanha: você atribui depois, quando o mestre te convidar."}
          </span>
        </div>
      )}
      {lista.length > 0 &&
        (mestre ? [{ id: camp.id, nome: "Seus NPCs", itens: lista }] : gruposDe(lista, db.campanhas)).map((g) => (
          <section key={g.id || "solo"}>
            <span className="plate">{g.nome}</span>
            {!mestre && g.id === null && <p className="muted small" style={{ margin: "10px 0 0" }}>Personagens avulsos. Use ⋯ → “Colocar na campanha” quando entrar numa mesa.</p>}
            <div className="pcards">
              {g.itens.map((p) => (
                <CartaoPers key={p.id} p={p} ativo={p.id === db.ativo} abrir={abrir} apagar={apagar} mover={mover}
                  destinos={mestre
                    ? db.campanhas.filter((k) => (k.papel === "mestre" || !k.nuvemId) && k.id !== p.campanhaId)
                    : db.campanhas.filter((k) => k.papel === "jogador" && k.id !== p.campanhaId)}
                  podeSoltar={!mestre && p.campanhaId != null} />
              ))}
            </div>
          </section>
        ))}
      <section>
        <span className="plate">Novo personagem</span>
        <div className="cards">
          <button
            type="button"
            className="opt dash"
            onClick={() => iniciar(vazio())}
          >
            <span style={{ fontSize: 28 }}>+</span>
            <span className="cap">Começar do zero</span>
            <span className="muted small">Ficha em branco</span>
          </button>
          {PRONTOS.map((p) => (
            <button
              key={p.nome}
              type="button"
              className="opt"
              onClick={() =>
                iniciar(Object.assign(vazio(), clone(p), { id: null }))
              }
            >
              <span className="cap muted" style={{ fontSize: 11 }}>
                Personagem pronto
              </span>
              <span className="disp" style={{ fontSize: 26 }}>
                {p.nome}
              </span>
              <span>
                {p.perfil} · {p.vocacao}
              </span>
              <span className="muted small">
                {ATRS.map((a) => a + " d" + p.atr[a]).join(" · ")}
              </span>
            </button>
          ))}
        </div>
      </section>
      <section className="flex">
        <button type="button" className="btn" onClick={exportar}>
          Exportar backup (.json)
        </button>
        <a className="btn" href="#ajustes">
          Mais opções de backup
        </a>
        <label className="btn">
          Importar backup
          <input
            type="file"
            accept=".json,application/json"
            className="sr"
            onChange={importar}
          />
        </label>
      </section>
    </div>
  );
}

const voltarPara = () => { try { return sessionStorage.getItem("rpg:voltar"); } catch { return null; } };
// Agrupa os personagens do jogador: sem campanha primeiro, depois por campanha
function gruposDe(lista, campanhas) {
  const grupos = [];
  const solo = lista.filter((c) => c.campanhaId == null);
  if (solo.length) grupos.push({ id: null, nome: "Sem campanha", itens: solo });
  campanhas.forEach((k) => {
    const itens = lista.filter((c) => c.campanhaId === k.id);
    if (itens.length) grupos.push({ id: k.id, nome: k.nome + (k.papel === "mestre" ? " · sua mesa" : ""), itens });
  });
  return grupos;
}

function CartaoPers({ p, ativo, abrir, apagar, mover, destinos, podeSoltar }) {
  const e = estadoDe(p);
  const barra = (v, max, cls, rot) => (
    <div className="pbar-row">
      <span className="cap">{rot}</span>
      <div className={"pbar " + cls}><i style={{ width: (max ? Math.max(0, Math.min(100, (v / max) * 100)) : 0) + "%" }} /></div>
      <span className="pbar-v">{v}/{max}</span>
    </div>
  );
  const fechar = (ev) => { const d = ev.currentTarget.closest("details"); if (d) d.open = false; };
  return (
    <article className={"pcard" + (ativo ? " on" : "") + (e.vida === "morto" ? " morto" : "")}>
      <button type="button" className="pcard-main" onClick={() => abrir(p.id)} aria-label={"Abrir ficha de " + nomeCompleto(p)}>
        <div className="pcard-art">
          {p.retrato ? <img src={p.retrato} alt="" /> : <span className="disp">{(p.nome || "?").charAt(0).toUpperCase()}</span>}
          <span className="pcard-nv cap">Nv {p.nivel}</span>
          {ativo && <span className="pcard-ativo cap">Ativo</span>}
        </div>
        <div className="pcard-body">
          <span className="disp pcard-nome ellipsis">{nomeCompleto(p) || "Sem nome"}</span>
          <span className="cap muted pcard-meta ellipsis">{p.perfil} · {p.vocacao || "sem vocação"}</span>
          {barra(e.pv, p.pv, "pv", "PV")}
          {barra(e.pd, p.pd, "pd", "PD")}
          <span className="pcard-cta cap">Abrir ficha →</span>
        </div>
      </button>
      <details className="pcard-menu">
        <summary aria-label={"Opções de " + nomeCompleto(p)}>⋯</summary>
        <div className="pcard-pop" onClick={fechar}>
          <a href={"#editar/" + p.id}>Editar</a>
          {destinos.length > 0 && <span className="pcard-pop-t">Colocar na campanha</span>}
          {destinos.map((k) => (
            <button key={k.id} type="button" onClick={() => mover(p, k.id)}>→ {k.nome}</button>
          ))}
          {podeSoltar && <button type="button" onClick={() => mover(p, null)}>Tirar da campanha</button>}
          <button type="button" className="perigo" onClick={() => apagar(p)}>Apagar</button>
        </div>
      </details>
    </article>
  );
}
