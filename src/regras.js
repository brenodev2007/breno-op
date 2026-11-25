// ============================================================
//  REGRAS — Ordem Paranormal II (Resumo de Regras, Playtest Beta)
//  Pontos não detalhados no resumo estão marcados com (CONFERIR).
// ============================================================
import { PERICIAS_BASE } from './data.js';
import { rnd } from './store.js';

export const REGRAS = {
  dtPadrao: 7,
  dts: [0, 7, 10, 13, 16, 19],     // 0 = sem DT
  alcanceLongo: 3,                 // DT +3
  aumentoPorTeste: 3,              // Lesão/Trauma/Morte: DT +3 por teste já feito na cena
  armaduraReduz: 10,               // gastar 1 ponto reduz 10 (não recupera no playtest)
  pavorInicial: 6,                 // receber pavor = d6; receber de novo = +1 passo
  maxDadosRolados: 4,
  maxDadosSomados: 3,
  bonusPatamar: 0,                 // +1 na tabela de lesões por patamar acima de iniciante
  duracaoAnimacaoMs: 900
};

export const PASSOS = [4, 6, 8, 10, 12];
export const passo = (d, n) => {
  const i = PASSOS.indexOf(d);
  return i < 0 ? d : PASSOS[Math.max(0, Math.min(PASSOS.length - 1, i + n))];
};
export const attrDe = (pericia) => (PERICIAS_BASE.find((p) => p[0] === pericia) || [])[1];

// Pavor: 0 → d6 ao receber; depois +1 passo (máx d12). Reduzir: −1 passo; abaixo de d4 acaba.
export const pavorMais = (p) => (p ? passo(p, 1) : REGRAS.pavorInicial);
export const pavorMenos = (p) => (!p || p === 4 ? 0 : passo(p, -1));

// Combate em fases (sem iniciativa). Agiu numa fase, não age nas seguintes.
export const FASES = [
  { nome: 'Suporte', desc: 'Habilidades, itens, defender-se, mirar, fintar, atrapalhar' },
  { nome: 'Distância', desc: 'Ataques à distância' },
  { nome: 'Corpo a corpo', desc: 'Ataques corpo a corpo e manobras' },
  { nome: 'Final', desc: 'Movimentação, fuga, investigar' }
];

export const MANOBRAS = [
  ['Agarrar', 'Alvo imóvel, −1 passo em ataques, só armas pequenas. Pode esmagar (dano = RA).'],
  ['Derrubar', 'Alvo caído. Vencer por 5+: dano igual à RB.'],
  ['Desarmar', 'Alvo solta o item. Vencer por 5+: você pega ou arremessa.'],
  ['Empurrar', 'Alguns metros. Vencer por 5+: alvo −1 passo no próximo teste.'],
  ['Quebrar', 'Dano no item do alvo.']
];

// Condições: passos aplicados automaticamente nos testes do personagem.
//  aplica: 'todos' · 'fisico' (testes de Físico) · 'ataque' · null (só informativa)
//  proximo: some depois do próximo teste
export const CONDICOES = [
  { id: 'caido', nome: 'Caído', desc: '−1 passo em testes físicos; corpo a corpo contra você +1 passo; à distância contra você DT +3.', passos: -1, aplica: 'fisico' },
  { id: 'agarrado', nome: 'Agarrado', desc: 'Imóvel, −1 passo em ataques, só armas pequenas.', passos: -1, aplica: 'ataque' },
  { id: 'desequilibrado', nome: 'Desequilibrado', desc: 'Empurrado (vencido por 5+): −1 passo no próximo teste.', passos: -1, aplica: 'todos', proximo: true },
  { id: 'finta', nome: 'Finta preparada', desc: 'Fintou o alvo: +2 passos no próximo ataque contra ele.', passos: 2, aplica: 'ataque', proximo: true },
  { id: 'vantagem', nome: 'Vantagem tática', desc: 'Posição elevada, alvo caído…: +1 passo.', passos: 1, aplica: 'todos' },
  { id: 'cobertura', nome: 'Em cobertura', desc: 'Leve: DT +3 para ser atacado. Total: não pode ser atacado.', passos: 0, aplica: null },
  { id: 'ocultado', nome: 'Ocultado', desc: 'Inimigo −1 passo para te atacar (total: −2 passos).', passos: 0, aplica: null }
];
export const condicao = (id) => CONDICOES.find((c) => c.id === id);

/**
 * Soma os passos de condições ativas e marcas permanentes (lesões/traumas) para um teste.
 *  attr: atributo-base do teste · ataque: é um ataque?
 */
export function ajustePassos({ condicoes = [], marcas = [], attr, ataque = false }) {
  const fontes = [];
  condicoes.forEach((id) => {
    const c = condicao(id);
    if (!c || !c.passos || !c.aplica) return;
    if (c.aplica === 'todos' || (c.aplica === 'fisico' && attr === 'Físico') || (c.aplica === 'ataque' && ataque)) fontes.push({ nome: c.nome, passos: c.passos, id: c.id, proximo: !!c.proximo });
  });
  marcas.forEach((m) => {
    if (m.curada || !m.passos || !m.atr) return;
    if (m.atr === 'Todos' || m.atr === attr) fontes.push({ nome: m.nome, passos: m.passos });
  });
  return { passos: fontes.reduce((s, f) => s + f.passos, 0), fontes };
}

export const FALHA_CRITICA_D8 = ['Vexame', 'Físico −1 passo', 'Mente −1 passo', 'Emoção −1 passo', 'Perde 1d4 PV', 'Perde 1d4 PD', 'Perde um item', 'Nada acontece'];

export function lesaoD20(v) {
  if (v <= 4) return { tipo: 'morte', texto: 'Morte súbita' };
  if (v <= 9) return { tipo: 'morteLenta', texto: 'Morte lenta — resta 1 última rodada' };
  if (v <= 18) return { tipo: 'sequela', texto: 'Sequelas permanentes' };
  if (v === 19) return { tipo: 'contusao', texto: 'Contusão' };
  return { tipo: 'recupera', texto: 'Recupera 1 PV' };
}
export function traumaD20(v) {
  if (v <= 4) return { tipo: 'colapso', texto: 'Colapso total — personagem perdido' };
  if (v <= 14) return { tipo: 'trauma', texto: 'Trauma até ser curado' };
  if (v <= 17) return { tipo: 'pavor', texto: 'Recebe dado de pavor' };
  if (v <= 19) return { tipo: 'perdeAcao', texto: 'Perde a próxima ação' };
  return { tipo: 'recupera', texto: 'Recupera 1 PD' };
}

export const BENEFICIO_REL = {
  1: { nome: 'Afinidade', lados: 6, outro: null },
  2: { nome: 'Vínculo', lados: 8, outro: { texto: 'Ação: a pessoa recupera 2d4 PD', dados: [4, 4] } },
  3: { nome: 'Devoção', lados: 12, outro: { texto: 'Ação: a pessoa recupera 2d6 PD · ação extra se ela estiver em perigo', dados: [6, 6] } }
};

/**
 * Rola um teste.
 *  base:   [{ lados, papel, passo? }]  dados do atributo e da perícia (passo=true recebe os ±passos)
 *  extras: [{ lados, papel }]          dados bônus (mirar, relação, defender-se…)
 *  pavor:  lados do dado de pavor (0 = sem) · pavorBonus: gastou 5 PD, pavor vira dado bônus
 *  modDano: modificador da arma (ataques)
 */
export function rolarTeste({ nome, base, extras = [], passos = 0, dt = 0, pavor = 0, pavorBonus = false, modDano = null }) {
  let ds = base.map((d) => ({ ...d, lados: d.passo ? passo(d.lados, passos) : d.lados }));
  const bonus = [...extras];
  if (pavor && pavorBonus) bonus.push({ lados: pavor, papel: 'Pavor (bônus)' });
  const vagas = REGRAS.maxDadosRolados - ds.length - (pavor && !pavorBonus ? 1 : 0);
  ds = ds.concat(bonus.slice(0, Math.max(0, vagas)));
  ds.forEach((d) => { d.valor = rnd(d.lados); });

  let dp = null;
  if (pavor && !pavorBonus) {
    dp = { lados: pavor, papel: 'Pavor', pavor: true, valor: rnd(pavor) };
    ds.forEach((d) => { if (d.valor < dp.valor) d.anulado = true; });
  }
  const validos = ds.filter((d) => !d.anulado).sort((a, b) => b.valor - a.valor);
  validos.forEach((d, i) => { if (i >= REGRAS.maxDadosSomados) d.fora = true; });
  const somados = validos.filter((d) => !d.fora);
  const total = somados.reduce((s, d) => s + d.valor, 0);
  const ra = validos.length ? validos[0].valor : 0;
  const rb = validos.length ? validos[validos.length - 1].valor : 0;

  const contagem = {};
  validos.forEach((d) => { contagem[d.valor] = (contagem[d.valor] || 0) + 1; });
  const falhaCritica = ds.every((d) => d.valor === 1) || (!!dp && validos.length === 0);
  const sucessoCritico = !falhaCritica && Object.entries(contagem).some(([v, n]) => n >= 2 && +v >= 6);

  const r = { nome, dados: dp ? [...ds, dp] : ds, total, ra, rb, dt, falhaCritica, sucessoCritico, id: Date.now() + Math.random() };
  if (falhaCritica) r.sucesso = false;
  else if (sucessoCritico) r.sucesso = true;
  else if (dt) r.sucesso = total >= dt;
  if (dp && dp.valor === 1) r.pavorAcabou = true;
  if (falhaCritica) { const v = rnd(8); r.consequencia = { v, texto: FALHA_CRITICA_D8[v - 1] }; }
  if (modDano != null && r.sucesso !== false) {
    // Sucesso crítico em ataque: soma as duas maiores rolagens
    r.dano = (sucessoCritico && validos.length > 1 ? validos[0].valor + validos[1].valor : ra) + modDano;
  }
  return r;
}

export const baseDaPericia = (c, pericia) => {
  const attr = attrDe(pericia);
  return [{ lados: c.atr[attr] || 6, papel: attr }, { lados: c.pericias[pericia] || 4, papel: pericia, passo: true }];
};

// Arma: "Corpo a corpo, dano RA+3" · "À distância, dano RA+1" · "(Sobrevivência)" força a perícia
export function infoArma(item) {
  const det = item.det || '';
  const m = det.match(/RA\s*\+\s*(\d+)/i);
  const entre = det.match(/\(([^)]+)\)/);
  const distancia = /dist/i.test(det);
  let pericia = distancia ? 'Pontaria' : 'Luta';
  if (entre && attrDe(entre[1].trim())) pericia = entre[1].trim();
  return { pericia, mod: m ? +m[1] : 0, distancia };
}
