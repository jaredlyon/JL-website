import { render, seaJellies, seaStars, COLS, ROWS } from './scene';
import '../apps/media.css';

const CELL_W = 8; // the reel's 720 x 864 panel
const CELL_H = 12;
const W = COLS * CELL_W;
const H = ROWS * CELL_H;
const FONT = 'Menlo, Consolas, "DejaVu Sans Mono", "Courier New", monospace';
const STILL_T = 14;

export function mountJellyfish(host: HTMLElement, opts: { still: boolean }): { destroy(): void } {
  const root = document.createElement('div');
  root.className = 'jellyfish';
  const canvas = document.createElement('canvas');
  const glow = document.createElement('canvas');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'ASCII Jellyfish: a jellyfish written in letters pulses, unfurls its tentacles and changes colour with every beat');
  glow.className = 'jellyfish-glow';
  glow.setAttribute('aria-hidden', 'true');
  root.append(canvas, glow);
  host.append(root);
  const ink = canvas.getContext('2d')!;
  const bloom = glow.getContext('2d')!;
  let scale = 1, ox = 0, oy = 0, frame = 0, last = -Infinity, destroyed = false, drawable = false;
  const taken = new Set<number>(); // cells the small jellies cover this frame
  const epoch = performance.now();

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = root.getBoundingClientRect();
    drawable = rect.width >= 40 && rect.height >= 40;
    if (!drawable) return;
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
    glow.width = Math.ceil(canvas.width / 4);
    glow.height = Math.ceil(canvas.height / 4);
    scale = Math.min(canvas.width / W, canvas.height / H);
    ox = (canvas.width - W * scale) / 2;
    oy = (canvas.height - H * scale) / 2;
  }

  function draw(t: number) {
    if (!drawable) return;
    const f = render(t);
    ink.fillStyle = '#04060a';
    ink.fillRect(0, 0, canvas.width, canvas.height);
    ink.font = `${12.5 * scale}px ${FONT}`;
    ink.textAlign = 'center';
    ink.textBaseline = 'middle';
    // the stars fill the whole window, not just the panel, so a resize never shows bare black
    const cw = CELL_W * scale, ch = CELL_H * scale;
    const c0 = Math.floor(-ox / cw), c1 = Math.ceil((canvas.width - ox) / cw);
    const r0 = Math.floor(-oy / ch), r1 = Math.ceil((canvas.height - oy) / ch);
    const animal = (c: number, r: number) => c >= 0 && c < COLS && r >= 0 && r < ROWS && f.glyph[r * COLS + c] !== 0;
    const cell = (c: number, r: number, g: number, red: number, green: number, blue: number) => {
      ink.fillStyle = `rgb(${red * 255 | 0},${green * 255 | 0},${blue * 255 | 0})`;
      ink.fillText(String.fromCharCode(g), ox + (c + 0.5) * cw, oy + (r + 0.5) * ch);
    };
    // the small jellies sit in front of the stars and behind the animal
    taken.clear();
    seaJellies(t, c0, c1, r0, r1, (c, r, g, red, green, blue) => {
      if (animal(c, r)) return;
      taken.add((r + 32768) * 65536 + c + 32768);
      cell(c, r, g, red, green, blue);
    });
    for (let ty = Math.floor(r0 / ROWS); ty <= Math.floor((r1 - 1) / ROWS); ty++) {
      for (let tx = Math.floor(c0 / COLS); tx <= Math.floor((c1 - 1) / COLS); tx++) {
        seaStars(t, tx, ty, (c, r, g, red, green, blue) => {
          if (!animal(c, r) && !taken.has((r + 32768) * 65536 + c + 32768)) cell(c, r, g, red, green, blue);
        });
      }
    }
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const i = r * COLS + c;
        const g = f.glyph[i];
        if (!g) continue;
        ink.fillStyle = `rgb(${f.rgb[i * 3] * 255 | 0},${f.rgb[i * 3 + 1] * 255 | 0},${f.rgb[i * 3 + 2] * 255 | 0})`;
        ink.fillText(String.fromCharCode(g), ox + (c + 0.5) * CELL_W * scale, oy + (r + 0.5) * CELL_H * scale);
      }
    }
    bloom.clearRect(0, 0, glow.width, glow.height);
    bloom.drawImage(canvas, 0, 0, glow.width, glow.height);
  }

  const now = () => (opts.still ? STILL_T : (performance.now() - epoch) / 1000);
  function tick(ms: number) {
    if (destroyed) return;
    if (ms - last >= 33) { // the reel runs at 30 fps
      draw(now());
      last = ms;
    }
    frame = requestAnimationFrame(tick);
  }

  const observer = new ResizeObserver(() => {
    resize();
    draw(now());
  });
  observer.observe(root);
  resize();
  draw(now());
  void document.fonts.ready.then(() => { if (!destroyed) draw(now()); });
  if (!opts.still) frame = requestAnimationFrame(tick);

  return {
    destroy() {
      if (destroyed) return;
      destroyed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      canvas.width = canvas.height = glow.width = glow.height = 0;
      root.remove();
    },
  };
}
