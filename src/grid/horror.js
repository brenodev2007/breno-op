// Efeitos de horror que acontecem dentro da cena 3D (a tela cuida do resto, em CSS)
export const DUR_HORROR = { piscar: 4000, tremor: 2000, vulto: 1600, sussurro: 6000 };
const ate = {};
export const dispararHorror = (e) => { ate[e] = performance.now() + (DUR_HORROR[e] || 1500); };
// 1 no começo, 0 quando acabou
export const forcaHorror = (e) => { const f = ate[e] ? (ate[e] - performance.now()) / DUR_HORROR[e] : 0; return f > 0 ? Math.min(1, f * 1.4) : 0; };
// lâmpada falhando: quase apaga, volta, falha de novo (no máximo três vezes por segundo)
export const falhaLuz = () => { const t = performance.now() / 1000, k = Math.sin(t * 8.1) + Math.sin(t * 17.3) * 0.4; return k > 0.45 ? 0.06 : k > 0.1 ? 0.35 : 1; };
