/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Plugin } from 'vite';

export function waffleContent(): Plugin {
  const sourcePath = fileURLToPath(new URL('../index.html', import.meta.url));
  const marker = '<!--waffle:content-->';

  return {
    name: 'waffle-content',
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
