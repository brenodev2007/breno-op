import { describe, it, expect } from 'vitest';
import { juntar } from '../nuvem.js';

const base = () => ({ campanhas: [{ id: 'camp1', nome: 'Minha campanha', sistema: 'op2' }], campanhaAtiva: 'camp1', ativo: null, lista: [], galeria: [] });
const meta = () => ({ p: {}, g: {} });
const U = 'u1';

describe('juntar (nuvem → local)', () => {
  it('traz campanhas e fichas novas, descarta a campanha padrão vazia', () => {
    const m = meta();
    const d = juntar(base(), {
      campanhas: [{ id: 'k1', nome: 'Farol', sistema: 'op2', mestre_id: 'outro', codigo: 'abc123' }],
      personagens: [{ id: 'p1', campanha_id: 'k1', dados: { nome: 'Rhiona' }, atualizado_em: '2026-01-01T00:00:00Z' }],
      galeria: []
    }, m, U);
    expect(d.campanhas).toHaveLength(1);
    expect(d.campanhas[0]).toMatchObject({ id: 'ck1', papel: 'jogador', codigo: 'abc123' });
    expect(d.lista[0]).toMatchObject({ id: 'np1', nome: 'Rhiona', campanhaId: 'ck1' });
    expect(m.p.np1.id).toBe('p1');
  });

  it('é idempotente (rodar duas vezes não duplica)', () => {
    const nuvem = { campanhas: [{ id: 'k1', nome: 'F', sistema: 'op2', mestre_id: U, codigo: 'x' }], personagens: [{ id: 'p1', campanha_id: 'k1', dados: { nome: 'A' }, atualizado_em: '2026-01-01T00:00:00Z' }], galeria: [] };
    const d1 = juntar(base(), nuvem, meta(), U);
    const d2 = juntar(d1, nuvem, meta(), U);
    expect(d2.lista).toHaveLength(1);
    expect(d2.campanhas).toHaveLength(1);
    expect(d2.campanhas[0].papel).toBe('mestre');
  });

  it('mantém edição local quando a nuvem não tem nada mais novo', () => {
    const m = { p: { np1: { id: 'p1', snap: '', em: Date.parse('2026-01-02T00:00:00Z') } }, g: {} };
    const local = { ...base(), lista: [{ id: 'np1', nome: 'Editado aqui', campanhaId: 'camp1' }] };
    const d = juntar(local, { campanhas: [], personagens: [{ id: 'p1', campanha_id: null, dados: { nome: 'Velho' }, atualizado_em: '2026-01-01T00:00:00Z' }], galeria: [] }, m, U);
    expect(d.lista[0].nome).toBe('Editado aqui');
  });

  it('remove ficha apagada em outro aparelho', () => {
    const m = { p: { np1: { id: 'p1', snap: '', em: 1 } }, g: {} };
    const local = { ...base(), lista: [{ id: 'np1', nome: 'X', campanhaId: 'camp1' }] };
    const d = juntar(local, { campanhas: [], personagens: [], galeria: [] }, m, U);
    expect(d.lista).toHaveLength(0);
    expect(m.p.np1).toBeUndefined();
  });

  it('ficha sem campanha na nuvem chega sem campanha', () => {
    const d = juntar(base(), { campanhas: [], personagens: [{ id: 'p9', campanha_id: null, dados: { nome: 'Solo' }, atualizado_em: '2026-01-01T00:00:00Z' }], galeria: [] }, meta(), U);
    expect(d.lista[0]).toMatchObject({ id: 'np9', campanhaId: null });
  });

  it('mantém campanha local com fichas ainda não enviadas', () => {
    const local = { ...base(), lista: [{ id: 'a', nome: 'A', campanhaId: 'camp1' }] };
    const d = juntar(local, { campanhas: [{ id: 'k1', nome: 'F', sistema: 'op2', mestre_id: U, codigo: 'x' }], personagens: [], galeria: [] }, meta(), U);
    expect(d.campanhas.map((k) => k.id)).toEqual(['camp1', 'ck1']);
  });
});
