import { lerBackup, lerCopiaAutomatica, migrar, tamanhoDB } from '../store.js';
import { somTeste, configurarSom } from '../som.js';
import { useDialog } from '../components/Modal.jsx';
import { usePWA, instalar, ehIOS } from '../pwa.js';
import Conta from '../components/Conta.jsx';
import InstalarApp from '../components/InstalarApp.jsx';
import { useState } from 'react';
import { procurar, resgatar } from '../resgate.js';
import { preferenciaLeve, definirLeve, aparelhoFraco } from '../grid/leve.js';

const TEMAS = [['escuro', 'Escuro'], ['claro', 'Claro'], ['auto', 'Automático']];
const FONTES = [[90, 'A−'], [100, 'Normal'], [112, 'A+'], [125, 'A++']];
const data = (t) => (t ? new Date(t).toLocaleString('pt-BR') : 'nunca');

// Resgatar imagens e modelos 3D de um projeto Supabase antigo (usando o cache deste navegador)
function Resgate({ db, setDb, uid }) {
  const [achado, setAchado] = useState(null); // { links, fontes }
  const [passo, setPasso] = useState(null);   // { i, n } enquanto resgata
  const [fim, setFim] = useState(null);       // { salvas, faltou }
  const [erro, setErro] = useState('');
  const ocupado = !!passo;
  const procurarAgora = async () => {
    setErro(''); setFim(null); setPasso({ i: 0, n: 0 });
    try { setAchado(await procurar(db, uid)); } catch (e) { setErro(e.message || String(e)); }
    setPasso(null);
  };
  const resgatarAgora = async () => {
    setErro('');
    try { setFim(await resgatar(db, setDb, uid, achado, (i, n) => setPasso({ i, n }))); setAchado(null); } catch (e) { setErro(e.message || String(e)); }
    setPasso(null);
  };
  const nomeArq = (u) => decodeURIComponent(u.split('/').pop().split('?')[0]);
  return (
    <section className="panel stack s wide">
      <span className="plate">Resgatar imagens do servidor antigo</span>
      <span className="muted small">Se você trocou de projeto no Supabase, imagens, tokens e modelos 3D ainda apontam para o servidor antigo e somem em outros aparelhos. Este navegador guardou cópias delas: o resgate envia essas cópias para o projeto atual e troca os links em mapas, biblioteca, fichas, NPCs e galeria. <b>Não limpe o cache deste navegador antes de resgatar.</b></span>
      {erro && <p className="small" role="alert" style={{ color: 'var(--err)', margin: 0 }}>{erro}</p>}
      {passo && passo.n > 0 && <span className="small">Resgatando {Math.min(passo.i + 1, passo.n)} de {passo.n}…</span>}
      {achado && !ocupado && (achado.links.length
        ? <span className="small">Encontrei <b>{achado.links.length}</b> {achado.links.length === 1 ? 'arquivo' : 'arquivos'} no servidor antigo.</span>
        : <span className="small">Nenhum link para servidor antigo. Está tudo no projeto atual.</span>)}
      {fim && (
        <div className="stack s" style={{ gap: 4 }}>
          <span className="small"><b>{fim.salvas}</b> {fim.salvas === 1 ? 'arquivo resgatado' : 'arquivos resgatados'}.{fim.faltou.length ? '' : ' Tudo certo!'}</span>
          {fim.faltou.length > 0 && <>
            <span className="small" style={{ color: 'var(--err)' }}>{fim.faltou.length} não {fim.faltou.length === 1 ? 'estava' : 'estavam'} no cache deste navegador. Tente também no navegador/aparelho de quem enviou, ou envie de novo à mão:</span>
            <ul className="muted small" style={{ margin: 0, paddingLeft: 18, maxHeight: 140, overflow: 'auto' }}>{fim.faltou.map((u) => <li key={u}>{nomeArq(u)}</li>)}</ul>
          </>}
        </div>
      )}
      <div className="flex">
        <button type="button" className="btn" onClick={procurarAgora} disabled={ocupado}>{ocupado && !achado ? 'Procurando…' : 'Procurar'}</button>
        {achado && achado.links.length > 0 && <button type="button" className="btn solid" onClick={resgatarAgora} disabled={ocupado}>Resgatar {achado.links.length}</button>}
      </div>
    </section>
  );
}

export default function Ajustes({ db, setDb, config, exportar, nuvem }) {
  const dialog = useDialog();
  const pwa = usePWA();
  const cfg = db.config;
  const copia = lerCopiaAutomatica();

  const importar = async (ev) => {
    const f = ev.target.files[0]; ev.target.value = ''; if (!f) return;
    try {
      const d = await lerBackup(f);
      if (await dialog.confirmar({ titulo: 'Importar backup', perigo: true, ok: 'Substituir',
        mensagem: `O backup tem ${d.lista.length} personagem(ns)${d.campanhas ? ` em ${d.campanhas.length} campanha(s)` : ''}. Todos os dados atuais deste navegador serão substituídos (dá para desfazer logo em seguida).` })) {
        setDb(migrar({ ...d, seeded: true, config: { ...cfg, ...(d.config || {}), ultimoBackup: Date.now() } }));
      }
    } catch (e) { dialog.avisar({ titulo: 'Backup inválido', mensagem: 'Esse arquivo não é um backup do RPG Fichas.' }); }
  };
  const restaurar = async () => {
    if (!(await dialog.confirmar({ titulo: 'Restaurar cópia automática', perigo: true, ok: 'Restaurar',
      mensagem: `Volta todos os dados para como estavam em ${copia.quando}. O que foi feito depois disso será perdido.` }))) return;
    setDb(migrar({ ...copia.db, config: cfg }));
  };
  const testarSom = () => { configurarSom({ som: true, volume: cfg.volume }); somTeste(); configurarSom(cfg); };

  return (
    <div className="narrow stack">
      <section className="head" style={{ marginBottom: 0 }}><h1 className="disp">Ajustes</h1></section>

      <div className="ajustes-grid">
        <section className="panel stack s wide" id="conta">
          <span className="plate">Conta e nuvem</span>
          <Conta nuvem={nuvem} db={db} config={config} />
        </section>

        {nuvem.user && <Resgate db={db} setDb={setDb} uid={nuvem.user.id} />}

        <section className="panel stack s">
          <span className="plate">Aparência</span>
          <span className="cap small">Tema</span>
          <div className="seg" role="radiogroup" aria-label="Tema">
            {TEMAS.map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={cfg.tema === k} className={cfg.tema === k ? 'on' : ''} onClick={() => config({ tema: k })}>{l}</button>)}
          </div>
          <span className="cap small" style={{ marginTop: 8 }}>Tamanho do texto · {cfg.fonte}%</span>
          <div className="seg" role="radiogroup" aria-label="Tamanho do texto">
            {FONTES.map(([v, l]) => <button key={v} type="button" role="radio" aria-checked={cfg.fonte === v} className={cfg.fonte === v ? 'on' : ''} onClick={() => config({ fonte: v })}>{l}</button>)}
          </div>
          <input type="range" min="80" max="140" step="2" value={cfg.fonte} aria-label="Tamanho do texto em porcentagem" onChange={(ev) => config({ fonte: +ev.target.value })} />
          <p className="muted small" style={{ margin: 0 }}>Exemplo: <b>Físico d8 + Luta d6 contra DT 7</b>.</p>
        </section>

        <MesaLeve />
        <section className="panel stack s">
          <span className="plate">Som dos dados</span>
          <label className="flex nowrap" style={{ gap: 8 }}><input type="checkbox" className="chk" checked={cfg.som} onChange={(ev) => config({ som: ev.target.checked })} />Tocar som ao rolar dados</label>
          <label className="lbl">Volume · {cfg.volume}%
            <input type="range" min="0" max="100" step="5" value={cfg.volume} disabled={!cfg.som} onChange={(ev) => config({ volume: +ev.target.value })} />
          </label>
          <button type="button" className="btn" style={{ alignSelf: 'flex-start' }} onClick={testarSom}>Testar som</button>
          <p className="muted small" style={{ margin: 0 }}>Sucesso crítico toca um acorde; falha crítica, um tom grave.</p>
        </section>

        <section className="panel stack s wide">
          <span className="plate">Instalar app (computador e celular)</span>
          <InstalarApp aoInstalar={() => dialog.avisar({ titulo: 'Instalado', mensagem: 'Procure o ícone do RPG Fichas na área de trabalho, no menu Iniciar ou na tela inicial.' })} />
          <p className="muted small" style={{ margin: 0 }}>
            {pwa.online ? 'Online' : 'Offline agora'} · Armazenamento {pwa.persistente ? 'protegido (o navegador não apaga sozinho)' : 'comum (o navegador pode limpar se faltar espaço — faça backup)'}.
          </p>
        </section>

        <section className="panel stack s wide">
          <span className="plate">Backup</span>
          <p style={{ margin: 0 }}>Tudo fica salvo <b>só neste navegador</b>. Exporte um arquivo de vez em quando para não perder nada (por exemplo, ao limpar o navegador ou trocar de aparelho).</p>
          <div className="stat-row">
            <div><span className="cap muted" style={{ fontSize: 11 }}>Último backup</span><b>{data(cfg.ultimoBackup)}</b></div>
            <div><span className="cap muted" style={{ fontSize: 11 }}>Espaço usado</span><b>{(tamanhoDB(db) / 1024 / 1024).toFixed(2).replace('.', ',')} MB</b></div>
            <div><span className="cap muted" style={{ fontSize: 11 }}>Conteúdo</span><b>{db.campanhas.length} campanha(s) · {db.lista.length} personagem(ns) · {db.galeria.length} imagem(ns)</b></div>
          </div>
          <div className="flex">
            <button type="button" className="btn solid" onClick={exportar}>Exportar backup (.json)</button>
            <label className="btn">Importar backup<input type="file" accept=".json,application/json" className="sr" onChange={importar} /></label>
          </div>
          <label className="lbl" style={{ maxWidth: 320 }}>Lembrar de fazer backup
            <select className="field" value={cfg.lembreteDias} onChange={(ev) => config({ lembreteDias: +ev.target.value, lembrarEm: null })}>
              {[[3, 'A cada 3 dias'], [7, 'Toda semana'], [14, 'A cada 2 semanas'], [30, 'Todo mês'], [0, 'Nunca']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
          <div className="note-box">
            <b>Cópia automática:</b> {copia ? `uma cópia de ${copia.quando} está guardada neste navegador (atualizada uma vez por dia).` : 'ainda não há cópia (é criada alguns segundos após o uso; pode não caber se houver muitas imagens).'}
            {copia && <div style={{ marginTop: 8 }}><button type="button" className="btn sm" onClick={restaurar}>Restaurar cópia automática</button></div>}
          </div>
          <p className="muted small" style={{ margin: 0 }}>Dica: <kbd>Ctrl</kbd>+<kbd>Z</kbd> (fora de campos de texto) ou o botão “Desfazer” voltam a última alteração.</p>
        </section>
      </div>
    </div>
  );
}

// Desempenho da mesa 3D neste aparelho
function MesaLeve() {
  const [v, setV] = useState(preferenciaLeve);
  const escolher = (x) => { definirLeve(x); setV(x); };
  const OPC = [['auto', 'Automático'], ['sim', 'Leve'], ['nao', 'Completo']];
  return (
    <section className="panel stack s">
      <span className="plate">Mesa 3D neste aparelho</span>
      <div className="seg" role="radiogroup" aria-label="Qualidade da mesa 3D">
        {OPC.map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={v === k} className={v === k ? 'on' : ''} onClick={() => escolher(k)}>{l}</button>)}
      </div>
      <p className="muted small">
        {v === 'auto' ? 'Visual completo em aparelhos fortes. Em celulares mais simples, ou se a mesa travar, passa sozinha para o modo leve.'
          : v === 'sim' ? 'Sem sombras, com menos vegetação e chuva. Roda até em celulares simples.'
          : 'Sempre com sombras, vegetação e clima completos. Pode travar em aparelhos fracos.'}
        {v === 'auto' && aparelhoFraco() ? ' Este aparelho está usando o modo leve.' : ''}
      </p>
    </section>
  );
}
