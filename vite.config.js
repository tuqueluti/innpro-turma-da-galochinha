import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: {
    host: '0.0.0.0',
    port: 4321,
    strictPort: false,
    allowedHosts: true,
  },
  build: {
    target: 'es2020',
    assetsInlineLimit: 4096,
  },
});
