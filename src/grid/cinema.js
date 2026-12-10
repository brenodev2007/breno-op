// Câmera de cinema: o que a cena e o compositor precisam saber, sem passar pelo React a cada quadro.
// filme: 0–1 (entra e sai aos poucos) · veu: 0–1 (névoa que cobre o corte) · foco: distância nítida
// guiado: a câmera está com o mestre (o mouse, o teclado e o modo seguir não mexem nela)
// tombo: inclinação lateral da câmera (radianos), tomboAlvo: para onde ela vai aos poucos
export const CINE = { filme: 0, veu: 0, foco: 10, guiado: false, tombo: 0, tomboAlvo: 0 };

// aproximação que não depende dos quadros por segundo: k maior = mais rápido
export const suave = (k, dt) => 1 - Math.exp(-k * dt);

const ATRASO_MIN = 170, ATRASO_MAX = 420;
// A câmera do mestre chega em pedaços, umas 11 vezes por segundo e com atraso irregular da internet.
// O trilho guarda as últimas posições com a hora em que foram filmadas e mostra um instante um pouco atrás,
// numa curva que passa por elas: o movimento sai contínuo em qualquer taxa de quadros.
export function criarTrilho() {
  let l = [], dif = null, atraso = ATRASO_MIN, ultima = null;
  const limpar = () => { l = []; dif = null; atraso = ATRASO_MIN; ultima = null; };
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  // t: hora de quem filma · agora: hora de quem recebe (os relógios não precisam bater)
  const por = (t, p, a, agora) => {
    if (![t, ...p, ...a].every(Number.isFinite)) return;
    const d = agora - t; dif = dif === null ? d : Math.min(dif + 0.4, d); // a menor diferença é a viagem mais rápida
    const u = l[l.length - 1];
    if (u && t <= u.t) { // fora de ordem: ainda serve se for à frente do que já foi mostrado
      if (l.length > 1 && t > l[0].t && (ultima === null || t > ultima + 30) && !l.some((x) => Math.abs(x.t - t) < 5)) { const i = l.findIndex((x) => x.t > t); l.splice(i, 0, { t, p, a }); }
      return;
    }
    atraso = Math.max(ATRASO_MIN, Math.min(ATRASO_MAX, Math.max(atraso * 0.99, 165 + (d - dif) * 1.3)));
    if (u && t - u.t > 260) l.push({ t: t - 100, p: u.p, a: u.a }); // estava parada: só começa a andar agora
    if (u && t - u.t < 400 && dist(u.p, p) > 14) l = []; // corte seco
    l.push({ t, p, a }); if (l.length > 24) l.shift();
  };
  const curva = (a, b, c, d, u, f, g) => [0, 1, 2].map((i) => { const m = (c[i] - a[i]) * f, n = (d[i] - b[i]) * g, w = u * u, v = w * u; return (2 * v - 3 * w + 1) * b[i] + (v - 2 * w + u) * m + (-2 * v + 3 * w) * c[i] + (v - w) * n; });
  const em = (agora) => {
    if (!l.length) return null;
    // a hora mostrada nunca volta atrás, mesmo quando o atraso aumenta
    let t = agora - dif - atraso; if (ultima !== null) t = Math.max(ultima, t); ultima = t;
    if (t <= l[0].t) return l[0]; const fim = l[l.length - 1]; if (t >= fim.t) return fim;
    let i = l.length - 2; while (l[i].t > t) i--;
    const b = l[i], c = l[i + 1], a = l[i - 1] || b, d = l[i + 2] || c, h = c.t - b.t, u = (t - b.t) / h, f = h / (c.t - a.t), g = h / (d.t - b.t);
    return { p: curva(a.p, b.p, c.p, d.p, u, f, g), a: curva(a.a, b.a, c.a, d.a, u, f, g) };
  };
  return { por, em, limpar, get vazio() { return !l.length; } };
}

// cor da cena, escolhida pelo mestre: [vermelho, verde, azul], saturação
export const TONS = {
  natural: { nome: 'Natural', tom: [1, 1, 1], sat: 1 }, musgo: { nome: 'Musgo', tom: [0.86, 1.03, 0.9], sat: 0.55 }, brasa: { nome: 'Brasa', tom: [1.18, 0.88, 0.82], sat: 0.85 },
  cinza: { nome: 'Cinza', tom: [0.94, 0.99, 1.04], sat: 0.32 }, luar: { nome: 'Luar', tom: [0.78, 0.94, 1.2], sat: 0.6 }, sepia: { nome: 'Sépia', tom: [1.12, 1, 0.8], sat: 0.45 }
};

// teclas que já têm função na mesa
export const TECLAS_USADAS = 'wasdqecgnhrvlzxt'; // z/x: tombar a câmera no cinema · t: pegar/encaixar runa
export const teclaValida = (k) => /^[a-z]$/.test(k) && !TECLAS_USADAS.includes(k);
