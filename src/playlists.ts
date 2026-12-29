/** Jared's Spotify playlists, for Winamp on the desktop and `music` in the terminal. Spotify supplies the songs. */
export const PLAYLISTS = [
  { id: '2cRr837yl06G3pcJzVfipE', name: 'bumper to bumper' },
  { id: '20qUfTEvKfNHMa0Zkbl4gP', name: 'a contextual approach that is both agentic and eclectic' },
  { id: '4NcwnrikyRj8D4N4evzHaI', name: 'midnight set' },
  { id: '4vFoZPLprOLlg98J70VAbs', name: 'am set' },
  { id: '4baGlZDqjvQPFv0siNpaE8', name: 'living in a toyota century' },
  { id: '6RChgY5UMDrBDqcI1EqE6r', name: 'woogie.wav' },
  { id: '7up5DFBnPrj1KqCseLiIAm', name: 'wave.fm' },
  { id: '5hnFMZEEC4v8cedIx0iut9', name: "jare's moving camry" },
] as const;

export const playlistUrl = (id: string) => `https://open.spotify.com/playlist/${id}`;
