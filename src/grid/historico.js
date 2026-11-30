import { aplicar, diferenca } from './sincronia.js';

// Desfazer e refazer do mapa. Guarda só o que mudou no cenário, então desfazer uma parede
// não devolve um boneco que andou depois, nem apaga o que outra pessoa fez.
export const DO_MAPA = ['piso', 'pisos', 'agua', 'aguaAndar', 'relevo', 'muros', 'muroAlt', 'pecas', 'mapa', 'ambiente', 'brilho', 'clima', 'entorno', 'entAlt', 'mataDens', 'mataTipo', 'vegeta', 'panorama', 'panoGiro', 'grade'];
const MAX = 40, JUNTAR = 700;
const recorte = (t) => Object.fromEntries(DO_MAPA.filter((k) => t[k] !== undefined).map((k) => [k, t[k]]));

export function criarHistorico() {
  let volta = [], ida = [], ultimo = 0;
  return {
    // registra uma edição; pinceladas seguidas viram um passo só
    anotar(antes, depois, agora = Date.now()) {
      if (antes.cenaAtiva !== depois.cenaAtiva || antes.cols !== depois.cols || antes.rows !== depois.rows || antes.preset !== depois.preset) { volta = []; ida = []; return; }
      if (DO_MAPA.every((k) => antes[k] === depois[k])) return;
      const a = recorte(antes), d = recorte(depois); if (!diferenca(a, d)) return;
      const topo = volta[volta.length - 1];
      if (topo && agora - ultimo < JUNTAR) { topo.depois = d; } else volta = [...volta, { antes: a, depois: d }].slice(-MAX);
      ida = []; ultimo = agora;
    },
    desfazer(t) { const p = volta.pop(); if (!p) return null; ida.push(p); ultimo = 0; const d = diferenca(p.depois, p.antes); return d ? aplicar(t, d) : t; },
    refazer(t) { const p = ida.pop(); if (!p) return null; volta.push(p); ultimo = 0; const d = diferenca(p.antes, p.depois); return d ? aplicar(t, d) : t; },
    estado: () => ({ volta: volta.length, ida: ida.length }),
    limpar() { volta = []; ida = []; }
  };
}
// mantém a mesma referência do que não mudou: quem depende do relevo não refaz o terreno porque um boneco andou
export function compartilhar(a, b) {
  if (!a) return b;
  const n = {}; Object.keys(b).forEach((k) => { n[k] = a[k] === b[k] || (a[k] && typeof a[k] === 'object' && JSON.stringify(a[k]) === JSON.stringify(b[k])) ? a[k] : b[k]; });
  return n;
}
