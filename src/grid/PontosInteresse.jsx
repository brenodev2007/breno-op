import { memo, useState } from 'react';
import { Html } from '@react-three/drei';
import { centroDaPeca } from './construcao.js';
import { celulaParaMundo } from './Boneco.jsx';

// Pontos de interesse do livro (só o mestre vê): um número em cima da peça; passando o mouse, o que tem ali.
// Na peça: { poi: '4.1', nota: 'Baú romano · gládio e elmo legionário' }
function Ponto({ p, cols, rows, chao }) {
  const [aberto, setAberto] = useState(false);
  const [cx, cz] = centroDaPeca(p), [x, z] = celulaParaMundo(cx, cz, cols, rows), alt = p.poiAlt ?? 2.2;
  return (
    <Html position={[x, chao(x, z) + alt, z]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
      <div className={'poi' + (aberto ? ' aberto' : '')} onPointerEnter={() => setAberto(true)} onPointerLeave={() => setAberto(false)}>
        <span className="poi-num">{p.poi}</span>
        {aberto && p.nota && <span className="poi-nota">{p.nota}</span>}
      </div>
    </Html>
  );
}

function PontosInteresse({ pecas, cols, rows, chao }) {
  return (pecas || []).filter((p) => p.poi).map((p) => <Ponto key={p.id} p={p} cols={cols} rows={rows} chao={chao} />);
}
export default memo(PontosInteresse);
