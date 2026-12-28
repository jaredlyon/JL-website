/// <reference types="node" />
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';
import { buildPages, buildPerson, DEFAULT_IMAGE, renderPage, SITE_URL } from './pages';

export function waffleContent(): Plugin {
  const sourcePath = fileURLToPath(new URL('../index.html', import.meta.url));
  const marker = '<!--waffle:content-->';
  let publicDir = '';

  return {
    name: 'waffle-content',
    configResolved(config) {
      publicDir = config.publicDir;
    },
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        if (!html.includes(marker)) throw new Error(`Missing desktop content marker: ${marker}`);
        const source = readFileSync(sourcePath, 'utf8');
        const opening = '<div id="content">';
        const start = source.indexOf(opening);
        if (start < 0) throw new Error(`Missing source content block: ${opening} in ${sourcePath}`);
        const ending = /<\/div>\s*(?=<\/main>)/g;
        ending.lastIndex = start + opening.length;
        const end = ending.exec(source);
        if (!end) throw new Error(`Missing source #content closing </div> before </main> in ${sourcePath}`);
        return html.replace(marker, () => source.slice(start, end.index + '</div>'.length));
      },
    },
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const entry = bundle['index.html'];
        if (entry?.type !== 'asset' || typeof entry.source !== 'string') this.error('Missing built desktop index.html');
        // Vite replaces the original module tag, including its error handler.
        const template = entry.source.replace(/<script type="module"(?=[^>]*\bsrc=)/g, '<script type="module" onerror="showPlainPage()"');
        const pages = buildPages(template);
        const person = buildPerson(template);
        for (const page of pages) {
          if (page.image.startsWith('/og/') && !existsSync(join(publicDir, page.image))) page.image = DEFAULT_IMAGE;
          const html = renderPage(template, page, page.path === '/' || page.path === '/about' ? person : undefined);
          if (page.path === '/') entry.source = html;
          else this.emitFile({ type: 'asset', fileName: `${page.path.slice(1)}.html`, source: html });
        }
        this.emitFile({
          type: 'asset', fileName: '404.html', source: renderPage(template, {
            path: '/404', title: 'Page not found · Jared Lyon', description: 'This page may have been moved or never existed.',
            image: DEFAULT_IMAGE, index: false,
          }),
        });
        const urls = pages.filter(page => page.index).map(page => `  <url><loc>${SITE_URL}${page.path}</loc></url>`).join('\n');
        this.emitFile({
          type: 'asset', fileName: 'sitemap.xml',
          source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
        });
        this.emitFile({
          type: 'asset', fileName: 'robots.txt', source: `User-agent: *\nAllow: /\nSitemap: ${SITE_URL}/sitemap.xml\n`,
        });
      },
    },
    configureServer(server) {
      server.watcher.add(sourcePath);
      const reload = (path: string) => {
        if (path === sourcePath) server.ws.send({ type: 'full-reload', path: '*' });
      };
      server.watcher.on('change', reload);
      server.httpServer?.once('close', () => server.watcher.off('change', reload));
    },
  };
}
