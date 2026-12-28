import { buildProgram } from '../currents/renderer';
import { empty, feed } from './koi';
import { advance, koiAt, pond, setSky, view, COLS, ROWS } from './scene';
import '../apps/media.css';

// The pond and its koi are one shared scene. When a second view of it opens (the screen saver, over the
// gallery), the newest draws and the rest hold still; closing it hands the pond back.
const views: { wake(): void }[] = [];
const STILL_T = 12.5;

// Draws each cell's mark from its shape: a capsule with a length and a thickness, turned to its angle
// (a dot is one with no length), or a rounded tile. The order matches MARK in scene.ts.
const TYPE = `
precision highp float;
uniform vec2 uRes, uCells, uOrigin;
uniform float uCell;
uniform sampler2D uInk, uGround;

vec2 shape(float m) {
  if (m < 1.5) return vec2(0.27, 0.075);
  if (m < 2.5) return vec2(0.0, 0.26);
  if (m < 3.5) return vec2(0.0, 0.17);
  if (m < 4.5) return vec2(0.13, 0.31);
  if (m < 5.5) return vec2(0.36, 0.16);
  if (m < 7.5) return vec2(0.46, 0.085);
  if (m < 8.5) return vec2(0.0, 0.33);
  if (m < 9.5) return vec2(0.09, 0.22);
  return vec2(0.42, 0.085);
}

void main() {
  vec2 p = (vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) - uOrigin) / uCell;
  vec2 cell = floor(p), q = p - cell - 0.5;
  vec4 ink = texture2D(uInk, (cell + 0.5) / uCells);
  vec3 ground = texture2D(uGround, p / uCells).rgb;
  float code = floor(ink.a * 255.0 + 0.5), mark = floor(code / 16.0), a = (code - mark * 16.0) * 3.14159265 / 16.0;
  vec2 s = shape(mark), dir = vec2(cos(a), sin(a));
  float along = max(abs(dot(q, dir)) - s.x, 0.0), across = dot(q, vec2(-dir.y, dir.x));
  float d = length(vec2(along, across)) - s.y;
  if (mark > 5.5 && mark < 6.5) d = length(max(abs(q) - 0.20, 0.0)) - 0.13;
  float on = mark < 0.5 ? 0.0 : clamp(0.5 - d * uCell, 0.0, 1.0);
  gl_FragColor = vec4(mix(ground, ink.rgb * (1.0 + 0.8 * clamp(d + 0.12, -0.12, 0.0)), on), 1.0);
}`;

export function mountPond(host: HTMLElement, opts: { still: boolean }): { destroy(): void } {
  const root = document.createElement('div');
  root.className = 'pond';
  const canvas = document.createElement('canvas');
  const glow = document.createElement('canvas');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'ASCII Koi Pond: show koi of many patterns swim among lily pads and lotus flowers under a willow, in the light of the present hour in San Francisco' + (opts.still ? '' : '. Press Enter to feed them.'));
  glow.className = 'pond-glow';
  glow.setAttribute('aria-hidden', 'true');
  const tip = document.createElement('div'); // names the koi under the pointer
  tip.className = 'pond-tip';
  tip.setAttribute('role', 'tooltip');
  tip.hidden = true;
  root.append(canvas, glow, tip);
  host.append(root);
  const bloom = glow.getContext('2d')!;
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false });
  let frame = 0, last = -Infinity, destroyed = false, drawable = false, cell = 1, ox = 0, swum = 0;
  let cursor: { x: number; y: number } | null = null, hover = { x: 0, y: 0, name: '', since: 0 };
  let program: WebGLProgram | undefined;
  const epoch = performance.now();

  function fail() {
    canvas.remove();
    glow.remove();
    const error = document.createElement('p');
    error.className = 'currents-error';
    error.setAttribute('role', 'status');
    error.textContent = 'Koi Pond needs WebGL. Enable hardware acceleration and reopen this piece.';
    root.prepend(error);
  }

  function start(gl: WebGLRenderingContext) {
    program = buildProgram(gl, TYPE);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.useProgram(program);
    // the marks are read cell by cell, the ground behind them blends from cell to cell
    [['uInk', gl.NEAREST], ['uGround', gl.LINEAR]].forEach(([name, filter], unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      for (const p of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, p, filter as number);
      for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE);
      gl.uniform1i(gl.getUniformLocation(program!, name as string), unit);
    });
  }

  function resize() {
    if (!gl || !program || views.at(-1) !== me) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = root.getBoundingClientRect();
    drawable = rect.width >= 40 && rect.height >= 40;
    if (!drawable) return;
    const w = canvas.width = Math.max(1, Math.round(rect.width * dpr)), h = canvas.height = Math.max(1, Math.round(rect.height * dpr));
    glow.width = Math.ceil(w / 4);
    glow.height = Math.ceil(h / 4);
    // the bank stays along the top edge; spare room is more pond, to either side and below
    cell = Math.min(w / COLS, h / ROWS);
    ox = (w - COLS * cell) / 2;
    const col = Math.floor(-ox / cell), cols = Math.ceil((w - ox) / cell) - col, rows = Math.ceil(h / cell);
    view(col, 0, cols, rows);
    gl.viewport(0, 0, w, h);
    gl.uniform2f(gl.getUniformLocation(program, 'uRes'), w, h);
    gl.uniform2f(gl.getUniformLocation(program, 'uCells'), cols, rows);
    gl.uniform2f(gl.getUniformLocation(program, 'uOrigin'), ox + col * cell, 0);
    gl.uniform1f(gl.getUniformLocation(program, 'uCell'), cell);
  }

  function draw(t: number) {
    if (!gl || !program || !drawable || views.at(-1) !== me) return;
    setSky(Date.now());
    advance(t, Math.min(0.1, Math.max(0, t - swum)), cursor); // after a pause they pick up where they were
    swum = t;
    const { cols, rows, ink, ground } = pond(t);
    [ink, ground].forEach((cells, unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, cols, rows, 0, gl.RGBA, gl.UNSIGNED_BYTE, cells);
    });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    bloom.clearRect(0, 0, glow.width, glow.height);
    bloom.drawImage(canvas, 0, 0, glow.width, glow.height);
    label();
  }

  /** Names the koi under the pointer once it has been there a moment. */
  function label() {
    const name = cursor ? koiAt(cursor.x, cursor.y)?.variety.replace(/\b\w/g, c => c.toUpperCase()) ?? '' : '';
    if (name !== hover.name) { hover.name = name; hover.since = performance.now(); }
    tip.hidden = !name || (!opts.still && performance.now() - hover.since < 250);
    if (tip.hidden) return;
    tip.textContent = name;
    const left = hover.x + 14 + tip.offsetWidth > root.clientWidth ? hover.x - tip.offsetWidth - 4 : hover.x + 14;
    const top = hover.y + 20 + tip.offsetHeight > root.clientHeight ? hover.y - tip.offsetHeight - 4 : hover.y + 20;
    tip.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
  }

  const me = { wake() { resize(); draw(now()); } };
  const now = () => (opts.still ? STILL_T : (performance.now() - epoch) / 1000);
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
    fail();
  }
  // the koi notice where a visitor points
  const spot = (e: MouseEvent) => {
    const box = root.getBoundingClientRect(), px = canvas.width / box.width / cell / COLS;
    hover.x = e.clientX - box.left;
    hover.y = e.clientY - box.top;
    return { x: hover.x * px - ox / cell / COLS, y: hover.y * px };
  };
  const events = new AbortController();
  const listeners = { signal: events.signal };
  if (program) {
    root.addEventListener('pointermove', e => {
      if (!drawable || views.at(-1) !== me) return;
      cursor = spot(e);
      if (opts.still) label();
    }, listeners);
    for (const gone of ['pointerleave', 'pointercancel'] as const) root.addEventListener(gone, () => { cursor = null; label(); }, listeners);
    if (!opts.still) { // and come for food
      root.addEventListener('click', e => {
        if (!drawable || views.at(-1) !== me) return;
        const { x, y } = spot(e);
        feed(x, y);
      }, listeners);
      canvas.tabIndex = 0;
      canvas.addEventListener('keydown', e => {
        if (!drawable || views.at(-1) !== me || (e.key !== 'Enter' && e.key !== ' ')) return;
        e.preventDefault();
        feed(0.5, 0.75);
      }, listeners);
    }
  }
  views.push(me);
  if (views.length === 1) empty(opts.still ? 1 : Math.floor(Math.random() * 2 ** 32));
  const observer = new ResizeObserver(() => {
    resize();
    draw(now());
  });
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
      views.splice(views.indexOf(me), 1);
      views.at(-1)?.wake();
      gl?.getExtension('WEBGL_lose_context')?.loseContext(); // frees the program, buffer and textures with it
      canvas.width = canvas.height = glow.width = glow.height = 0;
      root.remove();
    },
  };
}
