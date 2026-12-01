// Climas (sem 3D). neb: densidade da neblina ao longe · sat: saturação · tom: cor geral
// neve: quanto o chão fica branco · molhado: quanto o chão brilha · sol/ceu: multiplicam a luz
export const CLIMAS = {
  limpo: { nome: 'Limpo', desc: 'Céu aberto', neb: 0.0019, sat: 1, tom: [1, 1, 1], neve: 0, molhado: 0, sol: 1, ceu: 1 },
  chuvoso: { nome: 'Chuvoso', desc: 'Chuva constante', neb: 0.011, sat: 0.72, tom: [0.9, 0.97, 1.06], neve: 0, molhado: 0.75, sol: 0.45, ceu: 0.9, som: 'chuva' },
  tempestade: { nome: 'Tempestade', desc: 'Chuva forte e relâmpagos', neb: 0.016, sat: 0.58, tom: [0.82, 0.92, 1.08], neve: 0, molhado: 1, sol: 0.28, ceu: 0.75, som: 'chuva' },
  neblina: { nome: 'Neblina', desc: 'Densa, engole o horizonte', neb: 0.0105, sat: 0.62, tom: [0.96, 1, 1], neve: 0, molhado: 0.3, sol: 0.5, ceu: 1.05, som: 'vento' },
  quente: { nome: 'Quente', desc: 'Ar seco, poeira e calor', neb: 0.006, sat: 1.08, tom: [1.14, 1.0, 0.82], neve: 0, molhado: 0, sol: 1.2, ceu: 1.05 },
  frio: { nome: 'Frio', desc: 'Geada e cristais no ar', neb: 0.01, sat: 0.7, tom: [0.88, 0.98, 1.16], neve: 0.12, molhado: 0.15, sol: 0.75, ceu: 1, som: 'vento' },
  nevando: { nome: 'Nevando', desc: 'Neve caindo e acumulada', neb: 0.015, sat: 0.66, tom: [0.95, 1, 1.07], neve: 0.92, molhado: 0.1, sol: 0.6, ceu: 1.2, som: 'vento' },
  mofo: { nome: 'Mofo', desc: 'Ar parado, esporos e bruma pútrida', neb: 0.0064, sat: 1.04, tom: [0.94, 1.06, 1.0], neve: 0, molhado: 0.85, sol: 0.75, ceu: 1, som: 'pantano' },
  cinzas: { nome: 'Cinzas', desc: 'Cinzas caindo e brasas no vento', neb: 0.013, sat: 0.6, tom: [1.08, 0.96, 0.88], neve: 0.06, molhado: 0, sol: 0.6, ceu: 0.9, som: 'vento' },
  sangue: { nome: 'Chuva de sangue', desc: 'O céu chora vermelho', neb: 0.015, sat: 0.7, tom: [1.15, 0.8, 0.78], neve: 0, molhado: 1, sol: 0.5, ceu: 0.85, som: 'chuva' }
};
// combinações prontas de clima, luz e paisagem
export const ATMOSFERAS = {
  pantano: { nome: 'Pântano pútrido', v: { clima: 'mofo', ambiente: 'pantano', brilho: 1, som: 'pantano', mataTipo: 'retorcida' } },
  horror: { nome: 'Noite de horror', v: { clima: 'neblina', ambiente: 'noite', brilho: 1, som: 'vento' } },
  temporal: { nome: 'Temporal', v: { clima: 'tempestade', ambiente: 'noite', brilho: 1.3, som: 'chuva' } },
  outro: { nome: 'Outro Lado', v: { clima: 'cinzas', ambiente: 'sobrenatural', brilho: 1.2, som: 'zumbido' } },
  inverno: { nome: 'Inverno cruel', v: { clima: 'nevando', ambiente: 'entardecer', brilho: 0.8, som: 'vento' } },
  manha: { nome: 'Manhã limpa', v: { clima: 'limpo', ambiente: 'dia', brilho: 1, som: 'floresta' } }
};
export const PANORAMAS = { montanhas: 'Serra nublada', alpes: 'Alpes', pinhal: 'Pinhal na névoa', floresta: 'Floresta de outono', cachoeira: 'Mata e cachoeira', campo: 'Campo', vale: 'Vale verde', ruinas: 'Planície', neve: 'Campo nevado', lago: 'Lago congelado', noite: 'Noite estrelada', cidade: 'Rua à noite' };
