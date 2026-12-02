import { describe, it, expect } from 'vitest';
import { quemSaiu } from '../grid/volta.js';
import { repartir } from '../grid/LuzesMao.jsx';

const M = { id: 'm', papel: 'mestre' }, J = { id: 'j', papel: 'jogador' };
describe('quem saiu da mesa', () => {
  it('sumiu: sai depois da tolerância, uma vez só', () => { const v = new Map(); quemSaiu(v, [M, J], 'm', 0); expect(quemSaiu(v, [M], 'm', 5000)).toEqual([]); expect(quemSaiu(v, [M], 'm', 6500)).toEqual(['j']); expect(quemSaiu(v, [M], 'm', 9000)).toEqual([]); });
  it('recarregou a página: fica', () => { const v = new Map(); quemSaiu(v, [M, J], 'm', 0); quemSaiu(v, [M], 'm', 4000); quemSaiu(v, [M, J], 'm', 5000); expect(quemSaiu(v, [M, J], 'm', 8000)).toEqual([]); });
  it('nunca entrou: o personagem posto pelo mestre fica', () => expect(quemSaiu(new Map(), [M], 'm', 99999)).toEqual([]));
  it('voltou para a espera (mestre pausou): fica', () => { const v = new Map(); quemSaiu(v, [M, J], 'm', 0); quemSaiu(v, [M, { ...J, espera: 1 }], 'm', 1000); expect(quemSaiu(v, [M], 'm', 20000)).toEqual([]); });
  it('a internet do mestre caiu: ninguém sai', () => { const v = new Map(); quemSaiu(v, [M, J], 'm', 0); expect(quemSaiu(v, [], 'm', 30000)).toEqual([]); expect(quemSaiu(v, [M], 'm', 31000)).toEqual([]); });
});
describe('luzes fixas', () => {
  const l = [5, 1, 3, 9].map((d) => ({ d }));
  it('as mais próximas ficam com as luzes', () => expect(new Set(repartir(l, [null, null], 2))).toEqual(new Set([l[1], l[2]])));
  it('quem já tem continua na mesma', () => { const s = repartir(l, [null, null], 2), a = [...s]; l[2].d = 0.5; expect(repartir(l, s, 2)).toEqual(a); });
  it('sobra vaga apagada', () => expect(repartir([l[0]], [null, null, null], 3)).toEqual([l[0], null, null]));
});
