import type { SFClock } from './sftime.js';
export const BEAT_MS: number;
export function nightOf(clock: SFClock): number;
export function crown(night: number, rows: Array<[number, number]>): Array<Array<{ row: number; cell: number; cells: number; color: string }>>;
