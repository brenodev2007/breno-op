import { describe, it, expect } from 'vitest';
import { limparPasta, paiDe, nomeDaPasta, imagensDe, modeloDe, tokenDe } from '../grid/biblioteca.js';
import { nomeDoArquivo } from '../grid/Arquivos.jsx';

describe('biblioteca: pastas', () => {
  it('limpa caminhos', () => {
    expect(limparPasta(' NPCs / Vilões/ ')).toBe('NPCs/Vilões');
    expect(limparPasta('')).toBe('');
    expect(paiDe('A/B/C')).toBe('A/B');
    expect(paiDe('A')).toBe('');
    expect(nomeDaPasta('A/B/C')).toBe('C');
  });
});

describe('biblioteca: variações', () => {
  it('junta imagem atual e lista sem repetir', () => {
    expect(imagensDe({ imagem: 'a', imagens: ['b', 'a'] })).toEqual(['b', 'a']);
    expect(imagensDe({ imagem: 'c', imagens: ['b'] })).toEqual(['c', 'b']);
    expect(imagensDe({})).toEqual([]);
  });
  it('salva boneco com variações e pasta', () => {
    const m = modeloDe({ nome: 'Kael', imagem: 'b', imagens: ['a', 'b'], x: 3, pv: 2, pvMax: 10 }, 'NPCs');
    expect(m).toMatchObject({ nome: 'Kael', imagem: 'b', imagens: ['a', 'b'], pasta: 'NPCs', tipo: 'npc', pvMax: 10 });
    expect(m.x).toBeUndefined();
  });
  it('cria boneco a partir do item', () => {
    const t = tokenDe({ id: 'b1', nome: 'Kael', imagens: ['a', 'b'], pvMax: 8, pasta: 'X' }, 'tk1', 2, 3);
    expect(t).toMatchObject({ id: 'tk1', bib: 'b1', imagem: 'a', imagens: ['a', 'b'], pv: 8, x: 2, z: 3 });
    expect(t.pasta).toBeUndefined();
  });
});

describe('arquivos: nome a partir do arquivo', () => {
  it('limpa extensão e separadores', () => {
    expect(nomeDoArquivo({ name: 'kael_frente-01.png' })).toBe('Kael frente 01');
  });
});
