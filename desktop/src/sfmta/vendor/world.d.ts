import type { Rule } from './placement.js';
export type AgentStatus = 'working' | 'blocked' | 'done' | 'idle';
export interface Agent {
  address: string; agent: string | null; status: AgentStatus; since: number | null;
  seat: number; tabIndex: number; tabName: string; spaceIndex: number; spaceName: string;
  program: string; programName: string; name: string; pane: string | null;
  title: string; branch: string | null; focused: boolean; seed?: string; helpers?: number;
  line?: number; half?: number; rank?: number; pinned?: boolean; livery?: string | null;
}
export interface Segment { from: number; to: number; t0: number; dur: number }
export interface Train {
  id: string; address: string; info: Agent; line: number; sheet: string; len: number;
  parts: Array<{ sheet: string; x: number; w: number }>; frame: string; seg: Segment;
  balloon: 'alert' | 'parcel' | null; label: string;
}
export interface BoardCell {
  focus: string; rows: Array<{ address: string; name: string; text: string; tone: 'ok' | 'bad' | 'good' | 'off' }>;
}
export interface WorldView {
  trains: Train[]; signals: Array<{ id: string; line: number; x: number; red: boolean }>;
  coconut: 'flag' | 'sit' | 'nap'; needs: string[];
  board: { west: Array<BoardCell | null>; east: Array<BoardCell | null> };
  signs: Array<string | null>; party: boolean; events: string[]; nextWake: number | null;
}
export interface World { trains: Map<string, unknown>; first: boolean; width: number | null }
export const SPEED: Record<string, number>;
export const GAP: [number, number];
export const RAMP: Array<[number, number]>;
export const ENTRY_CLEAR: number;
export const HOLD_POLL: number;
export const PARTY: { count: number; window: number; length: number; cooldown: number };
export const MAX_CARS: number;
export function createWorld(options?: { gap?: [number, number] }): World;
export function step(world: World, input: { width: number; levels: Rule; agents: Agent[] }, now: number): WorldView;
export function trainName(agent: { title?: string; paneName?: string | null; tabName?: string; tabNamed?: boolean; programName?: string; programKey?: string; app?: string; address: string }): string;
export function wait(ms: number): string;
export function posAt(train: { seg: Segment }, now: number): number;
export function gapMs(address: string, lap: number, gap?: [number, number]): number;
export function legs(from: number, to: number, speed: number, fraction: number, stop: boolean): Array<{ to: number; dur: number; f: number }>;
