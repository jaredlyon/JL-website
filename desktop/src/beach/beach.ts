import { buildProgram } from '../currents/renderer';
import { createLife } from './life';
import { CH, createBeach, CW, GLYPHS, TALL, WIDE } from './surf';
import '../apps/media.css';

const STILL_T = 19.6;
const FONT = 'Menlo, Consolas, "DejaVu Sans Mono", "Courier New", monospace';

// One texture says which letter each cell holds and in what colour; the other has every letter, side by side.
const TYPE = `
precision highp float;
uniform vec2 uRes, uCells, uOrigin, uCell, uSheet;
uniform sampler2D uInk, uType;
void main() {
  vec2 p = (vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) - uOrigin) / uCell, cell = floor(p);
  vec4 ink = texture2D(uInk, (cell + 0.5) / uCells);
  float letter = floor(ink.a * 255.0 + 0.5);
  float on = letter < 0.5 ? 0.0 : texture2D(uType, vec2((letter + p.x - cell.x) * uSheet.x, (p.y - cell.y) * uSheet.y)).r;
  gl_FragColor = vec4(ink.rgb * on, 1.0);
}`;

export function mountBeach(host: HTMLElement, opts: { still: boolean }): { destroy(): void } {
  const root = document.createElement('div');
  root.className = 'beach';
  const canvas = document.createElement('canvas'), glow = document.createElement('canvas'), sheet = document.createElement('canvas');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'ASCII Baker Beach: waves written in letters wash white foam up a dark beach, seen from straight above; a person and a dog walk by, and sandpipers run from the water');
  glow.className = 'beach-glow';
  glow.setAttribute('aria-hidden', 'true');
  root.append(canvas, glow);
  host.append(root);
  const bloom = glow.getContext('2d')!, beach = createBeach(), life = createLife(beach);
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false });
  let program: WebGLProgram | undefined, frame = 0, last = -Infinity, destroyed = false, drawable = false, sx = 1, sy = 1;
  let pen: [number, number] | null = null, pointer: number | null = null;
  const events = new AbortController();
  const uniform = (name: string) => gl!.getUniformLocation(program!, name);
  const epoch = performance.now(), now = () => (opts.still ? STILL_T : (performance.now() - epoch) / 1000);

  function start(gl: WebGLRenderingContext) {
    program = buildProgram(gl, TYPE);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.useProgram(program);
    ['uInk', 'uType'].forEach((name, unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, gl.NEAREST);
      for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
      gl.uniform1i(uniform(name), unit);
    });
  }

  function resize() {
    if (!gl || !program) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2), rect = root.getBoundingClientRect();
    drawable = rect.width >= 40 && rect.height >= 40;
    if (!drawable) return;
    const w = canvas.width = Math.max(1, Math.round(rect.width * dpr)), h = canvas.height = Math.max(1, Math.round(rect.height * dpr));
    glow.width = Math.ceil(w / 4);
    glow.height = Math.ceil(h / 4);
    // letters are a whole number of pixels, or their dots would beat against the screen's
    const cw = Math.max(1, Math.round(CW * Math.min(w / WIDE, h / TALL))), ch = Math.round(cw * CH / CW);
    sx = cw / CW;
    sy = ch / CH;
    const ox = Math.round((w - WIDE * sx) / 2), oy = Math.round((h - TALL * sy) / 2);
    const col = Math.floor(-ox / cw), row = Math.floor(-oy / ch), cols = Math.ceil((w - ox) / cw) - col, rows = Math.ceil((h - oy) / ch) - row;
    beach.view(col, row, cols, rows, w / sx, h / sy);
    sheet.width = cw * GLYPHS.length; // each letter is set once, at the size it is read
    sheet.height = ch;
    const type = sheet.getContext('2d')!;
    type.fillRect(0, 0, sheet.width, ch);
    type.fillStyle = '#fff';
    type.font = `bold ${ch * 1.04}px ${FONT}`;
    type.textAlign = 'center';
    type.textBaseline = 'middle';
    for (let i = 1; i < GLYPHS.length; i++) type.fillText(GLYPHS[i], (i + 0.5) * cw, ch * 0.54);
    gl.activeTexture(gl.TEXTURE1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet);
    gl.viewport(0, 0, w, h);
    gl.uniform2f(uniform('uRes'), w, h);
    gl.uniform2f(uniform('uCells'), cols, rows);
    gl.uniform2f(uniform('uOrigin'), ox + col * cw, oy + row * ch);
    gl.uniform2f(uniform('uCell'), cw, ch);
    gl.uniform2f(uniform('uSheet'), 1 / GLYPHS.length, 1);
  }
  function draw(t: number) {
    if (!gl || !program || !drawable) return;
    const { cols, rows, cells } = beach.waves(t);
    life.show(t);
    gl.activeTexture(gl.TEXTURE0);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, cols, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, cells);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    bloom.clearRect(0, 0, glow.width, glow.height);
    bloom.drawImage(canvas, 0, 0, glow.width, glow.height);
  }
  function tick(ms: number) {
    if (destroyed) return;
    if (ms - last >= 33) { // the reel runs at 30 fps
      draw(now());
      last = ms;
    }
    frame = requestAnimationFrame(tick);
  }

  try {
    if (!gl) throw new Error('WebGL is unavailable');
    start(gl);
  } catch {
    program = undefined;
    canvas.remove();
    glow.remove();
    const error = document.createElement('p');
    error.className = 'currents-error';
    error.setAttribute('role', 'status');
    error.textContent = 'Baker Beach needs WebGL. Enable hardware acceleration and reopen this piece.';
    root.append(error);
  }
  if (program && !opts.still) { // drag to draw in the sand
    const place = (e: PointerEvent) => {
      const box = canvas.getBoundingClientRect(), px = canvas.width / box.width;
      return beach.place((e.clientX - box.left - box.width / 2) * px / sx + WIDE / 2, (e.clientY - box.top - box.height / 2) * px / sy + TALL / 2);
    };
    root.classList.add('beach-open');
    const options = { signal: events.signal };
    root.addEventListener('pointerdown', e => {
      if (e.button || pointer !== null || !drawable) return;
      root.setPointerCapture(e.pointerId);
      pointer = e.pointerId;
      pen = place(e);
      life.draw(pen, pen, now());
    }, options);
    root.addEventListener('pointermove', e => {
      if (!pen || e.pointerId !== pointer || !drawable) return;
      const to = place(e);
      life.draw(pen, to, now());
      pen = to;
    }, options);
    for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) root.addEventListener(end, e => {
      if (e.pointerId === pointer) { pointer = null; pen = null; }
    }, options);
  }
  const observer = new ResizeObserver(() => { resize(); draw(now()); });
  observer.observe(root);
  resize();
  draw(now());
  if (program && !opts.still) frame = requestAnimationFrame(tick);

  return {
    destroy() {
      if (destroyed) return;
      destroyed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      events.abort();
      gl?.getExtension('WEBGL_lose_context')?.loseContext(); // frees the program, buffer and textures with it
      canvas.width = canvas.height = glow.width = glow.height = 0;
      root.remove();
    },
  };
}
