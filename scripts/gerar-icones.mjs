// Gera os ícones PNG do app (d20 dourado sobre fundo escuro) sem dependências.
// Uso: node scripts/gerar-icones.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const FUNDO = [20, 22, 23], OURO = [217, 180, 106], CLARO = [236, 230, 214];

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(tipo, dados) {
  const len = Buffer.alloc(4); len.writeUInt32BE(dados.length);
  const td = Buffer.concat([Buffer.from(tipo), dados]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(w, h, px) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; px.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4); }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

const distSeg = (px, py, [ax, ay], [bx, by]) => {
  const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
};

// Mesmo desenho do logo (viewBox 24×24)
const LINHAS = [
  [[12, 2], [21, 7]], [[21, 7], [21, 17]], [[21, 17], [12, 22]], [[12, 22], [3, 17]], [[3, 17], [3, 7]], [[3, 7], [12, 2]],
  [[12, 2], [12, 8]], [[12, 8], [21, 7]], [[12, 8], [3, 7]], [[12, 8], [17, 17]], [[17, 17], [7, 17]], [[7, 17], [12, 8]],
  [[7, 17], [3, 17]], [[17, 17], [21, 17]], [[12, 22], [12, 17]]
];

function icone(tam, { maskable = false } = {}) {
  const px = Buffer.alloc(tam * tam * 4);
  const escala = maskable ? 0.62 : 0.8;          // maskable precisa de margem segura
  const s = (tam * escala) / 24, off = (tam - 24 * s) / 2;
  const traco = 1.5 * s * 0.5;
  const raio = maskable ? 0 : tam * 0.22;          // cantos arredondados no ícone comum
  const SS = 3;                                     // superamostragem (antisserrilhado)
  for (let y = 0; y < tam; y++) {
    for (let x = 0; x < tam; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < SS; sy++) for (let sx = 0; sx < SS; sx++) {
        const X = x + (sx + 0.5) / SS, Y = y + (sy + 0.5) / SS;
        // fundo com cantos arredondados
        const cx = Math.max(raio - X, 0, X - (tam - raio)), cy = Math.max(raio - Y, 0, Y - (tam - raio));
        if (raio && Math.hypot(cx, cy) > raio) continue;
        const ux = (X - off) / s, uy = (Y - off) / s;
        let cor = FUNDO;
        const brilho = Math.max(0, 1 - Math.hypot(X / tam - 0.3, Y / tam - 0.2) * 1.6);
        cor = cor.map((v, i) => v + (OURO[i] - v) * 0.12 * brilho);
        const d = Math.min(...LINHAS.map((l) => distSeg(ux, uy, l[0], l[1]))) * s;
        if (d <= traco) cor = (uy > 8 && uy < 17 && Math.abs(ux - 12) < 5) ? CLARO : OURO;
        r += cor[0]; g += cor[1]; b += cor[2]; a += 255;
      }
      const n = SS * SS, i = (y * tam + x) * 4;
      const cob = a / 255;
      px[i] = cob ? r / cob : 0; px[i + 1] = cob ? g / cob : 0; px[i + 2] = cob ? b / cob : 0; px[i + 3] = a / n;
    }
  }
  return png(tam, tam, px);
}

mkdirSync('public/icons', { recursive: true });
for (const t of [192, 512]) writeFileSync(`public/icons/icon-${t}.png`, icone(t));
writeFileSync('public/icons/maskable-512.png', icone(512, { maskable: true }));
writeFileSync('public/icons/apple-touch-icon.png', icone(180, { maskable: true }));
console.log('Ícones gerados em public/icons/');
