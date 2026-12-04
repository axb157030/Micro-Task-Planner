import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@shared': path.resolve(here, '../shared') },
  },
  server: {
    port: 5173,
    fs: { allow: [path.resolve(here, '..')] },
    // `npm run dev` talks to the API on :3001 (see README, "Run without Docker")
    proxy: { '/api': 'http://localhost:3001' },
  },
});
