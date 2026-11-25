// ============================================================
//  REGRAS DO SISTEMA — ajuste aqui conforme o livro.
//  Valores marcados com (CONFERIR) foram suposições, porque o
//  livro não estava disponível ao criar o app.
// ============================================================
import { PERICIAS_BASE } from './data.js';
import { rnd } from './store.js';

export const REGRAS = {
  dtPadrao: 7,                    // DT comum citada nas habilidades (ex.: Medicina DT 7)
  dts: [0, 5, 7, 9, 11, 13, 15],  // opções de DT na ficha (0 = sem DT)
  morte: {                        // (CONFERIR) teste ao chegar a 0 PV
    pericia: 'Vigor',
    dt: 7,
    sucessosParaEstabilizar: 3,
    falhasParaMorrer: 3,
    pvAoEstabilizar: 0
  },
  armadura: { reducaoPorPonto: 10 }, // "1 ponto gasto reduz 10 de dano"
  acoesPorRodada: ['Ação', 'Movimento', 'Reação'], // (CONFERIR)
  duracaoAnimacaoMs: 900
};

export const attrDe = (pericia) => (PERICIAS_BASE.find((p) => p[0] === pericia) || [])[1];

/**
 * Rola um conjunto de dados.
 * dados: [{ lados, papel }]  ·  pavor: lados do dado de pavor (0 = nenhum)
 * Regra de pavor: dados com resultado MENOR que o pavor são anulados; total 0 = falha crítica.
 * O resultado alto (RA) é o maior dado que valeu.
 */
export function rolar({ nome, dados, pavor = 0, dt = 0, bonusDano = null }) {
  const ds = dados.map((d) => ({ ...d, valor: rnd(d.lados) }));
  let dp = null;
  if (pavor) {
    dp = { lados: pavor, valor: rnd(pavor), papel: 'Pavor', pavor: true };
    ds.forEach((d) => { if (d.valor < dp.valor) d.anulado = true; });
  }
  const validos = ds.filter((d) => !d.anulado);
  const total = validos.reduce((s, d) => s + d.valor, 0);
  const ra = validos.reduce((m, d) => Math.max(m, d.valor), 0);
  const r = { nome, dados: dp ? [...ds, dp] : ds, total, ra, dt, id: Date.now() + Math.random() };
  r.falhaCritica = !!pavor && total === 0;
  if (dt) r.sucesso = !r.falhaCritica && total >= dt;
  if (bonusDano != null && !r.falhaCritica && r.sucesso !== false) r.dano = ra + bonusDano;
  return r;
}

export function rolarPericia(c, pericia, { pavor = 0, dt = 0, bonusDano = null, nome } = {}) {
  const attr = attrDe(pericia);
  return rolar({
    nome: nome || pericia + (c.esp?.[pericia] ? ` (${c.esp[pericia]})` : ''),
    dados: [{ lados: c.pericias[pericia] || 4, papel: pericia }, { lados: c.atr[attr] || 6, papel: attr }],
    pavor, dt, bonusDano
  });
}

// Lê a descrição da arma: "Corpo a corpo, dano RA+3", "À distância (Sobrevivência), dano RA+1"
export function infoArma(item) {
  const det = item.det || '';
  const m = det.match(/RA\s*\+\s*(\d+)/i);
  const entre = det.match(/\(([^)]+)\)/);
  let pericia = 'Luta';
  if (entre && attrDe(entre[1].trim())) pericia = entre[1].trim();
  else if (/dist/i.test(det)) pericia = 'Pontaria';
  return { pericia, bonus: m ? +m[1] : 0 };
}
