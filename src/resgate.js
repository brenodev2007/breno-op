// Resgate de imagens/modelos de um projeto Supabase antigo (apagado ou migrado).
// Os arquivos enviados ficam no cache do navegador por 1 ano; daqui eles são lidos sem precisar
// do servidor antigo, enviados ao projeto atual e os links são trocados em todo lugar.
import { supabase, SUPABASE_HOST } from './nuvem.js';
import { lerDado, gravarDado } from './armazem.js';

const LINK = /https?:\/\/[a-z0-9-]+\.supabase\.co\/storage\/v1\/object\/public\/imagens\/[^"'\s)\\<>]+/gi;
const MARCA = '/storage/v1/object/public/imagens/';

// links de Storage que não são do projeto atual
export function linksAntigos(texto, hostAtual = SUPABASE_HOST) {
  const achados = String(texto || '').match(LINK) || [];
  return [...new Set(achados.filter((u) => { try { return new URL(u).host !== hostAtual; } catch { return false; } }))];
}

// troca todos os links de um texto (JSON) usando o mapa antigo → novo
export function trocarLinks(texto, mapa) {
  let t = texto;
  Object.entries(mapa).forEach(([de, para]) => { t = t.split(de).join(para); });
  return t;
}

// para onde o arquivo vai no projeto atual: mesma pasta, se é meu; senão uma subpasta "resgate" na minha
export function caminhoNovo(url, uid) {
  const i = url.indexOf(MARCA); if (i < 0) return null;
  const velho = decodeURIComponent(url.slice(i + MARCA.length).split('?')[0]);
  return velho.startsWith(uid + '/') ? velho : `${uid}/resgate/${velho}`;
}

const TIPOS = { png: 'image/png', webp: 'image/webp', jpg: 'image/jpeg', jpeg: 'image/jpeg', glb: 'model/gltf-binary' };
const tipoDe = (caminho, blob) => (blob.type && blob.type !== 'application/octet-stream' ? blob.type : TIPOS[(caminho.split('.').pop() || '').toLowerCase()] || 'application/octet-stream');

// lê o arquivo só do cache do navegador (o servidor antigo não existe mais)
async function doCache(url) {
  for (const op of [{ cache: 'force-cache', mode: 'cors', credentials: 'omit' }, { cache: 'force-cache' }]) {
    try { const r = await fetch(url, op); if (r.ok) { const b = await r.blob(); if (b.size) return b; } } catch { /* tenta o próximo jeito */ }
  }
  return null;
}

// tudo o que pode ter links: dados deste aparelho + o que está só na nuvem (mapas e biblioteca)
const chavesLocais = (db) => ['rpgfichas:biblioteca', 'rpgfichas:tabuleiro:teste', ...db.campanhas.map((k) => 'rpgfichas:tabuleiro:' + k.id)];
async function lerFontes(db, uid) {
  const meus = db.campanhas.filter((k) => k.papel === 'mestre' && k.nuvemId).map((k) => k.nuvemId);
  const [tabs, bib] = await Promise.all([
    meus.length ? supabase.from('tabuleiros').select('campanha_id, dados').in('campanha_id', meus) : { data: [] },
    supabase.from('biblioteca').select('dados').eq('dono_id', uid).maybeSingle()
  ]);
  return {
    tabuleiros: (tabs.data || []).map((r) => ({ id: r.campanha_id, texto: JSON.stringify(r.dados) })),
    biblioteca: bib.data ? JSON.stringify(bib.data.dados) : null,
    locais: chavesLocais(db).map((k) => ({ k, texto: lerDado(k) })).filter((x) => x.texto)
  };
}

// procura: quantos links antigos existem e onde
export async function procurar(db, uid) {
  const f = await lerFontes(db, uid);
  const tudo = [JSON.stringify(db), f.biblioteca || '', ...f.tabuleiros.map((t) => t.texto), ...f.locais.map((x) => x.texto)].join('\n');
  return { links: linksAntigos(tudo), fontes: f };
}

// resgata: envia o que estiver no cache e troca os links; devolve o que salvou e o que faltou
export async function resgatar(db, setDb, uid, { links, fontes }, aoAndar = () => {}) {
  const mapa = {}, faltou = [];
  for (let i = 0; i < links.length; i++) {
    const url = links[i]; aoAndar(i, links.length);
    const caminho = caminhoNovo(url, uid);
    const blob = caminho && await doCache(url);
    if (!blob) { faltou.push(url); continue; }
    const { error } = await supabase.storage.from('imagens').upload(caminho, blob, { contentType: tipoDe(caminho, blob), cacheControl: '31536000', upsert: true });
    if (error) { faltou.push(url); if (/row-level security/i.test(error.message)) throw new Error('O Storage do projeto novo está sem as regras de envio. Rode o supabase/014_storage_regras.sql e tente de novo.'); continue; }
    mapa[url] = supabase.storage.from('imagens').getPublicUrl(caminho).data.publicUrl;
  }
  aoAndar(links.length, links.length);
  if (!Object.keys(mapa).length) return { salvas: 0, faltou };

  // troca em todo lugar (fichas, campanhas/NPCs e galeria sobem para a nuvem pela sincronização normal)
  setDb((d) => JSON.parse(trocarLinks(JSON.stringify(d), mapa)), { semDesfazer: true });
  for (const t of fontes.tabuleiros) {
    const novo = trocarLinks(t.texto, mapa);
    if (novo !== t.texto) await supabase.from('tabuleiros').update({ dados: JSON.parse(novo), atualizado_em: new Date().toISOString() }).eq('campanha_id', t.id);
  }
  if (fontes.biblioteca) {
    const novo = trocarLinks(fontes.biblioteca, mapa);
    if (novo !== fontes.biblioteca) await supabase.from('biblioteca').upsert({ dono_id: uid, dados: JSON.parse(novo), atualizado_em: new Date().toISOString() });
  }
  fontes.locais.forEach(({ k, texto }) => { const novo = trocarLinks(texto, mapa); if (novo !== texto) gravarDado(k, novo); });
  return { salvas: Object.keys(mapa).length, faltou };
}
