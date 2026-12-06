import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

const r = (p) => fileURLToPath(new URL(p, import.meta.url));

// Site estático (SEO) em / e /pt/; app React em /app/.
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true },
  build: {
    rollupOptions: {
      input: { en: r('index.html'), pt: r('pt/index.html'), app: r('app/index.html') },
    },
  },
});
