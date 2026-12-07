import type { Agent } from './world.js';
import type { Phase, Weather } from './sky.js';
export const CYCLE: number;
export function demoSnapshot(ms: number, t0?: number, mode?: true | 'still' | 'busy'): { agents: Agent[]; phase: Phase; weather: Weather };
export function demoNextChange(ms: number): number;
