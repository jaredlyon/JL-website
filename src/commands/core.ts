import { EMAIL, HOME, HOST, LINKS, RESUME_URL, SESSION, SKINS, WINDOWS, type CommandSpec, type Ctx, type Skin, type Span, type VfsNode, type WindowId } from '../types';
import { sanitizeUser } from '../state';
import { mountPortrait } from '../portrait';

export const histories = new WeakMap<Ctx, string[]>();
export const bootTime = new Date();
export const years = (now: Date) => now.getFullYear() - 2019 - (now < new Date(now.getFullYear(), 2, 1) ? 1 : 0);
const pad2 = (n: number) => String(n).padStart(2, '0');
/** Military date-time group in UTC, as a strategic-command terminal shows it: `27 NOV 2026 2314Z`. */
export const zulu = (now: Date) =>
  `${pad2(now.getUTCDate())} ${now.toLocaleDateString('en', { month: 'short', timeZone: 'UTC' }).toUpperCase()} ${now.getUTCFullYear()} ${pad2(now.getUTCHours())}${pad2(now.getUTCMinutes())}Z`;
const HELP = `Commands
  help                  this list
  ls [-l] [-a] [dir]    list files
  cd <dir>              change directory
  cat <file>            print a file (try: cat about.md)
  open <thing>          resume.pdf, github, linkedin, email, or a project
  login <name>          change your user name
  theme omp|classic|crt switch the look
  whoami  pwd  history  clear  neofetch
Windows
  click the bar, press 0-6, or Ctrl+b then a number
Some commands aren't listed. \`secrets\` shows how many you've found.
Fonts and art: \`credits\``;
const CREDITS = `Terminus Font by Dimitar Zhekov, TTF build by Tilman Blumenbach (SIL OFL 1.1)
IBM 3270 font by Ricardo Bánffy and contributors (BSD 3-Clause, SIL OFL 1.1)
JetBrains Mono by JetBrains (SIL OFL 1.1)
sl train by Toyoda Masashi. cowsay cow by Tony Monroe.
Source: https://github.com/jaredlyon/JL-website`;
const command = (name: string, summary: string, run: CommandSpec['run']): CommandSpec => ({ name, summary, run });

export const commands: CommandSpec[] = [
  command('help', 'this list', ctx => HELP.split('\n').forEach(line => ctx.print(line))),
  command('ls', 'list files', (ctx, args) => {
    const flags = args.filter(a => a.startsWith('-')).join('');
    const target = args.find(a => !a.startsWith('-')) ?? '.';
    const path = ctx.vfs.resolve(ctx.cwd(), target);
    if (!path) { ctx.print(`ls: cannot access '${target}': No such file or directory`); return; }
    const directory = ctx.vfs.stat(path)?.kind === 'dir';
    const nodes = directory ? ctx.vfs.list(path, flags.includes('a')) : [ctx.vfs.stat(path)!];
    const names: Span[] = [];
    const width = Math.max(...nodes.map(n => n.name.length + (n.kind === 'dir' ? 1 : 0)));
    for (const node of nodes) {
      const file = directory ? `${path === '/' ? '' : path}/${node.name}` : path;
      const shown = file.startsWith(HOME + '/') ? '~' + file.slice(HOME.length) : file;
      const cmd = node.kind === 'dir' ? `ls -lt ${shown}/` : `cat ${shown}`;
      const href = routeFor(file, node.kind);
      if (!flags.includes('l')) {
        if (names.length) names.push({ text: '  ' });
        names.push({ text: node.name + (node.kind === 'dir' ? '/' : ''), cmd, href });
        continue;
      }
      const row = document.createElement('div'); row.className = 'ls-row';
      const perms = document.createElement('span'); perms.className = 'permissions dim'; perms.textContent = node.kind === 'dir' ? 'drwxr-xr-x ' : '-rw-r--r-- ';
      const date = document.createElement('span'); date.className = 'ls-date dim'; date.textContent = (node.date ?? '').padEnd(9) + ' ';
      const name = document.createElement('a'); name.textContent = node.name + (node.kind === 'dir' ? '/' : ''); name.dataset.cmd = cmd;
      name.href = href ?? '#';
      const summary = document.createElement('span'); summary.className = 'ls-summary'; summary.textContent = node.summary ?? '';
      row.style.setProperty('--name-w', `${width + 2}ch`);
      row.append(perms, date, name, summary); ctx.printNode(row);
    }
    if (!flags.includes('l')) ctx.print(names);
  }),
  command('cd', 'change directory', (ctx, args) => {
    const target = args[0] ?? '~', path = ctx.vfs.resolve(ctx.cwd(), target);
    if (!path) ctx.print(`bash: cd: ${target}: No such file or directory`);
    else if (ctx.vfs.stat(path)?.kind !== 'dir') ctx.print(`bash: cd: ${target}: Not a directory`);
    else ctx.setCwd(path);
  }),
  command('pwd', 'working directory', ctx => ctx.print(ctx.cwd())),
  command('cat', 'print a file', (ctx, args) => {
    for (const arg of args) {
      const paths = ctx.vfs.glob(ctx.cwd(), arg);
      if (!paths.length) { ctx.print(`cat: ${arg}: No such file or directory`); continue; }
      for (const path of paths) {
        const node = ctx.vfs.stat(path)!;
        if (node.name === '.secrets' && !ctx.state.isRoot()) { ctx.print('cat: .secrets: Permission denied'); continue; }
        if (node.kind === 'dir') { ctx.print(`cat: ${arg}: Is a directory`); continue; }
        if (node.name === 'resume.pdf') { ctx.print('cat: resume.pdf: binary file. Try: open resume.pdf'); continue; }
        const element = ctx.vfs.node(path), text = ctx.vfs.read(path);
        if (element) ctx.printNode(element);
        else if (text) text.forEach(line => ctx.print(line));
        if (node.hidden) ctx.secret('dotfiles');
      }
    }
  }),
  command('open', 'open a link', (ctx, args) => {
    const arg = args[0] ?? '';
    const links: Record<string, string> = { 'resume.pdf': RESUME_URL, github: LINKS.github, linkedin: LINKS.linkedin, email: `mailto:${EMAIL}` };
    const path = ctx.vfs.resolve(ctx.cwd(), arg);
    const href = links[arg] ?? (path ? ctx.vfs.node(path)?.querySelector('a')?.href : null);
    if (href) ctx.system.openUrl(href); else ctx.print(`open: nothing to open for ${arg}`);
  }),
  command('login', 'change your user name', (ctx, args) => {
    const name = sanitizeUser(args.join(' '));
    if (!name) ctx.print('login: invalid user name (letters, digits, - and _, 16 max)');
    else if (name === 'root') ctx.print('login: root login is disabled. (there may be another way.)');
    else if (name === 'jared') ctx.print('login: nice try. jared is already logged in on tty1.');
    else { ctx.state.setUser(name); ctx.print(`Welcome, ${name}.`); }
  }),
  command('theme', 'switch the look', (ctx, args) => {
    const [arg] = args;
    if (args.length === 1 && SKINS.includes(arg as Skin)) {
      ctx.state.setSkin(arg as Skin);
      const others = SKINS.filter(skin => skin !== arg).flatMap((skin, i): Span[] => [...(i ? [{ text: ' · ' }] : []), { text: `theme ${skin}`, cmd: `theme ${skin}` }]);
      ctx.print([{ text: `Theme: ${arg}. Others: ` }, ...others]);
    } else if (args.length === 1 && (arg === 'light' || arg === 'dark')) {
      if (ctx.state.skin() !== 'classic') ctx.print([{ text: `theme: ${arg} is a classic-skin mode. Try: ` }, { text: 'theme classic', cmd: 'theme classic' }]);
      else { ctx.state.setTheme(arg); ctx.secret('theme'); }
    } else ctx.print('usage: theme omp|classic|crt');
  }),
  command('whoami', 'current user', ctx => ctx.print(ctx.state.user())),
  command('history', 'command history', ctx => (histories.get(ctx) ?? []).forEach((line, i) => ctx.print(`${String(i + 1).padStart(4)}  ${line}`))),
  command('clear', 'clear the screen', ctx => ctx.clear()),
  command('echo', 'print text', (ctx, args) => ctx.print(args.join(' '))),
  command('date', 'current date', ctx => ctx.print(ctx.now().toString())),
  command('hostname', 'host name', ctx => ctx.print(HOST)),
  command('uname', 'system information', ctx => ctx.print('Linux jare-dev 6.12.0-jare #1 SMP PREEMPT_DYNAMIC aarch64 GNU/Linux')),
  command('uptime', 'system uptime', ctx => ctx.print(` ${ctx.now().toTimeString().slice(0, 8)} up ${years(ctx.now())} years, 1 user, load average: 3.14, 2.71, 1.61`)),
  command('neofetch', 'system and human information', ctx => {
    const card = document.createElement('div'); card.id = 'neofetch';
    const target = document.createElement('div'); target.className = 'portrait-mount';
    const facts = document.querySelector<HTMLElement>('#content [data-neofetch]')!.cloneNode(true) as HTMLElement;
    facts.querySelector('[data-uptime]')!.textContent = `${years(ctx.now())} years building things`;
    // The src is set by the screen only in the omp skin, so classic sessions never download the photo.
    const photo = document.createElement('img'); photo.className = 'portrait-photo'; photo.dataset.src = '/portrait-photo.jpg';
    photo.width = photo.height = 288; photo.alt = 'Portrait of Jared Lyon';
    card.append(target, photo, facts); ctx.printNode(card);
    const portrait = mountPortrait(target, { reducedMotion: ctx.reducedMotion, onShades: on => { if (on) ctx.secret('shades'); } });
    card.addEventListener('dispose', () => portrait.destroy(), { once: true });
  }),
  command('secrets', 'discovered secrets', ctx => {
    const found = ctx.state.found(); ctx.print(`secrets found: ${found.length} of 26`); ctx.print(found.join('  ')); ctx.print(`?? x ${26 - found.length}`, 'dim');
  }),
  command('credits', 'fonts and art', ctx => CREDITS.split('\n').forEach(line => ctx.print(line))),
  command('tmux', 'attach to portfolio', (ctx, args) => {
    if (args[0] === 'ls') ctx.print(`${SESSION}: 7 windows (created ${bootTime.toString()})`);
    else if (!args.length || ['a', 'attach'].includes(args[0])) ctx.system.attach();
    else ctx.print(`tmux: unknown command: ${args[0]}`);
  }),
];

export function routeFor(path: string, kind: VfsNode['kind']): string | undefined {
  if (!path.startsWith(HOME + '/')) return;
  const relative = path.slice(HOME.length + 1);
  if (relative === 'about.md') return '/';
  if (relative === 'skills.txt' || relative === 'contact.txt') return '/' + relative.slice(0, -4);
  const slash = relative.indexOf('/');
  const section = slash < 0 ? relative : relative.slice(0, slash);
  if (section === 'home' || !WINDOWS.includes(section as WindowId)) return;
  if (kind === 'dir') return '/' + relative;
  if (slash >= 0 && relative.endsWith('.md')) return '/' + relative.slice(0, -3);
}

/** `rel` as typed from `cwd`: bare at home, `~/rel` anywhere else. */
export const fromHome = (cwd: string, rel: string): string => cwd === HOME ? rel : `~/${rel}`;

/** The commands a section tab types into the terminal. */
export function sectionCommands(id: WindowId, cwd: string): string[] {
  if (id === 'home') return ['neofetch', 'cat ' + fromHome(cwd, 'about.md')];
  if (id === 'projects') return ['ls -lt ' + fromHome(cwd, 'projects/')];
  if (id === 'skills' || id === 'contact') return ['cat ' + fromHome(cwd, `${id}.txt`)];
  return ['cat ' + fromHome(cwd, `${id}/*.md`)];
}
