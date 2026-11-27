import { describe, expect, it } from 'vitest';
import { HOME } from '../types';
import { createFakeCtx } from '../testing/fake-ctx';
import { complete, dispatch, parse } from './shell';
import { vfsFromEntries } from './vfs';

const vfs = vfsFromEntries(['calfog', 'copd-capstone', 'company-brain'].map(name => ({ path: `projects/${name}.md` })));
describe('shell parsing', () => {
  it('groups both quote types and preserves empty quoted arguments', () => {
    expect(parse('echo "hello world" \'one two\' ""')).toEqual(['echo', 'hello world', 'one two', '']);
    expect(parse('  cat about.md  ')).toEqual(['cat', 'about.md']);
  });
  it('completes command names and directories', () => {
    expect(complete('ca', HOME, vfs, ['cat', 'cd']).completed).toBe('cat ');
    expect(complete('cat pro', HOME, vfs, []).completed).toBe('cat projects/');
    expect(complete('cat projects/c', HOME, vfs, []).options).toEqual(['projects/calfog.md', 'projects/copd-capstone.md', 'projects/company-brain.md']);
  });
  it('dispatches aliases and reports unknown commands', async () => {
    const { ctx, lines } = createFakeCtx();
    await dispatch(ctx, [{ name: 'test', aliases: ['t'], run: (ctx, args) => ctx.print(args.join(' ')) }], 't "hello world"');
    expect(await dispatch(ctx, [], '   ')).toBe(true);
    expect(await dispatch(ctx, [], 'missing')).toBe(false);
    expect(lines).toEqual(['hello world', 'bash: missing: command not found']);
  });
});
