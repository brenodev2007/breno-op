import { describe, it, expect } from 'vitest';
import { linksAntigos, trocarLinks, caminhoNovo } from '../resgate.js';

const VELHO = 'https://velho123.supabase.co/storage/v1/object/public/imagens/u1/a.png';
const VELHO3D = 'https://velho123.supabase.co/storage/v1/object/public/imagens/u1/mapas/m.glb';
const NOVO = 'https://novo456.supabase.co/storage/v1/object/public/imagens/u1/b.png';

describe('resgate: links do servidor antigo', () => {
  it('acha só links de outro projeto, sem repetir', () => {
    const json = JSON.stringify({ tokens: [{ imagem: VELHO, imagens: [VELHO, NOVO] }], mapa3d: VELHO3D, outro: 'https://exemplo.com/x.png' });
    expect(linksAntigos(json, 'novo456.supabase.co')).toEqual([VELHO, VELHO3D]);
    expect(linksAntigos('', 'novo456.supabase.co')).toEqual([]);
  });
  it('troca em todo o texto e o JSON continua válido', () => {
    const json = JSON.stringify({ a: VELHO, b: [VELHO, VELHO3D] });
    const t = trocarLinks(json, { [VELHO]: NOVO });
    expect(JSON.parse(t)).toEqual({ a: NOVO, b: [NOVO, VELHO3D] });
  });
  it('arquivo meu fica na mesma pasta; de outra pessoa vai para a minha pasta de resgate', () => {
    expect(caminhoNovo(VELHO, 'u1')).toBe('u1/a.png');
    expect(caminhoNovo(VELHO3D, 'u1')).toBe('u1/mapas/m.glb');
    expect(caminhoNovo(VELHO, 'u2')).toBe('u2/resgate/u1/a.png');
    expect(caminhoNovo('https://exemplo.com/x.png', 'u1')).toBe(null);
  });
});
