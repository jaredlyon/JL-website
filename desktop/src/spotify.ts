export interface PlaybackUpdate {
  position: number;
  duration: number;
  paused: boolean;
  buffering: boolean;
}

interface EmbedEvents {
  ready: unknown;
  playback_update: { position: number; duration: number; isPaused: boolean; isBuffering: boolean };
}

interface EmbedController {
  addListener<K extends keyof EmbedEvents>(event: K, listener: (event: { data: EmbedEvents[K] }) => void): void;
  loadUri(uri: string): void;
  play(): void;
  pause(): void;
  resume(): void;
  seek(seconds: number): void;
  destroy(): void;
}

interface SpotifyApi {
  createController(target: HTMLElement, options: { uri: string; width: string; height: number }, created: (controller: EmbedController) => void): void;
}

declare global {
  interface Window { onSpotifyIframeApiReady?: (api: SpotifyApi) => void }
}

const READY_TIMEOUT = 10_000;
const trackUri = (id: string) => `spotify:track:${id}`;
let apiPromise: Promise<SpotifyApi> | undefined;

function loadApi() {
  return apiPromise ??= new Promise<SpotifyApi>((resolve, reject) => {
    const script = document.createElement('script');
    const fail = () => {
      window.clearTimeout(timer);
      script.remove();
      reject(new Error('Spotify iframe API unavailable'));
    };
    const timer = window.setTimeout(fail, READY_TIMEOUT);
    window.onSpotifyIframeApiReady = api => {
      window.clearTimeout(timer);
      resolve(api);
    };
    script.src = 'https://open.spotify.com/embed/iframe-api/v1';
    script.async = true;
    script.onerror = fail;
    document.head.append(script);
  });
}

export function createSpotifyPlayer(target: HTMLElement, id: string, onReady: () => void, onError: () => void) {
  let controller: EmbedController | undefined;
  let onUpdate: ((update: PlaybackUpdate) => void) | undefined;
  let pending: 'play' | 'resume' | undefined;
  let ready = false;
  let closed = false;
  let timer: number;
  const fail = () => {
    window.clearTimeout(timer);
    pending = undefined;
    onError();
  };
  const expectReady = () => {
    ready = false;
    window.clearTimeout(timer);
    timer = window.setTimeout(fail, READY_TIMEOUT);
  };
  const start = (action: 'play' | 'resume') => {
    if (ready) controller?.[action]();
    else pending = action;
  };

  expectReady();
  void loadApi().then(api => {
    if (closed) return;
    api.createController(target, { uri: trackUri(id), width: '100%', height: 80 }, embed => {
      if (closed) { embed.destroy(); return; }
      controller = embed;
      embed.addListener('ready', () => {
        ready = true;
        window.clearTimeout(timer);
        onReady();
        if (pending) embed[pending]();
        pending = undefined;
      });
      embed.addListener('playback_update', ({ data }) => {
        if (ready) onUpdate?.({
          position: data.position / 1000,
          duration: data.duration / 1000,
          paused: data.isPaused,
          buffering: data.isBuffering,
        });
      });
    });
  }).catch(() => { if (!closed) fail(); });

  return {
    load(trackId: string) {
      id = trackId;
      pending = undefined;
      expectReady();
      controller?.loadUri(trackUri(id));
    },
    play() { start('play'); },
    pause() { pending = undefined; if (ready) controller?.pause(); },
    resume() { start('resume'); },
    seek(seconds: number) { if (ready) controller?.seek(Math.floor(seconds)); },
    onUpdate(listener: (update: PlaybackUpdate) => void) { onUpdate = listener; },
    destroy() {
      closed = true;
      window.clearTimeout(timer);
      controller?.destroy();
    },
  };
}
