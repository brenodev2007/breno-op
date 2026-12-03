import { describe, it, expect, vi } from 'vitest';
import { criarBancoVivo } from '../grid/bancoVivo.js';

const montar = () => {
  const buscar = vi.fn(), receber = vi.fn();
  return { buscar, receber, b: criarBancoVivo({ buscar, receber }) };
};
const T = { seq: 1, tokens: [{ id: 'a', x: 1, z: 1 }], nevoa: ['1,1'] };

describe('evento "banco" (diferenças do supabase/019)', () => {
  it('versão em ordem: aplica e entrega o tabuleiro inteiro', () => {
    const { b, buscar, receber } = montar();
    b.definir(T, 5);
    b.ouvir({ payload: { v: 6, p: { l: { tokens: { s: { a: { x: 3 } }, a: [], d: [] } } } } });
    b.ouvir({ payload: { v: 7, p: { n: { a: [], d: ['1,1'] }, s: { seq: 2 } } } });
    expect(buscar).not.toHaveBeenCalled();
    expect(receber).toHaveBeenCalledTimes(2);
    expect(receber.mock.calls[1][0]).toEqual({ seq: 2, tokens: [{ id: 'a', x: 3, z: 1 }], nevoa: [] });
    expect(b.versao).toBe(7);
  });
  it('versão pulada: busca tudo', () => {
    const { b, buscar, receber } = montar();
    b.definir(T, 5);
    b.ouvir({ payload: { v: 7, p: { s: { seq: 9 } } } });
    expect(buscar).toHaveBeenCalledTimes(1);
    expect(receber).not.toHaveBeenCalled();
  });
  it('versão antiga ou repetida: ignora', () => {
    const { b, buscar, receber } = montar();
    b.definir(T, 5);
    b.ouvir({ payload: { v: 5, p: { s: { seq: 9 } } } });
    b.ouvir({ payload: { v: 3, p: { s: { seq: 9 } } } });
    expect(buscar).not.toHaveBeenCalled();
    expect(receber).not.toHaveBeenCalled();
  });
  it('r: busca tudo', () => {
    const { b, buscar, receber } = montar();
    b.definir(T, 5);
    b.ouvir({ payload: { v: 6, r: true } });
    expect(buscar).toHaveBeenCalledTimes(1);
    expect(receber).not.toHaveBeenCalled();
  });
  it('ainda sem cópia do banco: busca em vez de aplicar', () => {
    const { b, buscar, receber } = montar();
    b.ouvir({ payload: { v: 1, p: { s: { seq: 2 } } } });
    expect(buscar).toHaveBeenCalledTimes(1);
    expect(receber).not.toHaveBeenCalled();
  });
  it('lê o conteúdo de forma defensiva', () => {
    const { b, buscar, receber } = montar();
    b.definir(T, 5);
    b.ouvir({ v: 6, p: { s: { seq: 3 } } });                         // direto
    b.ouvir({ payload: { payload: { v: 7, p: { s: { seq: 4 } } } } }); // embrulhado duas vezes
    b.ouvir(null); b.ouvir({ payload: 'x' }); b.ouvir({ payload: { v: 8 } });
    expect(receber).toHaveBeenCalledTimes(2);
    expect(receber.mock.calls[1][0].seq).toBe(4);
    expect(buscar).not.toHaveBeenCalled();
  });
  it('quem recebe pode mexer no que ganhou sem estragar a cópia guardada', () => {
    const { b, receber } = montar();
    const lido = structuredClone(T);
    b.definir(lido, 5);
    lido.tokens[0].x = 99; // quem leu do banco mexe no objeto
    b.ouvir({ payload: { v: 6, p: { s: { seq: 2 } } } });
    receber.mock.calls[0][0].tokens[0].x = 50;
    b.ouvir({ payload: { v: 7, p: { s: { seq: 3 } } } });
    expect(receber.mock.calls[1][0].tokens[0].x).toBe(1);
  });
  it('busca mais velha do que a cópia não volta no tempo; banco sem o 019 aceita sempre', () => {
    const { b } = montar();
    expect(b.definir(T, 5)).toBe(true);
    expect(b.definir(T, 4)).toBe(false);
    expect(b.definir(T, '6')).toBe(true);
    expect(b.definir(T, undefined)).toBe(true);
    expect(b.versao).toBe(null);
  });
});
