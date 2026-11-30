import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// WHY: `npm run dev` starts the home server on this port for /api, and Vite proxies to it.
export const API_PORT = 8001;

export default defineConfig({
  plugins: [react()],
  root: 'src',
  build: { outDir: '../dist', emptyOutDir: true },
  server: { proxy: { '/api': `http://127.0.0.1:${API_PORT}` } },
});
