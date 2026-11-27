import { describe, expect, it } from 'vitest';
import { commands } from './eggs-programs';
import { createFakeCtx } from '../testing/fake-ctx';

async function run(name: string, args: string[] = []) {
  const fake = createFakeCtx();
  const command = commands.find((c) => c.name === name || c.aliases?.includes(name));
  expect(command).toBeDefined();
  await command!.run(fake.ctx, args, [name, ...args].join(' '));
  return fake;
}

describe('program commands', () => {
  it('rm requires an operand', async () => {
    expect((await run('rm')).lines).toEqual(['rm: missing operand']);
  });
  it('rm denies removing a normal file without changing anything', async () => {
    const fake = await run('rm', ['about.md']);
    expect(fake.lines).toEqual(["rm: cannot remove 'about.md': Permission denied"]);
    expect(fake.calls).toEqual([]);
    expect(fake.ctx.vfs.resolve(fake.ctx.cwd(), 'about.md')).not.toBeNull();
  });
  it.each([['-rf', '/'], ['-r', '-f', '/*'], ['-fr', '~'], ['-rf', '~/'], ['-rf', '.'], ['-rf', '*']])('rm %j reboots after its program', async (...args) => {
    const fake = await run('rm', args);
    expect(fake.calls).toEqual(['startProgram:rmrf', 'reboot:[  OK  ] Restored /home/jared from backup (nice try).']);
    expect(fake.ctx.state.found()).toContain('rmrf');
  });
  it.each(['exit', 'logout'])('%s logs out', async (name) => {
    const fake = await run(name);
    expect(fake.lines).toContain('logout');
    expect(fake.calls).toEqual(['logout']);
    expect(fake.ctx.state.found()).toContain('exit');
  });
  it.each(['shutdown', 'poweroff', 'halt'])('%s powers off', async (name) => {
    const fake = await run(name, ['now']);
    expect(fake.calls).toEqual(['powerOff']);
    expect(fake.lines).toContain('[  OK  ] Reached target Power-Off.');
    expect(fake.ctx.state.found()).toContain('shutdown');
  });
  it('reboot invokes the system', async () => {
    const fake = await run('reboot');
    expect(fake.calls).toEqual(['reboot']);
    expect(fake.ctx.state.found()).toContain('reboot');
  });
  it('man ls has no entry', async () => {
    const fake = await run('man', ['ls']);
    expect(fake.lines).toEqual(['No manual entry for ls']);
    expect(fake.calls).toEqual([]);
  });
  it.each([
    ['vim', [], 'vim'], ['vi', ['about.md'], 'vim'], ['nvim', [], 'vim'], ['nano', [], 'vim'],
    ['htop', [], 'htop'], ['top', [], 'htop'], ['man', ['jared'], 'man'],
    ['cmatrix', [], 'cmatrix'], ['sl', [], 'sl'], ['music', [], 'music'],
  ] as const)('%s starts its program and records its secret', async (name, args, id) => {
    const fake = await run(name, [...args]);
    expect(fake.calls).toEqual([`startProgram:${id}`]);
    expect(fake.ctx.state.found()).toContain(id);
  });
  it('nano teases before vim; emacs opens nothing', async () => {
    expect((await run('nano')).lines).toContain('nano? in this house?');
    const fake = await run('emacs');
    expect(fake.lines).toEqual(['emacs: command not found (try vim)']);
    expect(fake.calls).toEqual([]);
  });
  it('reduced motion disables matrix and prints a static train', async () => {
    const fake = createFakeCtx({ reducedMotion: true });
    for (const name of ['cmatrix', 'sl']) await commands.find((c) => c.name === name)!.run(fake.ctx, [], name);
    expect(fake.lines).toContain('cmatrix: disabled (reduced motion)');
    expect(fake.lines.join('\n')).toContain('_D _|  |');
    expect(fake.calls).toEqual([]);
  });
  it('all commands stay hidden from help', () => {
    expect(commands.every((c) => c.summary === undefined)).toBe(true);
  });
});
