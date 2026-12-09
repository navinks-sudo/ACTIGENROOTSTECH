import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Local only: the dev server forwards /api to the app on this computer.
export default defineConfig({
  plugins: [react()],
  server: { host: '127.0.0.1', port: 5173, proxy: { '/api': 'http://127.0.0.1:8090' } },
  build: { outDir: 'dist', emptyOutDir: true, sourcemap: false, assetsInlineLimit: 0 },
});
