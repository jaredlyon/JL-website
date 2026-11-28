import type { Skin } from '../types';

/** Total print time in ms. omp: 20 a line, at most 500. classic: 8 a line, at most 300. crt: 960 characters a second, at most 2000. */
export function revealMs(skin: Skin, lines: number, chars: number): number {
  if (skin === 'omp') return Math.min(500, lines * 20);
  if (skin === 'classic') return Math.min(300, lines * 8);
  return Math.min(2000, chars / 960 * 1000);
}

/** Prints `output`'s existing content progressively; `done` resolves at the end or when `finish()` is called. */
export function reveal(output: HTMLElement, skin: Skin, onStep: () => void): { done: Promise<void>; finish(): void } {
  let resolve!: () => void;
  const done = new Promise<void>(r => { resolve = r; });
  const lh = parseFloat(getComputedStyle(output).lineHeight) || 20;
  const full = output.offsetHeight;
  const lines = Math.max(1, Math.ceil(full / lh));
  let weights = new Array<number>(lines).fill(1), chars = 0;
  if (skin === 'crt') {
    // Each line weighs the width of its text, so the cursor spends its time where the characters are.
    weights.fill(0);
    const box = output.getBoundingClientRect(), range = document.createRange();
    const walker = document.createTreeWalker(output, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      range.selectNodeContents(node);
      for (const rect of range.getClientRects()) {
        const i = Math.floor((rect.top + rect.height / 2 - box.top) / lh);
        if (i >= 0 && i < lines) weights[i] = Math.max(weights[i], rect.right - box.left);
      }
    }
    const probe = document.createElement('span'); probe.textContent = '0'; output.append(probe);
    const chPx = probe.getBoundingClientRect().width || 1; probe.remove();
    chars = weights.reduce((a, b) => a + b, 0) / chPx;
  }
  const duration = revealMs(skin, lines, chars);
  if (duration < 16) { resolve(); return { done, finish() {} }; }

  const style = output.style, starts: number[] = [];
  let total = 0;
  for (const w of weights) { starts.push(total); total += w; }
  let cover: HTMLElement | null = null, frame = 0, finished = false;
  const events = ['pointerdown', 'wheel', 'touchmove'] as const;
  const finish = () => {
    if (finished) return;
    finished = true; cancelAnimationFrame(frame); cover?.remove();
    style.height = style.overflow = style.position = '';
    events.forEach(name => window.removeEventListener(name, finish, true));
    resolve();
  };
  style.overflow = 'hidden'; style.height = '0px';
  if (skin === 'crt') {
    style.position = 'relative';
    cover = document.createElement('span'); cover.className = 'reveal-cover'; cover.setAttribute('aria-hidden', 'true'); output.append(cover);
  }
  events.forEach(name => window.addEventListener(name, finish, { capture: true, passive: true }));
  const start = performance.now();
  const step = () => {
    const progress = Math.min(1, (performance.now() - start) / duration), target = progress * total;
    let i = 0;
    while (i < lines - 1 && starts[i + 1] <= target) i++;
    style.height = `${Math.min(full, (i + 1) * lh)}px`;
    if (cover) {
      cover.style.top = `${i * lh}px`; cover.style.height = `${lh}px`;
      cover.style.left = `${Math.min(1, weights[i] ? (target - starts[i]) / weights[i] : 1) * weights[i]}px`;
    }
    onStep();
    if (progress >= 1) finish(); else frame = requestAnimationFrame(step);
  };
  step();
  return { done, finish };
}
