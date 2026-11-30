import { describe, it, expect } from 'vitest';
import { lerCodigo } from '../codigo.js';
import { poseDeitada, criarAltura, ENTORNOS } from '../grid/relevo.js';
import { aplicarPreset, bloqueios, caminho, MAPAS } from '../grid/mapas.js';
import { novaCena, trocarCena } from '../grid/cenas.js';

describe('código da campanha', () => {
  it('aceita do jeito que a pessoa digita ou cola', () => {
    ['a0b1c2', ' A0B1C2 ', 'AOB1C2', 'a0blc2', 'a0 b1 c2', 'a0b-1c2', 'Campanha: A Ilha do Farol\nCódigo: a0b1c2', 'Campanha: X\nCódigo: a0b1c2\nLink: https://site.app/#entrar/a0b1c2', 'https://site.app/#entrar/a0b1c2'].forEach((x) => expect(lerCodigo(x), x).toBe('a0b1c2'));
  });
  it('vazio não quebra', () => { expect(lerCodigo('')).toBe(''); expect(lerCodigo(null)).toBe(''); });
});
describe('deitar', () => {
  const chaos = { plano: () => 0, rampa: (x) => x * 0.6, 'rampa na diagonal': (x, z) => x * 0.4 - z * 0.5, ondas: (x, z) => Math.sin(x * 1.1) * 0.3 + Math.cos(z * 0.9) * 0.25, degrau: (x) => (x > 0.2 ? 0.8 : 0) };
  for (const [n, f] of Object.entries(chaos)) it(n + ': nenhuma parte do corpo fica dentro do chão', () => {
    for (let y = 0; y < 6.28; y += 0.4) { const { a, b, base } = poseDeitada(0.5, -0.5, y, f, 1.3), s = Math.sin(y), c = Math.cos(y); for (let u = -0.65; u <= 0.651; u += 0.1625) for (const v of [-0.24, 0, 0.24]) expect(base + a * u + b * v - f(0.5 - s * u + c * v, -0.5 - c * u - s * v)).toBeGreaterThan(-1e-6); }
  });
  it('no plano o corpo encosta no chão', () => expect(poseDeitada(0, 0, 1, () => 0, 1.3)).toEqual({ a: 0, b: 0, base: 0 }));
});
describe('Pântano dos Afogados', () => {
  const t = aplicarPreset({ tokens: [] }, 'afogados'), H = criarAltura(t);
  it('é uma ilha: toda a borda do mapa é pântano e continua do lado de fora', () => {
    for (let x = 0; x < t.cols; x++) { expect(t.agua[x + ',0']).toBe('pantano'); expect(t.agua[x + ',' + (t.rows - 1)]).toBe('pantano'); }
    for (let z = 0; z < t.rows; z++) { expect(t.agua['0,' + z]).toBe('pantano'); expect(t.agua[(t.cols - 1) + ',' + z]).toBe('pantano'); }
    let agua = 0, n = 0; for (let a = 0; a < 6.28; a += 0.05) for (const r of [44, 50, 60]) { n++; if (H.em(Math.cos(a) * r, Math.sin(a) * r * 0.85) < -0.1) agua++; } expect(agua / n).toBeGreaterThan(0.6);
  });
  it('a superfície da água é nivelada', () => Object.keys(t.agua).forEach((k) => { const [x, z] = k.split(',').map(Number); expect(Math.abs(H.solo(x - t.cols / 2 + 0.5, z - t.rows / 2 + 0.5)), k).toBeLessThan(0.12); }));
  it('da chegada se alcança a ilha inteira', () => { const e = { x: MAPAS.afogados.entrada[0], z: MAPAS.afogados.entrada[1] }, b = bloqueios(t); [[38, 34], [20, 20], [57, 22], [25, 45], [38, 10]].forEach(([x, z]) => { const l = []; for (let a = -2; a <= 2; a++) for (let c = -2; c <= 2; c++) if (!b.has((x + a) + ',' + (z + c))) l.push({ x: x + a, z: z + c }); expect(l.some((p) => caminho(t, e, p)), x + ',' + z).toBe(true); }); });
  it('ao trocar de mapa o grupo chega pela entrada, sem ficar preso', () => {
    const m = { tokens: [{ id: 'a', tipo: 'pj', x: 0, z: 0 }, { id: 'b', tipo: 'pj', x: 1, z: 0 }], cols: 40, rows: 28, vMapa: 2 }; novaCena(m, 'X'); aplicarPreset(m, 'afogados'); const id = m.cenaAtiva; novaCena(m, 'Y'); expect(m.entrada).toBeUndefined(); trocarCena(m, id);
    const b = bloqueios(m); m.tokens.forEach((k) => { expect(b.has(k.x + ',' + k.z)).toBe(false); expect(Math.hypot(k.x - 38, k.z - 53)).toBeLessThan(4); }); expect(new Set(m.tokens.map((k) => k.x + ',' + k.z)).size).toBe(2);
  });
  it('o entorno existe na lista', () => expect(ENTORNOS.pantano).toBeTruthy());
});
