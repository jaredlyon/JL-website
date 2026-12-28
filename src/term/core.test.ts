import { expect, it } from 'vitest';
import { commands, sectionCommands, zulu } from '../commands/core';
import { createFakeCtx } from '../testing/fake-ctx';
import { HOME, type Line } from '../types';
import { dispatch } from './shell';
import { vfsFromEntries } from './vfs';

it('links file-target listings to the file itself, not a duplicated child path', async () => {
  const printed: Line[] = [];
  const { ctx } = createFakeCtx({ print(line = '') { printed.push(line); } });
  await dispatch(ctx, commands, 'ls about.md');
  expect(printed).toEqual([[{ text: 'about.md', cmd: 'cat ~/about.md', href: '/' }]]);
  printed.length = 0;
  await dispatch(ctx, commands, 'ls projects/calfog.md');
  expect(printed).toEqual([[{ text: 'calfog.md', cmd: 'cat ~/projects/calfog.md', href: '/projects/calfog' }]]);
  printed.length = 0;
  await dispatch(ctx, commands, 'ls projects');
  expect(printed).toEqual([[{ text: 'calfog.md', cmd: 'cat ~/projects/calfog.md', href: '/projects/calfog' }]]);
});

it('lists root folders as runnable command links without a portfolio address', async () => {
  const printed: Line[] = [];
  const { ctx } = createFakeCtx({ vfs: vfsFromEntries([]), print(line = '') { printed.push(line); } });
  await dispatch(ctx, commands, 'ls /');
  expect(printed).toEqual([[{ text: 'home/', cmd: 'ls -lt /home/', href: undefined }]]);
});

it('switches skins without a secret and keeps light mode classic-only', async () => {
  const { ctx, lines } = createFakeCtx();
  await dispatch(ctx, commands, 'theme omp');
  expect(ctx.state.skin()).toBe('omp');
  expect(lines.at(-1)).toBe('Theme: omp. Others: theme classic · theme crt');
  await dispatch(ctx, commands, 'theme light');
  expect(lines.at(-1)?.startsWith('theme: light is a classic-skin mode.')).toBe(true);
  expect(ctx.state.theme()).toBe('dark');
  await dispatch(ctx, commands, 'theme classic');
  expect(ctx.state.skin()).toBe('classic');
  expect(ctx.state.found()).toEqual([]);
  await dispatch(ctx, commands, 'theme light');
  expect(ctx.state.theme()).toBe('light');
  expect(ctx.state.found()).toEqual(['theme']);
  await dispatch(ctx, commands, 'theme');
  await dispatch(ctx, commands, 'theme rainbow');
  expect(lines.slice(-2)).toEqual(['usage: theme omp|classic|crt', 'usage: theme omp|classic|crt']);
});

it('switches to crt without a secret and keeps light mode out of it', async () => {
  const { ctx, lines } = createFakeCtx();
  await dispatch(ctx, commands, 'theme crt');
  expect(ctx.state.skin()).toBe('crt');
  expect(lines.at(-1)).toBe('Theme: crt. Others: theme omp · theme classic');
  expect(ctx.state.found()).toEqual([]);
  await dispatch(ctx, commands, 'theme light');
  expect(lines.at(-1)?.startsWith('theme: light is a classic-skin mode.')).toBe(true);
  expect(ctx.state.theme()).toBe('dark');
});

it('prints the Zulu clock as a date-time group', () => {
  expect(zulu(new Date(Date.UTC(2026, 10, 27, 23, 14)))).toBe('27 NOV 2026 2314Z');
});

it('types section commands relative to where the visitor is', () => {
  expect(sectionCommands('home', HOME)).toEqual(['neofetch', 'cat about.md']);
  expect(sectionCommands('work', HOME + '/projects')).toEqual(['cat ~/work/*.md']);
  expect(sectionCommands('projects', HOME + '/projects')).toEqual(['ls -lt ~/projects/']);
});
