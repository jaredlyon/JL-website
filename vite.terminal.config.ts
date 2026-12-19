import { defineConfig } from 'vite';

export default defineConfig({
  // Its own Cloudflare Pages project serves this at the root of terminal.jaredalyon.dev. The
  // terminal loads /fonts, /portrait.png, /favicon.svg and the resume from public/, so it ships too.
  build: { outDir: 'dist-terminal', emptyOutDir: true },
});
