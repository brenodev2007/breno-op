import { centroDaPeca } from './construcao.js';

const celulaParaMundo = (x, z, cols, rows) => [x - cols / 2 + 0.5, z - rows / 2 + 0.5];

// Topos pisáveis: peças que são chão (plataformas, patamares, escadas de laje). O relevo do mapa é suavizado,
// então perto da beirada dessas peças ele afunda; o boneco pisa no topo de pedra que se vê, não no relevo.
// Cada topo: [cx, cz, rx, rz, altura] em unidades da peça (antes da escala e do giro), elipse em volta de (cx, cz).
export const TOPOS = {
  plataforma_gruta: [[0, 0, 6.1, 6.1, 2.77]],
  patamar_lajes: [[0, 0, 6.5, 5.5, 2.05]],
  escada_lajes: [0, 1, 2, 3].map((k) => [(k % 2) * 0.18 - 0.09, -k * 0.95, 1.15, 0.8, k * 0.5 + 0.48]),
  laje_escalada: [[0, 0, 0.62, 1.55, 0.02]]
};

// f(x, z) no mundo → altura do topo mais alto debaixo do ponto (ou -Infinity)
export function criarTopos(pecas, H, cols, rows) {
  const l = [];
  (pecas || []).forEach((p) => {
    const t = TOPOS[p.k]; if (!t) return;
    const [x, z] = celulaParaMundo(...centroDaPeca(p), cols, rows), s = p.s || 1, r = p.r || 0;
    l.push({ x, z, y: H.em(x, z) + (p.y || 0), s, c: Math.cos(r), n: Math.sin(r), t, raio: Math.max(...t.map((q) => Math.hypot(q[0], q[1]) + Math.max(q[2], q[3]))) * s });
  });
  if (!l.length) return null;
  return (wx, wz) => {
    let m = -Infinity;
    for (const q of l) {
      const dx = wx - q.x, dz = wz - q.z; if (Math.abs(dx) > q.raio || Math.abs(dz) > q.raio) continue;
      // mundo → peça: desfaz o giro (y) e a escala
      const u = (dx * q.c - dz * q.n) / q.s, v = (dx * q.n + dz * q.c) / q.s;
      for (const [cx, cz, rx, rz, a] of q.t) if (((u - cx) / rx) ** 2 + ((v - cz) / rz) ** 2 <= 1) m = Math.max(m, q.y + a * q.s);
    }
    return m;
  };
}
