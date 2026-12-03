import { aplicar } from './sincronia.js';

// Tabuleiro que o banco transmite aos pedaços (supabase/019): cada mensagem "banco" traz
// { v: versão, p: diferença } ou { v, r: true } (busque de novo). Guarda a última cópia crua do banco
// e entrega a receber() um tabuleiro inteiro, como se a linha tivesse vindo completa.
export function criarBancoVivo({ buscar, receber }) {
  let base = null, versao = null;
  // a cópia guardada nunca sai daqui: receber() ganha a sua, como quando vinha a linha inteira
  const entregar = () => receber(structuredClone(base));
  return {
    // linha lida do banco (busca ou tempo real antigo). false = mais velha do que a que já temos
    definir(dados, v) {
      if (!dados) return false;
      if (typeof v !== 'number' && typeof v !== 'string') { base = null; versao = null; return true; } // banco sem o 019
      const n = Number(v); if (versao !== null && n < versao) return false;
      base = structuredClone(dados); versao = n; return true;
    },
    ouvir(msg) {
      // mensagem do banco: aceita { payload: {...} } ou o conteúdo direto
      let m = msg && typeof msg === 'object' && msg.payload && typeof msg.payload === 'object' ? msg.payload : msg;
      if (m && typeof m === 'object' && m.payload && typeof m.payload === 'object' && m.v === undefined) m = m.payload;
      if (!m || typeof m !== 'object') return;
      const v = Number(m.v);
      if (m.r) { buscar(); return; }
      if (!Number.isFinite(v) || !m.p || typeof m.p !== 'object') return;
      if (versao === null || base === null) { buscar(); return; } // sem cópia ainda: busca a linha inteira
      if (v <= versao) return;                      // já temos
      if (v > versao + 1) { buscar(); return; }      // perdeu alguma: busca tudo
      base = aplicar(base, m.p); versao = v;
      entregar();
    },
    get versao() { return versao; },
  };
}
