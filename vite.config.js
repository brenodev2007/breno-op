import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' permite abrir o build em qualquer pasta/hospedagem estática
export default defineConfig({ plugins: [react()], base: './',
  build: { chunkSizeWarningLimit: 900, rollupOptions: { output: { manualChunks: (id) => (/preload-helper|commonjsHelpers/.test(id) ? 'react' : /node_modules[\\/](three)[\\/]/.test(id) ? 'three' : /node_modules[\\/]@react-three/.test(id) ? 'r3f' : /node_modules[\\/]@supabase/.test(id) ? 'supabase' : /node_modules[\\/](react|react-dom|scheduler)[\\/]/.test(id) ? 'react' : undefined) } } } });
