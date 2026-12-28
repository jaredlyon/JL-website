import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { buildPages, buildPerson, renderPage } from './pages';
import { FILMS } from './src/data/films';
import { PHOTOS } from './src/data/photos';
import { PIECES } from './src/data/pieces';

const source = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const template = readFileSync(new URL('./index.html', import.meta.url), 'utf8');

test('each article and album entry has exactly one named, described page', () => {
  const pages = buildPages(source);
  const byPath = new Map(pages.map(page => [page.path, page]));
  expect(byPath.size).toBe(pages.length);
  const articles = [...source.matchAll(/<article\b[^>]*\sdata-path="([^"]+)"/g)]
    .map(([, path]) => `/${path.replace(/\.(md|txt)$/, '')}`);
  expect(articles.length).toBeGreaterThan(0);
  for (const path of articles) expect(byPath.has(path), path).toBe(true);
  for (const { slug, about } of PIECES) expect(byPath.get(`/gallery/${slug}`)?.description).toBe(about);
  for (const { slug, alt } of PHOTOS) expect(byPath.get(`/photos/${slug}`)).toMatchObject({ description: alt, image: `/photos/${slug}.webp` });
  for (const { slug, roles } of FILMS) {
    const filmPage = byPath.get(`/films/${slug}`);
    expect(filmPage?.image).toBe(`/films/${slug}.webp`);
    for (const role of roles) expect(filmPage?.description).toContain(role);
  }
  for (const { path, description } of pages) {
    expect(description.trim(), path).not.toBe('');
    expect(description.length, path).toBeLessThanOrEqual(200);
  }
  expect(byPath.get('/projects/calfog')).toMatchObject({
    title: 'CalFog: ML Forecasting for California Tule Fog · Jared Lyon',
    description: expect.stringMatching(/^ML forecasting for California tule fog\. Built an hourly fog-forecasting pipeline/),
  });
  expect(byPath.get('/ie/friends')?.index).toBe(true);
  expect(byPath.get('/recycle/jared-website-2025.png')?.index).toBe(false);
});

test('descriptions and titles round-trip as plain text, and rendering escapes metadata', () => {
  const article = `<article class="entry" data-summary='Model &amp; &quot;test&quot;' data-path="projects/regression.md">
    <h3>A &amp; <em>"B"</em></h3><ul><li><strong>R&#178;</strong> 0.57 vs 0.38 &lt; 1.0</li><li>Not the first bullet</li></ul>
  </article>`;
  const regression = buildPages(article).find(page => page.path === '/projects/regression');
  if (!regression) throw new Error('Missing regression project page');
  expect(regression.description).toBe('Model & "test". R² 0.57 vs 0.38 < 1.0');
  const html = renderPage(template.replace('<!--waffle:content-->', () => `<div id="content">${article}</div>`), regression);
  expect(html).toContain('<title>A &amp; &quot;B&quot; · Jared Lyon</title>');
  expect(html).toContain('<meta name="description" content="Model &amp; &quot;test&quot;. R² 0.57 vs 0.38 &lt; 1.0">');
  expect(html).toContain('<link rel="canonical" href="https://jaredalyon.dev/projects/regression">');
  expect(html).toContain('Not the first bullet');
  expect(html).toContain('<noscript><style>#content > section:not(#projects), #content article:not([data-path="projects/regression.md"])');
});

test('description truncation leaves the last word whole', () => {
  const detail = 'description '.repeat(24);
  const prose = '<article data-path="projects/long.md" data-summary="Project"><h3>Long project</h3><li>' + detail + '</li></article>';
  const long = buildPages(prose).find(page => page.path === '/projects/long');
  expect(long?.description).toBe(`Project. ${'description '.repeat(15).trimEnd()}…`);
});

test('a malformed or unsupported article fails instead of silently losing its page', () => {
  expect(() => buildPages('<article data-path="work/incomplete.md">')).toThrow('Could not parse every desktop content article');
  expect(() => buildPages('<article data-path="elsewhere/offline.md">Unlisted</article>')).toThrow('elsewhere/offline.md');
  expect(() => buildPages('<article data-path="projects/untitled.md" data-summary="A project"><li>Something</li></article>')).toThrow('projects/untitled.md');
});

test('Person metadata follows the portfolio facts with only confirmed alumni status', () => {
  expect(buildPerson(source)).toMatchObject({
    '@type': 'Person', name: 'Jared Lyon', jobTitle: 'ML/AI Engineer',
    url: 'https://jaredalyon.dev/', image: 'https://jaredalyon.dev/portrait.png',
    sameAs: ['https://github.com/jaredlyon', 'https://www.linkedin.com/in/jaredalyon/'],
    alumniOf: { name: 'Northeastern University' },
  });
});
