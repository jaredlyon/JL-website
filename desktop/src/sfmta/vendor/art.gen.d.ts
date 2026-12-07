import type { Phase } from './sky.js';
export const SPRITES: Record<string, { w: number; h: number; phased: boolean; flip: boolean }>;
export const SCENE: {
  h: number;
  sky: { bands: Record<Phase, string[]>; [key: string]: unknown };
  center: {
    boards: Array<{ x: number; y: number; w: number; h: number }>;
    [key: string]: unknown;
  };
  [key: string]: unknown;
};
