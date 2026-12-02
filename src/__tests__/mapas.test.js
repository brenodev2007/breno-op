import { describe, it, expect } from 'vitest';
import { CATALOGO } from '../grid/catalogo.js';
import { BASES, MATERIAIS, casasDaPeca } from '../grid/construcao.js';
import { aberturas, fumacaViva } from '../grid/lanterna.js';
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
  const t = (tipo, olhar = 0, ligada = true, x = 10) => ({ id: 'a', x, z: 10, olhar, lanterna: { tipo, ligada } }), M = { cols: 21, rows: 21, fogLanterna: true };
  it('a tocha abre só em volta de quem a leva', () => { const r = aberturas(M, t('tocha')); expect(r['10,10']).toBe(1); expect(r['12,10']).toBe(1); expect(r['14,10']).toBeUndefined(); });
  it('a lanterna abre só para onde o boneco olha', () => { const r = aberturas(M, t('lanterna', 0)); expect(r['10,14']).toBe(1); expect(r['10,7']).toBeUndefined(); });
  it('parede tampa a luz, mas a própria parede aparece', () => { const r = aberturas({ ...M, muros: { '10,11': 'pedra' } }, t('tocha')); expect(r['10,11']).toBe(1); expect(r['10,12']).toBeUndefined(); });
  it('apagada não abre nada', () => expect(aberturas(M, t('tocha', 0, false))).toEqual({}));
  it('quem anda deixa a fumaça fechar atrás, sem mexer no que o mestre cobriu', () => { const nevoa = todas(), a = fumacaViva({ ...M, nevoa, tokens: [t('tocha')] }), b = fumacaViva({ ...M, nevoa, tokens: [t('tocha', 0, true, 16)] }); expect(a.fechadas.has('10,10')).toBe(false); expect(b.fechadas.has('10,10')).toBe(true); expect(b.fechadas.has('16,10')).toBe(false); expect(nevoa.length).toBe(441); });
  it('sem a permissão do mestre a luz não abre', () => expect(fumacaViva({ ...M, fogLanterna: false, nevoa: todas(), tokens: [t('tocha')] }).fechadas.size).toBe(441));
  it('mesma situação devolve o mesmo resultado (a cena não é refeita à toa)', () => { const x = { ...M, nevoa: todas(), tokens: [t('tocha')] }; expect(fumacaViva(x)).toBe(fumacaViva({ ...x, tokens: [...x.tokens, { id: 'z', x: 1, z: 1 }] })); });
});

describe('brejo', () => {
  const t = aplicarPreset({ tokens: [] }, 'brejo'), e = { x: MAPAS.brejo.entrada[0], z: MAPAS.brejo.entrada[1] };
  it('é todo água, sem piso, parede ou construção', () => { expect(Object.keys(t.agua).length).toBe(t.cols * t.rows); expect(Object.keys(t.muros).length + Object.keys(t.pisos).length).toBe(0); expect(t.pecas.every((p) => ['vegetacao', 'efeitos', 'iluminacao'].includes(CATALOGO[p.k].tipo) || p.k === 'corvo')).toBe(true); });
  it('da chegada se alcança o lago e o fim de todos os braços', () => [[42, 35], [13, 48], [71, 15], [15, 13], [68, 46], [50, 8], [55, 56]].forEach(([x, z]) => expect(caminho(t, e, casaLivre(t, { x, z })), x + ',' + z).not.toBeNull()));
  it('é sempre igual para todos', () => expect(BASES.brejo()).toEqual(BASES.brejo()));
});
