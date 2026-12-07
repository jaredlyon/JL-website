import type { IconName } from './types';

/** Jared's best projects: each gets a desktop icon, a Start ▸ Programs ▸ Projects entry and a Run command. */
export interface ProjectShortcut {
  label: string;   // desktop / menu label, Win98 program style
  run: string;     // Run… command name (lower case)
  icon: IconName;
  slug: string;    // content doc slug; opens as `doc:${slug}`
  offset: readonly [number, number]; // desktop home, in icon cells from PROJECT_CLUSTER
}

/** Centre of the cluster as fractions of the icon grid: the sky over the Marin headland Jared circled (2026-12-07). */
export const PROJECT_CLUSTER: readonly [number, number] = [0.345, 0.26];

// A loose cluster: four across, then three set half a cell over, like icons dragged there by hand.
export const PROJECTS: readonly ProjectShortcut[] = [
  { label: 'CalFog.exe', run: 'calfog', icon: 'calfog', slug: 'projects/calfog', offset: [-1.5, -0.5] },
  { label: 'herdr-sfmta.exe', run: 'herdr-sfmta', icon: 'sfmta', slug: 'projects/herdr-sfmta', offset: [-0.5, -0.5] },
  { label: 'gracetop.exe', run: 'gracetop', icon: 'gracetop', slug: 'projects/gracetop', offset: [0.5, -0.5] },
  { label: 'COPD.exe', run: 'copd', icon: 'copd', slug: 'projects/copd-capstone', offset: [1.5, -0.5] },
  { label: 'dynmap.exe', run: 'dynmap', icon: 'dynmap', slug: 'projects/dynmap-updated', offset: [-1, 0.6] },
  { label: 'company-brain.exe', run: 'company-brain', icon: 'brain', slug: 'projects/company-brain', offset: [0, 0.6] },
  { label: 'svi-fema.exe', run: 'svi-fema', icon: 'svi', slug: 'projects/svi-fema', offset: [1, 0.6] },
];
