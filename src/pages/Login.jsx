import { useState } from 'react';
import { SUPABASE_HOST } from '../nuvem.js';

const traduz = (m = '') => (
  /invalid login/i.test(m) ? 'E-mail ou senha incorretos.'
    : /already registered|already been registered/i.test(m) ? 'Esse e-mail já tem conta. Use "Entrar".'
      : /at least|password should/i.test(m) ? 'A senha precisa ter pelo menos 6 caracteres.'
        : /not confirmed/i.test(m) ? 'Confirme seu e-mail (veja a caixa de entrada) antes de entrar.'
          : /rate limit|too many/i.test(m) ? 'Muitas tentativas. Espere um minuto e tente de novo.'
            : /fetch|network|load failed/i.test(m) ? (navigator.onLine ? `Não foi possível falar com o servidor (${SUPABASE_HOST}). Confira as variáveis do Supabase na Vercel ou se algum bloqueador de anúncios está ativo. Detalhe: ${m}` : 'Sem internet. Conecte-se e tente de novo.')
              : m
);

// Tela de entrada: login, cadastro, recuperação de senha
export default function Login({ nuvem, semConta, convite }) {
  const [modo, setModo] = useState(nuvem.recuperando ? 'nova' : 'entrar'); // entrar · criar · esqueci · nova
  const [f, setF] = useState({ nome: '', email: '', senha: '', senha2: '' });
  const [msg, setMsg] = useState(null);
  const [carregando, setCarregando] = useState(false);
  const [ver, setVer] = useState(false);
  const campo = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const ir = (m) => { setModo(m); setMsg(null); };

  const enviar = async (ev) => {
    ev.preventDefault();
    setMsg(null);
    if ((modo === 'criar' || modo === 'nova') && f.senha !== f.senha2) { setMsg({ err: true, txt: 'As senhas não conferem.' }); return; }
    setCarregando(true);
    try {
      if (modo === 'entrar') await nuvem.entrar(f.email.trim(), f.senha);
      else if (modo === 'criar') {
        if (await nuvem.cadastrar(f.email.trim(), f.senha, f.nome.trim())) setMsg({ txt: 'Conta criada! Abra o link que enviamos para ' + f.email.trim() + ' e depois entre aqui.' });
      } else if (modo === 'esqueci') {
        await nuvem.esqueci(f.email.trim());
        setMsg({ txt: 'Se esse e-mail tiver conta, você vai receber um link para criar uma nova senha.' });
      } else if (modo === 'nova') {
        await nuvem.novaSenha(f.senha);
      }
    } catch (e) { setMsg({ err: true, txt: traduz(e.message) }); }
    setCarregando(false);
  };

  const titulo = { entrar: 'Entrar', criar: 'Criar conta', esqueci: 'Recuperar senha', nova: 'Nova senha' }[modo];
  const botao = { entrar: 'Entrar', criar: 'Criar conta', esqueci: 'Enviar link', nova: 'Salvar nova senha' }[modo];

  return (
    <div className="login">
      <div className="login-arte" aria-hidden="true">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth=".6" strokeLinejoin="round"><path d="M12 2l9 5v10l-9 5-9-5V7z" /><path d="M12 2v6l9-1M12 8L3 7M12 8l5 9H7zM7 17l-4 0M17 17l4 0M12 22v-5" /></svg>
      </div>
      <div className="login-caixa panel">
        <div className="login-marca">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" aria-hidden="true"><path d="M12 2l9 5v10l-9 5-9-5V7z" /><path d="M12 2v6l9-1M12 8L3 7M12 8l5 9H7zM7 17l-4 0M17 17l4 0M12 22v-5" /></svg>
          <span className="disp">RPG Fichas</span>
        </div>
        {convite && <p className="login-convite">Você foi convidado para uma campanha. Entre ou crie sua conta para participar.</p>}

        {(modo === 'entrar' || modo === 'criar') && (
          <div className="seg login-seg" role="tablist">
            <button type="button" role="tab" aria-selected={modo === 'entrar'} className={modo === 'entrar' ? 'on' : ''} onClick={() => ir('entrar')}>Entrar</button>
            <button type="button" role="tab" aria-selected={modo === 'criar'} className={modo === 'criar' ? 'on' : ''} onClick={() => ir('criar')}>Criar conta</button>
          </div>
        )}
        {(modo === 'esqueci' || modo === 'nova') && <h1 className="disp login-h">{titulo}</h1>}

        <form className="stack s" onSubmit={enviar}>
          {modo === 'criar' && <label className="lbl">Como quer ser chamado<input className="field" autoComplete="nickname" required value={f.nome} onChange={campo('nome')} placeholder="Ex.: Breno" /></label>}
          {modo !== 'nova' && <label className="lbl">E-mail<input className="field" type="email" autoComplete="email" required value={f.email} onChange={campo('email')} placeholder="voce@email.com" /></label>}
          {modo !== 'esqueci' && (
            <label className="lbl">{modo === 'nova' ? 'Nova senha' : 'Senha'}
              <span className="login-senha">
                <input className="field" type={ver ? 'text' : 'password'} minLength={6} required value={f.senha} onChange={campo('senha')}
                  autoComplete={modo === 'entrar' ? 'current-password' : 'new-password'} />
                <button type="button" className="x" onClick={() => setVer(!ver)} aria-label={ver ? 'Esconder senha' : 'Mostrar senha'}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" />{ver && <path d="M3 3l18 18" />}</svg></button>
              </span>
            </label>
          )}
          {(modo === 'criar' || modo === 'nova') && <label className="lbl">Repita a senha<input className="field" type={ver ? 'text' : 'password'} minLength={6} required value={f.senha2} onChange={campo('senha2')} autoComplete="new-password" /></label>}
          {modo === 'entrar' && <button type="button" className="login-link" onClick={() => ir('esqueci')}>Esqueci minha senha</button>}
          {msg && <p className={msg.err ? 'err' : 'login-ok'} role="alert">{msg.txt}</p>}
          <button type="submit" className="btn solid lg" disabled={carregando}>{carregando ? 'Aguarde…' : botao}</button>
          {modo === 'esqueci' && <button type="button" className="login-link" onClick={() => ir('entrar')}>← Voltar para entrar</button>}
        </form>

        {modo !== 'nova' && (
          <div className="login-rodape">
            <button type="button" className="login-link" onClick={semConta}>Continuar sem conta</button>
            <span className="muted small">Sem conta, suas fichas ficam só neste aparelho e você não entra em campanhas com amigos.</span>
          </div>
        )}
      </div>
    </div>
  );
}
