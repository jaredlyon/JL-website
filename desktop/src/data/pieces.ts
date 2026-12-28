/** The gallery's pieces in order. Addresses, link previews and the picker all read this list. */
export const PIECES = [
  { slug: 'koi-pond', title: 'Koi Pond', about: 'Sixteen koi in a pond of coloured letters. Click to feed them.' },
  { slug: 'fireworks', title: 'Fireworks over the Bay', about: 'Fireworks made of letters over the San Francisco skyline.' },
  { slug: 'baker-beach', title: 'Baker Beach', about: 'Waves of letters washing up a beach at night. Drag to draw in the sand.' },
  { slug: 'rose', title: 'Rose', about: 'A rose printed in the letters of its own poem. Drag to turn it.' },
  { slug: 'jellyfish', title: 'Jellyfish', about: 'A striped jellyfish swimming among smaller ones.' },
  { slug: 'currents', title: 'Currents', about: 'A chrome ball pushing through a field of lines.' },
  { slug: 'cherry-blossom', title: 'Cherry Blossom', about: 'A cherry tree that grows, blooms and sheds its petals.' },
] as const;

export type PieceSlug = (typeof PIECES)[number]['slug'];
