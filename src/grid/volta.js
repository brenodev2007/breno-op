// O personagem sai do mapa junto com o jogador. Aqui fica guardado onde ele estava, para voltar ao mesmo lugar.
const chave = (camp) => 'rpgfichas:volta:' + (camp.nuvemId || camp.id || 'teste');
const VALE = 12 * 3600e3;
export const guardarVolta = (camp, tok, cena) => { try { localStorage.setItem(chave(camp), JSON.stringify({ ref: tok.ref, cena: cena || 'base', x: tok.x, z: tok.z, lanterna: tok.lanterna || null, deitado: !!tok.deitado, em: Date.now() })); } catch { /* ok */ } };
export const lerVolta = (camp, ref) => { try { const v = JSON.parse(localStorage.getItem(chave(camp))); return v && v.ref && v.ref === ref && Date.now() - v.em < VALE ? v : null; } catch { return null; } };
export const limparVolta = (camp) => { try { localStorage.removeItem(chave(camp)); } catch { /* ok */ } };

// quem estava na mesa e sumiu (fechou o navegador, caiu a internet). "vistos": id → última vez na mesa.
// Só conta quem o mestre viu na mesa: personagem posto antes de o jogador chegar fica onde está.
export function quemSaiu(vistos, online, eu, agora, espera = 6000) {
  if (!online.some((o) => o.id === eu)) { vistos.forEach((_, k) => vistos.set(k, agora)); return []; } // quem caiu foi o mestre
  online.forEach((o) => { if (o.papel === 'mestre' || o.id === eu) return; if (o.espera) vistos.delete(o.id); else vistos.set(o.id, agora); });
  const fora = [...vistos].filter(([, t]) => agora - t > espera).map(([k]) => k);
  fora.forEach((k) => vistos.delete(k));
  return fora;
}
