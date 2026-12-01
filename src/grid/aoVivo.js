import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '../nuvem.js';

// Canal ao vivo da sessão (Supabase Realtime, sem gravar no banco):
// presença (quem está online), rolagens para a mesa, pings no mapa e documentos mostrados a todos.
// Sem nuvem (mesa de teste), os eventos voltam só para este aparelho.
export function useAoVivo({ cid, sala, user, nome, papel }) {
  const [online, setOnline] = useState([]);
  const [rolagens, setRolagens] = useState([]);
  const ouvintes = useRef({});
  const canal = useRef(null);
  const eu = user && user.id;

  const receber = useCallback((tipo, dados) => {
    if (tipo === 'rolagem') setRolagens((r) => [dados, ...r].slice(0, 60));
    (ouvintes.current[tipo] || []).forEach((f) => f(dados));
  }, []);

  useEffect(() => {
    if (!cid || !eu || !supabase) { setOnline(eu ? [{ id: eu, nome, papel }] : []); return undefined; }
    const ch = supabase.channel('sessao-' + cid, { config: { presence: { key: eu }, broadcast: { self: false } } });
    ch.on('presence', { event: 'sync' }, () => {
      const st = ch.presenceState();
      setOnline(Object.values(st).map((l) => l[0]).filter(Boolean));
    });
    ['rolagem', 'ping', 'doc', 'som', 'horror', 'cinema', 'camera', 'abertura', 'cursor'].forEach((t) => ch.on('broadcast', { event: t }, (m) => receber(t, m.payload)));
    ch.subscribe(async (s) => { if (s === 'SUBSCRIBED') await ch.track({ id: eu, nome, papel, desde: Date.now() }); });
    canal.current = ch;
    return () => { canal.current = null; supabase.removeChannel(ch); };
  }, [cid, eu, nome, papel, receber]);

  // sem conta: as outras abas deste navegador (mestre numa, jogador noutra) também recebem
  const abas = useRef(null);
  useEffect(() => {
    if ((cid && supabase) || !sala || typeof BroadcastChannel === 'undefined') return undefined;
    const c = new BroadcastChannel('rpgfichas-mesa:' + sala); c.onmessage = ({ data }) => receber(data.tipo, data.pacote); abas.current = c;
    return () => { abas.current = null; c.close(); };
  }, [cid, sala, receber]);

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
