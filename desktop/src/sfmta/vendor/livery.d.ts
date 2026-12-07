export interface Livery { kind: string; line: number; half: number; sheet: string }
export const LIVERIES: Map<string, Livery>;
export function hash(value: string): number;
export function liveryFor(kind: string, seed: string, pinned?: string | null): { name: string; sheet: string } | null | undefined;
export function carSheets(kind: string, sheet: string, seed: string, count: number): string[];
