import { createHash } from 'node:crypto';
import { trainName } from '../../desktop/src/sfmta/vendor/world.js';
import { countHelpers } from '../../desktop/src/sfmta/vendor/placement.js';

export function buildSnapshot({ doc, terminals, branches, levels, pins, now }) {
  const terminalsArray = terminals.filter((terminal) => terminal.state === 'live');
  const byAddress = new Map(terminalsArray.map((terminal) => [terminal.address, terminal]));
  const agents = [];
  for (const [spaceIndex, space] of (doc?.spaces ?? []).entries()) {
    for (const [tabPosition, tab] of (space.tabs ?? []).entries()) {
      let seat = 0;
      // herdr.d.ts on waffle-house: TabInfo.index is "Position in its space, from 1".
      // placement.js uses (tabIndex - 1) % 3; seats and spaceIndex remain zero-based.
      const tabIndex = tabPosition + 1;
      const tabName = tab.name ?? String(tabIndex);
      const tabNamed = tabName !== String(tabIndex);
      const walk = (block) => {
        if (!block) return;
        if (block.type !== 'block') {
          for (const child of block.children ?? []) walk(child);
          return;
        }
        const address = block.content?.terminal;
        if (!address) return;
        const currentSeat = seat++;
        const terminal = byAddress.get(address);
        const state = terminal?.status?.state;
        if (!state) return;
        let status = ['working', 'blocked', 'done', 'idle'].includes(state) ? state : 'idle';
        if (state === 'error') status = 'blocked';
        if (status === 'done' && Number(terminal.labels?.['herdr.seen']) >= terminal.turn) status = 'idle';
        const title = (terminal.title ?? '').replace(/[\u2800-\u28ff]/g, '').replace(/\s+/g, ' ').trim();
        const program = terminal.status.app ?? terminal.foreground?.name ?? '';
        const paneName = block.title ?? null;
        agents.push({
          address,
          status,
          since: terminal.status_ms ?? null,
          seat: currentSeat,
          tabIndex,
          tabName,
          spaceIndex,
          spaceName: space.name ?? '',
          program,
          programName: program,
          name: trainName({ title, paneName, tabName, tabNamed, programName: program,
            programKey: program, app: terminal.status.app, address }),
          title,
          branch: branches.get(terminal.foreground?.cwd ?? terminal.cwd) ?? null,
          seed: createHash('sha256').update(`${address}:${terminal.foreground?.pid ?? 0}`).digest('hex').slice(0, 12),
          helpers: 0,
        });
      };
      walk(tab.root);
    }
  }
  const alive = new Set(agents.map((agent) => agent.address));
  const helpers = countHelpers(alive, terminalsArray);
  for (const agent of agents) agent.helpers = helpers.get(agent.address) ?? 0;
  return { v: 1, at: now, levels, pins, agents };
}
