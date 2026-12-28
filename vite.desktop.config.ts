/// <reference types="node" />
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { waffleContent } from './desktop/vite-content-plugin';

export default defineConfig(({ isPreview }) => ({
  appType: isPreview ? 'mpa' : 'spa',
  root: 'desktop',
  publicDir: '../public',
  plugins: [waffleContent()],
  resolve: {
    alias: {
      'gpui-kit': fileURLToPath(new URL('./desktop/src/sfmta/gpui-kit.ts', import.meta.url)),
      'herdr': fileURLToPath(new URL('./desktop/src/sfmta/herdr.ts', import.meta.url)),
    },
  },
  server: { port: 5174 },
  build: { outDir: '../dist', emptyOutDir: true },
}));
