import { describe, it, expect } from 'vitest';
import { aplicarPreset } from '../grid/mapas.js';
import { criarAltura } from '../grid/relevo.js';
import { criarTopos } from '../grid/topos.js';
const celulaParaMundo = (x, z, cols, rows) => [x - cols / 2 + 0.5, z - rows / 2 + 0.5];

describe('topos pisáveis', () => {
  const t = aplicarPreset({ tokens: [], cenas: [] }, 'cruachan_gruta'), H = criarAltura(t), f = criarTopos(t.pecas, H, t.cols, t.rows);
  const em = (x, z) => { const [a, b] = celulaParaMundo(x, z, t.cols, t.rows); return [a, b]; };
  it('na beirada da plataforma e do patamar o boneco fica em cima da pedra, não afundado no relevo', () => {
    // beirada oeste da plataforma (x 37) e beirada do patamar da alcova
    for (const [x, z, alto] of [[37, 15, 2.7], [42, 10, 2.7], [42, 20, 2.7], [9, 18, 2], [19, 18, 2], [14, 14, 2]]) {
      const [a, b] = em(x, z); expect(f(a, b), x + ',' + z).toBeGreaterThan(alto); expect(f(a, b)).toBeGreaterThan(H.em(a, b) - 0.01);
    }
  });
  it('as lajes de escalada sobem em degraus de até 1 até a plataforma', () => {
    const h = [32, 33, 34, 35, 36].map((x) => { const [a, b] = em(x, 15); return Math.max(H.em(a, b), f(a, b)); });
    h.slice(1).forEach((y, i) => { expect(y).toBeGreaterThan(h[i]); expect(y - h[i]).toBeLessThanOrEqual(1); });
    expect(h[4]).toBeGreaterThan(2.7);
  });
  it('longe das peças não muda nada', () => { const [a, b] = em(28, 40); expect(f(a, b)).toBe(-Infinity); });
});
