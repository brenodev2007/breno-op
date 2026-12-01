import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { alvoDoRaio } from '../grid/Apontar.jsx';
import { criarAltura } from '../grid/relevo.js';

// Com conta, o mapa começa nulo até chegar do banco. Antes de "if (!tab) return", ler tab.algo direto
// apaga a tela inteira no site publicado (no localhost sem conta não aparece).
describe('mesa com o mapa ainda chegando', () => {
  const src = fs.readFileSync(new URL('../pages/Mesa.jsx', import.meta.url), 'utf8'), ini = src.indexOf('function Tabuleiro('), antes = src.slice(ini, src.indexOf('if (!tab) return <div', ini));
  it('nenhuma lista de dependências lê o mapa sem conferir', () => { expect(antes.length).toBeGreaterThan(1000); expect([...antes.matchAll(/\}, \[([^\]]*)\]/g)].map((m) => m[1]).filter((d) => d.split(',').some((x) => /^\s*tab\./.test(x)))).toEqual([]); });
});

describe('apontar', () => {
  const tab = { cols: 20, rows: 20, pecas: [{ id: 'p', k: 'Barrel_01', x: 10, z: 10, r: 0, s: 1 }], tokens: [{ id: 't', x: 3, z: 3 }] }, H = criarAltura(tab), chao = (x, z) => H.em(x, z), desce = (x, z) => alvoDoRaio(tab, H, chao, { x, y: 20, z }, { x: 0, y: -1, z: 0 });
  it('no chão vazio, a seta fica no chão', () => { const a = desce(-4.5, 5.5); expect(a.x).toBe(-4.5); expect(a.z).toBe(5.5); expect(a.y).toBeCloseTo(0, 1); });
  it('em cima de um objeto, pousa no topo dele', () => expect(desce(0.5, 0.5).y).toBeGreaterThan(0.4));
  it('em cima de um boneco, idem', () => expect(desce(-6.5, -6.5).y).toBeCloseTo(1.4, 1));
  it('para o céu, nada', () => expect(alvoDoRaio(tab, H, chao, { x: 0, y: 5, z: 8 }, { x: 0, y: 1, z: 0 })).toBeNull());
});
