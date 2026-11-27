import { describe, expect, it } from 'vitest';
import { HOME } from '../types';
import { normalize, vfsFromEntries } from './vfs';

export const projectNames = ['calfog', 'copd-capstone', 'oh-my-pi', 'dynmap-updated', 'company-brain', 'qwencraft', 'herdr-respan-adapter', 'svi-fema', 'minesweeper-3d'];
const vfs = vfsFromEntries([
  { path: 'about.md', lines: ['About Jared'] },
  ...projectNames.map(name => ({ path: `projects/${name}.md` })),
  { path: 'projects/archive/lol-pipeline.md' },
  { path: '.bash_history', lines: ['make boba'] },
]);
describe('virtual filesystem', () => {
  it('normalizes parent, tilde and absolute paths', () => {
    expect(vfs.resolve(HOME + '/projects', '..')).toBe(HOME);
    expect(vfs.resolve('/', '~/about.md')).toBe(HOME + '/about.md');
    expect(vfs.resolve('/', HOME + '/projects')).toBe(HOME + '/projects');
    expect(normalize(HOME, '../../../../')).toBe('/');
    expect(vfs.resolve(HOME, 'missing')).toBeNull();
  });
  it('expands globs in DOM order without descending into archive', () => {
    expect(vfs.glob(HOME, 'projects/*.md')).toEqual(projectNames.map(name => `${HOME}/projects/${name}.md`));
  });
  it('hides dotfiles unless explicitly requested', () => {
    expect(vfs.list(HOME, false).some(node => node.hidden)).toBe(false);
    expect(vfs.list(HOME, true).some(node => node.name === '.bash_history')).toBe(true);
    expect(vfs.read(HOME + '/.bash_history')).toEqual(['make boba']);
  });
});
