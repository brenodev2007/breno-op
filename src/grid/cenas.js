// Mapas (cenas) do tabuleiro: o mestre troca de lugar sem perder nada.
// Cada cena guarda o cenário (mapa 2D/3D, grid, luz, tochas) e os NPCs daquele lugar.
// Os personagens dos jogadores (tipo 'pj') acompanham o grupo de um mapa para outro.

import { casaLivre } from './mapas.js';

export const CAMPOS_CENA = ['tom', 'preset', 'cols', 'rows', 'mapa', 'mapa3d', 'm3Escala', 'm3Giro', 'm3Altura', 'ambiente', 'brilho', 'luzes', 'grade', 'nevoa', 'marcas', 'som', 'somVol', 'vMapa', 'piso', 'pisos', 'agua', 'aguaAndar', 'relevo', 'entorno', 'entAlt', 'mataDens', 'mataTipo', 'vegeta', 'clima', 'panorama', 'panoGiro', 'muros', 'pecas', 'muroAlt', 'fogLanterna', 'entrada', 'lugares'];
const novoId = () => 'cena' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const copia = (x) => JSON.parse(JSON.stringify(x));

// Fotografa o estado atual do tabuleiro como cena
export function fotografar(tab, extra = {}) {
  const c = { npcs: copia((tab.tokens || []).filter((t) => t.tipo !== 'pj')), ...extra };
  CAMPOS_CENA.forEach((k) => { if (tab[k] !== undefined) c[k] = copia(tab[k]); });
  return c;
}

// Garante que existe ao menos uma cena (a atual) — chamada antes de qualquer operação
export function garantirCenas(tab) {
  if (!Array.isArray(tab.cenas) || !tab.cenas.length) {
    const id = novoId();
    tab.cenas = [{ id, nome: 'Mapa 1', ...fotografar(tab) }];
    tab.cenaAtiva = id;
  }
  if (!tab.cenas.some((c) => c.id === tab.cenaAtiva)) tab.cenaAtiva = tab.cenas[0].id;
  return tab;
}

// Salva o tabuleiro atual dentro da cena ativa
export function salvarAtual(tab) {
  garantirCenas(tab);
  const i = tab.cenas.findIndex((c) => c.id === tab.cenaAtiva);
  tab.cenas[i] = { ...tab.cenas[i], ...fotografar(tab) };
  return tab;
}

// Coloca os PJs dentro do novo mapa, sem sobrepor ninguém
function acomodar(pjs, npcs, cols, rows) {
  const ocupado = new Set(npcs.map((t) => t.x + ',' + t.z));
  return pjs.map((t) => {
    let x = Math.min(Math.max(0, t.x), cols - 1), z = Math.min(Math.max(0, t.z), rows - 1);
    for (let r = 0; ocupado.has(x + ',' + z) && r < cols * rows; r++) {
      const i = r + 1; x = i % cols; z = Math.min(rows - 1, Math.floor(i / cols));
    }
    ocupado.add(x + ',' + z);
    return { ...t, x, z };
  });
}

// Troca para outra cena: guarda a atual, carrega a nova, leva os PJs junto
export function trocarCena(tab, id) {
  salvarAtual(tab);
  const alvo = tab.cenas.find((c) => c.id === id);
  if (!alvo || id === tab.cenaAtiva) return tab;
  const pjs = (tab.tokens || []).filter((t) => t.tipo === 'pj');
  CAMPOS_CENA.forEach((k) => { if (alvo[k] !== undefined) tab[k] = copia(alvo[k]); else delete tab[k]; });
  tab.cols = alvo.cols || 20; tab.rows = alvo.rows || 14;
  const npcs = copia(alvo.npcs || []);
  const lug = alvo.lugares || {};
  if (alvo.entrada || pjs.some((p) => lug[p.ref])) { tab.tokens = [...npcs]; pjs.sort((a, b) => !!lug[b.ref] - !!lug[a.ref]).forEach((p) => { const c = casaLivre(tab, lug[p.ref] || (alvo.entrada ? { x: alvo.entrada[0], z: alvo.entrada[1] } : null)); tab.tokens.push({ ...p, ...(c || {}) }); }); } else
  tab.tokens = [...acomodar(pjs, npcs, tab.cols, tab.rows), ...npcs];
  tab.cenaAtiva = id;
  return tab;
}

// Cria um mapa novo (vazio ou cópia do atual) e já vai para ele
export function novaCena(tab, nome, duplicar = false) {
  salvarAtual(tab);
  const id = novoId();
  const base = duplicar ? fotografar(tab) : { cols: 40, rows: 28, vMapa: 2, ambiente: tab.ambiente || 'dia', brilho: tab.brilho ?? 1, grade: true, luzes: [], npcs: [] };
  tab.cenas.push({ id, nome: nome || 'Mapa ' + (tab.cenas.length + 1), ...base });
  return trocarCena(tab, id);
}

export function renomearCena(tab, id, nome) {
  garantirCenas(tab);
  const c = tab.cenas.find((x) => x.id === id); if (c) c.nome = nome;
  return tab;
}

// Apaga um mapa que não está em uso
export function apagarCena(tab, id) {
  garantirCenas(tab);
  if (id === tab.cenaAtiva || tab.cenas.length <= 1) return tab;
  tab.cenas = tab.cenas.filter((c) => c.id !== id);
  return tab;
}

export const nomeCenaAtiva = (tab) => ((tab.cenas || []).find((c) => c.id === tab.cenaAtiva) || {}).nome || '';
