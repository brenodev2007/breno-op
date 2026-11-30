import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../nuvem.js';
import { uid } from '../store.js';

// Sessões com código e pedidos de permissão.
// Na nuvem quem decide é o banco (supabase/008). Sem conta, fica neste aparelho, para testar os dois lados.

const ler = (k, p) => { try { return JSON.parse(localStorage.getItem(k)) ?? p; } catch { return p; } };
const gravar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sem espaço */ } };
const kSes = (c) => 'rpgfichas:sessoes:' + (c.id || 'teste');
const kDentro = (c) => 'rpgfichas:dentro:' + (c.id || 'teste');
const kPed = (c) => 'rpgfichas:pedidos:' + (c.id || 'teste');
const gerar = () => Array.from(crypto.getRandomValues(new Uint8Array(3)), (b) => b.toString(16).padStart(2, '0')).join('');
// código da mesa: na nuvem é o da campanha; local é derivado e guardado
export const codigoMesa = (camp) => {
  if (camp.codigo) return camp.codigo;
  if (camp.nuvemId) return '';
  const k = 'rpgfichas:codmesa:' + camp.id; let c = ler(k, null); if (!c) { c = gerar(); gravar(k, c); } return c;
};
const semSql = (e) => e && (['PGRST202', 'PGRST205', '42P01', '42883'].includes(e.code) || /could not find/i.test(e.message || ''));
export const AVISO_SQL = 'As sessões precisam do supabase/008_mesas_permissoes.sql e do 009_lanternas_codigo_unico.sql. Rode os dois no SQL Editor do Supabase.';
const erroDe = (e) => new Error(semSql(e) ? AVISO_SQL : e.message);
const naNuvem = (camp, user) => !!(camp.nuvemId && user && supabase);

// ---- mestre: sessões → { [id]: { aberta } } ----
export async function lerSessoes(camp, user) {
  if (!naNuvem(camp, user)) return ler(kSes(camp), {});
  const { data, error } = await supabase.from('sessoes_mesa').select('id, aberta').eq('campanha_id', camp.nuvemId);
  if (error) throw erroDe(error);
  return Object.fromEntries(data.map((s) => [s.id, s]));
}
export async function abrirSessao(camp, user, s) {
  if (naNuvem(camp, user)) {
    const { error } = await supabase.rpc('abrir_sessao', { c: camp.nuvemId, sid: s.id, num: s.numero || 1, tit: s.titulo || '' });
    if (error) throw erroDe(error);
    return;
  }
  const m = ler(kSes(camp), {});
  Object.values(m).forEach((x) => { x.aberta = false; });
  m[s.id] = { aberta: true, numero: s.numero, titulo: s.titulo };
  gravar(kSes(camp), m);
}
export async function encerrarSessao(camp, user, id) {
  if (naNuvem(camp, user)) { const { error } = await supabase.from('sessoes_mesa').update({ aberta: false }).eq('campanha_id', camp.nuvemId).eq('id', id); if (error) throw erroDe(error); return; }
  const m = ler(kSes(camp), {}); if (m[id]) m[id].aberta = false; gravar(kSes(camp), m);
}
export async function apagarSessao(camp, user, id) {
  if (naNuvem(camp, user)) { const { error } = await supabase.from('sessoes_mesa').delete().eq('campanha_id', camp.nuvemId).eq('id', id); if (error && !semSql(error)) throw erroDe(error); return; }
  const m = ler(kSes(camp), {}); delete m[id]; gravar(kSes(camp), m);
}

// ---- jogador ----
// entra com o código da mesa; a sessão aberta é encontrada sozinha
export async function entrarMesa({ codigo, campanhas, nuvem }) {
  const c = codigo.trim().toLowerCase();
  if (nuvem.user && supabase) return { nuvemId: await nuvem.entrarComCodigo(c) };
  const k = campanhas.find((x) => codigoMesa(x) === c);
  if (!k) throw new Error('Código inválido.');
  gravar(kDentro(k), c);
  return { id: k.id };
}
// { dentro, id, numero, titulo }. "legado" = banco ainda sem o 008
export async function minhaSessao(camp, user) {
  if (naNuvem(camp, user)) {
    const { data, error } = await supabase.rpc('minha_sessao', { c: camp.nuvemId });
    if (semSql(error)) return { dentro: true, legado: true };
    if (error) throw error;
    return data;
  }
  const a = Object.entries(ler(kSes(camp), {})).find(([, s]) => s.aberta);
  return a ? { id: a[0], numero: a[1].numero, titulo: a[1].titulo, dentro: ler(kDentro(camp), '') === codigoMesa(camp) } : { dentro: false, entrou: ler(kDentro(camp), '') === codigoMesa(camp) };
}

// troca o código da mesa (quem já entrou continua)
export async function trocarCodigo(camp, user) {
  if (naNuvem(camp, user)) { const { data, error } = await supabase.rpc('novo_codigo', { c: camp.nuvemId }); if (error) throw erroDe(error); return data; }
  gravar('rpgfichas:codmesa:' + camp.id, gerar()); return null;
}

// ---- pedidos de permissão ----
export const TIPOS_PEDIDO = { boneco: 'Mover um boneco', ping: 'Marcar lugares no mapa' };
export function usePedidos({ camp, user, mestre, sessao, nome }) {
  const nuvem = naNuvem(camp, user), eu = user ? user.id : 'local', sid = sessao && sessao.id;
  const [pedidos, setPedidos] = useState([]);
  const carregar = useCallback(async () => {
    if (!sid) { setPedidos([]); return; }
    if (!nuvem) { setPedidos(ler(kPed(camp), []).filter((p) => p.sessao_id === sid)); return; }
    const { data, error } = await supabase.from('pedidos_mesa').select('*').eq('campanha_id', camp.nuvemId).eq('sessao_id', sid).order('criado_em', { ascending: false });
    if (!error) setPedidos(mestre ? data : data.filter((p) => p.usuario_id === eu));
  }, [nuvem, camp.id, camp.nuvemId, sid, mestre, eu]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    carregar();
    if (!nuvem || !sid) { window.addEventListener('storage', carregar); return () => window.removeEventListener('storage', carregar); }
    const ch = supabase.channel('pedidos-' + camp.nuvemId).on('postgres_changes', { event: '*', schema: 'public', table: 'pedidos_mesa', filter: 'campanha_id=eq.' + camp.nuvemId }, carregar).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [carregar, nuvem, sid, camp.nuvemId]);

  const local = (fn) => { gravar(kPed(camp), fn(ler(kPed(camp), []))); carregar(); };
  const pedir = async (tipo, tok) => {
    const p = { sessao_id: sid, tipo, token: tok ? tok.id : null, alvo: tok ? String(tok.nome || '').slice(0, 80) : null, nome: String(nome || 'Jogador').slice(0, 80) };
    if (!nuvem) { local((l) => [{ ...p, id: uid('pd'), usuario_id: eu, estado: 'pendente' }, ...l]); return; }
    const { error } = await supabase.from('pedidos_mesa').insert({ ...p, campanha_id: camp.nuvemId });
    if (error) throw erroDe(error);
    carregar();
  };
  const responder = async (id, estado) => {
    if (!nuvem) { local((l) => l.map((p) => (p.id === id ? { ...p, estado } : p))); return; }
    const { error } = await supabase.from('pedidos_mesa').update({ estado }).eq('id', id);
    if (error) throw erroDe(error);
    carregar();
  };
  const bate = (p, tipo, tok) => p.tipo === tipo && (tipo !== 'boneco' || p.token === tok);
  const pode = (tipo, tok) => pedidos.some((p) => p.estado === 'aceito' && bate(p, tipo, tok));
  const pendente = (tipo, tok) => pedidos.some((p) => p.estado === 'pendente' && bate(p, tipo, tok));
  return { pedidos, pedir, responder, pode, pendente };
}
