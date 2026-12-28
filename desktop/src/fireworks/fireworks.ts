import { buildProgram } from '../currents/renderer';
import { FLOATS, type Sheet } from './marks';
import { flare, show, stage, TALL, WIDE } from './scene';
import { createSound } from './sound';
import '../apps/media.css';

const STILL_T = 6.2; // the reel's shell in full bloom

const PLACE = `
attribute vec4 aMark; attribute vec4 aInk;
uniform vec2 uRes, uOrigin; uniform float uScale, uGain;
varying vec4 vInk; varying float vSize, vAngle;
void main() {
  vec2 p = uOrigin + aMark.xy * uScale;
  gl_Position = vec4(p.x / uRes.x * 2.0 - 1.0, 1.0 - p.y / uRes.y * 2.0, 0.0, 1.0);
  vSize = aMark.z * uScale;
  gl_PointSize = vSize + 4.0;
  vAngle = aMark.w;
  vInk = vec4(aInk.rgb * uGain, aInk.a);
}`;
// Each character is worked out from its shape, so it is sharp at any size. The order matches KIND in marks.ts.
const TYPE = `
precision highp float;
varying vec4 vInk; varying float vSize, vAngle;
uniform float uScale;
float stroke(vec2 q, float angle, float half_) {
  vec2 d = vec2(cos(angle), sin(angle));
  return length(vec2(max(abs(dot(q, d)) - half_, 0.0), dot(q, vec2(-d.y, d.x))));
}
void main() {
  vec2 q = (gl_PointCoord - 0.5) * (vSize + 4.0);
  float pen = max(0.88 * uScale, 0.7), r = vSize * 0.5 - pen, k = vInk.a, d;
  if (k < 0.5) d = stroke(q, vAngle, r) - pen;
  else if (k < 1.5) d = length(q) - vSize * 0.5;
  else if (k < 2.5) d = min(stroke(q, 0.0, r), stroke(q, 1.5708, r)) - pen;
  else if (k < 3.5) d = min(stroke(q, 0.7854, r), stroke(q, 2.3562, r)) - pen;
  else if (k < 4.5) d = min(min(stroke(q, 1.5708, r), stroke(q, 0.5236, r)), min(stroke(q, 2.618, r), length(q) - r * 0.35)) - pen;
  else d = abs(length(q) - r) - pen;
  float on = clamp(0.5 - d, 0.0, 1.0);
  if (on <= 0.0) discard;
  gl_FragColor = vec4(vInk.rgb * on, 1.0);
}`;

export function mountFireworks(host: HTMLElement, opts: { sound: 'off' | 'button'; still: boolean }): { destroy(): void } {
  const root = document.createElement('div');
  root.className = 'fireworks';
  const canvas = document.createElement('canvas'), glow = document.createElement('canvas');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'ASCII Fireworks over the Bay: fireworks of many kinds burst above the San Francisco skyline, seen across the water from Treasure Island, between the Bay Bridge and the Golden Gate');
  glow.className = 'fireworks-glow';
  glow.setAttribute('aria-hidden', 'true');
  root.append(canvas, glow);
  host.append(root);
  const bloom = glow.getContext('2d')!;
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false });
  let frame = 0, last = -Infinity, destroyed = false, heard = 0, edge: [number, number] = [0, WIDE];
  let program: WebGLProgram | undefined, cityMarks: WebGLBuffer | null = null, liveMarks: WebGLBuffer | null = null, sound: ReturnType<typeof createSound> | undefined, loud = false;
  const uniform = (name: string) => gl!.getUniformLocation(program!, name);
  const epoch = performance.now(), now = () => (opts.still ? STILL_T : (performance.now() - epoch) / 1000);

  function resize() {
    if (!gl || !program) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2), rect = root.getBoundingClientRect();
    const w = canvas.width = Math.max(1, Math.round(rect.width * dpr)), h = canvas.height = Math.max(1, Math.round(rect.height * dpr));
    glow.width = Math.ceil(w / 4);
    glow.height = Math.ceil(h / 4);
    // the water stays along the bottom edge; spare room is more city to either side, and more sky
    const scale = Math.min(w / WIDE, h / TALL), ox = (w - WIDE * scale) / 2, oy = h - TALL * scale;
    edge = [-ox / scale, (w - ox) / scale];
    stage(edge[0], edge[1], -oy / scale);
    gl.viewport(0, 0, w, h);
    gl.uniform2f(uniform('uRes'), w, h);
    gl.uniform2f(uniform('uOrigin'), ox, oy);
    gl.uniform1f(uniform('uScale'), scale);
  }
  function write(marks: Sheet, buffer: WebGLBuffer | null, gain: number) {
    if (!gl) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, marks.data.subarray(0, marks.count * FLOATS), gl.DYNAMIC_DRAW);
    for (const i of [0, 1]) gl.vertexAttribPointer(i, 4, gl.FLOAT, false, FLOATS * 4, i * 16);
    gl.uniform1f(uniform('uGain'), gain);
    gl.drawArrays(gl.POINTS, 0, marks.count);
  }
  function draw(t: number) {
    if (!gl || !program) return;
    const { live, city } = show(t, Date.now());
    gl.clearColor(0.003, 0.005, 0.013, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    write(city, cityMarks, 0.8 + 0.5 * flare); // each burst lights up the buildings
    write(live, liveMarks, 1);
    bloom.clearRect(0, 0, glow.width, glow.height);
    bloom.drawImage(canvas, 0, 0, glow.width, glow.height);
    if (loud && t - heard < 0.5) sound?.hear(heard, t, edge); // after a pause it does not catch up all at once
    heard = t;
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
    program = buildProgram(gl, TYPE, PLACE, ['aMark', 'aInk']);
    gl.useProgram(program);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE); // light adds to light
    gl.enableVertexAttribArray(0);
    gl.enableVertexAttribArray(1);
    [cityMarks, liveMarks] = [gl.createBuffer(), gl.createBuffer()];
  } catch {
    program = undefined;
    canvas.remove();
    glow.remove();
    const error = document.createElement('p');
    error.className = 'currents-error';
    error.setAttribute('role', 'status');
    error.textContent = 'Fireworks over the Bay needs WebGL. Enable hardware acceleration and reopen this piece.';
    root.append(error);
  }
  if (program && !opts.still && opts.sound === 'button') {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'currents-sound';
    const say = () => { button.textContent = `Sound: ${loud ? 'On' : 'Off'}`; button.setAttribute('aria-pressed', String(loud)); };
    button.addEventListener('click', () => {
      loud = !loud;
      if (loud) { sound ??= createSound(); void sound.resume(); } else { sound?.close(); sound = undefined; }
      say();
    });
    say();
    root.append(button);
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
      sound?.close();
      gl?.getExtension('WEBGL_lose_context')?.loseContext(); // frees the program and buffers with it
      canvas.width = canvas.height = glow.width = glow.height = 0;
      root.remove();
    },
  };
}
