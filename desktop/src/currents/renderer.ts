// The field and colour maths follow the Python shown on screen in @ascii.in.motion's Currents reel
// (scout/reel/code_transcription.md). The video clips the right-hand end of many lines and never
// shows the constants or the ball shading, so those are fitted to its frames (K, VX, VY, BALL, R)
// or written here (line endings marked "fill", the ball, the character picking).

const CELL_W = 6; // art pixels; the reel's characters sit on a 6×12 grid at 1080 wide
const CELL_H = 12;
const ART_W = 1080;
const LOOP = 19.2; // 40 beats at 125 bpm; every moving term repeats over it
const BEAT = 0.48;
const RAMP = '.:-=+*#%@';
const TILES = RAMP.length + 4;

const VERTEX = 'attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }';

// Pass 1 works out one character and colour per cell, into a texture one texel per cell.
const CELLS = `
precision highp float;
uniform vec2 uCells;
uniform vec3 uView;      // art-space left, top, visible width
uniform float uTime, uBeat, uDown;

const float TAU = 6.28318530718;
const float K = 62.0, VX = -665.0, VY = -950.0, ART_H = 1240.0, R = 96.0, BALL_R = 84.0, SPEED = 5100.0 / ${LOOP.toFixed(1)};
const vec2 BALL = vec2(737.0, 768.0);
const vec2 CELL = vec2(${CELL_W}.0, ${CELL_H}.0);
const vec3 PURPLE = vec3(0.44, 0.32, 0.86), LILAC = vec3(0.80, 0.66, 0.86);
const vec3 RED = vec3(0.92, 0.12, 0.18), ORANGE = vec3(0.88, 0.30, 0.06), YELLOW = vec3(0.85, 0.60, 0.20);

float sm(float x) { x = clamp(x, 0.0, 1.0); return x * x * (3.0 - 2.0 * x); }
float sq(float x) { return x * x; }
float hash(vec2 c) { return fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5453); }

float wiggle(float n, float flow) {
  float h1 = fract(sin(n * 12.9898) * 43758.5453);
  float h2 = fract(sin(n * 78.233) * 12543.371);
  float pick = floor(h2 * 6.0);
  float lam = pick < 1.0 ? 68.0 : pick < 2.0 ? 75.0 : pick < 3.0 ? 85.0 : pick < 4.0 ? 100.0 : pick < 5.0 ? 102.0 : 150.0;
  return sin(TAU * flow / lam + TAU * h1) + 0.45 * sin(TAU * flow / (lam * 0.5) + TAU * h2); // fill: second term
}

// def field(t): which line each spot is on (w); aux = behind, sheen, along, v.
float field(vec2 p, out vec4 aux) {
  float t = uTime;
  float den = p.y - VY;
  float w = (p.x - VX) / den + 0.035 * sq((p.y - 300.0) / ART_H);
  float wb = (BALL.x - VX) / (BALL.y - VY) + 0.035 * sq((BALL.y - 300.0) / ART_H);
  wb = (floor(wb * K) + 0.5) / K;
  vec2 d = p - BALL;
  vec2 ahead = normalize(BALL - vec2(VX, VY));
  float along = dot(d, ahead);                      // + is behind the ball
  float across = d.x * ahead.y - d.y * ahead.x;
  float r = length(vec2(along, across));
  float kick = 1.0 + 0.25 * exp(-uBeat * 3.0) * (uDown > 0.5 ? 1.5 : 1.0);
  // flow round a cylinder: a line that would have gone through the ball is moved out past it
  float reach = max(along < 0.0 ? r : length(vec2(across, along * 1.9)), R);
  float clear = across * (1.0 - sq(R / reach));
  float push = kick * 1.28 * (clear - across);
  float flow = along - SPEED * t;
  float chan = 0.55 + 0.35 * sm(along / 500.0);
  float v = sm((along + 30.0) / 80.0) * sm((along * 0.45 + R * 0.7 - abs(across)) / 90.0); // fill: /90
  float lane = (w - wb) * K - 0.5;
  float i = floor(lane);
  float marble = mix(wiggle(i, flow), wiggle(i + 1.0, flow), sm(lane - i));
  push += kick * 13.0 * v * marble * exp(-max(along - 250.0, 0.0) / 800.0);
  float snake = 26.0 * sin(TAU * flow / 510.0) * sm(along / 150.0);
  w += push / den;
  float behind = sm(along / 30.0) * sm((chan - abs((w - wb) * K - snake / den * K)) / 0.06); // fill: from snake on
  float ph = fract(sin(floor((w - wb) * K) * 45.164) * 24634.6345);
  float sheen = 1.0 + 0.22 * sin(TAU * flow / 85.0 + TAU * ph) * sm(along / 100.0); // fill: sm(along/100)
  w += 0.0012 * sin(1000.0 / den * 40.0 + p.x / 300.0 - 2.0 * TAU * t / ${LOOP.toFixed(1)});
  aux = vec4(behind, sheen, along, v);
  return (w - wb) * K; // in lanes from the red line, so the fract() below keeps its precision
}

void main() {
  vec2 cell = uView.xy / CELL + vec2(floor(gl_FragCoord.x), uCells.y - 1.0 - floor(gl_FragCoord.y));
  vec2 c = (cell + 0.5) * CELL;

  float pulse = 0.75 + 0.55 * exp(-uBeat * 5.0) * (uDown > 0.5 ? 1.6 : 1.0);
  float glyph = -1.0;
  vec3 col = vec3(0.0);

  if (distance(c, BALL) < BALL_R) {
    // The ball: dark metal lit from up on the left, two soft highlights, and a Fresnel rim that
    // mirrors the field, red where the red line runs into it. Not shown in the reel's code.
    vec2 n = (c - BALL) / BALL_R;
    float nz = sqrt(max(0.0, 1.0 - dot(n, n)));
    float diff = max(dot(vec3(n, nz), normalize(vec3(-0.46, -0.50, 0.73))), 0.0);
    float key = sq(sq(diff)) * diff;
    vec2 low = n - vec2(-0.30, 0.55);
    float fill = 0.22 * exp(-dot(low, low) / 0.10);
    float fresnel = sq(1.0 - nz) * (1.0 - nz);
    vec3 mirror = mix(PURPLE, RED * (0.6 + 0.6 * pulse), sm((-n.x - 0.15) / 0.5) * sm((0.55 - n.y) / 0.6));
    col = vec3(0.34, 0.32, 0.38) * (0.30 + 0.70 * diff) + vec3(1.0, 0.98, 1.0) * key * 1.25 + vec3(0.80, 0.76, 0.90) * fill + mirror * fresnel * 1.1;
    float lum = max(col.r, max(col.g, col.b));
    glyph = floor(clamp(lum, 0.0, 0.999) * 10.0) - 1.0;
    col *= max(lum, 0.55) / max(lum, 0.001);        // dim cells keep a readable grey; the character carries the shade
  } else {
    vec4 aux, unused;
    float w = field(c, aux);
    // the line's gradient, measured across the whole cell so neighbouring cells agree on a stroke
    float gx = (field(c + vec2(0.5 * CELL.x, 0.0), unused) - field(c - vec2(0.5 * CELL.x, 0.0), unused)) / CELL.x;
    float gy = (field(c + vec2(0.0, 0.5 * CELL.y), unused) - field(c - vec2(0.0, 0.5 * CELL.y), unused)) / CELL.y;
    float behind = aux.x, sheen = aux.y, along = aux.z;

    // def frame_colour(t)
    float f = fract(w + 0.5);                        // the red line is the middle of its lane
    float near = sm((c.y - 200.0) / 500.0);
    float light = sm((1250.0 - c.x - 0.45 * c.y) / 800.0);
    float domeX = uView.z > ${ART_W}.0 ? (c.x - uView.x) * ${ART_W}.0 / uView.z : c.x; // the hill spans a wide screen
    float dome = sm((c.y - 250.0 - 0.00045 * sq(domeX - 250.0) + 120.0) / 160.0);
    col = PURPLE + (LILAC - PURPLE) * (light * near);
    col += (vec3(1.0, 0.85, 1.0) - col) * (0.35 * light * light * light * near);
    float q = clamp((f - 0.5) / 0.30, -1.0, 1.0);
    float ridge = sqrt(1.0 - q * q);
    float gloss = exp(-sq((q + 0.35) / 0.18));
    col = col * (0.30 + 0.85 * ridge) + vec3(1.0, 0.92, 1.0) * (0.45 * gloss * light); // fill: *light
    col *= sheen;
    float above = step(c.y, BALL.y);
    float mine = sm((0.40 - abs(w)) / 0.08) * above;
    col = col * (1.0 - mine) + RED * (mine * pulse * 1.3);
    float torn = behind;
    vec3 hot = RED + (ORANGE - RED) * sm((along - 60.0) / 200.0);
    hot += (YELLOW - hot) * sm((along - 300.0) / 300.0);
    col = col * (1.0 - torn) + hot * (torn * (1.2 + 0.3 * (pulse - 0.75) / 0.55)); // fill: /0.55
    col *= dome;

    // A character for the line through this cell, picked from the line's own gradient.
    bool flat_ = abs(gy) > 2.6 * abs(gx);
    float h = max(0.5 * (flat_ ? abs(gy) * CELL.y : abs(gx) * CELL.x), 0.001);
    float a = abs(f - 0.5);
    float ink = clamp(min(a + h, 0.265) - max(a - h, -0.265), 0.0, 2.0 * h) / (2.0 * h);
    ink = max(ink, max(mine, torn));
    if (dome > 0.3 + 0.35 * hash(cell)) {             // the far edge of the field breaks up
      // the reel draws a line as an upright stroke once its slope drops under about 0.385
      if (ink >= 0.5 - 0.3 * aux.w) glyph = flat_ ? ${RAMP.length}.0 : abs(gy) < 0.385 * abs(gx) ? ${RAMP.length + 1}.0 : gx * gy < 0.0 ? ${RAMP.length + 2}.0 : ${RAMP.length + 3}.0;
      else if (ink >= 0.12) glyph = 0.0;
    }
  }

  gl_FragColor = vec4(min(col, 1.0), (glyph + 1.0) / 15.0);
}`;

// Pass 2 draws each cell's character from the atlas, and lets the page show through cell by cell.
const SCREEN = `
precision highp float;
uniform vec2 uRes, uCells, uCellPx;
uniform float uDissolve;
uniform sampler2D uAtlas, uData;

void main() {
  vec2 px = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec2 cell = floor(px / uCellPx);
  float grain = fract(sin(dot(floor(cell / vec2(2.0, 1.0)), vec2(127.1, 311.7))) * 43758.5453);
  if (uDissolve >= 0.12 + 0.62 * (0.35 * px.x / uRes.x + 0.65 * px.y / uRes.y) + 0.26 * grain) { gl_FragColor = vec4(0.0); return; }
  vec4 data = texture2D(uData, vec2((cell.x + 0.5) / uCells.x, 1.0 - (cell.y + 0.5) / uCells.y));
  float glyph = floor(data.a * 15.0 + 0.5) - 1.0;
  float on = glyph < 0.0 ? 0.0 : texture2D(uAtlas, vec2((glyph + fract(px.x / uCellPx.x)) / ${TILES}.0, fract(px.y / uCellPx.y))).r;
  gl_FragColor = vec4(data.rgb * on, 1.0);
}`;

export interface SplashRenderer {
  draw(time: number, beatTime?: number, dissolve?: number): void;
  resize(): void;
  destroy(): void;
  readonly lastTime: number;
}

/** A program that runs `fragment` over the whole canvas; its one attribute, p, sits at location 0. */
export function buildProgram(gl: WebGLRenderingContext, fragment: string, vertex = VERTEX, attributes = ['p']): WebGLProgram {
  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader) ?? 'Shader failed');
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  attributes.forEach((name, i) => gl.bindAttribLocation(program, i, name));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'Program failed');
  return program;
}

/** Draws the field into `canvas` (WebGL) and a soft bloom of it into `glow`. Throws when WebGL is unavailable. */
export function createRenderer(canvas: HTMLCanvasElement, glow: HTMLCanvasElement): SplashRenderer {
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
  const bloom = glow.getContext('2d');
  const atlas = document.createElement('canvas');
  const ink = atlas.getContext('2d');
  if (!gl || !bloom || !ink) throw new Error('WebGL is unavailable');

  const cells = buildProgram(gl, CELLS);
  const screen = buildProgram(gl, SCREEN);
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const textures: (WebGLTexture | null)[] = [];
  for (const unit of [gl.TEXTURE0, gl.TEXTURE1]) { // 0: the character atlas, 1: the per-cell data
    gl.activeTexture(unit);
    const texture = gl.createTexture();
    textures.push(texture);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    for (const name of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, name, gl.NEAREST);
    for (const name of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, name, gl.CLAMP_TO_EDGE);
  }
  const data = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, data);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, gl.getParameter(gl.TEXTURE_BINDING_2D), 0);
  gl.useProgram(screen);
  gl.uniform1i(gl.getUniformLocation(screen, 'uData'), 1);
  let columns = 0;
  let rows = 0;
  let lastTime = 0;
  let drawable = false;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    drawable = rect.width >= 40 && rect.height >= 40;
    if (!drawable) return;
    const width = canvas.width = Math.max(1, Math.ceil(rect.width * dpr));
    const height = canvas.height = Math.max(1, Math.ceil(rect.height * dpr));
    glow.width = Math.ceil(width / 4);
    glow.height = Math.ceil(height / 4);
    // The reel is 1080 art pixels wide; a wide screen fits its height and sees more field either side.
    // Cells are a whole number of device pixels so every character is drawn crisp.
    const cw = Math.max(3, Math.round(CELL_W * Math.min(width / ART_W, height / 1100)));
    const ch = cw * 2;
    columns = Math.ceil(width / cw);
    rows = Math.ceil(height / ch);
    const visibleW = width * CELL_W / cw;
    const visibleH = height * CELL_W / cw;
    const left = Math.round((ART_W - visibleW) * (visibleW > ART_W ? 0.62 : 0.5) / CELL_W) * CELL_W;
    const top = Math.round(Math.min(110, 765 - 0.4 * visibleH) / CELL_H) * CELL_H; // the ball sits 40% down a tall screen, as in the reel
    gl!.useProgram(cells);
    gl!.uniform2f(gl!.getUniformLocation(cells, 'uCells'), columns, rows);
    gl!.uniform3f(gl!.getUniformLocation(cells, 'uView'), left, top, visibleW);
    gl!.useProgram(screen);
    gl!.uniform2f(gl!.getUniformLocation(screen, 'uRes'), width, height);
    gl!.uniform2f(gl!.getUniformLocation(screen, 'uCells'), columns, rows);
    gl!.uniform2f(gl!.getUniformLocation(screen, 'uCellPx'), cw, ch);
    gl!.activeTexture(gl!.TEXTURE1);
    gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, columns, rows, 0, gl!.RGBA, gl!.UNSIGNED_BYTE, null);

    atlas.width = cw * TILES;
    atlas.height = ch;
    ink!.fillStyle = ink!.strokeStyle = '#fff';
    ink!.font = `${ch * 0.74}px ${getComputedStyle(canvas).fontFamily}`;
    ink!.textAlign = 'center';
    ink!.textBaseline = 'middle';
    for (let tile = 0; tile < RAMP.length; tile++) ink!.fillText(RAMP[tile], (tile + 0.5) * cw, ch * 0.5, cw);
    // - | \ / run edge to edge of their cell, so a line stays one unbroken stroke from cell to cell.
    ink!.lineWidth = Math.max(1, cw * 0.3);
    ink!.lineCap = 'square';
    const strokes = [[0, 0.5, 1, 0.5], [0.5, 0, 0.5, 1], [0, 0, 1, 1], [1, 0, 0, 1]];
    for (let mark = 0; mark < strokes.length; mark++) {
      const [x1, y1, x2, y2] = strokes[mark];
      const x = (RAMP.length + mark) * cw;
      ink!.save();
      ink!.beginPath();
      ink!.rect(x, 0, cw, ch);
      ink!.clip();
      ink!.beginPath();
      ink!.moveTo(x + x1 * cw, y1 * ch);
      ink!.lineTo(x + x2 * cw, y2 * ch);
      ink!.stroke();
      ink!.restore();
    }
    gl!.activeTexture(gl!.TEXTURE0);
    gl!.texImage2D(gl!.TEXTURE_2D, 0, gl!.RGBA, gl!.RGBA, gl!.UNSIGNED_BYTE, atlas);
  }

  function draw(time: number, beatTime = time, dissolve = 0) {
    if (!drawable) return;
    lastTime = time;
    const beats = beatTime / BEAT;
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, data);
    gl!.viewport(0, 0, columns, rows);
    gl!.useProgram(cells);
    gl!.uniform1f(gl!.getUniformLocation(cells, 'uTime'), ((time % LOOP) + LOOP) % LOOP);
    gl!.uniform1f(gl!.getUniformLocation(cells, 'uBeat'), beats - Math.floor(beats));
    gl!.uniform1f(gl!.getUniformLocation(cells, 'uDown'), ((Math.floor(beats) % 4) + 4) % 4 === 0 ? 1 : 0);
    gl!.drawArrays(gl!.TRIANGLES, 0, 3);
    gl!.bindFramebuffer(gl!.FRAMEBUFFER, null);
    gl!.viewport(0, 0, canvas.width, canvas.height);
    gl!.useProgram(screen);
    gl!.uniform1f(gl!.getUniformLocation(screen, 'uDissolve'), dissolve);
    gl!.drawArrays(gl!.TRIANGLES, 0, 3);
    bloom!.clearRect(0, 0, glow.width, glow.height);
    bloom!.drawImage(canvas, 0, 0, glow.width, glow.height);
  }

  function destroy() {
    gl!.deleteBuffer(buffer);
    textures.forEach(texture => gl!.deleteTexture(texture));
    gl!.deleteFramebuffer(data);
    gl!.deleteProgram(cells);
    gl!.deleteProgram(screen);
    gl!.getExtension('WEBGL_lose_context')?.loseContext();
    canvas.width = canvas.height = glow.width = glow.height = atlas.width = atlas.height = 0;
  }

  resize();
  return { draw, resize, destroy, get lastTime() { return lastTime; } };
}
