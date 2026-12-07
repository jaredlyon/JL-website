import type { Context, Element } from '../gpui-kit';
import type { WorldView } from './world.js';
import type { Phase, Light, Weather } from './sky.js';
import type { Season } from './calendar.js';
export interface SceneUI {
  onHover(id: string, hovered: boolean, cx: Context): void;
  onClick(address: string): void;
  onCoconut(): void;
}
export function scene(view: WorldView, context: {
  P: number; W: number; H: number; now: number; phase: Phase; light: Light;
  weather: Weather; season: Season; night: number; clock: { h: number; m: number };
  hover: string | null; ui: SceneUI; entering: Set<string>;
}): Element[];
