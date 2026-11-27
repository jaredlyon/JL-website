import { describe, expect, it, vi } from 'vitest';
import { commands, hiddenFiles } from './eggs-text';
import { createFakeCtx, lineText } from '../testing/fake-ctx';
import { HOME, type Ctx, type SecretId } from '../types';

async function run(ctx: Ctx, name: string, args: string[] = [], raw = [name, ...args].join(' ')): Promise<void> {
  const command = commands.find((entry) => entry.name === name || entry.aliases?.includes(name));
  if (!command) throw new Error(`Missing command: ${name}`);
  await command.run(ctx, args, raw);
}

const output = (lines: string[]): string[] => lines.filter((line) => !line.startsWith('[secret '));

describe('hidden text commands', () => {
  it('does not expose commands through help or completion', () => {
    expect(commands.every((command) => command.summary === undefined)).toBe(true);
  });

  it('denies sudo for guest and dispatches it for root', async () => {
    const { ctx, lines, calls } = createFakeCtx();
    await run(ctx, 'sudo', ['ls']);
    expect(output(lines)).toEqual([
      '[sudo] password for guest:',
      'guest is not in the sudoers file. This incident will be reported.',
    ]);
    expect(calls).toEqual([]);
    ctx.state.setRoot(true);
    await run(ctx, 'sudo', ['ls']);
    expect(calls).toEqual(['run:ls']);
  });

  it('preserves quoted command arguments when root uses sudo', async () => {
    const { ctx, calls } = createFakeCtx();
    ctx.state.setRoot(true);
    await run(ctx, 'sudo', ['echo', 'two words'], '  sudo echo "two words"');
    expect(calls).toEqual(['run:echo "two words"']);
  });

  it('makes the sandwich only with sudo, including as root', async () => {
    const { ctx, lines, calls } = createFakeCtx();
    await run(ctx, 'make', ['me', 'a', 'sandwich']);
    await run(ctx, 'sudo', ['make', 'me', 'a', 'sandwich']);
    ctx.state.setRoot(true);
    await run(ctx, 'sudo', ['make', 'me', 'a', 'sandwich']);
    expect(output(lines)).toEqual(['What? Make it yourself.', 'Okay.', 'Okay.']);
    expect(calls).toEqual([]);
  });

  it('prints make diagnostics', async () => {
    const { ctx, lines } = createFakeCtx();
    await run(ctx, 'make');
    await run(ctx, 'make', ['coffee']);
    expect(lines).toEqual([
      'make: *** No targets specified and no makefile found.  Stop.',
      "make: *** No rule to make target 'coffee'. Try 'boba'.",
    ]);
  });

  it.each(['make', 'boba'])('%s streams the full boba order at 150 ms per line', async (name) => {
    const { ctx, lines } = createFakeCtx();
    const stream = vi.spyOn(ctx, 'stream');
    await run(ctx, name, name === 'make' ? ['boba'] : []);
    expect(stream).toHaveBeenCalledWith(expect.any(Array), 150);
    expect(output(lines)).toEqual([
      "make: Entering directory '/home/jared/kitchen'",
      '  steeping hojicha ............ done',
      '  milk ........................ done',
      '  sweetness 10% ............... done',
      '  ice 70% ..................... done',
      '  honey boba .................. done',
      '1 x hojicha milk tea, 10% sweet, 70% ice, honey boba',
      '(ex-shift lead: 500-1,200 drinks a day)',
    ]);
  });

  it('selects fortunes using the context random source', async () => {
    for (const [random, expected] of [
      [0, 'The model was right. The eval was wrong. (It is never this.)'],
      [0.999, 'There are two hard problems: cache invalidation, naming things, and off-by-one errors.'],
    ] as const) {
      const { ctx, lines } = createFakeCtx({ random: () => random });
      await run(ctx, 'fortune');
      expect(lines[0]).toBe(expected);
    }
  });

  it('draws the standard single-line cowsay bubble and cow', async () => {
    const { ctx, lines } = createFakeCtx();
    await run(ctx, 'cowsay', ['hi']);
    expect(output(lines)).toEqual([
      ' ____', '< hi >', ' ----',
      '        \\   ^__^',
      '         \\  (oo)\\_______',
      '            (__)\\       )\\/\\',
      '                ||----w |',
      '                ||     ||',
    ]);
  });

  it.each([
    'a '.repeat(45).trim(),
    'x'.repeat(95),
    'hello ' + 'x'.repeat(80) + ' goodbye',
    '😀'.repeat(81),
  ])('wraps cowsay at 40 text columns: %s', async (text) => {
    const { ctx, lines } = createFakeCtx();
    await run(ctx, 'cowsay', [text]);
    const bubble = output(lines).slice(1, -6);
    expect(bubble.length).toBeGreaterThan(1);
    expect(bubble.every((line) => [...line].length <= 44)).toBe(true);
    const wrapped = bubble.map((line) => line.slice(2, -2).trim()).join('');
    expect(wrapped.replace(/\s/g, '')).toBe(text.replace(/\s/g, ''));
    expect(bubble[0].startsWith('/ ')).toBe(true);
    expect(bubble.at(-1)?.endsWith(' /')).toBe(true);
  });

  it.each<[string[]]>([[[]], [[' ']], [[' \t ']]])('uses a fortune for empty text %j and keeps supplied markup as text', async (args) => {
    const { ctx, lines } = createFakeCtx({ random: () => 0.7 });
    await run(ctx, 'cowsay', args);
    expect(output(lines).slice(1, -6).map((line) => line.slice(2, -2).trim()).join(' ')).toBe('10% sweet is the correct amount of sweet.');
    lines.length = 0;
    await run(ctx, 'cowsay', ['<script>alert(1)</script>']);
    expect(lines).toContain('< <script>alert(1)</script> >');
  });

  it.each<[string[]]>([[[]], [['--oneline']]])('prints twelve git log entries with %j', async (flags) => {
    const { ctx, lines } = createFakeCtx();
    await run(ctx, 'git', ['log', ...flags]);
    expect(output(lines)).toHaveLength(12);
    expect(lines[0]).toBe('a3f9c21 (HEAD -> main) fix: stop putting League of Legends on my resume');
    expect(output(lines).at(-1)).toBe('6a0b3c5 init: build first PC');
  });

  it('handles the remaining git commands', async () => {
    const { ctx, lines } = createFakeCtx();
    await run(ctx, 'git', ['status']);
    await run(ctx, 'git', ['blame']);
    await run(ctx, 'git', ['push']);
    expect(lines).toEqual([
      'On branch main',
      'nothing to commit, working tree clean (for once)',
      'It was the agent.',
      "git: 'push' is not a git command here. Try: git log",
    ]);
  });

  it('labels CalFog as demo output and links to the project command', async () => {
    const { ctx, lines } = createFakeCtx();
    const print = vi.spyOn(ctx, 'print');
    await run(ctx, 'calfog');
    expect(lines[0]).toBe('CalFog · Central Valley tule fog outlook (demo output, not live data)');
    expect(lines).toContain('  KHJO     what road   very high');
    expect(print).toHaveBeenCalledWith([{ text: 'the real project: projects/calfog.md', cmd: 'cat projects/calfog.md' }]);
  });

  it('formats nvidia-smi time from ctx.now in local real-tool format', async () => {
    const { ctx, lines } = createFakeCtx();
    await run(ctx, 'nvidia-smi');
    expect(lines[0]).toBe('Fri Nov 27 02:14:07 2026');
    expect(lines).toContain('| NVIDIA-SMI (jare-dev edition)                                               |');
    expect(lines).toContain("|   4242  minecraft-server (not a GPU job; won't leave)       512MiB          |");
  });

  it.each(['omp', 'claude'])('%s streams at 350 ms and links its last line to hire', async (name) => {
    const { ctx, lines } = createFakeCtx();
    const stream = vi.spyOn(ctx, 'stream');
    await run(ctx, name);
    expect(stream).toHaveBeenCalledWith(expect.any(Array), 350);
    expect(lines).toContain('Verdict: strong hire.');
    expect(stream.mock.calls[0][0].at(-1)).toEqual([{ text: 'Next step: hire jared', cmd: 'hire jared' }]);
  });

  it.each<[string[]]>([[[]], [['jared']]])('hire %j opens the mail client', async (args) => {
    const { ctx, lines, calls } = createFakeCtx();
    await run(ctx, 'hire', args);
    expect(lines[0]).toBe('Excellent decision.');
    expect(calls).toEqual(["openUrl:mailto:jaredalyon@gmail.com?subject=Let's%20talk"]);
  });

  it('sets either theme and rejects invalid usage without changing state', async () => {
    const { ctx, lines } = createFakeCtx();
    await run(ctx, 'theme', ['light']);
    expect(ctx.state.theme()).toBe('light');
    await run(ctx, 'theme');
    await run(ctx, 'theme', ['rainbow']);
    await run(ctx, 'theme', ['dark', 'extra']);
    expect(ctx.state.theme()).toBe('light');
    expect(lines.filter((line) => line === 'usage: theme light|dark')).toHaveLength(3);
    await run(ctx, 'theme', ['dark']);
    expect(ctx.state.theme()).toBe('dark');
  });

  it('toggles CRT and prints its font credit exactly', async () => {
    const { ctx, lines } = createFakeCtx();
    await run(ctx, 'crt');
    expect(ctx.state.crt()).toBe(true);
    expect(lines[0]).toBe('CRT mode on. Font: IBM VGA 8x16 from The Ultimate Oldschool PC Font Pack by VileR (CC BY-SA 4.0). Run crt again to turn it off.');
    await run(ctx, 'crt');
    expect(ctx.state.crt()).toBe(false);
    expect(output(lines).at(-1)).toBe('CRT mode off.');
  });

  it.each<[string, string[], SecretId]>([
    ['sudo', ['ls'], 'sudo'], ['make', ['boba'], 'boba'], ['boba', [], 'boba'],
    ['fortune', [], 'fortune'], ['cowsay', ['hi'], 'cowsay'], ['git', ['log'], 'gitlog'],
    ['calfog', [], 'calfog'], ['nvidia-smi', [], 'nvidia-smi'], ['omp', [], 'omp'],
    ['claude', [], 'omp'], ['hire', ['jared'], 'hire'], ['theme', ['light'], 'theme'],
    ['crt', [], 'crt'],
  ])('%s records secret %s once', async (name, args, secret) => {
    const { ctx, lines } = createFakeCtx();
    await run(ctx, name, args);
    expect(ctx.state.found()).toEqual([secret]);
    expect(lines.at(-1)).toBe(`[secret 1/26: ${secret}]`);
    await run(ctx, name, args);
    expect(ctx.state.found()).toEqual([secret]);
    expect(lines.filter((line) => line.startsWith('[secret '))).toHaveLength(1);
  });

  it('exports all four hidden files under the home directory', () => {
    expect(Object.keys(hiddenFiles)).toEqual(['.bash_history', '.plan', '.vimrc', '.secrets'].map((name) => `${HOME}/${name}`));
    expect(hiddenFiles[`${HOME}/.bash_history`]).toHaveLength(11);
    expect(hiddenFiles[`${HOME}/.bash_history`].map(lineText)).toContain('omp "no, the other it"');
    expect(hiddenFiles[`${HOME}/.plan`]).toEqual(["1. finish the master's (December 2026)", '2. buy a second DGX Spark', '3. sleep']);
    expect(hiddenFiles[`${HOME}/.vimrc`]).toEqual(['" TODO: learn vim']);
    expect(hiddenFiles[`${HOME}/.secrets`]).toEqual([
      "there's nothing here. the real secret was the commands you found along the way.",
      '(try: secrets)',
    ]);
  });
});
