import type { CommandSpec, Ctx, Vfs } from '../types';

export function parse(line: string): string[] {
  const words: string[] = [];
  let word = '', quote = '', started = false;
  for (const char of line) {
    if (quote) { if (char === quote) quote = ''; else word += char; started = true; }
    else if (char === '"' || char === "'") { quote = char; started = true; }
    else if (/\s/.test(char)) { if (started) words.push(word); word = ''; started = false; }
    else { word += char; started = true; }
  }
  if (started) words.push(word);
  return words;
}

export function complete(input: string, cwd: string, vfs: Vfs, names: string[]): { completed: string; options: string[] } {
  const start = input.search(/[^\s]*$/);
  const prefix = input.slice(0, start), word = input.slice(start);
  const command = prefix.trim() === '';
  let options: string[];
  if (command) options = names.filter(n => n.startsWith(word));
  else {
    const slash = word.lastIndexOf('/');
    const base = word.slice(0, slash + 1), leaf = word.slice(slash + 1);
    const dir = vfs.resolve(cwd, base || '.');
    options = dir ? vfs.list(dir, leaf.startsWith('.')).filter(n => n.name.startsWith(leaf)).map(n => base + n.name + (n.kind === 'dir' ? '/' : '')) : [];
  }
  return { completed: options.length === 1 ? prefix + options[0] + (options[0].endsWith('/') ? '' : ' ') : input, options };
}

/** Resolves false only when the command does not exist. */
export async function dispatch(ctx: Ctx, commands: CommandSpec[], line: string): Promise<boolean> {
  const [name, ...args] = parse(line);
  if (!name) return true;
  const command = commands.find(cmd => cmd.name === name || cmd.aliases?.includes(name));
  if (!command) { ctx.print(`bash: ${name}: command not found`); return false; }
  await command.run(ctx, args, line);
  return true;
}
