import { describe, it, expect } from 'vitest';
import { garantirCenas, novaCena, trocarCena, apagarCena, nomeCenaAtiva } from '../grid/cenas.js';

const base = () => ({
  cols: 10, rows: 8, mapa: 'taverna.jpg', ambiente: 'dia',
  luzes: [{ id: 'l', x: 1, z: 1 }],
  tokens: [
    { id: 'p1', tipo: 'pj', nome: 'Rhiona', x: 2, z: 2 },
    { id: 'n1', tipo: 'npc', nome: 'Taverneiro', x: 5, z: 5 }
  ]
});

describe('mapas (cenas) do tabuleiro', () => {
  it('cria a primeira cena a partir do tabuleiro atual', () => {
    const t = garantirCenas(base());
    expect(t.cenas).toHaveLength(1);
    expect(nomeCenaAtiva(t)).toBe('Mapa 1');
    expect(t.cenas[0].npcs.map((n) => n.nome)).toEqual(['Taverneiro']);
  });

  it('mapa novo leva os PJs e deixa os NPCs do mapa antigo para trás', () => {
    const t = novaCena(base(), 'Floresta');
    expect(nomeCenaAtiva(t)).toBe('Floresta');
    expect(t.mapa).toBeUndefined();
    expect(t.luzes).toEqual([]);
    expect(t.tokens.map((k) => k.nome)).toEqual(['Rhiona']);
  });

  it('voltar ao mapa anterior restaura cenário e NPCs como estavam', () => {
    const t = base();
    garantirCenas(t);
    const taverna = t.cenaAtiva;
    novaCena(t, 'Floresta');
    t.tokens.push({ id: 'n2', tipo: 'npc', nome: 'Lobo', x: 7, z: 1 });
    t.tokens[0].x = 9; // Rhiona andou na floresta
    trocarCena(t, taverna);
    expect(t.mapa).toBe('taverna.jpg');
    expect(t.luzes).toHaveLength(1);
    expect(t.tokens.map((k) => k.nome).sort()).toEqual(['Rhiona', 'Taverneiro']);
    expect(t.tokens.find((k) => k.nome === 'Rhiona').x).toBe(9);
    const floresta = t.cenas.find((c) => c.nome === 'Floresta');
    expect(floresta.npcs.map((n) => n.nome)).toEqual(['Lobo']);
  });

  it('PJ não cai em cima de NPC nem fora de um mapa menor', () => {
    const t = base();
    garantirCenas(t);
    novaCena(t, 'Cela');
    t.cols = 4; t.rows = 3; t.tokens.push({ id: 'g', tipo: 'npc', nome: 'Guarda', x: 3, z: 2 });
    const cela = t.cenaAtiva;
    trocarCena(t, t.cenas[0].id);
    t.tokens.find((k) => k.id === 'p1').x = 9; t.tokens.find((k) => k.id === 'p1').z = 7;
    trocarCena(t, cela);
    const r = t.tokens.find((k) => k.id === 'p1');
    expect(r.x).toBeLessThan(4); expect(r.z).toBeLessThan(3);
    expect(r.x === 3 && r.z === 2).toBe(false);
  });

  it('não apaga o mapa em uso', () => {
    const t = base();
    garantirCenas(t);
    novaCena(t, 'Floresta');
    apagarCena(t, t.cenaAtiva);
    expect(t.cenas).toHaveLength(2);
    apagarCena(t, t.cenas[0].id);
    expect(t.cenas).toHaveLength(1);
  });
});
