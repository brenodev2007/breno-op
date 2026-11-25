// Regras e personagens prontos
export const ATRS = ['Físico', 'Mente', 'Emoção'];
export const DADOS = [4, 6, 8, 10, 12];
export const PERICIAS_BASE = [
  ['Acrobacia','Físico'],['Animais','Emoção'],['Aptidão','Mente'],['Atletismo','Físico'],['Crime','Físico'],
  ['Disciplina','Emoção'],['Enganação','Emoção'],['Furtividade','Físico'],['Inspecionar','Mente'],['Intimidar','Emoção'],
  ['Intuição','Emoção'],['Luta','Físico'],['Medicina','Mente'],['Ocultismo','Mente'],['Ofício','Mente'],
  ['Percepção','Mente'],['Persuasão','Emoção'],['Pontaria','Físico'],['Sobrevivência','Mente'],['Vigor','Físico']
];
export const COM_ESP = { 'Aptidão': true, 'Ofício': true };
export const PERFIS = {
  'Executor': 'Age primeiro e pensa depois. Vence pela força da perseverança.',
  'Analista': 'Observa, entende e se prepara para só então agir, com a maior precisão possível.',
  'Vigilante': 'Sempre atento aos arredores. Se adapta a imprevistos e decide bem sob pressão.'
};
export const CONTADOR = { 'Analista': { nome: 'Marcadores de análise', max: 4 }, 'Executor': { nome: 'Barra de ímpeto', max: 5 } };
export const ESC_ATR = { 4: 'Abaixo da média', 6: 'Média humana', 8: 'Acima da média', 10: 'Muito acima da média', 12: 'Ápice humano' };
export const ESC_PER = { 4: 'Destreinado', 6: 'Treinado', 8: 'Especialista', 10: 'Mestre', 12: 'Grão-mestre' };
export const PAVOR = [0, 4, 6, 8, 10, 12];
export const TIPOS = ['Arma', 'Armadura', 'Ferramenta', 'Consumível', 'Pessoal'];
export const FILTROS = [['todos','Todos'],['Arma','Armas'],['Armadura','Armaduras'],['Consumível','Consumíveis'],['Ferramenta','Ferramentas'],['Pessoal','Pessoal']];
export const TAGS = ['Todas', 'Missão', 'Pistas', 'NPCs', 'Histórico'];
export const GRAUS = { 1: 'Afinidade', 2: 'Vínculo', 3: 'Devoção' };

export const H = {
  analise: { nome: 'Análise', texto: 'Gaste uma ação para receber 2 marcadores de análise. Após rolar um teste, cada marcador gasto muda o resultado de um dado em +1 ou –1 (até o máximo do dado). Acumula no máximo 4; os não usados se perdem no fim da cena.' },
  prontidao: { nome: 'Prontidão', texto: 'Uma vez por rodada, quando você ou outro ser em alcance curto faz um teste, gaste 2 PD para rolar novamente um dos dados que não tenha sido 1. Em combate, pode agir na sua fase ou em fases posteriores.' },
  impeto: { nome: 'Ímpeto', texto: 'Barra com 5 espaços; ao falhar num teste, preencha 1. Ação livre: 1 espaço = +d4 num teste; 3 espaços = +1 passo num atributo até o fim da cena; 3 espaços = ação extra em conflito. Esvazia no fim da cena.' }
};
const SK = (arr) => { const o = {}; PERICIAS_BASE.forEach(([n], i) => { o[n] = arr[i]; }); return o; };

export const PRONTOS = [
  { nome: 'Rhiona', sobrenome: 'Mac Tuirenn', perfil: 'Analista', vocacao: 'Ferreira', nivel: 3, idade: '23',
    conceito: 'Filha do ferreiro, detém o raro conhecimento da metalurgia.', atr: { 'Físico': 10, 'Mente': 6, 'Emoção': 6 }, pv: 22, pd: 12, armadura: 0,
    pericias: SK([4,4,4,8,4,6,4,4,4,4,4,10,4,4,8,6,6,4,4,8]), esp: { 'Aptidão': '', 'Ofício': 'Metalurgia' },
    habilidades: [H.analise,
      { nome: 'Leitura de combate', texto: 'Em combate, sempre que gastar uma ação para se defender, você recebe um marcador de análise.' },
      { nome: 'Segredo do aço', texto: 'Você sabe usar equipamentos marciais. Vestindo um item que forneça pontos de armadura, ele fornece 1 ponto adicional.' }],
    relacoes: [
      { nome: 'Rowan', sent: 'Confiança', txt: 'É quem lhe traz o minério de ferro do pântano.', grau: 1 },
      { nome: 'Muirenn', sent: 'Neutro', txt: 'Soube de enfermos tratados pela curandeira.', grau: 1 },
      { nome: 'Cavan', sent: 'Amizade', txt: 'Passam horas debatendo contabilidade.', grau: 1 },
      { nome: 'Malik', sent: 'Admiração', txt: 'Gosta das histórias que ele traz de terras distantes.', grau: 1 },
      { nome: 'Sira', sent: 'Neutro', txt: 'Aguarda ela se recuperar do naufrágio para perguntar.', grau: 1 },
      { nome: 'Sorcha', sent: 'Respeito', txt: 'Reconhece a importância de sua vigilância.', grau: 1 },
      { nome: 'Cormac', sent: 'Curiosidade', txt: 'Pergunta-se de onde vem a espada que carrega.', grau: 1 }],
    inventario: [
      { id: 1, nome: 'Martelo de forja', tipo: 'Arma', det: 'Corpo a corpo, dano RA+3', qtd: 1 },
      { id: 2, nome: 'Tenaz de ferreiro', tipo: 'Ferramenta', det: '—', qtd: 1 },
      { id: 3, nome: 'Medalha de Santa Brígida', tipo: 'Pessoal', det: 'Carregada no pescoço', qtd: 1 }],
    notas: [
      { id: 1, tag: 'Histórico', titulo: 'Quem é Rhiona', texto: 'Filha do ferreiro da vila, versada nos segredos do ferro e do fogo. Cabe a ela perpetuar o legado de fornecer a Ballynyr ferramentas e armas.\n\nDesde que o pai caiu doente, está mais interessada em administrar o negócio da família — passa horas debatendo contabilidade com o Irmão Cavan.' },
      { id: 2, tag: 'NPCs', titulo: 'Perguntas para Sira', texto: 'Perguntar sobre o naufrágio quando ela se recuperar.' },
      { id: 3, tag: 'Pistas', titulo: 'Rowan nas fronteiras', texto: 'Vi Rowan patrulhando as fronteiras das terras do meu pai sem ninguém pedir. Por quê?' },
      { id: 4, tag: 'Missão', titulo: 'Missão 1 — sessão 1', texto: '' }] },
  { nome: 'Rowan', sobrenome: 'Lobo Castanho', perfil: 'Vigilante', vocacao: 'Adestrador', nivel: 3, idade: '', conceito: '',
    atr: { 'Físico': 8, 'Mente': 8, 'Emoção': 6 }, pv: 20, pd: 12, armadura: 0,
    pericias: SK([6,6,4,6,4,4,4,6,4,4,4,6,6,4,4,8,4,10,8,6]), esp: { 'Aptidão': '', 'Ofício': '' },
    habilidades: [H.prontidao,
      { nome: 'Esquiva', texto: 'Uma vez por rodada, ao sofrer um ataque, faça como ação livre um teste de Acrobacia oposto ao ataque. Se vencer, evita o ataque.' },
      { nome: 'Espectro, o Lobo', texto: 'Seu lobo fornece +d6 em ataques corpo a corpo. Se o dado do lobo rolar 1, ele se machuca e não ajuda pelo resto da cena.' }],
    relacoes: [],
    inventario: [
      { id: 1, nome: 'Arco curto de teixo', tipo: 'Arma', det: 'À distância, dano RA+1', qtd: 1 },
      { id: 2, nome: 'Lança de javali', tipo: 'Arma', det: 'Corpo a corpo, dano RA+2; +1 passo no 1º ataque da cena', qtd: 1 }] },
  { nome: 'Muirenn', sobrenome: 'da Lua Pálida', perfil: 'Executor', vocacao: 'Herborista', nivel: 3, idade: '', conceito: '',
    atr: { 'Físico': 8, 'Mente': 8, 'Emoção': 8 }, pv: 15, pd: 17, armadura: 0,
    pericias: SK([4,4,8,6,4,6,4,4,6,6,6,4,8,8,4,4,4,6,8,6]), esp: { 'Aptidão': 'Folclore', 'Ofício': '' },
    habilidades: [H.impeto,
      { nome: 'Arsenal de herborista', texto: 'Bolsa de preparados medicinais. Para usar, escolha um alvo e gaste uma ação. Cada item é de uso único.' }],
    relacoes: [],
    inventario: [
      { id: 1, nome: 'Faca ritualística', tipo: 'Arma', det: 'Corpo a corpo, dano RA+0', qtd: 1 },
      { id: 2, nome: 'Maleta de medicamentos', tipo: 'Ferramenta', det: '—', qtd: 1 },
      { id: 3, nome: 'Tônico de urtiga-feroz', tipo: 'Consumível', det: 'Alvo recebe +1 passo em Físico por uma cena', qtd: 1 },
      { id: 4, nome: 'Bálsamo de confrei', tipo: 'Consumível', det: 'Alvo recupera 2d4 PV', qtd: 1 },
      { id: 5, nome: 'Pote de vespa', tipo: 'Consumível', det: 'Ataque à distância (Sobrevivência), dano RA+1', qtd: 1 }] },
  { nome: 'Cavan', sobrenome: 'Irmão do Mosteiro do Olmo Cinzento', perfil: 'Analista', vocacao: 'Professor', nivel: 3, idade: '', conceito: '',
    atr: { 'Físico': 6, 'Mente': 10, 'Emoção': 6 }, pv: 15, pd: 15, armadura: 0,
    pericias: SK([6,4,6,10,4,8,4,4,8,4,6,8,6,6,4,6,4,4,4,6]), esp: { 'Aptidão': 'Erudição', 'Ofício': '' },
    habilidades: [H.analise,
      { nome: 'Curandeiro', texto: 'Gaste uma ação e 2 PD para curar um aliado: teste de Medicina (DT 7); se passar, cura PV iguais à RA do teste. Uma vez por cena por alvo.' },
      { nome: 'Mentoria', texto: 'Ao ajudar outro personagem, faça um teste da perícia usada contra DT 7. Se passar, ele pode trocar um dos dados dele pela sua rolagem alta.' }],
    relacoes: [],
    inventario: [{ id: 1, nome: 'Porrete', tipo: 'Arma', det: 'Corpo a corpo, dano RA+1', qtd: 1 }] },
  { nome: 'Malik', sobrenome: 'ibn Qamar', perfil: 'Executor', vocacao: 'Explorador', nivel: 3, idade: '', conceito: '',
    atr: { 'Físico': 6, 'Mente': 6, 'Emoção': 10 }, pv: 15, pd: 19, armadura: 0,
    pericias: SK([4,4,8,6,4,6,4,4,6,4,4,4,4,4,4,10,6,8,6,4]), esp: { 'Aptidão': 'Erudição', 'Ofício': '' },
    habilidades: [H.impeto, { nome: 'Ímpeto fervilhante', texto: 'No início de cada cena, você preenche um espaço da barra de ímpeto.' }],
    relacoes: [],
    inventario: [
      { id: 1, nome: 'Arco composto de Al-Andalus', tipo: 'Arma', det: 'À distância, dano RA+1', qtd: 1 },
      { id: 2, nome: 'Diário de viagem', tipo: 'Pessoal', det: '—', qtd: 1 }] },
  { nome: 'Sira', sobrenome: 'Cissé', perfil: 'Vigilante', vocacao: 'Viking', nivel: 3, idade: '', conceito: '',
    atr: { 'Físico': 8, 'Mente': 6, 'Emoção': 8 }, pv: 20, pd: 12, armadura: 0,
    pericias: SK([6,4,6,6,8,4,4,10,4,4,4,8,4,4,4,6,4,4,4,6]), esp: { 'Aptidão': 'Erudição', 'Ofício': '' },
    habilidades: [H.prontidao,
      { nome: 'Antecipação tática', texto: 'No início de qualquer combate, gaste 2 PD para ganhar uma rodada em que age antes dos demais.' },
      { nome: 'Sorrateiro', texto: 'Em testes de Crime ou Furtividade, gaste 3 PD para receber +d8.' }],
    relacoes: [],
    inventario: [{ id: 1, nome: 'Machado de batalha nórdico', tipo: 'Arma', det: 'Corpo a corpo, dano RA+3', qtd: 1 }] }
];
