import { describe, it, expect } from 'vitest';
import { aplicarPreset, caminho, bloqueios } from '../grid/mapas.js';
import { ALCANCE, ALCANCE_NICHO, NICHOS, ORDEM, acoesPerto, aplicarRuna, naMao, nichoEm, ondeEsta, paredesDe, runasDe, situacao, temRunas, tipoDe } from '../grid/runas.js';

// a gruta pronta, com um personagem
const gruta = () => { const t = aplicarPreset({ tokens: [], cenas: [] }, 'cruachan_gruta'); t.tokens = [{ id: 'pj1', tipo: 'pj', dono: 'u1', x: 30, z: 26 }]; return t; };
const runa = (t, tipo) => runasDe(t).find((p) => tipoDe(p) === tipo);
const ir = (t, x, z) => { Object.assign(t.tokens[0], { x, z }); };
// leva a pedra até a frente da parede e encaixa no nicho i
const encaixar = (t, tipo, i) => {
  const p = runa(t, tipo), o = ondeEsta(t, p); ir(t, Math.round(o.x), Math.round(o.z) + 1);
  expect(aplicarRuna(t, { acao: 'pegar', peca: p.id, t: 'pj1' })).toBe('');
  const w = paredesDe(t)[0], n = nichoEm(w, i); ir(t, Math.round(n.x), Math.round(n.z) + 1);
  expect(aplicarRuna(t, { acao: 'por', peca: p.id, t: 'pj1', parede: w.id, nicho: i })).toBe('');
};

describe('enigma das runas', () => {
  it('a gruta tem a parede dos seis nichos e as seis pedras, uma de cada', () => {
    const t = gruta();
    expect(temRunas(t)).toBe(true);
    expect(paredesDe(t)).toHaveLength(1);
    expect(runasDe(t).map(tipoDe).sort()).toEqual([...ORDEM].sort());
    expect(NICHOS).toHaveLength(6);
    // os nichos vão da esquerda para a direita (olhando a parede de frente, que é o sul)
    const w = paredesDe(t)[0], xs = NICHOS.map((_, i) => nichoEm(w, i).x);
    xs.slice(1).forEach((x, i) => expect(x).toBeGreaterThan(xs[i]));
  });

  it('de longe não pega; de perto pega e a pedra vai para a mão', () => {
    const t = gruta(), p = runa(t, 'sol');
    ir(t, 20, 30);
    expect(aplicarRuna(t, { acao: 'pegar', peca: p.id, t: 'pj1' })).toMatch(/longe/i);
    const o = ondeEsta(t, p); ir(t, Math.round(o.x) + 1, Math.round(o.z));
    expect(Math.hypot(t.tokens[0].x - o.x, t.tokens[0].z - o.z)).toBeLessThanOrEqual(ALCANCE);
    expect(aplicarRuna(t, { acao: 'pegar', peca: p.id, t: 'pj1' })).toBe('');
    expect(naMao(t, 'pj1').map((q) => q.id)).toEqual([p.id]);
    expect(ondeEsta(t, p).onde).toBe('mao');
    expect(p.orig).toBeTruthy();
  });

  it('outro personagem não tira a pedra da mão de quem pegou', () => {
    const t = gruta(), p = runa(t, 'rio'); t.tokens.push({ id: 'pj2', tipo: 'pj', dono: 'u2', x: 0, z: 0 });
    const o = ondeEsta(t, p); ir(t, Math.round(o.x), Math.round(o.z) + 1); Object.assign(t.tokens[1], { x: Math.round(o.x) + 1, z: Math.round(o.z) });
    expect(aplicarRuna(t, { acao: 'pegar', peca: p.id, t: 'pj1' })).toBe('');
    expect(aplicarRuna(t, { acao: 'pegar', peca: p.id, t: 'pj2' })).toMatch(/outra pessoa/i);
  });

  it('encaixa no nicho só de perto da parede, e um nicho cabe uma pedra', () => {
    const t = gruta(), w = paredesDe(t)[0];
    encaixar(t, 'sol', 0);
    expect(situacao(t, w).nichos[0]).toBe('sol');
    const p = runa(t, 'nuvem'), o = ondeEsta(t, p); ir(t, Math.round(o.x), Math.round(o.z));
    expect(aplicarRuna(t, { acao: 'pegar', peca: p.id, t: 'pj1' })).toBe('');
    expect(aplicarRuna(t, { acao: 'por', peca: p.id, t: 'pj1', parede: w.id, nicho: 1 })).toMatch(/perto/i);
    const n = nichoEm(w, 0); ir(t, Math.round(n.x), Math.round(n.z) + 1);
    expect(Math.hypot(t.tokens[0].x - n.x, t.tokens[0].z - n.z)).toBeLessThanOrEqual(ALCANCE_NICHO);
    expect(aplicarRuna(t, { acao: 'por', peca: p.id, t: 'pj1', parede: w.id, nicho: 0 })).toMatch(/já tem/i);
  });

  it('na ordem da parede (sol, nuvem, montanha, árvore, terra, rio) a parede acende; fora dela, não', () => {
    const t = gruta(), w = paredesDe(t)[0];
    ['nuvem', 'sol', 'montanha', 'arvore', 'terra', 'rio'].forEach((k, i) => encaixar(t, k, i));
    let s = situacao(t, w); expect(s.cheio).toBe(true); expect(s.certo).toBe(false);
    // tira as duas primeiras e troca de lugar
    const nichoDe = (k) => runa(t, k).nicho; const a = runa(t, 'nuvem'), b = runa(t, 'sol');
    const n0 = nichoEm(w, 0); ir(t, Math.round(n0.x), Math.round(n0.z) + 1);
    expect(aplicarRuna(t, { acao: 'pegar', peca: a.id, t: 'pj1' })).toBe('');
    expect(aplicarRuna(t, { acao: 'pegar', peca: b.id, t: 'pj1' })).toBe('');
    expect(naMao(t, 'pj1')).toHaveLength(2);
    expect(aplicarRuna(t, { acao: 'por', peca: b.id, t: 'pj1', parede: w.id, nicho: 0 })).toBe('');
    expect(aplicarRuna(t, { acao: 'por', peca: a.id, t: 'pj1', parede: w.id, nicho: 1 })).toBe('');
    expect(nichoDe('sol')).toBe(0);
    s = situacao(t, w); expect(s.certo).toBe(true);
  });

  it('largar deixa a pedra no chão onde o personagem está; recolocar devolve tudo aos esconderijos', () => {
    const t = gruta(), p = runa(t, 'terra'), q = runa(t, 'arvore'), antes = { x: p.x, z: p.z };
    const o = ondeEsta(t, p); ir(t, Math.round(o.x) - 1, Math.round(o.z));
    expect(aplicarRuna(t, { acao: 'pegar', peca: p.id, t: 'pj1' })).toBe('');
    ir(t, 33, 30);
    expect(aplicarRuna(t, { acao: 'largar', peca: p.id, t: 'pj1' })).toBe('');
    expect([p.x, p.z, p.com]).toEqual([33, 30, undefined]);
    encaixar(t, 'arvore', 3);
    expect(aplicarRuna(t, { acao: 'recolocar' })).toBe('');
    expect([p.x, p.z]).toEqual([antes.x, antes.z]);
    expect(q.parede).toBeUndefined(); expect(q.orig).toBeUndefined();
    expect(aplicarRuna(t, { acao: 'recolocar' })).toMatch(/já estão/i);
  });

  it('o boneco que saiu do mapa larga a pedra onde ela estava (e outro pode pegar)', () => {
    const t = gruta(), p = runa(t, 'sol'), o = ondeEsta(t, p); ir(t, Math.round(o.x), Math.round(o.z) + 1);
    expect(aplicarRuna(t, { acao: 'pegar', peca: p.id, t: 'pj1' })).toBe('');
    t.tokens = [{ id: 'pj2', tipo: 'pj', x: p.x, z: p.z + 1 }];
    expect(ondeEsta(t, p).onde).toBe('chao');
    expect(aplicarRuna(t, { acao: 'pegar', peca: p.id, t: 'pj2' })).toBe('');
  });

  it('acoesPerto: perto da pedra oferece pegar; com a pedra na mão, diante da parede, oferece encaixar', () => {
    const t = gruta(), p = runa(t, 'sol'), o = ondeEsta(t, p); ir(t, Math.round(o.x), Math.round(o.z) + 1);
    expect(acoesPerto(t, t.tokens[0])[0]).toMatchObject({ acao: 'pegar', peca: p.id });
    aplicarRuna(t, { acao: 'pegar', peca: p.id, t: 'pj1' });
    const w = paredesDe(t)[0], n = nichoEm(w, 2); ir(t, Math.round(n.x), Math.round(n.z) + 1);
    expect(acoesPerto(t, t.tokens[0])[0]).toMatchObject({ acao: 'por', peca: p.id, parede: w.id });
  });

  it('da entrada se chega andando até cada esconderijo (a plataforma pelas lajes de escalada) e até a parede', () => {
    const t = gruta(), e = { x: t.entrada[0], z: t.entrada[1] }, b = bloqueios(t);
    expect(b.has(e.x + ',' + e.z)).toBe(false);
    const chega = (x, z, alc) => { for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) { const c = { x: Math.round(x) + dx, z: Math.round(z) + dz }; if (Math.hypot(c.x - x, c.z - z) <= alc && !b.has(c.x + ',' + c.z) && caminho(t, e, c)) return true; } return false; };
    runasDe(t).forEach((p) => { const o = ondeEsta(t, p); expect(chega(o.x, o.z, ALCANCE), tipoDe(p)).toBe(true); });
    const w = paredesDe(t)[0]; NICHOS.forEach((_, i) => { const n = nichoEm(w, i); expect(chega(n.x, n.z, ALCANCE_NICHO), 'nicho ' + i).toBe(true); });
  });

  it('cada pedra está no ponto de interesse do livro', () => {
    const t = gruta(), poi = (n) => t.pecas.find((p) => p.poi === n), perto = (k, n) => { const r = runa(t, k), q = poi(n); return Math.hypot(r.x - q.x, r.z - q.z); };
    expect(perto('arvore', '1')).toBeLessThan(3); expect(perto('rio', '2')).toBeLessThan(2); expect(perto('sol', '3')).toBeLessThan(2);
    expect(perto('nuvem', '4.2')).toBeLessThan(2); expect(perto('terra', '6')).toBeLessThan(2.5); expect(perto('montanha', '6')).toBeLessThan(2.5);
    ['1', '2', '3', '4', '4.1', '4.2', '5', '5.1', '5.2', '6', '7'].forEach((n) => expect(poi(n), n).toBeTruthy());
  });
});
