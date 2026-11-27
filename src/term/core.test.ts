import { expect, it } from 'vitest';
import { commands } from '../commands/core';
import { createFakeCtx } from '../testing/fake-ctx';
import type { Line } from '../types';
import { dispatch } from './shell';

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
