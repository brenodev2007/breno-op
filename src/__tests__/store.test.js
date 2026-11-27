import { describe, expect, it } from 'vitest';
import { migrar, estadoDe, normalizar, vazio, CONFIG_PADRAO } from '../store.js';

describe('migrar', () => {
  it('prepara galeria e ajustes num banco antigo; personagem fica sem campanha', () => {
    const db = migrar({ ativo: 'a', lista: [{ id: 'a', nome: 'X', pv: 10, pd: 10 }] });
    expect(db.campanhas).toEqual([]);
    expect(db.campanhaAtiva).toBe(null);
    expect(db.lista[0].campanhaId).toBe(null);
    expect(db.galeria).toEqual([]);
    expect(db.config.tema).toBe(CONFIG_PADRAO.tema);
  });
  it('mantém a campanha do personagem e solta os de campanha inexistente', () => {
    const db = migrar({ campanhas: [{ id: 'k', nome: 'K' }], lista: [{ id: 'a', campanhaId: 'k' }, { id: 'b', campanhaId: 'sumiu' }, { id: 'c', campanhaId: null }] });
    expect(db.lista.map((c) => c.campanhaId)).toEqual(['k', null, null]);
  });
  it('transforma lesões antigas em marcas permanentes', () => {
    const db = migrar({ lista: [{ id: 'a', estado: { lesoes: ['Contusão', 'Trauma (até ser curado)'] } }] });
    const m = db.lista[0].marcas;
    expect(m.map((x) => x.tipo)).toEqual(['lesao', 'trauma']);
    expect(db.lista[0].estado.lesoes).toEqual([]);
  });
  it('é idempotente', () => {
    const a = migrar({ lista: [{ id: 'a' }] });
    const b = migrar(JSON.parse(JSON.stringify(a)));
    expect(b).toEqual(a);
  });
  it('limpa personagem ativo que não existe', () => {
    expect(migrar({ ativo: 'zz', lista: [] }).ativo).toBeNull();
  });
});

describe('estado e transições', () => {
  const c = { ...vazio(), pv: 10, pd: 8 };
  it('estado novo começa cheio, sem condições', () => {
    const e = estadoDe(c);
    expect(e.pv).toBe(10);
    expect(e.pd).toBe(8);
    expect(e.condicoes).toEqual([]);
  });
  it('0 PV pede teste de lesão; 0 PD pede teste de trauma', () => {
    const e = estadoDe(c); e.pv = 0; e.pd = 0; normalizar(e);
    expect(e.vida).toBe('teste_lesao');
    expect(e.mente).toBe('teste_trauma');
  });
  it('recuperar PV tira do estado de lesão, mas não ressuscita', () => {
    const e = estadoDe(c); e.vida = 'moribundo'; e.pv = 2; normalizar(e);
    expect(e.vida).toBe('normal');
    const m = estadoDe(c); m.vida = 'morto'; m.pv = 5; normalizar(m);
    expect(m.vida).toBe('morto');
  });
  it('migra a flag antiga "morto"', () => {
    expect(estadoDe({ ...c, estado: { morto: true } }).vida).toBe('morto');
  });
});
