// Dev harness: /dev/harness.html?m=/src/commands/eggs-programs.ts&x=vim&arg=about.md
// Runs one command against the fake Ctx, printing into #out and mounting programs into #program.
import '../src/tokens.css';
import { createFakeCtx, lineText } from '../src/testing/fake-ctx';
import type { CommandSpec, Program } from '../src/types';

const q = new URLSearchParams(location.search);
const out = document.querySelector<HTMLPreElement>('#out')!;
const stage = document.querySelector<HTMLDivElement>('#program')!;
const exitOut = document.querySelector<HTMLPreElement>('#exit')!;
Object.assign(document.body.style, { margin: '0', background: 'var(--bg)', color: 'var(--fg)', font: 'var(--fs)/var(--lh) var(--font)' });
Object.assign(stage.style, { position: 'fixed', inset: '0', background: 'var(--bg)' });
out.style.font = 'inherit';

const print = (text: string) => { out.textContent += text + '\n'; };
const { ctx } = createFakeCtx({
  print: (line) => print(lineText(line)),
  stream: async (lines) => { for (const l of lines) print(lineText(l)); },
  printNode: (node) => { out.append(node, '\n'); },
  startProgram: (program: Program) =>
    new Promise<void>((resolve) => {
      stage.hidden = false;
      const onKey = (e: KeyboardEvent) => program.onKey(e);
      window.addEventListener('keydown', onKey);
      program.mount(stage, {
        ctx,
        setStatusBarVisible: () => {},
        exit: (message) => {
          window.removeEventListener('keydown', onKey);
          program.unmount();
          stage.replaceChildren();
          stage.hidden = true;
          exitOut.textContent = message === undefined ? '(exited)' : lineText(message);
          resolve();
        },
      });
    }),
});

const mod: { commands: CommandSpec[] } = await import(/* @vite-ignore */ q.get('m') ?? '');
const name = q.get('x') ?? '';
const spec = mod.commands.find((c) => c.name === name || c.aliases?.includes(name));
if (!spec) print(`harness: no command ${name} in ${q.get('m')}`);
else {
  const raw = [name, q.get('arg') ?? ''].join(' ').trim();
  await spec.run(ctx, raw.split(/\s+/).slice(1), raw);
}
