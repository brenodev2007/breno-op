import { describe, it, expect } from 'vitest';
import { CATALOGO } from '../grid/catalogo.js';
import { BASES, MATERIAIS, casasDaPeca } from '../grid/construcao.js';
import { revelaveis } from '../grid/lanterna.js';
import { bloqueios } from '../grid/mapas.js';
import { MAPAS, bloqueiosDe, caminho, ajustarMapa, aplicarPreset, casaLivre } from '../grid/mapas.js';

describe('mapas grandes', () => {
  for (const [k, m] of Object.entries(MAPAS)) {
    it(k + ': entrada e NPCs em casas livres, e todo NPC é alcançável', () => {
      const e = { x: m.entrada[0], z: m.entrada[1] }, b = bloqueiosDe(k);
      expect(b.has(e.x + ',' + e.z)).toBe(false);
      m.npcs.forEach((n) => { expect(b.has(n.x + ',' + n.z)).toBe(false); expect(caminho({ preset: k, ...m }, e, n), n.nome).not.toBeNull(); });
    });
    it(k + ': móveis dentro do mapa', () => {
      bloqueiosDe(k).forEach((s) => { const [x, z] = s.split(',').map(Number); expect(x >= 0 && z >= 0 && x < m.cols && z < m.rows, s).toBe(true); });
    });
  }
  it('floresta: a ponte liga as duas margens', () => {
    const f = { preset: 'floresta', ...MAPAS.floresta, tokens: [] };
    expect(caminho(f, { x: 20, z: 31 }, casaLivre(f, { x: 41, z: 17 }))).not.toBeNull();
  });
  it('caminho contorna a parede e cada passo é vizinho', () => {
    const p = caminho({ preset: 'mansao', ...MAPAS.mansao }, { x: 10, z: 10 }, { x: 14, z: 11 });
    let a = { x: 10, z: 10 };
    p.forEach((c) => { expect(Math.max(Math.abs(c.x - a.x), Math.abs(c.z - a.z))).toBe(1); expect(bloqueiosDe('mansao').has(c.x + ',' + c.z)).toBe(false); a = c; });
    expect(a).toEqual({ x: 14, z: 11 });
  });
  it('mapa antigo cresce uma única vez e mantém as posições relativas', () => {
    const t = ajustarMapa({ cols: 20, rows: 14, nevoa: ['0,0'], tokens: [{ id: 'a', x: 1, z: 1 }], luzes: [{ x: 2, z: 2 }] });
    expect([t.cols, t.rows]).toEqual([40, 28]);
    expect(t.tokens[0]).toMatchObject({ x: 11, z: 8 });
    expect(t.luzes[0]).toEqual({ x: 12, z: 9 });
    expect(t.nevoa).toEqual(['10,7']);
    expect(ajustarMapa(t)).toBe(t);
  });
  it('mapa com imagem enviada não muda de tamanho', () => {
    expect(ajustarMapa({ cols: 20, rows: 14, mapa: 'x.jpg', tokens: [] }).cols).toBe(20);
  });
  it('preset leva os PJs para casas livres distintas', () => {
    const t = aplicarPreset({ tokens: [1, 2, 3].map((i) => ({ id: 'p' + i, tipo: 'pj', x: 0, z: 0 })) }, 'taverna');
    expect(new Set(t.tokens.map((k) => k.x + ',' + k.z)).size).toBe(t.tokens.length);
  });
});

describe('mapas editáveis', () => {
  for (const k of Object.keys(BASES)) it(k + ': peças conhecidas, dentro do mapa, e NPCs alcançáveis', () => {
    const t = aplicarPreset({ tokens: [] }, k), e = { x: MAPAS[k].entrada[0], z: MAPAS[k].entrada[1] }, b = bloqueios(t);
    t.pecas.forEach((p) => { expect(CATALOGO[p.k], p.k).toBeTruthy(); casasDaPeca(p).forEach(([x, z]) => expect(x >= 0 && z >= 0 && x < t.cols && z < t.rows, p.k + x + ',' + z).toBe(true)); });
    [...Object.values(t.muros), ...Object.values(t.pisos), t.piso].forEach((m) => expect(MATERIAIS[m], m).toBeTruthy());
    expect(b.has(e.x + ',' + e.z)).toBe(false);
    t.tokens.forEach((n) => { expect(b.has(n.x + ',' + n.z), n.nome).toBe(false); expect(caminho(t, e, n), n.nome).not.toBeNull(); });
  });
  it('trocar para um cenário fixo limpa o que foi construído', () => {
    const t = aplicarPreset(aplicarPreset({ tokens: [] }, 'vila'), 'taverna');
    expect([t.muros, t.pecas, t.piso, t.preset]).toEqual([undefined, undefined, undefined, 'taverna']);
  });
});
describe('lanternas', () => {
  const todas = () => { const l = []; for (let x = 0; x < 21; x++) for (let z = 0; z < 21; z++) l.push(x + ',' + z); return l; };
  const t = (tipo, olhar = 0, ligada = true) => ({ x: 10, z: 10, olhar, lanterna: { tipo, ligada } });
  it('tocha ilumina em volta e respeita o alcance', () => { const r = revelaveis({ nevoa: todas() }, t('tocha')); expect(r[0]).toBe('10,10'); expect(r).toContain('10,5'); expect(r).toContain('15,10'); expect(r).not.toContain('10,4'); });
  it('lanterna ilumina só para onde o boneco olha', () => { const r = revelaveis({ nevoa: todas() }, t('lanterna', 0)); expect(r).toContain('10,20'); expect(r).not.toContain('10,5'); });
  it('parede tampa a luz, mas a própria parede aparece', () => { const r = revelaveis({ nevoa: todas(), muros: { '10,12': 'pedra' } }, t('tocha')); expect(r).toContain('10,12'); expect(r).not.toContain('10,14'); });
  it('apagada não revela nada', () => expect(revelaveis({ nevoa: todas() }, t('tocha', 0, false))).toEqual([]));
});
