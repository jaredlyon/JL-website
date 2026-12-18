import { render, COLS, ROWS, LOOP } from './scene';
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
  let scale = 1, ox = 0, oy = 0, frame = 0, last = -Infinity, destroyed = false;
  const epoch = performance.now();

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = root.getBoundingClientRect();
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
    glow.width = Math.ceil(canvas.width / 4);
    glow.height = Math.ceil(canvas.height / 4);
    scale = Math.min(canvas.width / W, canvas.height / H);
    ox = (canvas.width - W * scale) / 2;
    oy = (canvas.height - H * scale) / 2;
  }

  function text(s: string, x: number, y: number, color: string, align: CanvasTextAlign = 'left') {
    ink.fillStyle = color;
    ink.textAlign = align;
    ink.fillText(s, ox + x * scale, oy + y * scale);
  }

  function draw(t: number) {
    const f = render(t);
    ink.fillStyle = '#04060a';
    ink.fillRect(0, 0, canvas.width, canvas.height);
    ink.font = `${12.5 * scale}px ${FONT}`;
    ink.textAlign = 'center';
    ink.textBaseline = 'middle';
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const i = r * COLS + c;
        const g = f.glyph[i];
        if (!g) continue;
        ink.fillStyle = `rgb(${f.rgb[i * 3] * 255 | 0},${f.rgb[i * 3 + 1] * 255 | 0},${f.rgb[i * 3 + 2] * 255 | 0})`;
        ink.fillText(String.fromCharCode(g), ox + (c + 0.5) * CELL_W * scale, oy + (r + 0.5) * CELL_H * scale);
      }
    }
    const shown = ((t % LOOP) + LOOP) % LOOP;
    text(`${shown % 1 < 0.5 ? '● ' : ''}t ${shown.toFixed(2).padStart(5, '0')}s`, W - 16, 18, '#69c3ea', 'right');
    text('@dwcminh.ascii', 16, 793, '#c9cdd6');
    const grey = '#8b93a5';
    text(`beats ${String(f.beats).padStart(2)}`, 16, 818, grey);
    text(`tentacles ${String(f.tentacles).padStart(2)}`, 118, 818, grey);
    text(`colours ${f.colours}`, 251, 818, grey);
    text(`sparks ${String(f.sparks).padStart(3)}`, 361, 818, grey);
    text(`letters ${f.letters.toLocaleString('en-US')}`, 16, 838, grey);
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
