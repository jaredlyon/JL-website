import { FILMS } from './src/data/films';
import { PHOTOS } from './src/data/photos';
import { PIECES } from './src/data/pieces';

export interface Page {
  path: string;
  title: string;
  description: string;
  image: string;
  focus?: string;
  index: boolean;
}

export const SITE_URL = 'https://jaredalyon.dev';
export const DEFAULT_IMAGE = '/og-desktop.png';

const specialArticles: Record<string, { title: string; detail: RegExp }> = {
  about: { title: 'About Me', detail: /<p>([\s\S]*?)<\/p>/i },
  skills: { title: 'Skills', detail: /<dd>([\s\S]*?)<\/dd>/i },
  contact: { title: 'Contact', detail: /<p>([\s\S]*?)<\/p>/i },
};

const entities: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const unescapeHtml = (value: string) => value.replace(/&(#x[\da-f]+|#\d+|[a-z][a-z\d]*);/gi, (_, key: string) => {
  if (key[0] === '#') {
    const hex = key[1].toLowerCase() === 'x';
    return String.fromCodePoint(parseInt(key.slice(hex ? 2 : 1), hex ? 16 : 10));
  }
  if (!Object.hasOwn(entities, key)) throw new Error(`Unrecognized HTML entity &${key};`);
  return entities[key];
});

const plainText = (html: string) => unescapeHtml(html.replace(/<[^>]*>/g, '')).replace(/\s+/g, ' ').trim();
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);

function attr(tag: string, name: string): string {
  for (const [, key, double, single, bare] of tag.matchAll(/([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g)) {
    if (key.toLowerCase() === name) return unescapeHtml(double ?? single ?? bare ?? '');
  }
  return '';
}

function firstTag(html: string, tag: string, name: string, value: string): string {
  for (const [opening] of html.matchAll(new RegExp(`<${tag}\\b(?:[^<>"']|"[^"]*"|'[^']*')*>`, 'gi'))) {
    if (attr(opening, name) === value) return opening;
  }
  return '';
}

function shorten(value: string): string {
  const text = value.replace(/\s+/g, ' ').trim();
  if (text.length <= 200) return text;
  const end = text.lastIndexOf(' ', 199);
  return `${text.slice(0, end > 0 ? end : 199)}…`;
}

function page(path: string, title: string, description: string, focus?: string, image = DEFAULT_IMAGE, index = true): Page {
  if (!description.trim()) throw new Error(`Missing page description for ${path}`);
  return { path, title: `${title} · Jared Lyon`, description: shorten(description), image, focus, index };
}

function readArticles(html: string): Page[] {
  const source = html.replace(/<!--[\s\S]*?-->/g, '');
  const articles = [...source.matchAll(/<article\b((?:[^<>"']|"[^"]*"|'[^']*')*)>([\s\S]*?)<\/article\s*>/gi)];
  if (!articles.length || articles.length !== [...source.matchAll(/<article\b/gi)].length) {
    throw new Error('Could not parse every desktop content article');
  }
  return articles.map(([, attributes, body]) => {
    const path = attr(attributes, 'data-path');
    const slug = path.replace(/\.(md|txt)$/, '');
    const special = Object.hasOwn(specialArticles, slug) ? specialArticles[slug] : null;
    if (slug === path || !(special || /^(?:work|school)\/[a-z0-9-]+$|^(?:projects|fun)(?:\/[a-z0-9-]+)+$/.test(slug))) {
      throw new Error(`Unrecognized desktop article data-path: ${path || '(missing)'}`);
    }
    const title = plainText(body.match(/<h3\b[^>]*>([\s\S]*?)<\/h3>/i)?.[1] ?? '') || special?.title;
    const detail = plainText(body.match(special?.detail ?? /<li\b[^>]*>([\s\S]*?)<\/li>/i)?.[1] ?? '');
    const summary = attr(attributes, 'data-summary').trim();
    if (!title || !detail || (!special && !summary)) throw new Error(`Missing heading, summary or description in desktop article ${path}`);
    const description = summary ? `${summary}${/[.!?]$/.test(summary) ? '' : '.'} ${detail}` : detail;
    const image = slug.startsWith('projects/') ? `/og/project-${slug.split('/').at(-1)}.jpg` : DEFAULT_IMAGE;
    return page(`/${slug}`, title, description, path, image);
  });
}

export function buildPages(contentHtml: string): Page[] {
  const head = contentHtml.match(/<head>\s*([\s\S]*?)<\/head>/i)?.[1];
  const homeTitle = head ? plainText(head.match(/<title>([\s\S]*?)<\/title>/i)?.[1] ?? '') : 'Jared Lyon - ML/AI Engineer';
  const homeDescription = head ? attr(firstTag(head, 'meta', 'name', 'description'), 'content')
    : 'Jared Lyon is an ML/AI engineer at Neptune Ops building LLM agents and RAG systems, and a Master of Data Science (MDS) student at UC Irvine.';
  if (!homeTitle || !homeDescription) throw new Error('Missing homepage title or description');

  const pages = [
    { path: '/', title: homeTitle, description: shorten(homeDescription), image: DEFAULT_IMAGE, index: true },
    ...readArticles(contentHtml),
    page('/resume', 'Resume', homeDescription, 'resume'),
    page('/work', 'Work History', 'Jared Lyon’s experience in ML/AI engineering, bioinformatics, and teaching database design.', 'work'),
    page('/school', 'Education', 'Data science at UC Irvine, computer science and biology at Northeastern, and a publication on FAIR data management.', 'school'),
    page('/projects', 'Projects', 'Machine learning, coding agents, open-source contributions and other projects by Jared Lyon.', 'projects'),
    page('/projects/archive', 'Project Archive', 'Earlier software and data projects by Jared Lyon.', 'projects/archive'),
    page('/fun', 'Interests', 'Jared Lyon’s home lab, custom PCs, film work, photography and other interests.', 'fun'),
    page('/gallery', 'ASCII Art Gallery', 'Interactive art made of letters, from a koi pond to fireworks over the San Francisco Bay.'),
    ...PIECES.map(({ slug, title, about }) => page(`/gallery/${slug}`, title, about, undefined, `/og/gallery-${slug}.jpg`)),
    page('/photos', 'Photos', 'Jared Lyon’s film and digital photographs.'),
    ...PHOTOS.map(({ slug, title, alt }) => page(`/photos/${slug}`, title, alt, undefined, `/photos/${slug}.webp`)),
    page('/films', 'Films', 'Short films and production credits from Jared Lyon.'),
    ...FILMS.map(({ slug, title, about, roles }) => page(`/films/${slug}`, title, `Jared’s ${roles.length === 1 ? 'role' : 'roles'}: ${roles.join(', ')}. ${about}`, undefined, `/films/${slug}.webp`)),
    page('/ie', 'Internet Explorer', 'Browse Jared Lyon’s links in Waffle 98.'),
    page('/ie/home', 'Internet Explorer Home', 'Jared Lyon’s links and a guide to the small web inside Waffle 98.'),
    page('/ie/friends', 'Friends of the Site', 'Friends of Jared Lyon’s site.'),
    page('/ie/construction', 'Under Construction', 'Recent changes to Jared Lyon’s site.'),
    page('/ie/about-this-site', 'About This Site', 'How Jared Lyon’s Waffle 98 desktop was built.'),
    page('/winamp', 'Winamp', 'Play Jared Lyon’s playlist from Spotify in the Waffle 98 Winamp window.'),
    page('/minesweeper', 'Minesweeper', 'Play Minesweeper on Jared Lyon’s Waffle 98 desktop.'),
    page('/defrag', 'Disk Defragmenter', 'Watch a year of Jared Lyon’s GitHub contributions sort into date order.'),
    page('/sysmon', 'System Monitor', 'Live readings from waffle, one of Jared Lyon’s two DGX Sparks.'),
    ...[
      ['/computer', 'My Computer', 'Inspect the computers in Jared Lyon’s home lab.'],
      ['/recycle', 'Recycle Bin', 'Open the Waffle 98 Recycle Bin.'],
      ['/recycle/jared-website-2025.png', 'My 2025 Site', 'A screenshot of Jared Lyon’s previous website.'],
      ['/terminal', 'Terminal', 'Open the terminal edition of Jared Lyon’s site.'],
      ['/display', 'Display Properties', 'Change the Waffle 98 wallpaper, color scheme or screen saver.'],
      ['/run', 'Run', 'Launch programs by name on the Waffle 98 desktop.'],
      ['/find', 'Find', 'Search Jared Lyon’s documents, photos, films and gallery pieces.'],
      ['/help', 'Help', 'Learn how to use the Waffle 98 desktop.'],
      ['/notepad', 'Notepad', 'Write and save plain text in Waffle 98.'],
    ].map(([path, title, description]) => page(path, title, description, undefined, DEFAULT_IMAGE, false)),
  ];
  const paths = new Set<string>();
  for (const { path } of pages) {
    if (path !== '/' && !/^\/(?:[a-z0-9-]+\/)*[a-z0-9-]+(?:\.png)?$/.test(path)) throw new Error(`Invalid desktop page path: ${path}`);
    if (paths.has(path)) throw new Error(`Duplicate desktop page: ${path}`);
    paths.add(path);
  }
  return pages;
}

interface Person {
  '@context': 'https://schema.org';
  '@type': 'Person';
  name: string;
  jobTitle: string;
  url: string;
  image: string;
  sameAs: string[];
  alumniOf: { '@type': 'CollegeOrUniversity'; name: string };
}

export function buildPerson(html: string): Person {
  const home = html.match(/<section\b[^>]*\bdata-window="home"[^>]*>([\s\S]*?)<\/section>/i)?.[1] ?? '';
  const fact = (label: string) => home.match(new RegExp(`<dt>${label}<\\/dt>\\s*<dd>([\\s\\S]*?)<\\/dd>`))?.[1] ?? '';
  const name = plainText(fact('Name'));
  const jobTitle = plainText(fact('Role')).split(' @ ')[0];
  const url = attr(firstTag(html, 'link', 'rel', 'canonical'), 'href');
  const portrait = attr(firstTag(home, 'img', 'class', 'portrait-static'), 'src');
  const links = [...fact('Links').matchAll(/<a\b[^>]*>/gi)].map(([tag]) => attr(tag, 'href'));
  const sameAs = ['https://github.com/', 'https://www.linkedin.com/in/']
    .map(prefix => links.find(href => href.startsWith(prefix))).filter(href => href !== undefined);
  const school = plainText(html.match(/data-path="school\/northeastern\.md"[^>]*>\s*<h3>([\s\S]*?)<\/h3>/i)?.[1] ?? '');
  if (!name || !jobTitle || !url || !portrait || sameAs.length !== 2 || !school) throw new Error('Missing facts for Jared Lyon’s Person metadata');
  return {
    '@context': 'https://schema.org', '@type': 'Person', name, jobTitle, url,
    image: new URL(portrait, url).href, sameAs,
    alumniOf: { '@type': 'CollegeOrUniversity', name: school },
  };
}

function plainPage(page: Page): { hide: string; body: string } {
  const sections = '#content > section';
  const { focus } = page;
  let hide = sections;
  let intro = '';
  if (focus === 'resume') {
    hide += ':not(:is(#home, #work, #school, #projects, #skills))';
    intro = '<h1>Resume</h1>';
  } else if (focus) {
    const section = focus === 'about.md' ? 'home' : focus.split(/[/.]/, 1)[0];
    hide += `:not(#${section})`;
    const dir = '#content [data-dir="projects/archive"]';
    if (focus === 'projects/archive') hide += ', #content #projects > article';
    else if (/\.(md|txt)$/.test(focus)) {
      hide += `, #content article:not([data-path="${focus}"])`;
      if (section === 'projects' && !focus.startsWith('projects/archive/')) hide += `, ${dir}`;
    }
  } else {
    intro = `<h1>${escapeHtml(page.title.replace(/ · Jared Lyon$/, ''))}</h1><p>${escapeHtml(page.description)}</p>`;
    if (page.image !== DEFAULT_IMAGE) intro += `<img src="${escapeHtml(page.image)}" alt="">`;
  }
  return { hide, body: `<noscript><p><a href="/">Back to Jared Lyon’s home page</a></p>${intro}</noscript>` };
}

export function renderPage(html: string, page: Page, person?: Person): string {
  const metadata = /<!--waffle:metadata-->[\s\S]*?<!--\/waffle:metadata-->/;
  const block = html.match(metadata)?.[0];
  if (!block) throw new Error('Missing desktop metadata markers');
  const canonical = SITE_URL + page.path;
  const ogDescription = page.path === '/' ? attr(firstTag(block, 'meta', 'property', 'og:description'), 'content') : '';
  const tags = [
    `<title>${escapeHtml(page.title)}</title>`,
    `<meta name="description" content="${escapeHtml(page.description)}">`,
    `<link rel="canonical" href="${escapeHtml(canonical)}">`,
    `<meta property="og:title" content="${escapeHtml(page.title)}">`,
    `<meta property="og:description" content="${escapeHtml(ogDescription || page.description)}">`,
    `<meta property="og:url" content="${escapeHtml(canonical)}">`,
    `<meta property="og:image" content="${escapeHtml(SITE_URL + page.image)}">`,
    `<meta property="og:type" content="${page.focus?.match(/\.(md|txt)$/) ? 'article' : 'website'}">`,
  ];
  if (!page.index) tags.push('<meta name="robots" content="noindex">');
  if (person) tags.push(`<script type="application/ld+json">${JSON.stringify(person).replace(/</g, '\\u003c')}</script>`);
  const fallback = page.path === '/' ? null : plainPage(page);
  if (fallback) tags.push(`<noscript><style>${fallback.hide} { display: none; }</style></noscript>`);
  return html.replace(metadata, () => tags.join('\n'))
    .replace('<div id="content">', () => `<div id="content">${fallback?.body ?? ''}`);
}
