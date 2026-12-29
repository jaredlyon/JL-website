import { PLAYLISTS, playlistUrl } from '../../../src/playlists';
import { createSpotifyPlayer, songTitle, type PlaybackUpdate } from '../spotify';
import type { AppFactory } from '../types';
import './winamp.css';

const IDLE: PlaybackUpdate = { uri: '', position: 0, duration: 0, paused: true, buffering: false };
// Signed-out visitors get previews of about 30 seconds.
const PREVIEW_SECONDS = 31;
// A random playlist for each visit; reopening Winamp keeps it.
let playlistIndex = Math.floor(Math.random() * PLAYLISTS.length);

function formatTime(seconds: number) {
  const value = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  return `${Math.floor(value / 60).toString().padStart(2, '0')}:${(value % 60).toString().padStart(2, '0')}`;
}

export const winampApp: AppFactory = key => {
  if (key !== 'winamp') return null;
  let cleanup = () => {};
  return {
    key, route: '/winamp', title: 'Winamp', icon: 'winamp', width: 720, height: 500, resizable: false,
    render(host) {
      const root = document.createElement('div');
      root.className = `winamp-app${host.reducedMotion ? ' winamp-still' : ''}`;
      root.innerHTML = `<div class="winamp-main"><div class="winamp-panel">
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
          <button type="button" data-action="play" aria-label="Play"><svg class="transport" viewBox="0 0 16 14" aria-hidden="true"><path d="M3 1l9 6-9 6z"/></svg></button>
          <button type="button" data-action="pause" aria-label="Pause"><svg class="transport" viewBox="0 0 16 14" aria-hidden="true"><path d="M3 1h3v12H3z M10 1h3v12h-3z"/></svg></button>
          <button type="button" data-action="stop" aria-label="Stop"><svg class="transport" viewBox="0 0 16 14" aria-hidden="true"><path d="M3 2h10v10H3z"/></svg></button>
        </div>
      </div>
      <div class="winamp-playlist-label">PLAYLISTS</div>
      <ol class="winamp-playlist" aria-label="Playlists"></ol>
      <p class="winamp-preview" hidden>Preview (sign in to Spotify for full songs)</p>
      <p class="winamp-status" role="status"></p>
      <footer class="winamp-footer">
        <a target="_blank" rel="noopener noreferrer">Open the playlist on Spotify</a>
      </footer></div>
      <div class="winamp-embed"><div></div></div>`;

      const time = root.querySelector<HTMLElement>('.winamp-time')!;
      const state = root.querySelector<HTMLElement>('.winamp-play-state')!;
      const visual = root.querySelector<HTMLElement>('.winamp-visual pre')!;
      const marquee = root.querySelector<HTMLElement>('.winamp-marquee span')!;
      const seek = root.querySelector<HTMLInputElement>('.winamp-seek')!;
      const list = root.querySelector<HTMLOListElement>('.winamp-playlist')!;
      const preview = root.querySelector<HTMLElement>('.winamp-preview')!;
      const message = root.querySelector<HTMLElement>('.winamp-status')!;
      const link = root.querySelector<HTMLAnchorElement>('.winamp-footer a')!;
      const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
      let playback = IDLE;
      let playbackAt = 0;
      let visualTimer = 0;
      let playTimer = 0;
      let loading = true;
      let unavailable = false;
      let playHint = false;
      let scrubbing = false;

      const spotify = createSpotifyPlayer(root.querySelector<HTMLElement>('.winamp-embed > div')!, PLAYLISTS[playlistIndex].id, () => {
        loading = unavailable = false;
        update();
      }, () => {
        unavailable = true;
        update();
      });

      const rows = PLAYLISTS.map((playlist, index) => {
        const row = document.createElement('li');
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = button.title = playlist.name;
        button.addEventListener('click', event => {
          if (host.phone || event.detail === 0 || (event instanceof PointerEvent && event.pointerType === 'touch')) playPlaylist(index);
        });
        button.addEventListener('dblclick', () => playPlaylist(index));
        row.append(button);
        list.append(row);
        return button;
      });

      const playing = () => !playback.paused && !playback.buffering;
      function clearPlayHint() {
        window.clearTimeout(playTimer);
        playHint = false;
      }

      function showSong(title = '') {
        const { name } = PLAYLISTS[playlistIndex];
        marquee.textContent = marquee.title = title ? `${title} · ${name}` : name;
      }

      function selectPlaylist() {
        link.href = playlistUrl(PLAYLISTS[playlistIndex].id);
        rows.forEach((button, index) => {
          if (index === playlistIndex) button.setAttribute('aria-current', 'true');
          else button.removeAttribute('aria-current');
        });
        showSong();
        drawVisual(0);
      }

      function playPlaylist(index = playlistIndex) {
        if (playlistIndex !== index) {
          playlistIndex = index;
          playback = IDLE;
          scrubbing = false;
          loading = true;
          spotify.load(PLAYLISTS[index].id);
          selectPlaylist();
        } else if (playing()) {
          return;
        }
        clearPlayHint();
        playTimer = window.setTimeout(() => { playHint = true; update(); }, 3_000);
        // Once a song is loaded, play() would restart the playlist.
        if (playback.uri) spotify.resume();
        else spotify.play();
        update();
      }

      spotify.onUpdate(next => {
        if (next.uri !== playback.uri) {
          showSong();
          // Without a name the marquee keeps the playlist's.
          void songTitle(next.uri).then(title => { if (playback.uri === next.uri) showSong(title); }, () => {});
        }
        playback = next;
        playbackAt = performance.now();
        if (playing()) clearPlayHint();
        update();
      });

      root.querySelector('[data-action="play"]')!.addEventListener('click', () => playPlaylist());
      root.querySelector('[data-action="pause"]')!.addEventListener('click', () => pause(false));
      root.querySelector('[data-action="stop"]')!.addEventListener('click', () => pause(true));

      function pause(stop: boolean) {
        clearPlayHint();
        spotify.pause();
        if (stop) spotify.seek(0);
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
          const phase = position * 6 + column * 1.6 + playlistIndex * 2.3;
          return Math.round(2 + Math.sin(phase) + Math.cos(phase * 0.53));
        });
        visual.textContent = [4, 3, 2, 1].map(row => levels.map(level => level >= row ? ramp[row - 1] : ' ').join('')).join('\n');
      }

      function update() {
        // Stop can only rewind to the first second.
        time.textContent = formatTime(!playing() && playback.position <= 1 ? 0 : playback.position);
        root.classList.toggle('winamp-playing', playing());
        state.className = `winamp-play-state ${playing() ? 'is-playing' : 'is-paused'}`;
        state.setAttribute('aria-label', playing() ? 'Playing' : 'Paused or stopped');
        seek.disabled = playback.duration <= 0;
        seek.max = String(playback.duration || 100);
        if (!scrubbing) seek.value = String(playback.position);
        seek.setAttribute('aria-valuetext', `${formatTime(Number(seek.value))} of ${formatTime(playback.duration)}`);
        preview.hidden = !(playback.duration > 0 && playback.duration < PREVIEW_SECONDS);
        const status = unavailable ? 'The Spotify player could not load.'
          : loading ? 'Loading Spotify…'
          : playHint ? 'Press play in the Spotify player to start.'
          : playing() ? 'Playing' : playback.buffering ? 'Buffering' : 'Ready';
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

      selectPlaylist();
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
