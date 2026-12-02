import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../nuvem.js';

// Canal ao vivo da sessão (Supabase Realtime, sem gravar no banco):
// presença (quem está online), rolagens para a mesa, pings no mapa e documentos mostrados a todos.
// Sem nuvem (mesa de teste), os eventos voltam só para este aparelho.
// extra: o que mais os outros veem de mim (ex.: { espera, pers, foto } na sala de espera)
export function useAoVivo({ cid, sala, user, nome, papel, extra }) {
  const [online, setOnline] = useState([]);
  const [rolagens, setRolagens] = useState([]);
  const ouvintes = useRef({});
  const canal = useRef(null);
  const eu = user && user.id, ficha = extra ? JSON.stringify(extra) : '';

  const receber = useCallback((tipo, dados) => {
    if (tipo === 'rolagem') setRolagens((r) => [dados, ...r].slice(0, 60));
    (ouvintes.current[tipo] || []).forEach((f) => f(dados));
  }, []);

  useEffect(() => {
    if (!cid || !eu || !supabase) { setOnline(eu ? [{ id: eu, nome, papel }] : []); return undefined; }
    const ch = supabase.channel('sessao-' + cid, { config: { presence: { key: eu }, broadcast: { self: false } } });
    ch.on('presence', { event: 'sync' }, () => {
      const st = ch.presenceState();
      setOnline(Object.values(st).filter((l) => l[0]).map((l) => ({ ...l[0], abertas: l.length })));
    });
    ['rolagem', 'ping', 'doc', 'som', 'horror', 'cinema', 'camera', 'abertura', 'apontar', 'sessao', 'corte'].forEach((t) => ch.on('broadcast', { event: t }, (m) => receber(t, m.payload)));
    ch.subscribe(async (s) => { if (s === 'SUBSCRIBED') await ch.track({ id: eu, nome, papel, desde: Date.now(), ...(ficha ? JSON.parse(ficha) : {}) }); });
    canal.current = ch;
    return () => { canal.current = null; supabase.removeChannel(ch); };
  }, [cid, eu, nome, papel, ficha, receber]);

  // sem conta: as outras abas deste navegador (mestre numa, jogador noutra) também recebem
  const abas = useRef(null);
  useEffect(() => {
    if ((cid && supabase) || !sala || typeof BroadcastChannel === 'undefined') return undefined;
    const c = new BroadcastChannel('rpgfichas-mesa:' + sala); abas.current = c;
    // quem está nas outras abas: cada uma avisa de tempos em tempos
    const mais = ficha ? JSON.parse(ficha) : {}, meu = { id: 'aba' + Math.random().toString(36).slice(2), nome, papel, ...mais }, vistos = new Map();
    const lista = () => { const l = [...vistos.values()].filter((v) => Date.now() - v.em < 5000); setOnline((a) => { const n = [{ id: eu, nome, papel, ...mais }, ...l.map((v) => v.p)]; return JSON.stringify(a) === JSON.stringify(n) ? a : n; }); };
    c.onmessage = ({ data }) => { if (data.tipo === '_eu') { vistos.set(data.pacote.id, { p: data.pacote, em: Date.now() }); lista(); return; } if (data.tipo === '_sai') { vistos.delete(data.pacote); lista(); return; } receber(data.tipo, data.pacote); };
    const bate = () => { c.postMessage({ tipo: '_eu', pacote: meu }); lista(); }; bate(); const rel = setInterval(bate, 1500); const tchau = () => c.postMessage({ tipo: '_sai', pacote: meu.id }); window.addEventListener('pagehide', tchau);
    return () => { clearInterval(rel); window.removeEventListener('pagehide', tchau); abas.current = null; c.postMessage({ tipo: '_sai', pacote: meu.id }); c.close(); };
  }, [cid, sala, eu, nome, papel, ficha, receber]);

  // envia para todos (e mostra aqui também)
  const enviar = useCallback((tipo, dados) => {
    const pacote = { ...dados, de: nome, deId: eu, em: Date.now(), id: Math.random().toString(36).slice(2) };
    receber(tipo, pacote);
    if (abas.current) try { abas.current.postMessage({ tipo, pacote: JSON.parse(JSON.stringify(pacote)) }); } catch { /* ok */ }
    if (canal.current) canal.current.send({ type: 'broadcast', event: tipo, payload: pacote }).catch(() => {});
  }, [nome, eu, receber]);

  const ouvir = useCallback((tipo, f) => {
    ouvintes.current[tipo] = [...(ouvintes.current[tipo] || []), f];
    return () => { ouvintes.current[tipo] = (ouvintes.current[tipo] || []).filter((x) => x !== f); };
  }, []);

  return { online, rolagens, enviar, ouvir };
}
