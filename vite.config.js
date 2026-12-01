import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: {
    host: '0.0.0.0',
    port: 4321,
    strictPort: false,
  },
  build: {
    target: 'es2020',
    assetsInlineLimit: 4096,
  },
});
