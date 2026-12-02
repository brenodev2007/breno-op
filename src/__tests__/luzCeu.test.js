import { describe, expect, it } from 'vitest';
import { LUZ, abrirLuz, andarLuz } from '../grid/luzCeu.js';

const dia = { sol: '#ffeccb', forca: 3.9, ceu: 0.42, fundo: '#a9b7bd', topo: '#4f7fa8', chao: '#8d9468', reflexo: 0.45, solPos: [0.6, 0.72, -0.28] };
const noite = { sol: '#9db4e6', forca: 0.55, ceu: 0.13, fundo: '#1a2436', topo: '#070a14', chao: '#3c4557', reflexo: 0.16, solPos: [-0.3, 1, -0.4] };

describe('passagem do dia para a noite', () => {
  it('anda sem saltos e termina na noite', () => {
    abrirLuz('dia', 'a'); andarLuz(dia, 'dia', 1, 'a', null, 0);
    expect(LUZ.forca).toBeCloseTo(3.9);
    const p = { id: 1, para: 'noite', seg: 10 }; let antes = LUZ.forca;
    for (let t = 100; t <= 10200; t += 100) {
      andarLuz(noite, 'noite', 1, 'a', p, t);
      expect(Math.abs(LUZ.forca - antes)).toBeLessThan(0.1); antes = LUZ.forca;
    }
    expect(LUZ.k).toBe(1); expect(LUZ.forca).toBeCloseTo(0.55);
  });
  it('voltar no meio parte de onde está', () => {
    abrirLuz('dia', 'b'); andarLuz(dia, 'dia', 1, 'b', null, 0);
    const p = { id: 2, para: 'noite', seg: 10 }; andarLuz(noite, 'noite', 1, 'b', p, 0); andarLuz(noite, 'noite', 1, 'b', p, 5000);
    const f = LUZ.forca; andarLuz(dia, 'dia', 1, 'b', { id: 3, para: 'dia', seg: 10 }, 5010);
    expect(LUZ.forca).toBeCloseTo(f, 2); expect(f).toBeLessThan(3.5);
  });
  it('sem o pedido do mestre, ou ao trocar de mapa, é na hora', () => {
    abrirLuz('dia', 'c'); andarLuz(dia, 'dia', 1, 'c', null, 0);
    andarLuz(noite, 'noite', 1, 'c', { id: 3, para: 'noite', seg: 10 }, 10); // pedido antigo, já usado
    expect(LUZ.forca).toBeCloseTo(0.55);
    andarLuz(dia, 'dia', 1, 'd', { id: 9, para: 'dia', seg: 30 }, 20);
    expect(LUZ.forca).toBeCloseTo(3.9);
  });
});
