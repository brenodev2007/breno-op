import { subirImagem, subirModelo } from '../nuvem.js';
import { guardarLocal } from './arquivoLocal.js';
import { lerImagem } from '../store.js';

// Imagem do token: WebP mantém a transparência do recorte e pesa um décimo do PNG. Na nuvem vai para o Storage; no teste fica no aparelho.
export async function prepararImagemToken(arquivo, naNuvem, userId) {
  if (!/^image\//.test(arquivo.type)) throw new Error('Envie uma imagem (PNG com fundo transparente fica melhor).');
  const png = /png|webp/i.test(arquivo.type);
  const url = await lerImagem(arquivo, 768, 0.9, png ? 'image/webp' : 'image/jpeg');
  return naNuvem ? subirImagem(userId, url) : url;
}

// Modelo 3D (.glb) do personagem ou do cenário
export async function prepararModelo(arquivo, naNuvem, userId) {
  if (!/\.glb$/i.test(arquivo.name)) throw new Error('Envie um arquivo .glb (no Blender: Arquivo → Exportar → glTF 2.0, formato "glTF Binary").');
  if (arquivo.size > 50 * 1024 * 1024) throw new Error('O limite é 50 MB. Reduza texturas ou polígonos antes de exportar.');
  return naNuvem ? subirModelo(userId, arquivo) : guardarLocal(arquivo);
}
