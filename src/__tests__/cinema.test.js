import { describe, it, expect } from 'vitest';
import { criarTrilho, teclaValida, TONS } from '../grid/cinema.js';

// o mestre filma numa linha reta, com velocidade constante, e as mensagens chegam com atraso irregular
const filmar = (hz, jitter) => {
  const T = criarTrilho(), envios = []; let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let t = 0; t <= 4000; t += 1000 / hz) envios.push({ t: 50000 + t, chega: 900000 + t + 60 + r() * jitter, p: [t / 200, 2, 0], a: [t / 200, 0, 5] });
  envios.sort((a, b) => a.chega - b.chega); const passos = []; let i = 0, ant = null;
  for (let q = 900000; q < 904400; q += 1000 / 60) { while (i < envios.length && envios[i].chega <= q) { const e = envios[i++]; T.por(e.t, e.p, e.a, e.chega); } const x = T.em(q); if (x && ant !== null && q > 901200 && q < 903700) passos.push(x.p[0] - ant); if (x) ant = x.p[0]; }
  return passos;
};
describe('câmera que acompanha o mestre', () => {
  for (const jitter of [0, 40, 90]) it('anda por igual em todos os quadros, com internet oscilando ' + jitter + ' ms', () => {
    const p = filmar(11, jitter), media = p.reduce((a, b) => a + b, 0) / p.length; expect(media).toBeCloseTo(1 / 12, 2);
    expect(Math.min(...p)).toBeGreaterThanOrEqual(-1e-9); // nunca volta
    const parados = p.filter((x) => x < media * 0.25).length, saltos = p.filter((x) => x > media * 2.5).length; expect((parados + saltos) / p.length).toBeLessThan(0.06);
  });
  it('depois de parada, volta a andar sem pular', () => { const T = criarTrilho(); T.por(1000, [0, 0, 0], [0, 0, 1], 1000); T.em(1500); T.por(6000, [0.2, 0, 0], [0, 0, 1], 6000); expect(T.em(6005).p[0]).toBeLessThan(0.01); expect(T.em(6900).p[0]).toBeCloseTo(0.2); });
  it('corte seco não vira um voo pelo mapa', () => { const T = criarTrilho(); T.por(1000, [0, 0, 0], [0, 0, 1], 1000); T.por(1090, [80, 0, 0], [80, 0, 1], 1090); expect(T.em(1100).p[0]).toBe(80); });
  it('mensagem fora de ordem ou estragada é ignorada', () => { const T = criarTrilho(); T.por(1000, [NaN, 0, 0], [0, 0, 1], 1000); expect(T.vazio).toBe(true); T.por(2000, [1, 0, 0], [0, 0, 1], 2000); T.por(1500, [9, 0, 0], [0, 0, 1], 2010); expect(T.em(5000).p[0]).toBe(1); });
});
describe('preferências', () => {
  it('a tecla de apontar não rouba outra função', () => { expect(teclaValida('f')).toBe(true); expect(teclaValida('b')).toBe(true); ['w', 'h', 'c', 'z', 'x', 'G', '1', ''].forEach((k) => expect(teclaValida(k)).toBe(false)); });
  it('toda cor de cena está completa', () => Object.values(TONS).forEach((t) => { expect(t.tom).toHaveLength(3); expect(t.sat).toBeGreaterThan(0); }));
});
