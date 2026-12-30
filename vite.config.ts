import { resolve } from 'path';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: {
    host: '0.0.0.0',
    port: 5173,
  },
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        arena2d: resolve(__dirname, 'arena-2d.html'),
        arena3d: resolve(__dirname, 'arena-3d.html'),
      },
    },
  },
});
