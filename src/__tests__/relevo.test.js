import { describe, it, expect } from 'vitest';
import { criarAltura, acertar, sobe, ENTORNOS } from '../grid/relevo.js';
import { aplicarPreset, caminho } from '../grid/mapas.js';

describe('relevo', () => {
  it('mapa liso fica em zero, dentro e fora', () => { const H = criarAltura({ cols: 20, rows: 20 }); expect([H.em(0, 0), H.em(9, -9), H.em(80, 10)]).toEqual([0, 0, 0]); });
  it('morro sobe no centro e volta a zero longe dele', () => { const relevo = {}; for (let x = 8; x < 12; x++) for (let z = 8; z < 12; z++) relevo[x + ',' + z] = 3; const H = criarAltura({ cols: 20, rows: 20, relevo }); expect(H.em(0, 0)).toBeGreaterThan(2); expect(H.em(8, 8)).toBe(0); expect(H.topo).toBeGreaterThan(2); });
  it('rio escava o chão, mas a margem (solo) não muda', () => { const agua = {}; for (let z = 0; z < 20; z++) for (let x = 9; x < 12; x++) agua[x + ',' + z] = 'rio'; const H = criarAltura({ cols: 20, rows: 20, agua }); expect(H.em(0.5, 0)).toBeLessThan(-0.6); expect(H.solo(0.5, 0)).toBe(0); expect(H.leito(0.5, 0)).toBeGreaterThan(0.8); });
  for (const entorno of Object.keys(ENTORNOS)) it('entorno ' + entorno + ': o mapa não muda e a borda não tem degrau', () => { const H = criarAltura({ cols: 20, rows: 20, entorno }); expect(H.em(3, 3)).toBe(0); for (let i = 0; i < 80; i++) { const a = i * 0.0785; expect(Math.abs(H.em(Math.cos(a) * 14.2, Math.sin(a) * 14.2) - H.em(Math.cos(a) * 14.3, Math.sin(a) * 14.3))).toBeLessThan(1.2); } });
  it('montanhas sobem de verdade ao longe', () => { const H = criarAltura({ cols: 20, rows: 20, entorno: 'montanhas' }); let m = 0; for (let i = 0; i < 200; i++) m = Math.max(m, H.em(Math.cos(i) * 120, Math.sin(i) * 120)); expect(m).toBeGreaterThan(20); });
  it('o clique acerta o chão no alto do morro', () => { const relevo = {}; for (let x = 5; x < 15; x++) for (let z = 5; z < 15; z++) relevo[x + ',' + z] = 4; const H = criarAltura({ cols: 20, rows: 20, relevo }); const t = acertar(H, { x: 0, y: 30, z: 0 }, { x: 0, y: -1, z: 0 }); expect(30 - t).toBeCloseTo(H.em(0, 0), 1); expect(acertar(H, { x: 0, y: 30, z: 0 }, { x: 0, y: 1, z: 0 })).toBeNull(); });
  it('boneco sobe rampa, mas contorna ou desiste de paredão', () => {
    const muro = {}, rampa = {}; for (let z = 0; z < 10; z++) { muro['5,' + z] = 3; rampa['4,' + z] = 1; rampa['5,' + z] = 2; rampa['6,' + z] = 1; }
    expect(caminho({ cols: 10, rows: 10, relevo: muro }, { x: 1, z: 5 }, { x: 8, z: 5 })).toBeNull(); expect(caminho({ cols: 10, rows: 10, relevo: rampa }, { x: 1, z: 5 }, { x: 8, z: 5 })).not.toBeNull(); expect(sobe({}, 0, 0, 1, 0)).toBe(true);
  });
  it('trocar de modelo limpa clima, relevo e paisagem', () => { const t = aplicarPreset(aplicarPreset({ tokens: [] }, 'vila'), 'arquivo'); expect([t.clima, Object.keys(t.relevo).length, t.entorno]).toEqual([undefined, 0, undefined]); });
});
