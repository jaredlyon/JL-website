/** Films Jared worked on; roles are the ones on his LinkedIn or in the film's own credits. Posters: /films/<slug>.webp (640x360). */
export interface Film {
  slug: string; title: string; youtube: string; year: number; seconds: number;
  roles: readonly string[]; director: string; // '' when the credits name none
  about: string;
}

export const FILMS: readonly Film[] = [
  { slug: 'energy-shift', title: 'Energy Shift', youtube: 'jj9aElNtPhc', year: 2025, seconds: 299, roles: ['Unit Production Manager'], director: 'Gí Tenamá', about: 'A short film about GRID Alternatives\' no-cost solar program, made for the CBS Leadership Pipeline Challenge 2025.' },
  { slug: 'underwater', title: 'Underwater', youtube: 'KRb2ZOC1UGE', year: 2024, seconds: 285, roles: ['Executive Producer', 'Writer', 'Director of Photography'], director: 'Chris Zazueta', about: 'A movie about the immigrant experience in the California housing crisis, written in one night and shot in the Mojave the next day.' },
  { slug: 'skyline', title: 'Skyline', youtube: 'q6k1BylVdNI', year: 2022, seconds: 2144, roles: ['Production Sound Mixer', 'Location Scout', 'Choreographer', 'Stunt Double', 'Voiceover'], director: 'Simon Liu', about: 'What was supposed to be a relaxing night at the beach tears apart a group of four best friends.' },
  { slug: 'the-virtue-of-gratitude', title: 'The Virtue of Gratitude', youtube: 'XJaQPeYFD5s', year: 2021, seconds: 432, roles: ['Audio Technician'], director: 'Guillermo Prieto IV', about: 'A longing wanderer and a gifted honors student each learn about gratitude. An NYU Sight & Sound final film.' },
  { slug: 'my-strange-addiction', title: 'My Strange Addiction: Tame Impala', youtube: 'lIINippSiYI', year: 2021, seconds: 432, roles: ['Audio Technician', 'Stunt Actor'], director: '', about: 'A mockumentary about a 19-year-old who listens to seven hours of Tame Impala a day.' },
  { slug: 'eye-of-the-beholder', title: 'Eye of the Beholder', youtube: 'f2fo-y8Jre4', year: 2019, seconds: 149, roles: ['Cinematography'], director: 'Chris Zazueta', about: 'A short film about love. What kind is up to you to decide.' },
];

/** Credits without a public video. */
export const OTHER_CREDITS: ReadonlyArray<{ title: string; year: number; roles: readonly string[] }> = [
  { title: 'Grave Cleaning', year: 2025, roles: ['Unit Production Manager', 'Associate Producer'] },
  { title: 'Journey to Eden', year: 2024, roles: ['1st Assistant Director', 'Unit Production Manager', 'Stunt Driver'] },
  { title: 'A Hundred Spires', year: 2022, roles: ['Lead Actor', 'Camera Operator', 'Audio Technician'] },
  { title: 'Sacked', year: 2022, roles: ['Production Assistant', 'Equipment Manager'] },
  { title: 'Lenguaje', year: 2022, roles: ['Audio Technician', 'Actor'] },
];
