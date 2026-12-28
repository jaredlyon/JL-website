/** Jared's public Flickr photos, newest first. Files: /photos/<slug>.webp (up to 1600 px) and /photos/thumbs/<slug>.webp (320 px). */
export interface Photo {
  slug: string; title: string; film: boolean;
  when: string; // month taken; for film, the month the scan was posted
  width: number; height: number; alt: string; flickr: string;
}

export const PHOTOS: readonly Photo[] = [
  { slug: 'mt-tam', title: 'mt tam', film: true, when: 'January 2026', width: 1600, height: 1081, alt: 'Hazy view over Marin and the San Francisco Bay from Mount Tamalpais', flickr: '55030396150' },
  { slug: 'hw-165-hw-5-jct', title: 'hw 165 / hw 5 jct', film: true, when: 'January 2026', width: 1600, height: 1081, alt: 'A green Highway 165 sign beside farmland under scattered clouds', flickr: '55030396135' },
  { slug: 'golden-gate-baker-beach', title: 'golden gate @ baker beach', film: true, when: 'January 2026', width: 1600, height: 1081, alt: 'The Golden Gate Bridge seen from the bluff above Baker Beach', flickr: '55030317274' },
  { slug: 'garden-of-eden-santa-cruz-ca', title: 'garden of eden, santa cruz, ca', film: true, when: 'January 2026', width: 1600, height: 1081, alt: 'A shaded creek running over rocks between redwoods', flickr: '55030245658' },
  { slug: 'transamerica-tower', title: 'transamerica tower', film: true, when: 'January 2026', width: 1081, height: 1600, alt: 'The Transamerica Pyramid rising behind old downtown San Francisco buildings', flickr: '55030062656' },
  { slug: 'hwy-1-path', title: 'hwy 1 path', film: true, when: 'March 2025', width: 1600, height: 1081, alt: 'A dirt path across green coastal bluffs toward the Pacific', flickr: '54387724013' },
  { slug: 'sharktooth', title: 'sharktooth', film: true, when: 'March 2025', width: 1600, height: 1081, alt: 'Shark Fin Cove: a fin-shaped sea stack in white surf', flickr: '54387724008' },
  { slug: 'tracks', title: 'tracks', film: true, when: 'March 2025', width: 1081, height: 1600, alt: 'A grassy trail beside old railroad tracks near the coast', flickr: '54387681659' },
  { slug: 'camry-pigeon-point', title: 'camry @ pigeon point', film: true, when: 'March 2025', width: 1600, height: 1081, alt: 'A dark Toyota Camry parked by a fence, with Pigeon Point Lighthouse behind it', flickr: '54387493861' },
  { slug: 'pigeon-point', title: 'pigeon point', film: true, when: 'March 2025', width: 1081, height: 1600, alt: 'Pigeon Point Lighthouse across a bright green field', flickr: '54387492246' },
  { slug: 'pigeon-point-2', title: 'pigeon point', film: false, when: 'March 2021', width: 1200, height: 1600, alt: 'Wide green fields and big clouds with Pigeon Point Lighthouse far away', flickr: '52664174213' },
  { slug: 'golden-gate', title: 'golden gate', film: false, when: 'March 2021', width: 1200, height: 1600, alt: 'The Golden Gate Bridge from the Marin Headlands, looking down its length', flickr: '52664116495' },
  { slug: 'newbury', title: 'newbury', film: false, when: 'November 2020', width: 999, height: 1600, alt: 'A brick corner building and glass towers on Newbury Street in Boston', flickr: '50664844028' },
  { slug: 'statue', title: 'statue', film: false, when: 'October 2020', width: 900, height: 1600, alt: 'A statue on horseback framed by a park fountain in Boston', flickr: '50665699582' },
  { slug: 'neowise', title: 'neowise', film: false, when: 'July 2020', width: 1066, height: 1600, alt: 'Comet NEOWISE over dark treetops in a sky full of stars', flickr: '50665012948' },
  { slug: 'tacoma', title: 'tacoma', film: false, when: 'July 2020', width: 1600, height: 1066, alt: 'A Toyota Tacoma on a dirt road just after sunset', flickr: '50665835407' },
  { slug: 'orange', title: 'orange', film: false, when: 'April 2020', width: 1600, height: 1200, alt: 'An orange sunset band behind rolling hills', flickr: '50667490172' },
  { slug: 'sierra-road', title: 'sierra road', film: false, when: 'March 2020', width: 900, height: 1600, alt: 'Sunset clouds over a green hillside on Sierra Road', flickr: '49820567088' },
  { slug: 'pink-lemonade', title: 'pink lemonade', film: false, when: 'November 2019', width: 1067, height: 1600, alt: 'A round glass of pink lemonade on a white and pink background', flickr: '49216454276' },
  { slug: 'cityscape', title: 'cityscape', film: false, when: 'October 2019', width: 1600, height: 1067, alt: 'Light trails on a highway at night with a city behind', flickr: '49215972548' },
  { slug: 'skywards', title: 'skywards', film: false, when: 'October 2019', width: 1600, height: 1067, alt: 'Looking straight up a blue glass tower', flickr: '49216693082' },
  { slug: 'emt', title: 'emt', film: false, when: 'October 2019', width: 1600, height: 1067, alt: 'An ambulance driving past a dark building', flickr: '49215972583' },
  { slug: 'glass', title: 'glass', film: false, when: 'October 2019', width: 1067, height: 1600, alt: 'Distorted reflections in a curved glass building', flickr: '49216684882' },
  { slug: 'hard-edges', title: 'hard edges', film: false, when: 'October 2019', width: 951, height: 1426, alt: 'An office tower against a plain blue sky, with a plane above', flickr: '49216454481' },
  { slug: 'lonstar', title: 'lonstar', film: false, when: 'October 2019', width: 1066, height: 1600, alt: 'A lone oak on a golden hill under a blue night sky', flickr: '49215982903' },
  { slug: 'dark-sky', title: 'dark sky', film: false, when: 'October 2019', width: 1067, height: 1600, alt: 'The Milky Way, faint against a dark sky', flickr: '49216480156' },
  { slug: 'roll', title: 'roll', film: false, when: 'October 2019', width: 1600, height: 1067, alt: 'A long exposure of a tumbling blue light on a road at night', flickr: '49216685222' },
  { slug: 'hollister-glow', title: 'hollister glow', film: false, when: 'October 2019', width: 1600, height: 1067, alt: 'A country road and hills glowing before dawn', flickr: '49216480181' },
  { slug: 'gravity', title: 'gravity', film: false, when: 'September 2019', width: 1067, height: 1600, alt: 'A person caught upside down in the middle of a backflip', flickr: '49215976758' },
  { slug: 'eggo', title: 'eggo', film: false, when: 'September 2019', width: 1600, height: 1066, alt: 'A woman in a red floral dress reflected in a mirror lying on grass', flickr: '49215972878' },
  { slug: 'flowers', title: 'flowers!', film: false, when: 'July 2019', width: 1200, height: 1600, alt: 'A yellow dahlia among pink and red ones', flickr: '49725998418' },
  { slug: 'flowers-2', title: 'flowers!', film: false, when: 'July 2019', width: 1200, height: 1600, alt: 'A bright pink dahlia', flickr: '49726546191' },
];

export const flickrUrl = (photo: Photo): string => `https://www.flickr.com/photos/186022573@N06/${photo.flickr}/`;
