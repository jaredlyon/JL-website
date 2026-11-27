import grayUrl from './assets/portrait-gray.png';
import './portrait.css';

const SIZE = 144;
const PIXELS = SIZE * SIZE;

// Eyelids follow the photo's tilted eye line; 0 is dark, 1 is light, spaces preserve skin.
const eyelid = [
  '    0101010101010101    ',
  '  01011011011011011010  ',
  ' 011011111011111011110 ',
  '11011111011111011111011',
  '11111111111111111111111',
  '11001111111111111001111',
  '11110001111111000111111',
  '11111110000000111111111',
  '11101111111111111011111',
  ' 111111011111011111111 ',
];
const lens = [
  '  #########################  ',
  ' ########################### ',
  '#############################',
  '######++#####################',
  '#####++######################',
  '####++#######################',
  '###++########################',
  '#############################',
  '#############################',
  '#############################',
  '#############################',
  ' ########################### ',
  ' ########################### ',
  '  #########################  ',
  '   #######################   ',
  '    #####################    ',
  '      #################      ',
];

export function mountPortrait(
  target: HTMLElement,
  opts: { reducedMotion: boolean; onShades(on: boolean): void },
): { destroy(): void; replay(): void } {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'portrait';
  button.setAttribute('aria-label', 'Portrait of Jared Lyon. Press for sunglasses.');
  button.setAttribute('aria-pressed', 'false');
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  canvas.setAttribute('aria-hidden', 'true');
  button.append(canvas);
  target.append(button);
  const context = canvas.getContext('2d')!;
  const frame = context.createImageData(SIZE, SIZE);
  const gray = new Uint8Array(PIXELS);
  const work = new Float64Array(PIXELS);
  const bits = new Uint8Array(PIXELS);
  const random = Float32Array.from({ length: PIXELS }, () => Math.random());
  let dark = [0, 0, 0];
  let light = [255, 255, 255];
  let ready = false;
  let destroyed = false;
  let timer: number | undefined;
  let decodeStart = 0;
  let nextShimmer = 0;
  let nextBlink = Infinity;
  let blinkEnd = 0;
  let shades = false;
  let shadeOffset = -84;
  let shadeFrom = -84;
  let shadeStart = 0;
  let shadeMoving = false;
  let lastShadeStep = -1;

  function palette() {
    const style = getComputedStyle(button);
    const colors = ['--bg', '--bright'].map(token =>
      style.getPropertyValue(token).trim().slice(1).match(/../g)!
        .map(value => Number.parseInt(value, 16)),
    );
    colors.sort((a, b) => (a[0] + a[1] + a[2]) - (b[0] + b[1] + b[2]));
    [dark, light] = colors;
  }

  function dither(noise: boolean) {
    for (let i = 0; i < PIXELS; i++) {
      work[i] = gray[i] + (noise ? Math.random() * 20 - 10 : 0);
    }
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const i = y * SIZE + x;
        const value = work[i] > 127 ? 255 : 0;
        bits[i] = value ? 1 : 0;
        const error = (work[i] - value) / 8;
        if (x + 1 < SIZE) work[i + 1] += error;
        if (x + 2 < SIZE) work[i + 2] += error;
        if (y + 1 < SIZE) {
          if (x > 0) work[i + SIZE - 1] += error;
          work[i + SIZE] += error;
          if (x + 1 < SIZE) work[i + SIZE + 1] += error;
        }
        if (y + 2 < SIZE) work[i + 2 * SIZE] += error;
      }
    }
  }

  function pixel(x: number, y: number, value: boolean) {
    if (x < 0 || y < 0 || x >= SIZE || y >= SIZE) return;
    const i = (y * SIZE + x) * 4;
    const color = value ? light : dark;
    frame.data[i] = color[0];
    frame.data[i + 1] = color[1];
    frame.data[i + 2] = color[2];
    frame.data[i + 3] = 255;
  }

  function patch(rows: string[], x: number, y: number) {
    rows.forEach((row, dy) => {
      for (let dx = 0; dx < row.length; dx++) {
        const p = row[dx];
        if (p !== ' ') pixel(x + dx, y + dy, p === '1' || p === '+');
      }
    });
  }

  function draw(now: number) {
    const t = opts.reducedMotion ? 1 : (now - decodeStart) / 1000;
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const i = y * SIZE + x;
        const settled = t > 0.6 * random[i] + 0.4 * (y / SIZE);
        pixel(x, y, settled ? bits[i] === 1 : Math.random() > 0.5);
      }
    }
    if (!shades && !shadeMoving && now < blinkEnd) {
      patch(eyelid, 42, 61);
      patch(eyelid, 82, 67);
    }
    if (shades || shadeMoving) {
      patch(lens, 38, 57 + shadeOffset);
      patch(lens, 80, 63 + shadeOffset);
      patch([
        '####            ',
        '########        ',
        '  ##########    ',
        '      ##########',
        '          ######',
      ], 65, 61 + shadeOffset);
      patch(['########', '########'], 31, 57 + shadeOffset);
      patch(['########', '########'], 107, 65 + shadeOffset);
    }
    context.putImageData(frame, 0, 0);
  }

  function tick() {
    if (!ready || destroyed) return;
    const now = performance.now();
    let dirty = now - decodeStart <= 1050;
    if (!opts.reducedMotion && now >= nextShimmer) {
      dither(true);
      nextShimmer = now + 250;
      dirty = true;
    }
    if (!opts.reducedMotion && now >= nextBlink) {
      if (!shades && !shadeMoving) blinkEnd = now + 140;
      nextBlink = now + 4000 + Math.random() * 3000;
      dirty = true;
    }
    if (blinkEnd && now >= blinkEnd) {
      blinkEnd = 0;
      dirty = true;
    }
    if (shadeMoving) {
      const step = Math.min(12, Math.floor((now - shadeStart) / 50));
      if (step !== lastShadeStep) {
        lastShadeStep = step;
        shadeOffset = Math.round(shadeFrom + ((shades ? 0 : -84) - shadeFrom) * step / 12);
        dirty = true;
      }
      if (step === 12) {
        shadeMoving = false;
        if (shades) opts.onShades(true);
      }
    }
    if (dirty || opts.reducedMotion) draw(now);
    if (opts.reducedMotion) return;
    const next = Math.min(
      now - decodeStart < 1000 ? now + 50 : Infinity,
      nextShimmer, nextBlink, blinkEnd || Infinity,
      shadeMoving ? shadeStart + (lastShadeStep + 1) * 50 : Infinity,
    );
    timer = window.setTimeout(tick, Math.max(1, next - performance.now()));
  }

  function replay() {
    if (destroyed) return;
    clearTimeout(timer);
    decodeStart = performance.now();
    nextShimmer = decodeStart + 250;
    nextBlink = decodeStart + 4000 + Math.random() * 3000;
    blinkEnd = 0;
    if (ready) {
      dither(false);
      draw(decodeStart);
      tick();
    }
  }

  button.addEventListener('click', () => {
    if (!ready) return;
    shades = !shades;
    button.setAttribute('aria-pressed', String(shades));
    blinkEnd = 0;
    clearTimeout(timer);
    if (opts.reducedMotion) {
      shadeOffset = shades ? 0 : -84;
      draw(performance.now());
      opts.onShades(shades);
    } else {
      shadeFrom = shadeOffset;
      shadeStart = performance.now();
      lastShadeStep = -1;
      shadeMoving = true;
      if (!shades) opts.onShades(false);
      tick();
    }
  });

  const observer = new MutationObserver(() => {
    palette();
    if (ready) draw(performance.now());
  });
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'style'] });
  palette();
  const image = new Image();
  image.onload = () => {
    if (destroyed) return;
    const source = document.createElement('canvas');
    source.width = source.height = SIZE;
    const sourceContext = source.getContext('2d', { willReadFrequently: true })!;
    sourceContext.drawImage(image, 0, 0, SIZE, SIZE);
    const rgba = sourceContext.getImageData(0, 0, SIZE, SIZE).data;
    for (let i = 0; i < PIXELS; i++) gray[i] = rgba[i * 4];
    ready = true;
    replay();
  };
  image.src = grayUrl;
  return {
    replay,
    destroy() {
      destroyed = true;
      clearTimeout(timer);
      observer.disconnect();
      image.onload = null;
      button.remove();
    },
  };
}
