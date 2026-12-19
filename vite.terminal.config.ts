import { defineConfig } from 'vite';

export default defineConfig({
  // Its own Cloudflare Pages project serves this at the root of terminal.jaredalyon.dev.
  publicDir: false,
  build: { outDir: 'dist-terminal', emptyOutDir: true },
});
