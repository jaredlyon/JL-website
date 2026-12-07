import type { SFClock } from './sftime.js';
export type Season = 'newyear' | 'lunar' | 'pride' | 'fleetweek' | 'halloween' | 'winter' | null;
export function season(clock: SFClock): Season;
