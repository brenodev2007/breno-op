// Modo leve da mesa 3D: sem sombras, menos vegetação e partículas, resolução limitada.
// 'auto' (padrão): liga em celular/tablet fraco e também sozinho se a mesa travar.
const CHAVE = 'rpgfichas:modoLeve';

export function preferenciaLeve() {
  try { return localStorage.getItem(CHAVE) || 'auto'; } catch { return 'auto'; }
}
export function definirLeve(v) {
  try { if (v === 'auto') localStorage.removeItem(CHAVE); else localStorage.setItem(CHAVE, v); } catch { /* ok */ }
}

// Aparelho fraco: tela de toque com pouca memória ou poucos núcleos.
// Celulares fortes (e computadores) começam com o visual completo.
export function aparelhoFraco() {
  if (typeof window === 'undefined') return false;
  const toque = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  if (!toque) return false;
  const mem = navigator.deviceMemory, nucleos = navigator.hardwareConcurrency || 4;
  // Android informa a memória; iPhone não (começa completo e cai para o leve se travar)
  return mem !== undefined ? mem <= 4 || nucleos <= 4 : nucleos <= 2;
}

export function iniciarLeve() {
  const p = preferenciaLeve();
  return p === 'sim' ? true : p === 'nao' ? false : aparelhoFraco();
}
