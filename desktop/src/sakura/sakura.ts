import { spring, view, COLS, ROWS, GLYPHS, INKS, type Tree } from './scene';
import '../apps/media.css';

const CELL_W = 4; // the reel's 720 x 756 panel
const CELL_H = 6;
const FONT = 'Menlo, Consolas, "DejaVu Sans Mono", "Courier New", monospace';
const STILL_T = 19;
const BLACK = 0xff000000; // opaque, in canvas byte order

export function mountSakura(host: HTMLElement, opts: { still: boolean }): { destroy(): void } {
  const root = document.createElement('div');
  root.className = 'sakura';
  const canvas = document.createElement('canvas');
  const glow = document.createElement('canvas');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'ASCII Cherry Blossom: a cherry tree written in letters grows, blooms pink and drops its petals under a sky of twinkling stars');
  glow.className = 'sakura-glow';
  glow.setAttribute('aria-hidden', 'true');
  root.append(canvas, glow);
  host.append(root);
  const ink = canvas.getContext('2d')!;
  const bloom = glow.getContext('2d')!;
  // A frame is ~15,000 letters, too many for fillText or drawImage: each letter in each colour is set
  // once per size, and its pixels are copied into one image.
  // shortcut: reads the letters back from a canvas, so a browser that scrambles readback (Tor) shows noise; use WebGL if that matters
  let type = new Uint32Array(0), sheetW = 0, image = new ImageData(1, 1), pixels = new Uint32Array(1);
  let cw = 1, ch = 1, ox = 0, oy = 0, slotW = 1, slotH = 1, frame = 0, last = -Infinity, destroyed = false;
  let tree: Tree | undefined;
  const epoch = performance.now();

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = root.getBoundingClientRect();
    if (rect.width < 40 || rect.height < 40) { tree = undefined; return; }
    canvas.width = Math.max(1, Math.round(rect.width * dpr));
    canvas.height = Math.max(1, Math.round(rect.height * dpr));
    glow.width = Math.ceil(canvas.width / 4);
    glow.height = Math.ceil(canvas.height / 4);
    const scale = Math.min(canvas.width / (COLS * CELL_W), canvas.height / (ROWS * CELL_H));
    cw = CELL_W * scale;
    ch = CELL_H * scale;
    // the tree stands on the window's bottom edge; any spare room is more sky, never bare black
    ox = (canvas.width - COLS * cw) / 2;
    oy = canvas.height - ROWS * ch;
    const c0 = Math.floor(-ox / cw), r0 = Math.floor(-oy / ch);
    tree = view(c0, r0, Math.ceil((canvas.width - ox) / cw) - c0, ROWS - r0);
    image = new ImageData(canvas.width, canvas.height);
    pixels = new Uint32Array(image.data.buffer);
    setType();
  }

  function setType() {
    slotW = Math.ceil(cw) + 2;
    slotH = Math.ceil(ch) + 2;
    const sheet = document.createElement('canvas');
    sheetW = sheet.width = slotW * GLYPHS.length;
    sheet.height = slotH * INKS.length;
    const pen = sheet.getContext('2d', { willReadFrequently: true })!;
    pen.fillRect(0, 0, sheet.width, sheet.height);
    pen.font = `bold ${ch * 1.18}px ${FONT}`;
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    INKS.forEach((colour, y) => {
      pen.fillStyle = colour;
      for (let x = 1; x < GLYPHS.length; x++) pen.fillText(GLYPHS[x], (x + 0.5) * slotW, (y + 0.5) * slotH);
    });
    type = new Uint32Array(pen.getImageData(0, 0, sheet.width, sheet.height).data.buffer);
  }

  function draw(t: number) {
    if (!tree) return;
    const { letters, rgb, col, row, cols, rows } = spring(t, tree);
    const W = canvas.width, H = canvas.height;
    pixels.fill(BLACK);
    for (let r = 0, i = 0; r < rows; r++) {
      const y = Math.round(oy + (row + r) * ch) - 1;
      const top = Math.max(0, -y), bottom = Math.min(slotH, H - y);
      for (let c = 0; c < cols; c++, i++) {
        if (!letters[i]) continue;
        const x = Math.round(ox + (col + c) * cw) - 1;
        const left = Math.max(0, -x), right = Math.min(slotW, W - x);
        const slot = rgb[i] * slotH * sheetW + letters[i] * slotW;
        for (let v = top; v < bottom; v++) {
          const from = slot + v * sheetW, to = (y + v) * W + x;
          for (let u = left; u < right; u++) {
            const p = type[from + u];
            if (p !== BLACK) pixels[to + u] = p; // slots overlap a little at their edges
          }
        }
      }
    }
    ink.putImageData(image, 0, 0);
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
