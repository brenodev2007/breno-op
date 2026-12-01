import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { CENAS, DO_CLIMA, SONS } from '../grid/somAmbiente.js';
import { CLIMAS, ATMOSFERAS } from '../grid/clima.js';
import { MAPAS } from '../grid/mapas.js';
import { CASAS, INTERIOR } from '../grid/Casas.jsx';
import { CATALOGO } from '../grid/catalogo.js';

const tem = (n) => fs.existsSync(new URL('../../public/sons/' + n + '.mp3', import.meta.url));
describe('som ambiente', () => {
  it('toda opção tem cena, e toda gravação usada existe', () => { Object.keys(SONS).filter((k) => k !== 'nenhum').forEach((k) => { expect(CENAS[k], k).toBeTruthy(); CENAS[k].lacos.forEach(([n]) => expect(tem(n), n).toBe(true)); CENAS[k].avulsos.forEach(([l, a, b]) => { l.forEach((n) => expect(tem(n), n).toBe(true)); expect(b).toBeGreaterThan(a); }); }); Object.values(DO_CLIMA).flat().forEach(([n]) => expect(tem(n), n).toBe(true)); });
  it('mapas, climas e atmosferas só usam sons que existem', () => [...Object.values(MAPAS).map((m) => m.som), ...Object.values(CLIMAS).map((c) => c.som), ...Object.values(ATMOSFERAS).map((a) => a.v.som)].filter(Boolean).forEach((s) => expect(SONS[s], s).toBeTruthy()));
  it('a pasta de sons continua leve', () => { const d = new URL('../../public/sons/', import.meta.url); expect(fs.readdirSync(d).reduce((s, f) => s + fs.statSync(new URL(f, d)).size, 0)).toBeLessThan(9e6); });
});
describe('interiores', () => {
  it('todo modelo escaneado existe no catálogo e na pasta', () => Object.values(INTERIOR).flat().forEach(([k]) => { expect(CATALOGO[k], k).toBeTruthy(); expect(fs.existsSync(new URL('../../public/pecas/' + k + '.glb', import.meta.url)), k).toBe(true); }));
  it('nada atravessa a parede nem tapa a porta', () => Object.entries(INTERIOR).forEach(([k, l]) => { const c = CATALOGO[k], X = Math.round(c.w * 0.74) / 2, Z = Math.round(c.d * 0.74) / 2; expect(CASAS[k]).toBeTruthy(); l.forEach(([m, x, z, y = 0]) => { expect(Math.abs(x), m).toBeLessThan(X); expect(Math.abs(z), m).toBeLessThan(Z); if (!y) expect(Math.abs(x - c.oco.porta) > 0.42 || z < Z - 0.9, k + ' ' + m).toBe(true); }); }));
});
