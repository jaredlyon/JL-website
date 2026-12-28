import { createRenderer, type SplashRenderer } from './renderer';
import '../apps/media.css';

export function mountCurrents(host: HTMLElement, opts: { sound: 'off' | 'button'; still: boolean }): { destroy(): void } {
  const root = document.createElement('div');
  root.className = 'currents';
  const canvas = document.createElement('canvas');
  const glow = document.createElement('canvas');
  canvas.className = 'currents-canvas';
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Currents: a field of purple ASCII lines flowing around a silver sphere');
  glow.className = 'currents-glow';
  glow.setAttribute('aria-hidden', 'true');
  root.append(canvas, glow);
  host.append(root);

  let renderer: SplashRenderer | undefined;
  let audio: HTMLAudioElement | undefined;
  let frame = 0;
  let destroyed = false;
  let wanted = false;
  let request = 0;
  let baseTime = opts.still ? 4.75 : 0;
  let epoch = performance.now();
  let lastDraw = -Infinity;
  const events = new AbortController();
  const sound = document.createElement('button');
  sound.type = 'button';
  sound.className = 'currents-sound';
  sound.textContent = 'Sound: Off';
  sound.setAttribute('aria-pressed', 'false');

  function soundOff() {
    if (audio && !audio.paused) baseTime = audio.currentTime;
    epoch = performance.now();
    wanted = false;
    request++;
    audio?.pause();
    sound.textContent = 'Sound: Off';
    sound.setAttribute('aria-pressed', 'false');
    sound.removeAttribute('aria-busy');
  }

  if (opts.sound === 'button') {
    root.append(sound);
    sound.addEventListener('click', async () => {
      if (wanted) { soundOff(); return; }
      wanted = true;
      const currentRequest = ++request;
      sound.setAttribute('aria-busy', 'true');
      sound.title = '';
      if (!audio) {
        audio = new Audio('/currents/let-it-happen.m4a');
        audio.loop = true;
        audio.volume = 0.65;
        audio.addEventListener('error', () => {
          soundOff();
          sound.title = 'Audio could not load. Click to retry.';
        }, { signal: events.signal });
      } else if (audio.error) audio.load();
      try {
        await audio.play();
        if (destroyed || currentRequest !== request) return;
        sound.textContent = 'Sound: On';
        sound.setAttribute('aria-pressed', 'true');
        sound.removeAttribute('aria-busy');
      } catch {
        if (!destroyed && currentRequest === request) {
          soundOff();
          sound.title = 'Playback could not start. Click to retry.';
        }
      }
    }, { signal: events.signal });
  }

  function draw(now: number) {
    const playingAudio = audio && !audio.paused ? audio : undefined;
    const time = opts.still ? 4.75 : playingAudio ? playingAudio.currentTime : baseTime + (now - epoch) / 1000;
    // The original controller's measured opening kick is 0.23 seconds into the recording.
    renderer?.draw(time, playingAudio && !opts.still ? playingAudio.currentTime - 0.23 : time);
  }

  function tick(now: number) {
    if (destroyed) return;
    if (now - lastDraw >= 30) {
      draw(now);
      lastDraw = now;
    }
    frame = requestAnimationFrame(tick);
  }

  try {
    renderer = createRenderer(canvas, glow);
    draw(epoch);
  } catch {
    canvas.getContext('webgl')?.getExtension('WEBGL_lose_context')?.loseContext();
    canvas.remove();
    glow.remove();
    const error = document.createElement('p');
    error.className = 'currents-error';
    error.setAttribute('role', 'status');
    error.textContent = 'Currents needs WebGL. Enable hardware acceleration and reopen this piece.';
    root.prepend(error);
  }
  const observer = new ResizeObserver(() => {
    renderer?.resize();
    draw(performance.now());
  });
  observer.observe(host);
  void document.fonts.ready.then(() => {
    if (destroyed) return;
    renderer?.resize();
    draw(performance.now());
  });
  if (renderer && !opts.still) frame = requestAnimationFrame(tick);

  return {
    destroy() {
      if (destroyed) return;
      destroyed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      soundOff();
      events.abort();
      if (audio) {
        audio.removeAttribute('src');
        audio.load();
        audio = undefined;
      }
      renderer?.destroy();
      renderer = undefined;
      root.remove();
    },
  };
}
