import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  REGRAS, passo, pavorMais, pavorMenos, rolarTeste, infoArma, lesaoD20, traumaD20, ajustePassos, baseDaPericia
} from '../regras.js';

// Faz Math.random devolver exatamente os valores pedidos: [[valor, lados], ...]
function fixar(...seq) {
  const fila = seq.map(([v, l]) => (v - 1) / l + 0.0001);
  vi.spyOn(Math, 'random').mockImplementation(() => (fila.length ? fila.shift() : 0.5));
}
const base = (a = 8, p = 6) => [{ lados: a, papel: 'Físico' }, { lados: p, papel: 'Luta', passo: true }];

afterEach(() => vi.restoreAllMocks());

describe('passos', () => {
  it('sobe e desce entre d4 e d12', () => {
    expect(passo(6, 1)).toBe(8);
    expect(passo(12, 1)).toBe(12);
    expect(passo(4, -1)).toBe(4);
    expect(passo(6, 3)).toBe(12);
    expect(passo(20, 1)).toBe(20); // dado fora da escada não muda
  });
  it('pavor: recebe d6, depois +1 passo; reduzir abaixo de d4 acaba', () => {
    expect(pavorMais(0)).toBe(REGRAS.pavorInicial);
    expect(pavorMais(6)).toBe(8);
    expect(pavorMais(12)).toBe(12);
    expect(pavorMenos(6)).toBe(4);
    expect(pavorMenos(4)).toBe(0);
    expect(pavorMenos(0)).toBe(0);
  });
});

describe('rolarTeste', () => {
  it('soma os dados e compara com a DT', () => {
    fixar([5, 8], [3, 6]);
    const r = rolarTeste({ nome: 't', base: base(), dt: 7 });
    expect(r.total).toBe(8);
    expect(r.sucesso).toBe(true);
    expect(r.ra).toBe(5);
    expect(r.rb).toBe(3);
  });
  it('falha abaixo da DT', () => {
    fixar([2, 8], [3, 6]);
    expect(rolarTeste({ nome: 't', base: base(), dt: 7 }).sucesso).toBe(false);
  });
  it('rola no máximo 4 dados e soma só os 3 maiores', () => {
    fixar([8, 8], [6, 6], [2, 6], [5, 6]);
    const extras = [{ lados: 6, papel: 'a' }, { lados: 6, papel: 'b' }, { lados: 6, papel: 'c' }];
    const r = rolarTeste({ nome: 't', base: base(), extras, dt: 7 });
    expect(r.dados).toHaveLength(REGRAS.maxDadosRolados);
    expect(r.total).toBe(8 + 6 + 5);
    expect(r.dados.filter((d) => d.fora)).toHaveLength(1);
  });
  it('sucesso crítico: dois dados iguais ≥ 6, mesmo abaixo da DT', () => {
    fixar([6, 8], [6, 6]);
    const r = rolarTeste({ nome: 't', base: base(), dt: 16 });
    expect(r.sucessoCritico).toBe(true);
    expect(r.sucesso).toBe(true);
  });
  it('pares abaixo de 6 não são crítico', () => {
    fixar([5, 8], [5, 6]);
    expect(rolarTeste({ nome: 't', base: base(), dt: 7 }).sucessoCritico).toBe(false);
  });
  it('falha crítica: todos os dados em 1, com consequência no d8', () => {
    fixar([1, 8], [1, 6], [1, 2], [3, 8]); // o 3º valor é consumido pelo id da rolagem
    const r = rolarTeste({ nome: 't', base: base(), dt: 7 });
    expect(r.falhaCritica).toBe(true);
    expect(r.sucesso).toBe(false);
    expect(r.consequencia.v).toBe(3);
  });
  it('pavor anula dados menores; anular tudo é falha crítica', () => {
    fixar([2, 8], [3, 6], [5, 6], [1, 8]);
    const r = rolarTeste({ nome: 't', base: base(), dt: 7, pavor: 6 });
    expect(r.dados.filter((d) => d.anulado)).toHaveLength(2);
    expect(r.falhaCritica).toBe(true);
  });
  it('pavor que tira 1 acaba', () => {
    fixar([5, 8], [4, 6], [1, 6]);
    const r = rolarTeste({ nome: 't', base: base(), dt: 7, pavor: 6 });
    expect(r.pavorAcabou).toBe(true);
    expect(r.total).toBe(9);
  });
  it('pavor como bônus (5 PD) soma normalmente', () => {
    fixar([5, 8], [4, 6], [6, 6]);
    const r = rolarTeste({ nome: 't', base: base(), dt: 7, pavor: 6, pavorBonus: true });
    expect(r.total).toBe(15);
    expect(r.dados.some((d) => d.anulado)).toBe(false);
  });
  it('passos mudam o dado da perícia', () => {
    fixar([1, 8], [1, 10]);
    const r = rolarTeste({ nome: 't', base: base(8, 6), passos: 2, dt: 7 });
    expect(r.dados[1].lados).toBe(10);
    expect(r.dados[0].lados).toBe(8);
  });
  it('dano = RA + arma; crítico soma as duas maiores', () => {
    fixar([7, 8], [3, 6]);
    expect(rolarTeste({ nome: 't', base: base(), dt: 7, modDano: 2 }).dano).toBe(9);
    fixar([6, 8], [6, 6]);
    expect(rolarTeste({ nome: 't', base: base(), dt: 7, modDano: 2 }).dano).toBe(14);
  });
  it('sem dano quando o ataque falha', () => {
    fixar([2, 8], [2, 6]);
    expect(rolarTeste({ nome: 't', base: base(), dt: 7, modDano: 2 }).dano).toBeUndefined();
  });
  it('propriedade: 2000 rolagens aleatórias respeitam os limites', () => {
    for (let i = 0; i < 2000; i++) {
      const extras = Array.from({ length: i % 4 }, () => ({ lados: 6, papel: 'x' }));
      const r = rolarTeste({ nome: 't', base: base(), extras, dt: 7, pavor: i % 3 ? 0 : 6 });
      expect(r.dados.filter((d) => !d.pavor).length).toBeLessThanOrEqual(REGRAS.maxDadosRolados - (i % 3 ? 0 : 1));
      expect(r.dados.filter((d) => !d.pavor && !d.anulado && !d.fora).length).toBeLessThanOrEqual(REGRAS.maxDadosSomados);
      if (r.sucessoCritico) expect(r.sucesso).toBe(true);
      if (r.falhaCritica) expect(r.sucesso).toBe(false);
    }
  });
});

describe('tabelas', () => {
  it('lesões (d20)', () => {
    expect(lesaoD20(1).tipo).toBe('morte');
    expect(lesaoD20(5).tipo).toBe('morteLenta');
    expect(lesaoD20(10).tipo).toBe('sequela');
    expect(lesaoD20(19).tipo).toBe('contusao');
    expect(lesaoD20(20).tipo).toBe('recupera');
  });
  it('traumas (d20)', () => {
    expect(traumaD20(4).tipo).toBe('colapso');
    expect(traumaD20(14).tipo).toBe('trauma');
    expect(traumaD20(15).tipo).toBe('pavor');
    expect(traumaD20(18).tipo).toBe('perdeAcao');
    expect(traumaD20(20).tipo).toBe('recupera');
  });
});

describe('armas', () => {
  it('lê perícia, modificador e distância', () => {
    expect(infoArma({ det: 'Corpo a corpo, dano RA+3' })).toEqual({ pericia: 'Luta', mod: 3, distancia: false });
    expect(infoArma({ det: 'À distância, dano RA+1' })).toEqual({ pericia: 'Pontaria', mod: 1, distancia: true });
    expect(infoArma({ det: '' }).mod).toBe(0);
  });
});

describe('condições e marcas', () => {
  it('caído só afeta testes de Físico', () => {
    expect(ajustePassos({ condicoes: ['caido'], attr: 'Físico' }).passos).toBe(-1);
    expect(ajustePassos({ condicoes: ['caido'], attr: 'Mente' }).passos).toBe(0);
  });
  it('agarrado e finta só afetam ataques', () => {
    expect(ajustePassos({ condicoes: ['agarrado', 'finta'], attr: 'Físico', ataque: true }).passos).toBe(1);
    expect(ajustePassos({ condicoes: ['agarrado', 'finta'], attr: 'Físico' }).passos).toBe(0);
  });
  it('condição de próximo teste vem marcada', () => {
    const r = ajustePassos({ condicoes: ['desequilibrado'], attr: 'Mente' });
    expect(r.fontes[0]).toMatchObject({ id: 'desequilibrado', proximo: true, passos: -1 });
  });
  it('lesões ativas com passos entram; curadas não', () => {
    const marcas = [
      { nome: 'Perna', atr: 'Físico', passos: -1, curada: false },
      { nome: 'Medo', atr: 'Todos', passos: -1, curada: false },
      { nome: 'Velha', atr: 'Físico', passos: -2, curada: true }
    ];
    expect(ajustePassos({ marcas, attr: 'Físico' }).passos).toBe(-2);
    expect(ajustePassos({ marcas, attr: 'Emoção' }).passos).toBe(-1);
  });
  it('base da perícia usa atributo + perícia', () => {
    const c = { atr: { 'Físico': 8, 'Mente': 6, 'Emoção': 6 }, pericias: { Luta: 10 } };
    expect(baseDaPericia(c, 'Luta')).toEqual([{ lados: 8, papel: 'Físico' }, { lados: 10, papel: 'Luta', passo: true }]);
  });
});
