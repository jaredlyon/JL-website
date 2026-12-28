/** The sound of the show, made from noise: nothing to download. Each boom comes a moment after its flash. */
import { layout, PROGRAM, SHOW, type Kind } from './shells';

const LAG = 0.33; // from Treasure Island it would really be eight seconds or more
const LOUD: Partial<Record<Kind, number>> = { opening: 1, willow: 0.95, palm: 0.7, crackle: 0.62, mine: 0.45, comets: 0.34 };

export function createSound() {
  const ctx = new AudioContext();
  const out = ctx.createDynamicsCompressor(), volume = ctx.createGain();
  volume.gain.value = 0.7;
  out.connect(volume).connect(ctx.destination);
  const noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate), pops = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
  const n = noise.getChannelData(0), p = pops.getChannelData(0);
  for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
  for (let k = 0; k < 260; k++) { // a few hundred tiny snaps
    const at = Math.floor(Math.random() ** 1.4 * 2.6 * ctx.sampleRate), loud = 0.3 + 0.7 * Math.random();
    for (let i = 0; i < 160 && at + i < p.length; i++) p[at + i] += loud * (Math.random() * 2 - 1) * Math.exp(-i / 34);
  }

  /** Plays a buffer from `at` for `long` seconds through a filter that closes from f0 to f1. */
  function play(buffer: AudioBuffer, at: number, long: number, type: BiquadFilterType, f0: number, f1: number, gain: number, pan: number, attack = 0.004) {
    const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), level = ctx.createGain(), side = ctx.createStereoPanner();
    source.buffer = buffer;
    source.loop = long > 3;
    filter.type = type;
    filter.frequency.setValueAtTime(f0, at);
    filter.frequency.exponentialRampToValueAtTime(f1, at + long);
    level.gain.setValueAtTime(0.0001, at);
    level.gain.exponentialRampToValueAtTime(gain, at + attack);
    level.gain.exponentialRampToValueAtTime(0.0001, at + long);
    side.pan.value = pan;
    source.connect(filter).connect(level).connect(side).connect(out);
    source.start(at);
    source.stop(at + long);
  }
  function thump(at: number, gain: number, pan: number) {
    const tone = ctx.createOscillator(), level = ctx.createGain(), side = ctx.createStereoPanner();
    tone.frequency.setValueAtTime(92, at);
    tone.frequency.exponentialRampToValueAtTime(34, at + 0.5);
    level.gain.setValueAtTime(gain, at);
    level.gain.exponentialRampToValueAtTime(0.0001, at + 0.7);
    side.pan.value = pan;
    tone.connect(level).connect(side).connect(out);
    tone.start(at);
    tone.stop(at + 0.75);
  }

  return {
    resume: () => ctx.resume(),
    close: () => { void ctx.close(); },
    /** Sounds everything that went off between two moments of the show. */
    hear(from: number, to: number, edge: [number, number]) {
      const { spread } = layout(...edge), half = (edge[1] - edge[0]) / 2;
      for (const f of due(from, to)) {
        const at = ctx.currentTime + LAG, loud = LOUD[f.kind] ?? 0.55, pan = Math.max(-0.8, Math.min(0.8, f.u * spread / half));
        if (f.kind === 'waterfall') { play(noise, at, 14, 'bandpass', 2600, 1500, 0.075, -0.5, 2); continue; }
        thump(at, 0.9 * loud, pan);
        play(noise, at, 0.7 + 1.5 * loud, 'lowpass', 1100 + 900 * loud, 70, 0.75 * loud, pan);
        if (f.kind === 'crackle') play(pops, at + 0.75, 2.9, 'highpass', 1800, 2600, 0.5, pan);
        if (f.kind === 'opening') play(pops, at + 1.9, 2.9, 'highpass', 1500, 2400, 0.32, pan);
        if (f.kind === 'willow') play(pops, at + 0.8, 2.9, 'highpass', 3000, 4200, 0.1, pan);
      }
    },
  };
}
/** The shells that break after `from` and by `to`, in seconds since the piece began. */
export const due = (from: number, to: number) => PROGRAM.filter(f => Math.floor((to - f.at) / SHOW) > Math.floor((from - f.at) / SHOW));
