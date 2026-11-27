import { PERICIAS_BASE, PRONTOS } from './data.js';

const KEY = 'grimorio:v1';
const KEY_COPIA = 'rpgfichas:copia-auto';
export const clone = (x) => JSON.parse(JSON.stringify(x));
export const nextId = (xs) => xs.reduce((m, x) => Math.max(m, typeof x.id === 'number' ? x.id : 0), 0) + 1;
export const rnd = (n) => 1 + Math.floor(Math.random() * n);
export const nomeCompleto = (c) => c.nome + (c.sobrenome ? ' ' + c.sobrenome : '');
export const agora = () => new Date().toLocaleString('pt-BR');
export const uid = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// Sistemas de RPG: só Ordem Paranormal II está pronto; os outros aparecem como "em breve".
export const SISTEMAS = [
  { id: 'op2', nome: 'Ordem Paranormal II', pronto: true },
  { id: 'dnd5e', nome: 'D&D 5e', pronto: false },
  { id: 't20', nome: 'Tormenta20', pronto: false },
  { id: 'coc', nome: 'Call of Cthulhu', pronto: false },
  { id: 'vamp', nome: 'Vampiro', pronto: false }
];

export const CONFIG_PADRAO = { tema: 'escuro', fonte: 100, som: true, volume: 60, ultimoBackup: null, lembrarEm: null, lembreteDias: 7 };

// Garante o formato atual do banco (migra versões antigas sem perder nada)
export function migrar(db) {
  db = db && typeof db === 'object' ? db : {};
  db.lista = Array.isArray(db.lista) ? db.lista : [];
  // personagens podem existir sem campanha (campanhaId null); campanhas podem estar vazias
  if (!Array.isArray(db.campanhas)) db.campanhas = [];
  if (!db.campanhas.some((c) => c.id === db.campanhaAtiva)) db.campanhaAtiva = db.campanhas[0] ? db.campanhas[0].id : null;
  db.galeria = Array.isArray(db.galeria) ? db.galeria : [];
  db.config = { ...CONFIG_PADRAO, ...(db.config || {}) };
  if (!db.config.criado) db.config.criado = Date.now();
  db.lista.forEach((c) => {
    if (c.campanhaId === undefined || (c.campanhaId !== null && !db.campanhas.some((k) => k.id === c.campanhaId))) c.campanhaId = null;
    if (!Array.isArray(c.marcas)) c.marcas = [];
    if (!Array.isArray(c.evolucoes)) c.evolucoes = [];
    // lesões antigas (texto, no estado da sessão) viram marcas permanentes
    if (c.estado && Array.isArray(c.estado.lesoes) && c.estado.lesoes.length) {
      c.estado.lesoes.forEach((t) => c.marcas.push(novaMarca({ tipo: /trauma/i.test(t) ? 'trauma' : 'lesao', nome: t })));
      c.estado.lesoes = [];
    }
  });
  if (db.ativo && !db.lista.some((c) => c.id === db.ativo)) db.ativo = null;
  return db;
}

export function novaMarca(m) {
  return { id: uid('m'), tipo: 'lesao', nome: '', efeito: '', atr: '', passos: 0, curada: false, quando: agora(), ...m };
}

export function loadDB() {
  let db = { ativo: null, lista: [] };
  try { const r = localStorage.getItem(KEY); if (r) db = JSON.parse(r); } catch (e) { /* sem storage */ }
  db = migrar(db);
  // Na primeira vez, já deixa a ficha do Irmão Cavan pronta no sistema
  if (!db.seeded) {
    db.seeded = true;
    if (!db.lista.some((c) => c.id === 'cavan')) {
      const cavan = Object.assign(vazio(), clone(PRONTOS.find((p) => p.nome === 'Cavan')), { id: 'cavan', campanhaId: db.campanhaAtiva });
      cavan.notas = [{ id: 1, tag: 'Histórico', titulo: 'Quem é o Irmão Cavan', texto: 'Irmão do Mosteiro do Olmo Cinzento. Professor, erudito e curandeiro da vila.' }];
      db.lista.push(cavan);
    }
    if (!db.ativo) db.ativo = 'cavan';
  }
  return db;
}

// Lê uma imagem do usuário e reduz (cabe no localStorage)
export function lerImagem(file, max = 500, qualidade = 0.82, tipo = 'image/jpeg') {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height)), cv = document.createElement('canvas');
      cv.width = Math.round(img.width * s); cv.height = Math.round(img.height * s);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(img.src);
      resolve(cv.toDataURL(tipo, qualidade)); // 'image/png' mantém a transparência (tokens recortados)
    };
    img.onerror = () => reject(new Error('Imagem inválida'));
    img.src = URL.createObjectURL(file);
  });
}
export function saveDB(db) {
  try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) {
    window.dispatchEvent(new CustomEvent('rpg-erro', { detail: 'Não foi possível salvar no navegador. O espaço pode estar cheio — tente remover algumas imagens da galeria ou retratos.' }));
  }
}
export const tamanhoDB = (db) => new Blob([JSON.stringify(db)]).size;

// Cópia automática local (1 por dia). Se não couber no navegador, é ignorada.
export function copiaAutomatica(db) {
  try {
    const hoje = new Date().toISOString().slice(0, 10);
    const ant = JSON.parse(localStorage.getItem(KEY_COPIA) || 'null');
    if (ant && ant.dia === hoje) return;
    localStorage.setItem(KEY_COPIA, JSON.stringify({ dia: hoje, quando: agora(), db }));
  } catch (e) { try { localStorage.removeItem(KEY_COPIA); } catch (x) { /* nada */ } }
}
// Cópia forçada (ex.: antes de sair da conta), substitui a do dia
export function copiaAgora(db) {
  try { localStorage.setItem(KEY_COPIA, JSON.stringify({ dia: new Date().toISOString().slice(0, 10), quando: agora(), db })); } catch (e) { /* sem espaço */ }
}
export function lerCopiaAutomatica() {
  try { return JSON.parse(localStorage.getItem(KEY_COPIA) || 'null'); } catch (e) { return null; }
}

export function baixarBackup(db) {
  const a = document.createElement('a');
  const dia = new Date().toISOString().slice(0, 10);
  a.href = URL.createObjectURL(new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' }));
  a.download = `rpg-fichas-backup-${dia}.json`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export function lerBackup(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => {
      try { const d = JSON.parse(r.result); if (!Array.isArray(d.lista)) throw new Error(); resolve(d); }
      catch (e) { reject(new Error('Backup inválido')); }
    };
    r.onerror = () => reject(new Error('Falha ao ler'));
    r.readAsText(file);
  });
}

// Estado de jogo do personagem (muda durante a sessão)
export function estadoDe(c) {
  const e = Object.assign({
    pv: c.pv, pd: c.pd, cont: 0, pavor: 0, lesoes: [], invocadas: {}, condicoes: [],
    vida: 'normal',      // normal · teste_lesao · moribundo · inconsciente · morte_lenta · morto
    mente: 'normal',     // normal · teste_trauma · resistiu · colapso
    testesLesao: 0, testesTrauma: 0, naoLetal: false,
    armUsada: 0, mira: false, bonusRel: null, perdeAcao: false, combate: null
  }, c.estado || {});
  if (e.morto) { e.vida = 'morto'; delete e.morto; } // versão anterior
  delete e.morte;
  if (!Array.isArray(e.condicoes)) e.condicoes = [];
  e.pv = Math.min(e.pv, c.pv); e.pd = Math.min(e.pd, c.pd);
  return e;
}

// Aplica as transições automáticas de 0 PV / 0 PD
export function normalizar(e) {
  if (e.pv <= 0 && e.vida === 'normal') e.vida = 'teste_lesao';
  if (e.pv > 0 && e.vida !== 'morto') e.vida = 'normal';
  if (e.pd <= 0 && e.mente === 'normal') e.mente = 'teste_trauma';
  if (e.pd > 0 && e.mente !== 'colapso') e.mente = 'normal';
  if (e.pv > 0) e.naoLetal = false;
}

export function vazio() {
  const per = {}; PERICIAS_BASE.forEach(([n]) => { per[n] = 4; });
  return { id: null, nome: '', sobrenome: '', perfil: 'Analista', vocacao: '', nivel: 1, idade: '', conceito: '',
    atr: { 'Físico': 6, 'Mente': 6, 'Emoção': 6 }, pv: '', pd: '', armadura: 0, pericias: per, esp: { 'Aptidão': '', 'Ofício': '' },
    habilidades: [], relacoes: [], inventario: [], notas: null, sessoes: [], espacos: 0, retrato: null,
    marcas: [], evolucoes: [], campanhaId: null };
}
