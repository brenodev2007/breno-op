import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { iniciarPWA } from './pwa.js';
import { iniciarArmazem } from './armazem.js';
import './styles.css';

iniciarPWA();
// saiu versão nova e uma página antiga não existe mais: recarrega uma vez
window.addEventListener('vite:preloadError', (e) => { try { if (Date.now() - (+sessionStorage.recarregou || 0) < 20000) return; sessionStorage.recarregou = Date.now(); e.preventDefault(); location.reload(); } catch { /* ok */ } });
const raiz = createRoot(document.getElementById('root'));
iniciarArmazem().then(() => raiz.render(<React.StrictMode><App /></React.StrictMode>)).catch((e) => raiz.render(
  <div className="login"><div className="login-caixa panel stack s"><b className="disp">Não foi possível abrir os seus dados</b><p style={{ margin: 0 }}>Eles continuam guardados neste aparelho. Feche as outras abas do site e recarregue.</p><p className="muted small" style={{ margin: 0 }}>{String((e && e.message) || e)}</p><button type="button" className="btn solid" onClick={() => location.reload()}>Recarregar</button></div></div>));
