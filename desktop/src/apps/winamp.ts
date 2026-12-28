import { PLAYLIST_URL, TRACKS } from '../data/playlist';
import { createSpotifyPlayer, type PlaybackUpdate } from '../spotify';
import type { AppFactory } from '../types';
import { nextTrack } from './winamp-order';
import './winamp.css';

const SETTINGS_KEY = 'waffle.winamp';
const IDLE: PlaybackUpdate = { position: 0, duration: 0, paused: true, buffering: false };

function readSettings() {
  try {
    const settings = JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? 'null');
    return { shuffle: settings?.shuffle === true, repeat: settings?.repeat === true };
  } catch {
    return { shuffle: false, repeat: false };
  }
}

function formatTime(seconds: number) {
  const value = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  return `${Math.floor(value / 60).toString().padStart(2, '0')}:${(value % 60).toString().padStart(2, '0')}`;
}

export const winampApp: AppFactory = key => {
  if (key !== 'winamp') return null;
  let cleanup = () => {};
  return {
    key, route: '/winamp', title: 'Winamp', icon: 'winamp', width: 380, height: 560, resizable: false,
    render(host) {
      const root = document.createElement('div');
      root.className = `winamp-app${host.reducedMotion ? ' winamp-still' : ''}`;
      root.innerHTML = `<div class="winamp-panel">
        <div class="winamp-lcd">
          <span class="winamp-play-state" role="img" aria-label="Stopped"></span><span class="winamp-time">00:00</span>
          <div class="winamp-visual" title="Decoration: Spotify does not share the sound with this page.">
            <span>VISUAL</span><pre aria-hidden="true"></pre>
          </div>
          <span class="winamp-format">STEREO<br>SPOTIFY</span>
        </div>
        <div class="winamp-marquee"><span></span></div>
        <label class="winamp-seek-label">Seek <input class="winamp-seek" type="range" min="0" max="100" value="0" aria-label="Seek position"></label>
        <div class="winamp-controls">
          <button type="button" data-action="previous" aria-label="Previous track"><svg class="transport" viewBox="0 0 16 14" aria-hidden="true"><path d="M0 1h3v12H0z M13 1 4 7l9 6z"/></svg></button>
          <button type="button" data-action="play" aria-label="Play"><svg class="transport" viewBox="0 0 16 14" aria-hidden="true"><path d="M3 1l9 6-9 6z"/></svg></button>
          <button type="button" data-action="pause" aria-label="Pause"><svg class="transport" viewBox="0 0 16 14" aria-hidden="true"><path d="M3 1h3v12H3z M10 1h3v12h-3z"/></svg></button>
          <button type="button" data-action="stop" aria-label="Stop"><svg class="transport" viewBox="0 0 16 14" aria-hidden="true"><path d="M3 2h10v10H3z"/></svg></button>
          <button type="button" data-action="next" aria-label="Next track"><svg class="transport" viewBox="0 0 16 14" aria-hidden="true"><path d="M3 1l9 6-9 6z M13 1h3v12h-3z"/></svg></button>
        </div>
      </div>
      <div class="winamp-playlist-label">PLAYLIST
        <div><button type="button" data-setting="shuffle">Shuffle</button>
        <button type="button" data-setting="repeat">Repeat</button></div>
      </div>
      <ol class="winamp-playlist" aria-label="Playlist"></ol>
      <p class="winamp-preview" hidden>Preview (sign in to Spotify for full songs)</p>
      <p class="winamp-status" role="status"></p>
      <div class="winamp-embed"><div></div></div>
      <footer class="winamp-footer">
        <a href="${PLAYLIST_URL}" target="_blank" rel="noopener noreferrer">Open the playlist on Spotify</a>
      </footer>`;

      const time = root.querySelector<HTMLElement>('.winamp-time')!;
      const state = root.querySelector<HTMLElement>('.winamp-play-state')!;
      const visual = root.querySelector<HTMLElement>('.winamp-visual pre')!;
      const marquee = root.querySelector<HTMLElement>('.winamp-marquee span')!;
      const seek = root.querySelector<HTMLInputElement>('.winamp-seek')!;
      const list = root.querySelector<HTMLOListElement>('.winamp-playlist')!;
      const preview = root.querySelector<HTMLElement>('.winamp-preview')!;
      const message = root.querySelector<HTMLElement>('.winamp-status')!;
      const settings = readSettings();
      const seen = new Set([0]);
      const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
      let trackIndex = 0;
      let playback = IDLE;
      let playbackAt = 0;
      let visualTimer = 0;
      let playTimer = 0;
      let loading = true;
      let unavailable = false;
      let playHint = false;
      let armed = false;
      let ended = false;
      let scrubbing = false;

      const spotify = createSpotifyPlayer(root.querySelector<HTMLElement>('.winamp-embed > div')!, TRACKS[0].id, () => {
        loading = unavailable = false;
        update();
      }, () => {
        unavailable = true;
        update();
      });

      const tracks = TRACKS.map((track, index) => {
        const row = document.createElement('li');
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = button.title = `${track.artist} - ${track.title}`;
        button.addEventListener('click', event => {
          if (host.phone || event.detail === 0 || (event instanceof PointerEvent && event.pointerType === 'touch')) playTrack(index);
        });
        button.addEventListener('dblclick', () => playTrack(index));
        row.append(button);
        list.append(row);
        return button;
      });

      for (const name of ['shuffle', 'repeat'] as const) {
        const button = root.querySelector<HTMLButtonElement>(`[data-setting="${name}"]`)!;
        button.setAttribute('aria-pressed', String(settings[name]));
        button.addEventListener('click', () => {
          settings[name] = !settings[name];
          button.setAttribute('aria-pressed', String(settings[name]));
          if (name === 'shuffle') { seen.clear(); seen.add(trackIndex); }
          try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch { /* Storage may be blocked. */ }
        });
      }

      const playing = () => !playback.paused && !playback.buffering;
      function clearPlayHint() {
        window.clearTimeout(playTimer);
        playHint = false;
      }

      function selectTrack() {
        const label = tracks[trackIndex].textContent;
        marquee.textContent = marquee.title = label ?? '';
        tracks.forEach((button, index) => {
          if (index === trackIndex) button.setAttribute('aria-current', 'true');
          else button.removeAttribute('aria-current');
        });
        drawVisual(0);
      }

      function playTrack(index = trackIndex) {
        if (trackIndex !== index) {
          trackIndex = index;
          playback = IDLE;
          armed = scrubbing = false;
          loading = true;
          spotify.load(TRACKS[index].id);
          selectTrack();
        } else if (playing()) {
          return;
        } else if (ended) {
          spotify.seek(0);
          playback = { ...playback, position: 0 };
        }
        ended = false;
        seen.add(index);
        clearPlayHint();
        playTimer = window.setTimeout(() => { playHint = true; update(); }, 3_000);
        if (playback.position > 0) spotify.resume();
        else spotify.play();
        update();
      }

      function advance(automatic: boolean) {
        const index = nextTrack(TRACKS.length, trackIndex, settings.shuffle ? seen : null, settings.repeat, Math.random());
        if (index !== null) {
          if (seen.size === TRACKS.length) seen.clear();
          playTrack(index);
        } else if (automatic) {
          ended = true;
          playback = { ...playback, paused: true };
          spotify.pause();
          update();
        }
      }

      spotify.onUpdate(next => {
        // Some embeds reset the cursor to zero as they pause at the end.
        const finished = armed && !next.buffering && (
          next.duration > 0 && next.position >= next.duration - (next.paused ? 0.15 : 0) ||
          next.paused && next.position < 0.25 && playback.duration > 0 && playback.position >= playback.duration - 1
        );
        playback = next;
        playbackAt = performance.now();
        if (finished) {
          armed = false;
          advance(true);
          return;
        }
        if (playing()) {
          armed = true;
          ended = false;
          clearPlayHint();
        } else if (next.paused && !next.buffering) {
          armed = false;
        }
        update();
      });

      root.querySelector('[data-action="previous"]')!.addEventListener('click', () => playTrack((trackIndex + TRACKS.length - 1) % TRACKS.length));
      root.querySelector('[data-action="next"]')!.addEventListener('click', () => advance(false));
      root.querySelector('[data-action="play"]')!.addEventListener('click', () => {
        if (!ended) { playTrack(); return; }
        const first = settings.shuffle
          ? nextTrack(TRACKS.length, trackIndex, seen, true, Math.random()) ?? 0
          : 0;
        seen.clear();
        playTrack(first);
      });
      root.querySelector('[data-action="pause"]')!.addEventListener('click', () => pause(false));
      root.querySelector('[data-action="stop"]')!.addEventListener('click', () => pause(true));

      function pause(stop: boolean) {
        clearPlayHint();
        armed = false;
        spotify.pause();
        if (stop) {
          spotify.seek(0);
          ended = false;
        }
        playback = { ...playback, paused: true, buffering: false, position: stop ? 0 : playback.position };
        update();
      }

      seek.addEventListener('input', () => { scrubbing = true; });
      seek.addEventListener('change', () => {
        scrubbing = false;
        spotify.seek(Number(seek.value));
      });
      seek.addEventListener('blur', () => { scrubbing = false; update(); });
      seek.addEventListener('pointercancel', () => { scrubbing = false; update(); });

      function drawVisual(position: number) {
        const ramp = '.:+#';
        const levels = Array.from({ length: 12 }, (_, column) => {
          const phase = position * 6 + column * 1.6 + trackIndex * 2.3;
          return Math.round(2 + Math.sin(phase) + Math.cos(phase * 0.53));
        });
        visual.textContent = [4, 3, 2, 1].map(row => levels.map(level => level >= row ? ramp[row - 1] : ' ').join('')).join('\n');
      }

      function update() {
        time.textContent = formatTime(playback.position);
        root.classList.toggle('winamp-playing', playing());
        state.className = `winamp-play-state ${playing() ? 'is-playing' : 'is-paused'}`;
        state.setAttribute('aria-label', playing() ? 'Playing' : 'Paused or stopped');
        seek.disabled = playback.duration <= 0;
        seek.max = String(playback.duration || 100);
        if (!scrubbing) seek.value = String(playback.position);
        seek.setAttribute('aria-valuetext', `${formatTime(Number(seek.value))} of ${formatTime(playback.duration)}`);
        preview.hidden = !(playback.duration > 0 && playback.duration < TRACKS[trackIndex].seconds / 2);
        const status = unavailable ? 'The Spotify player could not load.'
          : loading ? 'Loading Spotify…'
          : playHint ? 'Press play on the Spotify bar below to start.'
          : ended ? 'End of playlist.'
          : `${trackIndex + 1} of ${TRACKS.length} · ${playing() ? 'Playing' : playback.buffering ? 'Buffering' : 'Ready'}`;
        if (message.textContent !== status) message.textContent = status;

        if (playing() && !host.reducedMotion && !motion.matches) {
          if (!visualTimer) visualTimer = window.setInterval(() => {
            if (!motion.matches) drawVisual(Math.min(playback.duration, playback.position + (performance.now() - playbackAt) / 1000));
          }, 84);
        } else {
          window.clearInterval(visualTimer);
          visualTimer = 0;
        }
      }

      selectTrack();
      update();
      cleanup = () => {
        window.clearInterval(visualTimer);
        clearPlayHint();
        spotify.destroy();
      };
      return root;
    },
    destroy() { cleanup(); },
  };
};
