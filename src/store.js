import { PERICIAS_BASE, PRONTOS } from './data.js';

const KEY = 'grimorio:v1';
export const clone = (x) => JSON.parse(JSON.stringify(x));
export const nextId = (xs) => xs.reduce((m, x) => Math.max(m, x.id || 0), 0) + 1;
export const rnd = (n) => 1 + Math.floor(Math.random() * n);
export const nomeCompleto = (c) => c.nome + (c.sobrenome ? ' ' + c.sobrenome : '');
export const agora = () => new Date().toLocaleString('pt-BR');

export function loadDB() {
  let db = { ativo: null, lista: [] };
  try { const r = localStorage.getItem(KEY); if (r) db = JSON.parse(r); } catch (e) { /* sem storage */ }
  // Na primeira vez, já deixa a ficha do Irmão Cavan pronta no sistema
  if (!db.seeded) {
    db.seeded = true;
    if (!db.lista.some((c) => c.id === 'cavan')) {
      const cavan = Object.assign(vazio(), clone(PRONTOS.find((p) => p.nome === 'Cavan')), { id: 'cavan' });
      cavan.notas = [{ id: 1, tag: 'Histórico', titulo: 'Quem é o Irmão Cavan', texto: 'Irmão do Mosteiro do Olmo Cinzento. Professor, erudito e curandeiro da vila.' }];
      db.lista.push(cavan);
    }
    if (!db.ativo) db.ativo = 'cavan';
  }
  return db;
}

// Lê uma imagem do usuário e reduz para no máx. 500px (cabe no localStorage)
export function lerImagem(file, max = 500) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height)), cv = document.createElement('canvas');
      cv.width = Math.round(img.width * s); cv.height = Math.round(img.height * s);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(img.src);
      resolve(cv.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => reject(new Error('Imagem inválida'));
    img.src = URL.createObjectURL(file);
  });
}
export function saveDB(db) {
  try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { alert('Não foi possível salvar no navegador (espaço cheio?).'); }
}

export function estadoDe(c) {
  const e = Object.assign({ pv: c.pv, pd: c.pd, cont: 0, pavor: 0, lesoes: [], invocadas: {} }, c.estado || {});
  e.pv = Math.min(e.pv, c.pv); e.pd = Math.min(e.pd, c.pd);
  return e;
}

export function vazio() {
  const per = {}; PERICIAS_BASE.forEach(([n]) => { per[n] = 4; });
  return { id: null, nome: '', sobrenome: '', perfil: 'Analista', vocacao: '', nivel: 1, idade: '', conceito: '',
    atr: { 'Físico': 6, 'Mente': 6, 'Emoção': 6 }, pv: '', pd: '', armadura: 0, pericias: per, esp: { 'Aptidão': '', 'Ofício': '' },
    habilidades: [], relacoes: [], inventario: [], notas: null, sessoes: [], espacos: 0, retrato: null };
}
