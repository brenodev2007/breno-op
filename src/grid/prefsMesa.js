import { teclaValida } from './cinema.js';
import { useEffect, useState } from 'react';

// Preferências da mesa de cada pessoa. Ficam só neste aparelho: não mexem na mesa dos outros.
const CHAVE = 'rpgfichas:prefsMesa';
export const PREFS_PADRAO = {
  girar: 1,        // sensibilidade do mouse ao girar a câmera
  zoom: 1,         // velocidade da roda do mouse
  arrastar: 1,     // velocidade ao deslizar o mapa
  velCam: 1,       // velocidade do WASD
  suave: 1,        // suavidade da câmera (inércia)
  volGeral: 1,     // volume geral da mesa
  volEfeitos: 1,   // dados, efeitos de horror
  volAmbiente: 1,  // som ambiente do mapa
  nomes: true,     // nomes em cima dos bonecos
  jogadores: true, // lista de quem está na mesa
  teclaApontar: 'f', // atalho de apontar no mapa
  seguirMestre: true // jogador: a câmera acompanha os planos do mestre no modo cinema
};

let atual = null;
export function lerPrefs() {
  if (atual) return atual;
  try { atual = { ...PREFS_PADRAO, ...JSON.parse(localStorage.getItem(CHAVE) || '{}') }; } catch { atual = { ...PREFS_PADRAO }; }
  // tecla de apontar gravada antes de Z/X virarem atalhos do cinema: volta para a padrão
  if (!teclaValida(atual.teclaApontar)) atual.teclaApontar = PREFS_PADRAO.teclaApontar;
  return atual;
}
export function mudarPrefs(patch) {
  atual = { ...lerPrefs(), ...patch };
  try { localStorage.setItem(CHAVE, JSON.stringify(atual)); } catch { /* ok */ }
  window.dispatchEvent(new Event('rpg:prefs'));
}
export function restaurarPrefs() { atual = null; try { localStorage.removeItem(CHAVE); } catch { /* ok */ } window.dispatchEvent(new Event('rpg:prefs')); }

export function usePrefsMesa() {
  const [p, setP] = useState(lerPrefs);
  useEffect(() => { const f = () => setP(lerPrefs()); window.addEventListener('rpg:prefs', f); return () => window.removeEventListener('rpg:prefs', f); }, []);
  return p;
}
