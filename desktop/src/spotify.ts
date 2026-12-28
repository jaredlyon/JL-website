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
  interface Window {
    onSpotifyIframeApiReady?: (api: SpotifyApi) => void;
    SpotifyIframeConfig?: { loading?: number };
  }
}

const READY_TIMEOUT = 10_000;
const trackUri = (id: string) => `spotify:track:${id}`;
let apiPromise: Promise<SpotifyApi> | undefined;

function loadApi() {
  return apiPromise ??= new Promise<SpotifyApi>((resolve, reject) => {
    const script = document.createElement('script');
    let sdk: HTMLElement | null = null;
    const settle = () => {
      window.clearTimeout(timer);
      script.onload = script.onerror = null;
      script.remove();
      sdk?.removeEventListener('error', fail);
      window.onSpotifyIframeApiReady = undefined;
    };
    const fail = () => {
      settle();
      if (sdk) {
        sdk.remove();
        // Spotify's bootstrap won't retry its CDN script while this flag is set.
        delete window.SpotifyIframeConfig?.loading;
      }
      reject(new Error('Spotify iframe API unavailable'));
    };
    const timer = window.setTimeout(fail, READY_TIMEOUT);
    window.onSpotifyIframeApiReady = api => {
      settle();
      resolve(api);
    };
    script.src = 'https://open.spotify.com/embed/iframe-api/v1';
    script.async = true;
    script.onerror = fail;
    script.onload = () => {
      script.remove();
      sdk = document.getElementById('spotify-iframeapi-script');
      sdk?.addEventListener('error', fail, { once: true });
    };
    document.head.append(script);
  }).catch(error => {
    apiPromise = undefined;
    throw error;
  });
}

export function createSpotifyPlayer(target: HTMLElement, id: string, onReady: () => void, onError: () => void) {
  let controller: EmbedController | undefined;
  let onUpdate: ((update: PlaybackUpdate) => void) | undefined;
  let pending: 'play' | 'resume' | undefined;
  let connecting: symbol | undefined;
  let ready = false;
  let closed = false;
  let timer: number;
  const fail = () => {
    window.clearTimeout(timer);
    connecting = pending = undefined;
    ready = false;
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

  const connect = () => {
    if (connecting) return;
    const attempt = connecting = Symbol();
    void loadApi().then(api => {
      if (closed) return;
      const initialId = id;
      expectReady();
      api.createController(target, { uri: trackUri(initialId), width: '100%', height: 80 }, embed => {
        if (closed || connecting !== attempt) { embed.destroy(); return; }
        connecting = undefined;
        controller = embed;
        embed.addListener('ready', () => {
          if (closed) return;
          ready = true;
          window.clearTimeout(timer);
          onReady();
          if (pending) embed[pending]();
          pending = undefined;
        });
        embed.addListener('playback_update', ({ data }) => {
          if (!closed && ready) onUpdate?.({
            position: data.position / 1000,
            duration: data.duration / 1000,
            paused: data.isPaused,
            buffering: data.isBuffering,
          });
        });
        if (id !== initialId) embed.loadUri(trackUri(id));
      });
    }).catch(() => { if (!closed) fail(); });
  };
  connect();

  return {
    load(trackId: string) {
      id = trackId;
      pending = undefined;
      if (controller) {
        expectReady();
        controller.loadUri(trackUri(id));
      } else {
        connect();
      }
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
