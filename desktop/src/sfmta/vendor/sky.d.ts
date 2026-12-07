import type { SFClock } from './sftime.js';
export type Phase = 'night' | 'dawn' | 'day' | 'golden' | 'dusk';
export interface Weather {
  kind: 'rain' | 'drizzle'; cloud: number; low: number; fog: number;
  haze: number; smoke: number; rain: number; thunder: number;
}
export interface Reading extends Weather { observedAt: number; text: string }
export interface Light { phase: Phase; sun: number; moon: number; nightFrac: number }
export const PHASES: Phase[];
export const CLEAR: Weather;
export function lightAt(clock: SFClock, latitude?: number): Light;
export function normalizeReading(observation: unknown): Reading | null;
export function fresh(reading: Reading | null, now: number): Reading | null;
