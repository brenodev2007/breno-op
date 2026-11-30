import { describe, it, expect } from 'vitest';
import { casaDoBoneco, casasAbertas, ehOculto, elencoDe, fantasmas, mudarElenco, novoItem, proximoNumero, tokenDoElenco, visivelNaCasa } from '../grid/elenco.js';
import { aplicarPreset, bloqueios, caminho, MAPAS } from '../grid/mapas.js';
import { NOMES_MAPAS } from '../grid/nomesMapas.js';
import { casasDaPeca, casasInternas, centroDaPeca, textoDaPlaca } from '../grid/construcao.js';
import { CATALOGO } from '../grid/catalogo.js';
import { novaCena, trocarCena } from '../grid/cenas.js';

const item = () => ({ ...novoItem('e1', 'inimigo'), nome: 'Afogado', apelido: 'Vulto', pv: '10', notas: 'segredo', imagens: ['a.png', 'b.png'], imagem: 'b.png', lugares: [{ id: 'l1', cena: 'c1', x: 3, z: 4, olhar: 1 }, { id: 'l2', cena: 'c2', x: 1, z: 1 }] });
describe('elenco', () => {
  it('o boneco não leva o nome verdadeiro, as notas nem os lugares', () => { const t = tokenDoElenco(item(), 'tk', 1, 2); expect(t).toMatchObject({ nome: 'Vulto', tipo: 'npc', pv: 10, pvMax: 10, imagem: 'b.png', x: 1, z: 2 }); expect(JSON.stringify(t)).not.toMatch(/Afogado|segredo|lugares/); });
  it('numera os iguais e reaproveita o número de quem saiu', () => { const a = item(), tab = { tokens: [] }; tab.tokens.push(tokenDoElenco(a, '1', 0, 0, proximoNumero(a, tab))); tab.tokens.push(tokenDoElenco(a, '2', 0, 0, proximoNumero(a, tab))); expect(tab.tokens.map((t) => t.nome)).toEqual(['Vulto', 'Vulto 2']); tab.tokens.shift(); expect(proximoNumero(a, tab)).toBe(1); });
  it('escondidos só aparecem no mapa deles e com id próprio', () => { const f = fantasmas([item()], 'c1'); expect(f).toHaveLength(1); expect(ehOculto(f[0].id) && f[0].oculto).toBe(true); expect(fantasmas([item()], 'zz')).toEqual([]); });
  it('cada sessão tem o seu elenco', () => { const a = { sessoes: [{ id: 's1' }, { id: 's2' }] }; mudarElenco(a, 's1', (l) => [...l, item()]); expect(elencoDe(a, 's1')).toHaveLength(1); expect(elencoDe(a, 's2')).toEqual([]); expect(elencoDe(a, 'x')).toEqual([]); });
});
describe('casas em que se entra', () => {
  const t = aplicarPreset({ tokens: [] }, 'vila'), b = bloqueios(t), casas = t.pecas.filter((p) => (CATALOGO[p.k] || {}).oco);
  it('a vila tem casas', () => expect(casas.length).toBeGreaterThan(3));
  it('da entrada da vila se chega a todo lugar livre de cada casa', () => {
    const e = { x: MAPAS.vila.entrada[0], z: MAPAS.vila.entrada[1] }; let n = 0;
    casasInternas(t).forEach((p, k) => { if (b.has(k)) return; const [x, z] = k.split(',').map(Number); n++; expect(caminho(t, e, { x, z }), p.k + ' ' + k).toBeTruthy(); }); expect(n).toBeGreaterThan(50);
  });
  for (const k of ['cabana_int', 'casa_int', 'casarao_int']) for (const g of [0, 1, 2, 3]) it(k + ' girada ' + g * 90 + '°: uma porta só, e só por ela se entra', () => {
    const p = { id: 'c', k, x: 15, z: 15, r: (g * Math.PI) / 2, s: 1 }, m = { cols: 30, rows: 30, pecas: [p], tokens: [], muros: {} }, q = bloqueios(m), dentro = [...casasInternas(m).keys()], livres = dentro.filter((c) => !q.has(c));
    const portas = livres.filter((c) => { const [x, z] = c.split(',').map(Number); return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, d]) => !casasInternas(m).has((x + a) + ',' + (z + d))); });
    expect(portas).toHaveLength(1); const [px, pz] = portas[0].split(',').map(Number), [cx, cz] = centroDaPeca(p), co = Math.round(Math.cos(p.r)), se = Math.round(Math.sin(p.r));
    expect((px - cx) * co - (pz - cz) * se).toBeCloseTo(CATALOGO[k].oco.porta); expect((px - cx) * se + (pz - cz) * co).toBeGreaterThan(1.5); // a porta fica onde o modelo a desenha
    livres.forEach((c) => { const [x, z] = c.split(',').map(Number); expect(caminho(m, { x: 1, z: 1 }, { x, z })).toBeTruthy(); }); expect(caminho({ ...m, muros: { [portas[0]]: 'pedra' }, tokens: [] }, { x: 1, z: 1 }, { x: Math.round(cx), z: Math.round(cz) })).toBeNull();
  });
  it('nada fica atravessado nas paredes', () => { const d = casasInternas(t); t.pecas.filter((p) => !(CATALOGO[p.k] || {}).oco).forEach((p) => casasDaPeca(p).forEach(([x, z]) => expect(d.has(x + ',' + z), p.k).toBe(false))); });
  it('o jogador só vê quem está na casa se também estiver nela', () => {
    const livre = (p) => [...casasInternas(t)].find(([k, q]) => q === p && !b.has(k))[0].split(',').map(Number), [ax, az] = livre(casas[0]), [bx, bz] = livre(casas[1]), eu = { x: ax, z: az }, longe = { x: bx, z: bz }, fora = { x: 24, z: 33 };
    expect(casaDoBoneco(t, fora)).toBeNull(); expect(visivelNaCasa(t, longe, casasAbertas(t, [fora]))).toBe(false); expect(visivelNaCasa(t, longe, casasAbertas(t, [longe]))).toBe(true); expect(visivelNaCasa(t, longe, casasAbertas(t, [eu]))).toBe(false); expect(visivelNaCasa(t, fora, [])).toBe(true);
  });
});
describe('lugar dos jogadores e placa', () => {
  it('ao chegar no mapa, cada um vai para o lugar definido pelo mestre', () => {
    const m = { tokens: [{ id: 'a', tipo: 'pj', ref: 'A', x: 0, z: 0 }, { id: 'b', tipo: 'pj', ref: 'B', x: 1, z: 0 }], cols: 40, rows: 28, vMapa: 2 }; novaCena(m, 'X'); aplicarPreset(m, 'vila'); m.lugares = { B: { x: 25, z: 31 } }; const id = m.cenaAtiva; novaCena(m, 'Y'); expect(m.lugares).toBeUndefined(); trocarCena(m, id);
    expect(m.tokens.find((t) => t.ref === 'B')).toMatchObject({ x: 25, z: 31 }); expect(m.tokens.find((t) => t.ref === 'A').z).toBeGreaterThan(28);
  });
  it('a placa do pântano já vem escrita e o mestre pode mudar', () => { expect(textoDaPlaca({ k: 'placa' }, { entorno: 'pantano' })).toBe('Pântano de Väinö'); expect(textoDaPlaca({ k: 'placa' }, {})).toBe(''); expect(textoDaPlaca({ k: 'placa', texto: '' }, { entorno: 'pantano' })).toBe(''); expect(aplicarPreset({ tokens: [] }, 'afogados').pecas.some((p) => p.texto === 'Pântano de Väinö')).toBe(true); });
  it('nomes do Início batem com os mapas', () => expect(NOMES_MAPAS).toEqual(Object.fromEntries(Object.entries(MAPAS).map(([k, m]) => [k, m.nome]))));
});
