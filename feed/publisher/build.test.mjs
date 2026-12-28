import { describe, expect, it } from 'vitest';
import { buildSnapshot } from './build.mjs';

const block = (address, title) => ({ type: 'block', content: { terminal: address }, title });
const live = (address, state, rest = {}) => ({ address, state: 'live', status: state ? { state, app: 'omp' } : null, ...rest });
const fixture = () => ({
  doc: { spaces: [
    { name: 'Waffle', tabs: [
      { name: '1', root: { type: 'row', children: [
        block('shell'),
        { type: 'column', children: [
          block('t1'), { type: 'block', content: { mod: 'monitor' } }, block('t2', 'Pane label'),
        ] },
        block('finished'), block('unknown'),
      ] } },
      { name: 'Research', root: block('t3') },
      { name: '3', root: block('t4') },
    ] },
    { name: 'Other space', tabs: [{ name: '1', root: block('t5') }] },
  ] },
  terminals: [
    live('shell'),
    live('t1', 'working', { title: '⠋  πFeed:   Ship\n the feed ', status_ms: 101,
      foreground: { cwd: '/work/repo', pid: 42, argv: ['never-export-this'] }, cwd: '/fallback' }),
    live('t2', 'done', { turn: 5, labels: { 'herdr.seen': '5' } }),
    live('finished', 'working', { state: 'finished' }),
    live('unknown', 'warming-up'),
    live('t3', 'error'),
    live('t4', 'done', { turn: 8, labels: { 'herdr.seen': '7' } }),
    live('t5', 'idle', { status: { state: 'idle' }, foreground: { name: 'codex' }, cwd: '/fallback' }),
    live('helper', 'working', { parent: 't1' }),
    live('grandchild', 'working', { parent: 'helper' }),
    live('dead-helper', 'working', { parent: 't1', state: 'finished' }),
  ],
  branches: new Map([['/work/repo', 'feature/feed'], ['/fallback', 'main']]),
  levels: 'tab', pins: [{ tab: 2, level: 'street' }], now: 1000,
});

describe('buildSnapshot', () => {
  it('walks nested panes depth-first, keeping shell seats and one-based tab indexes', () => {
    const result = buildSnapshot(fixture());
    expect(result.agents.map(({ address, seat, tabIndex, spaceIndex }) => [address, seat, tabIndex, spaceIndex]))
      .toEqual([['t1', 1, 1, 0], ['t2', 2, 1, 0], ['unknown', 4, 1, 0],
        ['t3', 0, 2, 0], ['t4', 0, 3, 0], ['t5', 0, 1, 1]]);
    expect(result).toMatchObject({ v: 1, at: 1000, levels: 'tab', pins: [{ tab: 2, level: 'street' }] });
  });

  it('maps attention, error and unknown statuses without inventing agent trains', () => {
    const agents = new Map(buildSnapshot(fixture()).agents.map((a) => [a.address, a]));
    expect(agents.get('t1').status).toBe('working');
    expect(agents.get('t2').status).toBe('idle');
    expect(agents.get('t3').status).toBe('blocked');
    expect(agents.get('t4').status).toBe('done');
    expect(agents.get('unknown').status).toBe('idle');
    expect(agents.has('shell')).toBe(false);
    expect(agents.has('finished')).toBe(false);
    expect(agents.has('helper')).toBe(false);
  });

  it('builds names, cleans spinner titles, and counts live nested helpers', () => {
    const agents = buildSnapshot(fixture()).agents;
    expect(agents[0]).toEqual({
      address: 't1', status: 'working', since: 101, seat: 1, tabIndex: 1, tabName: '1',
      spaceIndex: 0, spaceName: 'Waffle', program: 'omp', programName: 'omp', name: 'Feed',
      title: 'πFeed: Ship the feed', branch: 'feature/feed', seed: 'd973ed2ba290', helpers: 2,
    });
    expect(agents[1].name).toBe('Pane label');
    expect(agents.find((a) => a.address === 't3').name).toBe('Research');
    expect(agents.find((a) => a.address === 't5')).toMatchObject({ program: 'codex', programName: 'codex',
      branch: 'main', since: null, seed: 'ed27353e285d', helpers: 0 });
  });

  it('changes the animation seed when the process changes at the same address', () => {
    const input = fixture();
    input.terminals.find(t => t.address === 't1').foreground.pid = 43;
    expect(buildSnapshot(input).agents[0].seed).toBe('00ed95836d85');
  });

  it('treats already-seen later turns as idle and missing seen markers as unseen', () => {
    const input = fixture();
    input.terminals.find((t) => t.address === 't2').labels['herdr.seen'] = '6';
    const t4 = input.terminals.find((t) => t.address === 't4');
    delete t4.labels['herdr.seen'];
    expect(buildSnapshot(input).agents.filter((a) => ['t2', 't4'].includes(a.address)).map((a) => a.status))
      .toEqual(['idle', 'done']);
  });

  it('returns an empty snapshot before the layout document exists', () => {
    expect(buildSnapshot({ doc: null, terminals: [], branches: new Map(), levels: 'spread', pins: [], now: 1 }))
      .toEqual({ v: 1, at: 1, levels: 'spread', pins: [], agents: [] });
  });
});
