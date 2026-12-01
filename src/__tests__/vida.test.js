import { describe, it, expect } from 'vitest';
import { elencoComArquivos } from '../grid/elenco.js';
import { tokenDe } from '../grid/biblioteca.js';
import { ANIMAIS, passeio } from '../grid/Animais.jsx';
import { aplicarPreset, bloqueios } from '../grid/mapas.js';
import { casasInternas } from '../grid/construcao.js';
import { CATALOGO } from '../grid/catalogo.js';

let n = 0; const id = () => 'el' + n++;
const arq = (o) => ({ id: 'b1', nome: 'Lobo', imagens: ['a.webp'], imagem: 'a.webp', pvMax: 9, ...o });
describe('arquivo classificado vai para a aba certa', () => {
  it('inimigo e NPC entram no elenco; personagem e sem classe não', () => {
    const l = elencoComArquivos([], [arq({ classe: 'inimigo' }), arq({ id: 'b2', classe: 'npc' }), arq({ id: 'b3', classe: 'pj' }), arq({ id: 'b4' })], id);
    expect(l.map((x) => x.bib + x.tipo)).toEqual(['b1inimigo', 'b2npc']); expect(l[0]).toMatchObject({ nome: 'Lobo', pv: '9', imagem: 'a.webp' });
  });
  it('não repete nem fica salvando à toa', () => {
    const it0 = [arq({ classe: 'inimigo' })], l = elencoComArquivos([], it0, id), copia = (x) => JSON.parse(JSON.stringify(x));
    expect(elencoComArquivos(l, it0, id)).toBeNull(); expect(elencoComArquivos(copia(l), copia(it0), id)).toBeNull();
    const sem = [arq({ classe: 'npc', pvMax: undefined })]; expect(elencoComArquivos(copia(elencoComArquivos([], sem, id)), sem, id)).toBeNull();
  });
  it('trocar a classe muda de aba e mantém o que o mestre preparou', () => {
    const l = elencoComArquivos([], [arq({ classe: 'inimigo' })], id); l[0].notas = 'segredo'; l[0].lugares = [{ id: 'x' }];
    const q = elencoComArquivos(l, [arq({ classe: 'npc', nome: 'Cão' })], id); expect(q).toHaveLength(1); expect(q[0]).toMatchObject({ tipo: 'npc', nome: 'Cão', notas: 'segredo', lugares: [{ id: 'x' }] }); expect(elencoComArquivos(q, [arq({ classe: 'pj' })], id)).toEqual([]);
  });
  it('quem foi criado à mão, ou cujo arquivo sumiu, fica como está', () => expect(elencoComArquivos([{ id: 'm', tipo: 'npc', nome: 'À mão' }, { id: 'k', bib: 'sumiu', tipo: 'inimigo', nome: 'Velho' }], [], id)).toBeNull());
  it('PV mudado só na sessão não é desfeito', () => { const it0 = [arq({ classe: 'inimigo' })], l = elencoComArquivos([], it0, id); l[0].pv = '30'; expect(elencoComArquivos(l, it0, id)).toBeNull(); });
  it('o boneco não leva a classe', () => expect(tokenDe(arq({ classe: 'pj', tipo: 'pj' }), 't', 1, 1).classe).toBeUndefined());
});
describe('animais', () => {
  const t = aplicarPreset({ tokens: [] }, 'vila'); const semBichos = t.pecas.every((p) => !ANIMAIS[p.k]);
  ['vaca', 'boi', 'cavalo', 'cachorro', 'gato'].forEach((k, i) => t.pecas.push({ id: 'an' + i, k, x: 45 + (i % 3), z: 45 + i * 2, r: i, s: 1 }));
  const bichos = t.pecas.filter((p) => ANIMAIS[p.k]), b = bloqueios(t), d = casasInternas(t);
  it('continuam no Construir, mas a vila vem sem nenhum', () => { expect(semBichos).toBe(true); ['vaca', 'boi', 'cavalo', 'cachorro', 'gato'].forEach((k) => { expect(CATALOGO[k].tipo).toBe('animais'); }); });
  it('nascem em lugar livre', () => bichos.forEach((p) => expect(b.has(p.x + ',' + p.z) || d.has(p.x + ',' + p.z), p.k + p.x + ',' + p.z).toBe(false)));
  it('andam sem entrar em paredes, casas ou água, sem saltos, e voltam a descansar', () => bichos.forEach((p) => {
    const r = passeio(p, ANIMAIS[p.k], t); let ant = null, andou = 0, parou = 0;
    for (let ms = 1e12; ms < 1e12 + 120000; ms += 100) { const q = r(ms), k = Math.round(q.x) + ',' + Math.round(q.z); if (!q.anda) { expect(b.has(k) || d.has(k) || !!t.agua[k], p.k + k).toBe(false); parou++; } else andou++; if (ant) expect(Math.hypot(q.x - ant.x, q.z - ant.z), p.k).toBeLessThan(ANIMAIS[p.k].passo * 0.1 + 0.05); ant = q; }
    expect(parou).toBeGreaterThan(0); expect(andou, p.k).toBeGreaterThan(0);
  }));
  it('todos na mesa veem o bicho no mesmo lugar', () => { const p = bichos[0], a = passeio(p, ANIMAIS[p.k], t), c = passeio(p, ANIMAIS[p.k], JSON.parse(JSON.stringify(t))); for (let i = 0; i < 50; i++) expect(a(1e12 + i * 3777)).toEqual(c(1e12 + i * 3777)); });
});
