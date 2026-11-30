import { describe, it, expect } from 'vitest';
import { diferenca, aplicar, reaplicar } from '../grid/sincronia.js';
import { bloqueios, caminho } from '../grid/mapas.js';
import { CATALOGO } from '../grid/catalogo.js';

const base = () => ({ cols: 10, rows: 10, tokens: [{ id: 'a', x: 1, z: 1 }, { id: 'b', x: 2, z: 2, luz: 3 }], pecas: [], muros: { '0,0': 'pedra', '1,0': 'tijolo' }, nevoa: ['1,1', '2,2'], brilho: 1, mapa: 'x.jpg' });
const muda = (fn) => { const n = JSON.parse(JSON.stringify(base())); fn(n); return n; };
const ordena = (t) => ({ ...t, nevoa: [...t.nevoa].sort() });

describe('diferenças do tabuleiro', () => {
  it('nada mudou', () => expect(diferenca(base(), base())).toBeNull());
  it('ida e volta de todo tipo de mudança', () => {
    const b = muda((n) => { n.tokens[0].x = 7; n.tokens.splice(1, 1); n.tokens.push({ id: 'c', x: 0, z: 0 }); n.pecas.push({ id: 'p', k: 'x' }); delete n.muros['0,0']; n.muros['5,5'] = 'reboco'; n.nevoa = ['2,2', '9,9']; n.brilho = 2; delete n.mapa; n.agua = { '1,1': 'rio' }; });
    expect(ordena(aplicar(base(), diferenca(base(), b)))).toEqual(ordena(b));
  });
  it('manda só o campo que mudou', () => expect(diferenca(base(), muda((n) => { n.tokens[0].x = 5; }))).toEqual({ l: { tokens: { s: { a: { x: 5 } }, a: [], d: [] } } }));
  it('edição do mestre não desfaz o movimento do jogador', () => {
    const p = diferenca(base(), muda((n) => { n.muros['3,3'] = 'pedra'; n.tokens[1].luz = 9; }));
    const servidor = muda((n) => { n.tokens[0].x = 8; n.tokens[1].x = 6; });
    const r = aplicar(servidor, p);
    expect(r.tokens).toEqual([{ id: 'a', x: 8, z: 1 }, { id: 'b', x: 6, z: 2, luz: 9 }]); expect(r.muros['3,3']).toBe('pedra');
  });
  it('mexer num item que já saiu não o ressuscita pela metade', () => expect(aplicar(muda((n) => { n.tokens = []; }), { l: { tokens: { s: { a: { x: 3 } }, a: [], d: [] } } }).tokens).toEqual([]));
  it('estado atrasado do banco + fila = estado atual', () => {
    const s1 = muda((n) => { n.brilho = 2; }), s2 = { ...s1, tokens: [] };
    expect(reaplicar(base(), [{ p: diferenca(base(), s1) }, { p: diferenca(s1, s2) }])).toEqual(s2);
  });
  it('itens novos mantêm a ordem em que foram colocados', () => { const b = muda((n) => { n.pecas = ['z', 'a', 'm'].map((id) => ({ id })); }); expect(aplicar(base(), diferenca(base(), b)).pecas.map((x) => x.id)).toEqual(['z', 'a', 'm']); });
  it('não altera o original', () => { const a = base(), c = JSON.stringify(a); aplicar(a, diferenca(a, muda((n) => { n.muros = {}; n.nevoa = []; n.tokens = []; }))); expect(JSON.stringify(a)).toBe(c); });
});
describe('água e elementos', () => {
  const rio = () => { const agua = {}; for (let z = 0; z < 10; z++) agua['5,' + z] = 'rio'; return { cols: 10, rows: 10, tokens: [], agua }; };
  it('rio bloqueia e ponte libera', () => {
    expect(caminho(rio(), { x: 2, z: 5 }, { x: 8, z: 5 })).toBeNull();
    expect(caminho({ ...rio(), pecas: [{ id: 'p', k: 'ponte', x: 5, z: 5 }] }, { x: 2, z: 5 }, { x: 8, z: 5 })).not.toBeNull();
  });
  it('pântano dá para atravessar', () => { const t = rio(); Object.keys(t.agua).forEach((k) => { t.agua[k] = 'pantano'; }); expect(bloqueios(t).size).toBe(0); });
  it('todo elemento tem nome, classificação e tipo', () => Object.entries(CATALOGO).forEach(([k, c]) => { expect(c.nome && c.temas.length && c.tipo, k).toBeTruthy(); }));
});
