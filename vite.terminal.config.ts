import { defineConfig } from 'vite';

export default defineConfig({
  base: '/terminal/',
  publicDir: false,
  build: { outDir: 'dist/terminal', emptyOutDir: true },
});
