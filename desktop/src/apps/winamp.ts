import type { AppFactory } from '../types';
import './media.css';

const TRACKS = [
  'Andras, Oscar Key Sung - What They Say.mp3',
  'Intr0beatz - Fly Like Love.mp3',
  'Jesse Bru - Psychedelic Brain Paint.mp3',
  'Loure - Smooth Talk.mp3',
  "Magic In Threes, Fouk - Beatin' Tha Breaks - Fouk Remix.mp3",
  'Philip Budny - Eclipses.mp3',
  'Rhode & Brown - St. Hippolyte.mp3',
  'Sandboards - Nothing But A Freak.mp3',
  'Tell - I Remember.mp3',
].map(file => {
  const split = file.indexOf(' - ');
  return { url: encodeURI('/music/' + file), artist: file.slice(0, split), title: file.slice(split + 3, -4) };
});

let audio: HTMLAudioElement | undefined;
let trackIndex = 0;
let playbackError = '';
let playRequest = 0;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach(update => update());

function player() {
  if (!audio) {
    audio = new Audio(TRACKS[trackIndex].url);
    audio.preload = 'metadata';
    audio.volume = 0.65;
    for (const event of ['timeupdate', 'durationchange', 'play', 'pause', 'volumechange', 'loadedmetadata']) {
      audio.addEventListener(event, notify);
    }
    audio.addEventListener('ended', () => { void playTrack(trackIndex + 1); });
    audio.addEventListener('error', () => {
      playbackError = 'This track could not load. Try Play again or choose another track.';
      notify();
    });
  }
  return audio;
}

async function playTrack(index = trackIndex) {
  const currentRequest = ++playRequest;
  const next = (index + TRACKS.length) % TRACKS.length;
  const music = player();
  if (next !== trackIndex) {
    trackIndex = next;
    music.src = TRACKS[trackIndex].url;
  } else if (music.error) {
    music.load();
  }
  playbackError = '';
  notify();
  try {
    await music.play();
  } catch {
    if (currentRequest === playRequest) playbackError = 'Playback could not start. Press Play to retry.';
  }
  notify();
}

function formatTime(seconds: number) {
  const value = Number.isFinite(seconds) ? Math.max(0, Math.floor(seconds)) : 0;
  return `${Math.floor(value / 60).toString().padStart(2, '0')}:${(value % 60).toString().padStart(2, '0')}`;
}

export const winampApp: AppFactory = key => {
  if (key !== 'winamp') return null;
  let cleanup = () => {};
  return {
    key, route: '/winamp', title: 'Winamp', icon: 'winamp', width: 380, height: 420, resizable: false,
    render(host) {
      const music = player();
      const root = document.createElement('div');
      root.className = `winamp-app${host.reducedMotion ? ' winamp-still' : ''}`;
      root.innerHTML = `<div class="winamp-panel">
        <div class="winamp-lcd"><span class="winamp-play-state" aria-label="Stopped"></span><output class="winamp-time">00:00</output><span class="winamp-format">STEREO<br>MP3</span></div>
        <div class="winamp-marquee"><span></span></div>
        <label class="winamp-seek-label">Seek <input class="winamp-seek" type="range" min="0" max="100" step="0.1" value="0" aria-label="Seek position"></label>
        <div class="winamp-controls">
          <button type="button" data-action="previous" aria-label="Previous track"><span class="transport previous"></span></button>
          <button type="button" data-action="play" aria-label="Play"><span class="transport play"></span></button>
          <button type="button" data-action="pause" aria-label="Pause"><span class="transport pause"></span></button>
          <button type="button" data-action="stop" aria-label="Stop"><span class="transport stop"></span></button>
          <button type="button" data-action="next" aria-label="Next track"><span class="transport next"></span></button>
        </div>
        <label class="winamp-volume-label">Volume <input class="winamp-volume" type="range" min="0" max="1" step="0.01" aria-label="Volume"></label>
      </div><div class="winamp-playlist-label">PLAYLIST</div><ol class="winamp-playlist" aria-label="Playlist"></ol><p class="winamp-status" role="status"></p>`;
      const time = root.querySelector<HTMLOutputElement>('.winamp-time')!;
      const state = root.querySelector<HTMLElement>('.winamp-play-state')!;
      const marquee = root.querySelector<HTMLElement>('.winamp-marquee span')!;
      const seek = root.querySelector<HTMLInputElement>('.winamp-seek')!;
      const volume = root.querySelector<HTMLInputElement>('.winamp-volume')!;
      const list = root.querySelector<HTMLOListElement>('.winamp-playlist')!;
      const message = root.querySelector<HTMLElement>('.winamp-status')!;
      const tracks = TRACKS.map((track, index) => {
        const row = document.createElement('li');
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = `${track.artist} - ${track.title}`;
        button.addEventListener('dblclick', () => { void playTrack(index); });
        button.addEventListener('keydown', event => {
          if (event.key === 'Enter') { event.preventDefault(); void playTrack(index); }
        });
        if (host.phone) button.addEventListener('click', () => { void playTrack(index); });
        row.append(button);
        list.append(row);
        return button;
      });
      root.querySelector('[data-action="previous"]')!.addEventListener('click', () => { void playTrack(trackIndex - 1); });
      root.querySelector('[data-action="next"]')!.addEventListener('click', () => { void playTrack(trackIndex + 1); });
      root.querySelector('[data-action="play"]')!.addEventListener('click', () => { void playTrack(); });
      root.querySelector('[data-action="pause"]')!.addEventListener('click', () => { playRequest++; music.pause(); });
      root.querySelector('[data-action="stop"]')!.addEventListener('click', () => {
        playRequest++;
        music.pause();
        music.currentTime = 0;
        notify();
      });
      seek.addEventListener('input', () => {
        if (Number.isFinite(music.duration) && music.duration > 0) music.currentTime = Number(seek.value);
      });
      volume.addEventListener('input', () => { music.volume = Number(volume.value); });
      function update() {
        time.textContent = formatTime(music.currentTime);
        const playing = !music.paused;
        state.className = `winamp-play-state ${playing ? 'is-playing' : 'is-paused'}`;
        state.setAttribute('aria-label', playing ? 'Playing' : 'Paused or stopped');
        const label = `${TRACKS[trackIndex].artist} - ${TRACKS[trackIndex].title}`;
        if (marquee.textContent !== label) marquee.textContent = label;
        seek.disabled = !Number.isFinite(music.duration) || music.duration <= 0;
        seek.max = seek.disabled ? '100' : String(music.duration);
        seek.value = String(music.currentTime);
        seek.setAttribute('aria-valuetext', `${formatTime(music.currentTime)} of ${formatTime(music.duration)}`);
        volume.value = String(music.volume);
        tracks.forEach((button, index) => {
          button.classList.toggle('is-current', index === trackIndex);
          if (index === trackIndex) button.setAttribute('aria-current', 'true');
          else button.removeAttribute('aria-current');
        });
        message.textContent = playbackError || `${trackIndex + 1} of ${TRACKS.length} · ${playing ? 'Playing' : 'Ready'}`;
      }
      listeners.add(update);
      update();
      cleanup = () => { listeners.delete(update); };
      return root;
    },
    destroy() { cleanup(); },
  };
};
