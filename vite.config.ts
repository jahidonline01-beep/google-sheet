import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';
import { fileURLToPath } from 'url';
import fs from 'fs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'copy-pwa-files',
      closeBundle() {
        const out = path.resolve(__dirname, 'dist');
        ['manifest.json', 'icon.svg', 'icon.png', 'icon.ico', 'sw.js'].forEach((f) => {
          const src = path.resolve(__dirname, f);
          if (fs.existsSync(src)) {
            fs.copyFileSync(src, path.join(out, f));
          }
        });
      },
    },
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
  server: {
    port: 3000,
    host: '0.0.0.0',
  },
});
