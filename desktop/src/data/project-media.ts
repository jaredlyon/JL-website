/** The picture at the top of a project write-up, by doc slug. Files live in public/projects/. */
export interface ProjectMedia {
  src: string; width: number; height: number; alt: string; caption: string;
  motion?: string;                      // an animated version, shown when the visitor presses Play
  link?: { label: string; href: string }; // e.g. a demo video
}

export const PROJECT_MEDIA: Readonly<Record<string, ProjectMedia>> = {
  'projects/calfog': {
    src: '/projects/calfog.webp', width: 936, height: 576,
    alt: 'Line chart of fog hours per year at Madera Airport from 2006 to 2024, swinging between 0.6 and 3.7 percent with a slightly falling trend line',
    caption: 'How often fog was reported at Madera Airport each year, from the project\'s first report.',
  },
  'projects/herdr-sfmta': {
    src: '/projects/herdr-sfmta.webp', width: 900, height: 300, motion: '/projects/herdr-sfmta-motion.webp',
    alt: 'Pixel art of the Ferry Building with BART, Muni and cable cars on three levels',
    caption: 'Every train is a coding agent. Press Play to watch it run.',
  },
  'projects/gracetop': {
    src: '/projects/gracetop.webp', width: 1108, height: 748,
    alt: 'gracetop in a terminal: a memory ledger bar above GPU, CPU, network, disk, thermal and process panes',
    caption: 'gracetop replaying a redacted recording from a DGX Spark running a two-node vLLM benchmark.',
  },
  'projects/svi-fema': {
    src: '/projects/svi-fema.webp', width: 623, height: 350,
    alt: 'Map of US counties shaded from white to dark red by log FEMA household disaster assistance',
    caption: 'What the models try to predict: FEMA household disaster assistance by county, on a log scale.',
  },
  'projects/minesweeper-3d': {
    src: '/projects/minesweeper-3d.webp', width: 840, height: 720,
    alt: 'A see-through cube of Minesweeper cells with numbers floating at their centres',
    caption: 'A 3D board partway through a game.',
    link: { label: 'Watch the demo', href: 'https://www.youtube.com/watch?v=fNNQoVKy6fs' },
  },
};
