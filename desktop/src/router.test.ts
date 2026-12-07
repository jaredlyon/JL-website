import { describe, expect, it } from 'vitest';
import { keyForPath } from './router';
import type { Content } from './types';

const node = {} as HTMLElement;
const content: Content = {
  sections: { home: node, work: node, projects: node, skills: node, school: node, fun: node, contact: node },
  docs: new Map(['projects/calfog', 'projects/archive/cryptocompress', 'fun/film'].map(slug => [slug, { slug, path: `${slug}.md`, title: slug, node }])),
  dirs: new Map(), facts: [], credits: null,
};
const mappings = [
  ['/about', 'doc:about'], ['/resume', 'doc:resume'],
  ['/work', 'doc:work'], ['/work/neptune', 'doc:work'], ['/work/anything/nested', 'doc:work'],
  ['/school', 'doc:school'], ['/school/uci', 'doc:school'], ['/school/anything/nested', 'doc:school'],
  ['/projects', 'folder:projects'], ['/projects/archive', 'folder:projects/archive'],
  ['/projects/calfog', 'doc:projects/calfog'], ['/projects/archive/cryptocompress', 'doc:projects/archive/cryptocompress'],
  ['/fun', 'folder:fun'], ['/fun/film', 'doc:fun/film'],
  ['/skills', 'skills'], ['/contact', 'contact'], ['/computer', 'computer'], ['/ie', 'ie'],
  ['/recycle', 'recycle'], ['/terminal', 'terminal'], ['/winamp', 'winamp'],
  ['/minesweeper', 'minesweeper'], ['/gallery', 'gallery'], ['/display', 'display'],
  ['/run', 'run'], ['/find', 'find'], ['/help', 'help'],
  ['/recycle/jared-website-2025.png', 'image:jared-website-2025.png'],
] as const;

describe('desktop routes', () => {
  it.each(mappings)('maps %s to %s', (path, key) => {
    expect(keyForPath(path, content)).toBe(key);
  });
  it.each(mappings)('ignores trailing slashes on %s', (path, key) => {
    expect(keyForPath(`${path}/`, content)).toBe(key);
    expect(keyForPath(`${path}///`, content)).toBe(key);
  });
  it.each([
    '', '/', '///', 'about', 'skills', '/unknown', '/About', '/about/more',
    '/projects/missing', '/projects/archive/missing', '/fun/missing', '/fun/film/more',
    '/skills/more', '/contact/more', '/computer/more', '/terminal/more',
    '/recycle/one/two', '//about', '/projects//calfog', '/projects/calfog.md',
  ])('rejects unknown route %s', path => {
    expect(keyForPath(path, content)).toBeNull();
  });
});
