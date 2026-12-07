export interface SFClock {
  ms: number; offset: number; dst: boolean; year: number; month: number; day: number;
  hours: number; minutes: number; seconds: number; dayOfYear: number;
}
export function sfClock(ms: number): SFClock;
