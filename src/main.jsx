import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { iniciarPWA } from './pwa.js';
import './styles.css';

iniciarPWA();
createRoot(document.getElementById('root')).render(<React.StrictMode><App /></React.StrictMode>);
