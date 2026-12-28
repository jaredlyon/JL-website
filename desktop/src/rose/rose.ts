import { buildProgram } from '../currents/renderer';
import { birth, butterfly, camera, DISTANCE, FLIGHT, FLOATS, FOCAL, type Letters, perch, PERIOD, pointsIn, pose, type Sheet, sheetsOf, smooth, typeset, VISIT, WIND, WITHER } from './flower';
import { type Rose, ROSES } from './roses';
import '../apps/media.css';

const STILL_T = 14; // in full bloom, just after the reel ends
const ACROSS = 720, TALL = 880; // the reel's picture
const WIDTH = 512; // of the texture that holds the points of every sheet
const BRUSHES = 12, SETTLE = 2.8; // recent touches of the cursor, and how long the letters take to come home

const COMMON = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow;
uniform sampler2D uPoints; uniform sampler2DShadow uShade;
uniform float uT, uFly; uniform vec2 uSpan; uniform vec3 uView; uniform vec3 uLamp; uniform mat4 uCast;
uniform vec3 uDeep, uMid, uPale, uEdge; uniform float uTwo;
vec3 at(int base, int nv, int i, int j) { int n = base + i * nv + j; return texelFetch(uPoints, ivec2(n % ${WIDTH}, n / ${WIDTH}), 0).xyz; }
float hash(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
vec3 curl(vec3 p, float t) { return vec3(sin(p.z * 2.3 + t) + 0.7 * cos(p.y * 3.1 - t * 0.7), sin(p.x * 2.7 + t * 0.8) + 0.7 * cos(p.z * 2.9 + t), sin(p.y * 2.1 - t) + 0.7 * cos(p.x * 3.3 + t * 0.6)) * 0.6; }
// turn to face the camera, uView = (yaw, pitch, height looked at)
vec3 turn(vec3 p) {
  float c = cos(uView.x), s = sin(uView.x), cp = cos(uView.y), sp = sin(uView.y);
  p = vec3(p.x * c - p.z * s, p.y, p.x * s + p.z * c);
  return vec3(p.x, p.y * cp - p.z * sp, p.y * sp + p.z * cp);
}
vec3 see(vec3 p) { return turn(p - vec3(0.0, uView.z, 0.0)); }
vec4 lens(vec3 q, float nearer) { // q has been turned to face the camera
  float d = ${DISTANCE.toFixed(1)} - q.z, n = 3.5, f = 11.5, z = d - nearer;
  return vec4(q.xy * uSpan, ((f + n) * z - 2.0 * f * n) / (f - n) * d / z, d);
}
// how long since the wind took this place: negative before it does
float gone(vec3 p, float chance) { return uT - ${(WITHER + WIND.wait).toFixed(2)} - dot(vec3(p.xy, chance), vec3(${WIND.x}, ${WIND.y}, ${WIND.chance})); }
float lit(vec3 p, vec3 n, float thin) {
  float face = dot(n, uLamp);
  vec4 s = uCast * vec4(p + n * 0.02, 1.0);
  vec3 c = s.xyz * 0.5 + 0.5;
  float open = texture(uShade, vec3(c.xy, c.z - 0.006));
  return 0.05 + open * (1.05 * max(face, 0.0) + thin * max(-face, 0.0)) + 0.07 * max(n.y, 0.0);
}
// deep between the petals, bright at their rims
float petal(float light, float v) { return light * (0.1 + 1.3 * smoothstep(0.25, 0.92, v)) + 0.26 * smoothstep(0.84, 1.0, v); }
vec3 paint(float kind, float light, float v, float chance) {
  vec3 deep = uDeep, mid = uMid, pale = uPale;
  if (kind > 0.5 && kind < 3.5) { deep = vec3(0.012, 0.13, 0.085); mid = vec3(0.09, 0.74, 0.44); pale = vec3(0.36, 1.0, 0.7); }
  else if (kind > 3.5 && kind < 4.5) {
    deep = vec3(0.07, 0.1, 0.42); mid = vec3(0.22, 0.42, 1.0); pale = vec3(0.62, 0.82, 1.0);
    float rim = smoothstep(0.72, 0.84, v); // a dark border, then a white fringe
    deep = mix(deep, vec3(0.05, 0.05, 0.1), rim); mid = mix(mid, v > 0.93 ? vec3(0.95) : vec3(0.16, 0.18, 0.34), rim); pale = mix(pale, v > 0.93 ? vec3(1.0) : vec3(0.26, 0.3, 0.5), rim);
  }
  else if (kind > 4.5) { deep = vec3(0.1, 0.1, 0.16); mid = vec3(0.4, 0.42, 0.55); pale = vec3(0.75, 0.78, 0.9); }
  else if (uTwo > 0.5) { float rim = smoothstep(0.76, 0.96, v + 0.12 * (chance - 0.5)); mid = mix(mid, uEdge, rim); deep = mix(deep, uEdge * 0.28, rim); pale = mix(pale, mix(uEdge, vec3(1.0), 0.3), rim); }
  return light < 0.5 ? mix(deep, mid, light * 2.0) : mix(mid, pale, min(light * 2.0 - 1.0, 1.0));
}
`;

// Each letter is one point; PRINT turns and tilts it inside its square. (Four-cornered instances were nine times slower without a graphics card.)
const LETTER = `${COMMON}
layout(location = 0) in vec4 aPlace; layout(location = 1) in vec4 aType; layout(location = 2) in vec4 aLife;
uniform int uTouched; uniform vec4 uBrush[${BRUSHES}]; uniform vec2 uPush[${BRUSHES}]; uniform vec4 uField; uniform float uUnit;
flat out vec2 vCell; flat out vec4 vInk; flat out mat2 vTilt;
vec4 oAt, oInk; vec3 oRight, oUp; // place, and how much nearer it counts as; colour; its width and height, turned
void place() {
  float kind = aPlace.z, chance = aLife.y, size = aType.z;
  vec2 box = size * vec2(0.82, 1.3);
  float spin = 0.0, ink = 1.0, age = uT - aLife.x;
  oAt = vec4(0.0);
  oRight = vec3(box.x, 0.0, 0.0);
  oUp = vec3(0.0, box.y, 0.0);
  oInk = vec4(0.0);

  if (kind > 6.5) { // letters adrift across the whole window
    float env = smoothstep(0.0, 3.0, age) * (1.0 - smoothstep(${(WITHER + 2).toFixed(1)}, ${(WITHER + 6).toFixed(1)}, uT)), b = max(uT - ${(WITHER + 1).toFixed(1)}, 0.0);
    vec2 p = fract(aType.xy + vec2(0.004 * (aLife.z - 0.35), 0.007 + 0.009 * aLife.y) * uT + 0.03 * vec2(sin(uT * 0.31 + aLife.y * 40.0), cos(uT * 0.23 + aLife.z * 40.0)) + vec2(0.03, 0.012) * b * b);
    spin = uT * (aLife.y - 0.5) * 1.2 + aLife.z * 6.28;
    oAt = vec4(mix(uField.xy, uField.zw, p), 0.0, -3.9); // behind the rose
    oRight.xy = box.x * vec2(cos(spin), sin(spin));
    oUp.xy = box.y * vec2(-sin(spin), cos(spin));
    float twinkle = 0.55 + 0.45 * sin(uT * (0.5 + aLife.y) + aLife.z * 30.0), edge = smoothstep(0.0, 0.06, p.y) * smoothstep(1.0, 0.94, p.y) * smoothstep(0.0, 0.04, p.x) * smoothstep(1.0, 0.96, p.x);
    oInk = vec4(aLife.z > 0.8 ? vec3(0.1, 0.5, 0.36) : mix(uMid, uPale, 0.25 * aLife.y), 0.6 * env * twinkle * edge);
    return;
  }

  int base = int(aPlace.x), nv = int(aPlace.y), i = int(aType.x), j = int(aType.y);
  j = min(j, nv - 2);
  vec2 f = vec2(aType.x - float(i), aType.y - float(j));
  vec3 a = at(base, nv, i, j), b = at(base, nv, i + 1, j), c = at(base, nv, i, j + 1), d = at(base, nv, i + 1, j + 1);
  vec3 home = mix(mix(a, b, f.x), mix(c, d, f.x), f.y), across = normalize(mix(b - a, d - c, f.y) + 1e-6), up = mix(c - a, d - b, f.x);
  vec3 n = normalize(cross(across, up) + 1e-6);
  up = normalize(cross(n, across));
  vec3 q = see(home), eye = turn(n);
  if (eye.z < 0.0) { n = -n; eye = -eye; }
  float v = aType.y / float(nv - 1), light, loose = 0.0;
  vec3 path = home;

  if (kind > 3.5 && kind < 5.5) { // the butterfly
    if (uFly <= 0.0) return;
    ink = uFly;
    light = 0.35 + 0.75 * lit(home, n, 0.5);
  } else if (kind > 5.5) { // dew
    float away = gone(home, hash(chance));
    ink = smoothstep(0.0, 2.0, age) * (1.0 - smoothstep(-0.6, 0.0, away));
    vec3 h = normalize(uLamp + vec3(0.0, 0.0, 1.0));
    float shine = pow(max(dot(normalize(eye + 0.3 * vec3(hash(chance * 7.0) - 0.5, hash(chance * 9.0) - 0.5, 0.0)), normalize(turn(h))), 0.0), 9.0);
    shine *= 0.5 + 0.5 * sin(uT * (0.7 + chance) + chance * 40.0);
    ink *= aLife.z > 0.5 ? smoothstep(0.2, 0.75, shine) : 0.7 + 0.3 * shine;
    if (ink < 0.01) return;
    oAt = vec4(q + vec3(0.0, 0.0, 0.015), 0.03);
    oInk = vec4(min(vec3(0.84, 0.95, 1.0) * (0.95 + 0.5 * shine), 1.0), ink);
    return;
  } else {
    if (age <= 0.0) return;
    light = lit(home, n, kind < 0.5 ? 0.45 : 0.12);
    if (kind < 0.5) light = petal(light, v);
    // gather: fly in from below, spiralling, mostly dim until nearly there
    float flight = kind < 0.5 ? ${FLIGHT[0]} : kind < 1.5 ? ${FLIGHT[1]} : kind < 2.5 ? ${FLIGHT[2]} : ${FLIGHT[3]}, k = clamp(age / flight, 0.0, 1.0), ease = 1.0 - pow(1.0 - k, 3.0);
    if (k < 1.0) {
      float w = chance * 6.2832 * 5.0, r = 0.12 + 0.42 * hash(chance + 0.3);
      vec3 start = kind < 0.5 ? vec3(r * cos(w), -1.5 + 1.2 * hash(chance + 0.7), r * sin(w)) : home + vec3(0.16 * cos(w), -0.1 - 0.25 * hash(chance + 0.7), 0.16 * sin(w)) * (kind < 1.5 ? 0.8 : 1.6);
      path = start + (home - start) * ease;
      path += (kind < 0.5 ? 0.22 : 0.1) * sin(3.1416 * k) * curl(home * 1.3 + chance * 2.0, uT);
      ink = smoothstep(0.0, 0.3, k) * mix(chance < 0.2 ? 0.75 : 0.04, 1.0, pow(k, 4.0));
      loose = 1.0 - ease;
      light = mix(0.6, light, ease);
    }
    // drift: letters detach; they peel off, rise and dissolve, and later their place is quietly filled again
    float off = uT - aLife.z;
    if (off > 0.0) {
      path += n * (0.25 * off + 0.05 * off * off) + vec3(0.0, 0.16, 0.0) * pow(off, 1.5) + 0.10 * off * curl(home * 1.6 + chance * 3.0, 0.6 * uT);
      ink = 1.0 - smoothstep(1.2, 3.4, off);
      loose = min(off * 0.7, 1.0);
      light = mix(light, 0.6, loose);
      if (off > 7.0) { path = home; loose = 0.0; ink = smoothstep(7.0, 10.0, off); light = lit(home, n, 0.3); }
    }
    // the cursor brushes letters loose, and they settle back
    vec4 seen = lens(q, 0.0);
    vec2 here = seen.xy / seen.w / uSpan;
    vec3 shove = vec3(0.0);
    vec2 along = vec2(0.0);
    float touches = 0.0;
    for (int m = 0; m < uTouched; m++) {
      float since = uBrush[m].z;
      if (since >= ${SETTLE.toFixed(1)} || hash(chance * 13.0 + 0.1) > 0.3) continue;
      float near = smoothstep(0.03, 0.0, distance(here, uBrush[m].xy)), out_ = near * smoothstep(0.0, 0.35, since) * (1.0 - smoothstep(0.9, ${SETTLE.toFixed(1)}, since));
      shove += out_ * (n * (0.06 + 0.24 * chance) + 0.07 * curl(home * 4.0, uT));
      along += out_ * uPush[m] * (0.3 + 1.4 * chance);
      touches += out_;
      loose = max(loose, out_);
    }
    if (touches > 0.0) { // however many touches overlap, it is moved once
      path += shove / max(touches, 1.0);
      q.xy += along / max(touches, 1.0);
    }
    // the wind takes the whole rose
    float away = gone(home, chance);
    if (away > 0.0) {
      float g = away * away;
      path += vec3(0.32 * g, 0.14 * g * (chance - 0.15), 0.12 * g * (hash(chance) - 0.5)) + 0.16 * away * curl(home * 1.2 + chance * 2.0, uT);
      ink *= mix(1.0, 0.45, smoothstep(0.0, 0.7, away)) * (1.0 - smoothstep(1.8, ${WIND.fade}, away));
      loose = max(loose, min(away, 1.0));
    }
    if (ink < 0.004) return;
    q += turn(path - home);
  }

  // stand the letter on its sheet; once loose it tumbles, and turns to face us
  spin = loose * (chance - 0.5) * 9.0 + loose * uT * (chance - 0.5) * 2.0;
  vec3 r = turn(across) * aPlace.w, s = turn(up) * aLife.w;
  r = mix(r, vec3(1.0, 0.0, 0.0), 0.75 * loose);
  s = mix(s, vec3(0.0, 1.0, 0.0), 0.75 * loose);
  oAt = vec4(q, 0.014 + 0.05 * loose);
  oRight = box.x * (cos(spin) * r + sin(spin) * s);
  oUp = box.y * (cos(spin) * s - sin(spin) * r);
  oInk = vec4(paint(kind, clamp(light, 0.0, 1.0), v, chance), ink);
}
void main() {
  place();
  vec3 q = oAt.xyz;
  float d = ${DISTANCE.toFixed(1)} - q.z;
  // its two sides in pixels, y down
  vec2 a = (oRight.xy + q.xy / d * oRight.z) * uUnit / d * vec2(1.0, -1.0), b = (oUp.xy + q.xy / d * oUp.z) * uUnit / d * vec2(-1.0, 1.0);
  bool seen = oInk.a > 0.0 && abs(a.x * b.y - a.y * b.x) > 0.3; // not edge-on
  gl_Position = seen ? lens(q, oAt.w) : vec4(2.0, 2.0, 2.0, 1.0);
  gl_PointSize = max(abs(a.x) + abs(b.x), abs(a.y) + abs(b.y)) + 1.0;
  vTilt = seen ? inverse(mat2(a, b)) * gl_PointSize : mat2(1.0);
  vCell = vec2(mod(aType.w, 16.0), floor(aType.w / 16.0));
  vInk = oInk;
}`;
const PRINT = `#version 300 es
precision highp float;
uniform sampler2D uType; flat in vec2 vCell; flat in vec4 vInk; flat in mat2 vTilt; out vec4 oInk;
void main() {
  vec2 p = vTilt * (gl_PointCoord - 0.5) + 0.5;
  float on = smoothstep(0.12, 0.5, texture(uType, (vCell + p) / vec2(16.0, 6.0), -0.7).r) * vInk.a;
  if (on < 0.004 || p != clamp(p, 0.0, 1.0)) discard;
  oInk = vec4(vInk.rgb * on, on);
}`;

// the petals themselves: dark behind their letters, so nothing shows through from the far side
const SURFACE = `${COMMON}
layout(location = 0) in vec4 aGrid; layout(location = 1) in vec4 aMade;
uniform float uCasting;
out vec3 vColour; out vec4 vShow;
void main() {
  int i = int(aGrid.x), j = int(aGrid.y), nu = int(aGrid.z), nv = int(aGrid.w), base = int(aMade.x);
  float kind = aMade.y;
  vec3 p = at(base, nv, i, j);
  vec3 du = at(base, nv, min(i + 1, nu - 1), j) - at(base, nv, max(i - 1, 0), j), dv = at(base, nv, i, min(j + 1, nv - 1)) - at(base, nv, i, max(j - 1, 0));
  vec3 n = normalize(cross(du, dv) + 1e-6);
  bool fly = kind > 3.5;
  vShow = vec4(fly ? (uFly > 0.5 ? 1.0 : -1.0) : (uT - aMade.z) * (kind < 0.5 ? 0.5 : 1.4), gone(p, 0.35), aGrid.x * 1.7, aGrid.y * 1.9);
  if (uCasting > 0.5) { gl_Position = uCast * vec4(p, 1.0); return; }
  vec3 q = see(p);
  if (turn(n).z < 0.0) n = -n;
  float light = fly ? 0.35 + 0.75 * lit(p, n, 0.5) : lit(p, n, kind < 0.5 ? 0.4 : 0.12);
  float v = aGrid.y / float(nv - 1);
  if (kind < 0.5) light = petal(light, v);
  light = clamp(light, 0.0, 1.0);
  vColour = paint(kind, min(light, 0.55), v, 0.5) * (fly ? 0.5 : kind < 0.5 ? mix(0.06, 0.34, light * light) : 0.14);
  gl_Position = lens(q, 0.0);
}`;
const FILL = `#version 300 es
precision highp float;
in vec3 vColour; in vec4 vShow; out vec4 oInk;
void main() {
  float grain = fract(sin(dot(floor(vShow.zw), vec2(12.9898, 78.233))) * 43758.5453);
  if (vShow.x < grain || vShow.y > grain * 0.8 - 0.4) discard; // it thickens as the letters arrive, and frays in the wind
  oInk = vec4(vColour, 1.0);
}`;

/** ASCII 32 to 126, sixteen across. */
function typeSheet(): HTMLCanvasElement {
  const sheet = document.createElement('canvas');
  sheet.width = 1024;
  sheet.height = 512;
  const c = sheet.getContext('2d')!, w = 64, h = 512 / 6;
  c.fillStyle = '#000';
  c.fillRect(0, 0, 1024, 512);
  c.fillStyle = '#fff';
  c.font = 'bold 72px "DejaVu Sans Mono", Menlo, Consolas, monospace';
  c.textAlign = 'center';
  c.textBaseline = 'alphabetic';
  for (let i = 0; i < 95; i++) c.fillText(String.fromCharCode(32 + i), (i % 16 + 0.5) * w, (Math.floor(i / 16) + 0.76) * h, w);
  return sheet;
}

export function mountRose(host: HTMLElement, opts: { still: boolean; say?(line: string): void }): { destroy(): void } {
  const root = document.createElement('div');
  root.className = 'rose';
  const canvas = document.createElement('canvas'), glow = document.createElement('canvas');
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'ASCII Rose: letters of a poem fly together into a stem, leaves and a bud, which opens into a rose, sheds a few letters into the dark, and is blown away before the next one grows');
  glow.className = 'rose-glow';
  glow.setAttribute('aria-hidden', 'true');
  root.append(canvas, glow);
  host.append(root);
  const bloom = glow.getContext('2d')!;
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: true });
  let frame = 0, last = -Infinity, destroyed = false, cleanup = () => {};
  let render: ((t: number, rose: number) => void) | undefined, scale = 1, drawable = false;
  const events = new AbortController();
  const epoch = performance.now(), now = () => (opts.still ? STILL_T : (performance.now() - epoch) / 1000);
  const brushes = Array.from({ length: BRUSHES }, () => ({ x: 0, y: 0, at: -99, dx: 0, dy: 0 }));
  const held = { yaw: 0, pitch: 0, dragging: false, free: -99 };

  function start(gl: WebGL2RenderingContext) {
    const letters = buildProgram(gl, PRINT, LETTER, []), surface = buildProgram(gl, FILL, SURFACE, []);
    const names = new Map<WebGLProgram, Map<string, WebGLUniformLocation | null>>();
    const uniform = (program: WebGLProgram, name: string) => {
      const known = names.get(program) ?? names.set(program, new Map()).get(program)!;
      if (!known.has(name)) known.set(name, gl.getUniformLocation(program, name));
      return known.get(name)!;
    };
    const texture = (unit: number, filter: number) => {
      const made = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, made);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return made;
    };
    const type = texture(0, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, typeSheet());
    gl.generateMipmap(gl.TEXTURE_2D);
    const places = texture(1, gl.NEAREST);
    const SHADOW = 1024, shade = texture(2, gl.LINEAR);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SHADOW, SHADOW);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    const casting = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, casting);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shade, 0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    const lettersIn = gl.createVertexArray(), surfaceIn = gl.createVertexArray(), letterData = gl.createBuffer(), gridData = gl.createBuffer(), index = gl.createBuffer();
    gl.bindVertexArray(lettersIn);
    gl.bindBuffer(gl.ARRAY_BUFFER, letterData);
    for (const i of [0, 1, 2]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, FLOATS * 4, i * 16); }
    gl.bindVertexArray(surfaceIn);
    gl.bindBuffer(gl.ARRAY_BUFFER, gridData);
    for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, index);

    let grown = -1, rose: Rose = ROSES[0], sheets: Sheet[] = [], set: Letters, points = new Float32Array(), triangles = 0;
    /** Lays out the next rose, while the window is dark. */
    function plant(n: number) {
      grown = n;
      rose = ROSES[n % ROSES.length];
      sheets = sheetsOf(rose.shape);
      set = typeset(rose, sheets);
      points = new Float32Array(WIDTH * Math.ceil(pointsIn(sheets) / WIDTH) * 4);
      gl.bindBuffer(gl.ARRAY_BUFFER, letterData);
      gl.bufferData(gl.ARRAY_BUFFER, set.data, gl.STATIC_DRAW);
      const grid = new Float32Array(pointsIn(sheets) * 8), corners: number[] = [];
      for (const s of sheets) {
        for (let a = 0; a < s.nu; a++) for (let b = 0; b < s.nv; b++) {
          const p = s.at + a * s.nv + b;
          grid.set([a, b, s.nu, s.nv, s.at, s.kind, birth(s, a / (s.nu - 1), b / (s.nv - 1)) + FLIGHT[s.kind] * 0.85, 0], p * 8);
          if (a < s.nu - 1 && b < s.nv - 1) corners.push(p, p + 1, p + s.nv, p + 1, p + s.nv, p + s.nv + 1);
        }
      }
      triangles = corners.length;
      gl.bindBuffer(gl.ARRAY_BUFFER, gridData);
      gl.bufferData(gl.ARRAY_BUFFER, grid, gl.STATIC_DRAW);
      gl.bindVertexArray(surfaceIn);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(corners), gl.STATIC_DRAW);
      opts.say?.(`Written in “${rose.title}” by ${rose.by}.`);
    }

    render = (t, n) => {
      if (n !== grown) plant(n);
      pose(points, sheets, rose.shape, t);
      const visitor = perch(points, sheets, rose.shape, t);
      if (visitor) butterfly(points, sheets, visitor);
      const w = canvas.width, h = canvas.height, eye = camera(t), yaw = eye.yaw + held.yaw, pitch = eye.pitch + held.pitch;
      // the key light hangs high to the viewer's left, and turns with the camera so the rose is always modelled by it
      const lamp = [-0.42, 0.72, 0.55], c = Math.cos(yaw), s = Math.sin(yaw), l = [lamp[0] * c + lamp[2] * s, lamp[1], -lamp[0] * s + lamp[2] * c];
      const rl = Math.hypot(l[0], l[2]), right = [l[2] / rl, 0, -l[0] / rl], up = [l[1] * right[2], l[2] * right[0] - l[0] * right[2], -l[1] * right[0]], R = 0.5, D = 0.3;
      const cast = new Float32Array([right[0] * R, up[0] * R, -l[0] * D, 0, right[1] * R, up[1] * R, -l[1] * D, 0, right[2] * R, up[2] * R, -l[2] * D, 0, 0, 0.25, 0, 1]);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, places);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, WIDTH, points.length / 4 / WIDTH, 0, gl.RGBA, gl.FLOAT, points);
      for (const program of [surface, letters]) {
        gl.useProgram(program);
        gl.uniform1i(uniform(program, 'uPoints'), 1);
        gl.uniform1f(uniform(program, 'uT'), t);
        gl.uniform1f(uniform(program, 'uFly'), visitor ? smooth(VISIT.comes, VISIT.comes + 0.8, t) * (1 - smooth(VISIT.gone - 0.8, VISIT.gone, t)) : 0);
        gl.uniform2f(uniform(program, 'uSpan'), FOCAL * 360 * scale * 2 / w, FOCAL * 360 * scale * 2 / h);
        gl.uniform3f(uniform(program, 'uView'), yaw, pitch, eye.look);
        gl.uniform3f(uniform(program, 'uLamp'), l[0], l[1], l[2]);
        gl.uniformMatrix4fv(uniform(program, 'uCast'), false, cast);
        for (const [name, rgb] of [['uDeep', rose.deep], ['uMid', rose.mid], ['uPale', rose.pale], ['uEdge', rose.edge ?? rose.mid]] as const) gl.uniform3f(uniform(program, name), ...rgb);
        gl.uniform1f(uniform(program, 'uTwo'), rose.edge ? 1 : 0);
      }
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.bindVertexArray(surfaceIn);
      gl.useProgram(surface);
      // shadows first, seen from the lamp
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, null);
      gl.uniform1i(uniform(surface, 'uShade'), 3);
      gl.uniform1f(uniform(surface, 'uCasting'), 1);
      gl.bindFramebuffer(gl.FRAMEBUFFER, casting);
      gl.viewport(0, 0, SHADOW, SHADOW);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.drawElements(gl.TRIANGLES, triangles, gl.UNSIGNED_INT, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.bindTexture(gl.TEXTURE_2D, shade);
      gl.uniform1i(uniform(surface, 'uShade'), 2);
      gl.uniform1f(uniform(surface, 'uCasting'), 0);
      gl.viewport(0, 0, w, h);
      gl.clearColor(0.004, 0.002, 0.006, 1);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.drawElements(gl.TRIANGLES, triangles, gl.UNSIGNED_INT, 0);
      // then every letter
      gl.useProgram(letters);
      gl.uniform1i(uniform(letters, 'uShade'), 2);
      gl.uniform1i(uniform(letters, 'uType'), 0);
      gl.uniform1f(uniform(letters, 'uUnit'), FOCAL * 360 * scale);
      const field = DISTANCE / (FOCAL * 360 * scale) / 2;
      gl.uniform4f(uniform(letters, 'uField'), -w * field, -h * field, w * field, h * field);
      const clock = now();
      gl.uniform1i(uniform(letters, 'uTouched'), brushes.filter(b => clock - b.at < SETTLE).length); // newest first
      gl.uniform4fv(uniform(letters, 'uBrush'), brushes.flatMap(b => [b.x, b.y, Math.min(clock - b.at, 99), 0]));
      gl.uniform2fv(uniform(letters, 'uPush'), brushes.flatMap(b => [b.dx, b.dy]));
      const many = set.count + Math.min(set.dust, Math.round(w * h / (ACROSS * TALL * scale * scale) * 110)); // a wider window has more letters adrift
      gl.bindVertexArray(lettersIn);
      gl.depthMask(false);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArrays(gl.POINTS, 0, many);
    };
    cleanup = () => { for (const made of [type, places, shade]) gl.deleteTexture(made); };
  }

  function resize() {
    if (!render) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2), rect = root.getBoundingClientRect();
    drawable = rect.width >= 40 && rect.height >= 40;
    if (!drawable) return;
    const w = canvas.width = Math.max(1, Math.round(rect.width * dpr)), h = canvas.height = Math.max(1, Math.round(rect.height * dpr));
    glow.width = Math.ceil(w / 4);
    glow.height = Math.ceil(h / 4);
    scale = Math.min(w / ACROSS, h / TALL);
  }
  function draw(at: number) {
    if (!render || !drawable) return;
    render(at % PERIOD, Math.floor(at / PERIOD));
    bloom.clearRect(0, 0, glow.width, glow.height);
    bloom.drawImage(canvas, 0, 0, glow.width, glow.height);
  }
  function tick(ms: number) {
    if (destroyed) return;
    if (ms - last >= 33) { // the reel runs at 30 fps
      const dt = Math.min(0.1, (ms - last) / 1000), at = now();
      if (!held.dragging && at - held.free > 1.2) { const ease = Math.exp(-dt * 0.9); held.yaw *= ease; held.pitch *= ease; }
      draw(at);
      last = ms;
    }
    frame = requestAnimationFrame(tick);
  }

  let from: { x: number; y: number; id: number } | undefined, touched: { x: number; y: number } | undefined;
  const down = (event: PointerEvent) => {
    if (event.button || from || !drawable) return;
    canvas.setPointerCapture(event.pointerId);
    from = { x: event.clientX, y: event.clientY, id: event.pointerId };
    held.dragging = true;
  };
  const move = (event: PointerEvent) => {
    if (!drawable) return;
    if (from) {
      if (event.pointerId !== from.id) return;
      held.yaw = Math.max(-Math.PI, Math.min(Math.PI, held.yaw - (event.clientX - from.x) * 0.008));
      held.pitch = Math.max(-0.7, Math.min(0.8, held.pitch + (event.clientY - from.y) * 0.005));
      from.x = event.clientX;
      from.y = event.clientY;
      return;
    }
    if (event.pointerType === 'touch') return;
    const rect = canvas.getBoundingClientRect(), step = touched ? Math.hypot(event.clientX - touched.x, event.clientY - touched.y) : 0;
    if (touched && step < 14) return;
    // in the lens's own units, so the brush is the same size on the rose in any window
    const unit = 2 * FOCAL * 360 * scale * rect.width / canvas.width / 2, k = touched ? Math.min(1, 40 / step) * 0.0022 : 0;
    brushes.unshift({ ...brushes.pop()!, x: (event.clientX - rect.left - rect.width / 2) / unit, y: -(event.clientY - rect.top - rect.height / 2) / unit, at: now(), dx: touched ? (event.clientX - touched.x) * k : 0, dy: touched ? -(event.clientY - touched.y) * k : 0 });
    touched = { x: event.clientX, y: event.clientY };
  };
  const lift = (event: PointerEvent) => {
    if (event.pointerId !== from?.id) return;
    from = undefined;
    held.dragging = false;
    held.free = now();
  };
  const leave = (event: PointerEvent) => {
    if (!from || event.pointerId === from.id) touched = undefined;
  };

  try {
    if (!gl) throw new Error('WebGL 2 is unavailable');
    start(gl);
    if (!opts.still) {
      canvas.classList.add('rose-open');
      const options = { signal: events.signal };
      canvas.addEventListener('pointerdown', down, options);
      canvas.addEventListener('pointermove', move, options);
      for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) canvas.addEventListener(end, lift, options);
      canvas.addEventListener('pointerleave', leave, options);
    }
  } catch {
    render = undefined;
    canvas.remove();
    glow.remove();
    const error = document.createElement('p');
    error.className = 'currents-error';
    error.setAttribute('role', 'status');
    error.textContent = 'Rose needs WebGL 2. Enable hardware acceleration and reopen this piece.';
    root.append(error);
  }
  const observer = new ResizeObserver(() => { resize(); draw(now()); });
  observer.observe(root);
  resize();
  draw(now());
  if (render && !opts.still) frame = requestAnimationFrame(tick);

  return {
    destroy() {
      if (destroyed) return;
      destroyed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      events.abort();
      cleanup();
      gl?.getExtension('WEBGL_lose_context')?.loseContext(); // frees the rest with it
      canvas.width = canvas.height = glow.width = glow.height = 0;
      root.remove();
    },
  };
}
