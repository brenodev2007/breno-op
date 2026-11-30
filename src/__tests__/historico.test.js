import { describe, it, expect } from 'vitest';
import { criarHistorico, compartilhar } from '../grid/historico.js';
import { encherDeAgua, inverterAgua, trocarAgua } from '../grid/construcao.js';
import { caminho } from '../grid/mapas.js';

const base = () => ({ cols: 6, rows: 5, cenaAtiva: 'a', tokens: [{ id: 't', x: 1, z: 1 }], pecas: [], agua: { '0,0': 'raso' } });
const cp = (x) => JSON.parse(JSON.stringify(x));
describe('desfazer e refazer o mapa', () => {
  it('volta e refaz', () => { const h = criarHistorico(), a = base(), b = encherDeAgua(cp(a), 'rio'); h.anotar(a, b, 1000); const c = h.desfazer(b); expect(c.agua).toEqual(a.agua); expect(c.aguaAndar).toBeUndefined(); expect(h.refazer(c).agua).toEqual(b.agua); });
  it('não devolve o boneco que andou depois', () => { const h = criarHistorico(), a = base(), b = { ...cp(a), pecas: [{ id: 'p', k: 'x' }] }; h.anotar(a, b, 1000); const c = cp(b); c.tokens[0].x = 5; const d = h.desfazer(c); expect(d.pecas).toEqual([]); expect(d.tokens[0].x).toBe(5); });
  it('pinceladas seguidas viram um passo; pausa separa', () => { const h = criarHistorico(); let t = base(); const pinta = (k, em) => { const n = cp(t); n.agua[k] = 'rio'; h.anotar(t, n, em); t = n; }; pinta('1,1', 1000); pinta('2,1', 1100); pinta('3,1', 1200); pinta('4,4', 5000); expect(h.estado().volta).toBe(2); t = h.desfazer(t); expect(Object.keys(t.agua)).toEqual(['0,0', '1,1', '2,1', '3,1']); t = h.desfazer(t); expect(t.agua).toEqual({ '0,0': 'raso' }); expect(h.desfazer(t)).toBeNull(); });
  it('mover boneco não entra no histórico e trocar de mapa limpa', () => { const h = criarHistorico(), a = base(), b = cp(a); b.tokens[0].x = 3; h.anotar(a, compartilhar(a, b), 1); expect(h.estado().volta).toBe(0); h.anotar(a, { ...a, brilho: 2 }, 2); expect(h.estado().volta).toBe(1); h.anotar(a, { ...a, cenaAtiva: 'b' }, 9000); expect(h.estado().volta).toBe(0); });
  it('compartilhar preserva a referência do que não mudou', () => { const a = base(), b = cp(a); b.tokens[0].x = 9; const n = compartilhar(a, b); expect(n.agua).toBe(a.agua); expect(n.pecas).toBe(a.pecas); expect(n.tokens).toBe(b.tokens); });
});
describe('água no mapa todo', () => {
  it('preenche todas as casas e deixa andar', () => { const t = encherDeAgua(base(), 'rio'); expect(Object.keys(t.agua)).toHaveLength(30); expect(caminho(t, { x: 0, z: 0 }, { x: 5, z: 4 })).not.toBeNull(); });
  it('sem a opção, o rio cheio bloqueia', () => { const t = encherDeAgua(base(), 'rio'); t.aguaAndar = false; expect(caminho(t, { x: 0, z: 0 }, { x: 5, z: 4 })).toBeNull(); });
  it('alterar tipo mantém o desenho; inverter duas vezes volta', () => { const t = base(); trocarAgua(t, 'pantano'); expect(t.agua).toEqual({ '0,0': 'pantano' }); inverterAgua(t, 'pantano'); expect(Object.keys(t.agua)).toHaveLength(29); inverterAgua(t, 'pantano'); expect(t.agua).toEqual({ '0,0': 'pantano' }); });
});
