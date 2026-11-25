import { useEffect, useState } from 'react';
import { loadDB, saveDB, clone, estadoDe, nomeCompleto } from './store.js';
import Personagens from './pages/Personagens.jsx';
import Ficha from './pages/Ficha.jsx';
import Inventario from './pages/Inventario.jsx';
import Anotacoes from './pages/Anotacoes.jsx';
import Sessoes from './pages/Sessoes.jsx';
import { Avatar } from './ui.jsx';

const ABAS = [
  ['personagens', 'Personagens', 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z'],
  ['ficha', 'Ficha', 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h8'],
  ['inventario', 'Inventário', 'M20 7H4v13h16zM16 7V4H8v3M4 12h16'],
  ['anotacoes', 'Anotações', 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z'],
  ['sessoes', 'Sessões', 'M3 4h18v18H3zM16 2v4M8 2v4M3 10h18M8 15h8']
];

function useHash() {
  const [h, setH] = useState(() => location.hash.slice(1));
  useEffect(() => {
    const f = () => { setH(location.hash.slice(1)); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);
  return h;
}

export default function App() {
  const [db, setDb] = useState(loadDB);
  useEffect(() => { saveDB(db); }, [db]);
  const hash = useHash();
  const ativo = db.lista.find((c) => c.id === db.ativo) || null;

  // "editar/ID" abre o assistente com um personagem
  const [rotaBase, editId] = hash.split('/');
  const rota = ABAS.some(([k]) => k === rotaBase) ? rotaBase : rotaBase === 'editar' ? 'personagens' : (ativo ? 'ficha' : 'personagens');

  const salvar = (c) => setDb((d) => {
    const lista = d.lista.some((x) => x.id === c.id) ? d.lista.map((x) => (x.id === c.id ? c : x)) : [...d.lista, c];
    return { ativo: c.id, lista };
  });
  // altera o personagem ativo: fn(personagem, estadoDaSessao)
  const mudar = (fn) => setDb((d) => ({
    ...d,
    lista: d.lista.map((c) => {
      if (c.id !== d.ativo) return c;
      const n = clone(c); n.estado = estadoDe(n); fn(n, n.estado);
      // recuperou PV: sai do estado "morrendo"
      if (n.estado.pv > 0 && n.estado.morte) n.estado.morte = null;
      return n;
    })
  }));

  const props = { db, setDb, ativo, salvar, mudar };
  return (
    <>
      <header className="top">
        <div className="wrap top-in">
          <a className="disp logo" href="#personagens">Grimório</a>
          <nav className="tabs" aria-label="Seções">
            {ABAS.map(([k, l]) => (
              <a key={k} href={'#' + k} className={'tab' + (rota === k ? ' on' : '')} aria-current={rota === k ? 'page' : undefined}>{l}</a>
            ))}
          </nav>
          {ativo && <a href="#ficha" className="quem flex nowrap muted small" style={{ textDecoration: 'none', gap: 8 }}><Avatar c={ativo} size={32} />{nomeCompleto(ativo)} · Nível {ativo.nivel}</a>}
        </div>
      </header>

      <main key={rota} className="wrap page page-in">
        {rota === 'personagens' && <Personagens {...props} editId={rotaBase === 'editar' ? editId : null} />}
        {rota === 'ficha' && <Ficha {...props} />}
        {rota === 'inventario' && <Inventario {...props} />}
        {rota === 'anotacoes' && <Anotacoes {...props} />}
        {rota === 'sessoes' && <Sessoes {...props} />}
      </main>

      <nav className="bottomnav" aria-label="Seções">
        {ABAS.map(([k, l, d]) => (
          <a key={k} href={'#' + k} className={rota === k ? 'on' : ''} aria-current={rota === k ? 'page' : undefined}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>
            <span>{l}</span>
          </a>
        ))}
      </nav>
    </>
  );
}
