import type { Agent } from './world.js';
import type { Livery } from './livery.js';
export type Rule = 'spread' | 'tab' | 'space' | 'program';
export interface Pin {
  space?: string; tab?: string | number; program?: string; name?: string;
  level: 'elevated' | 'street' | 'subway'; side?: 'west' | 'east'; livery?: string;
}
export interface Place { tag: string; line: number; seat: number }
export type Places = Record<string, Place>;
export interface Placement { address: string; line: number; half: number; rank: number; pinned: boolean; livery: string | null }
export const LEVELS: string[];
export const SIDES: string[];
export const RULES: Rule[];
export function cleanPins(raw: unknown, liveries?: Map<string, Livery>): { pins: Pin[]; dropped: number };
export function assign(agents: Agent[], options: { levels: Rule; pins: Pin[] }, memory?: Places, alive?: Set<string> | null): { placed: Placement[]; memory: Places };
export function countHelpers(trains: Set<string>, terminals: Array<{ address: string; parent?: string | null; state?: string }>): Map<string, number>;
