# Waffle 98

My personal site, [jaredalyon.dev](https://jaredalyon.dev), as a Windows 98 desktop. My live AI coding agents run across the top of it as San Francisco trains.

![The Waffle 98 desktop: trains crossing the top, the art gallery changing pieces, and Minesweeper opening from the Start menu](docs/readme/demo.gif)

I'm Jared Lyon, an ML/AI engineer. The resume is [one click away](https://jaredalyon.dev/resume).

## What is inside

| Program | What it does |
|---|---|
| [WordPad](https://jaredalyon.dev/resume) | My resume, work history, education and project write-ups |
| [My Projects](https://jaredalyon.dev/projects) | A folder of project write-ups, with pictures and links to the code |
| [ASCII Art Gallery](https://jaredalyon.dev/gallery) | Seven animated pieces drawn with text characters |
| [Photos](https://jaredalyon.dev/photos) | A contact sheet of my film and digital photos |
| [Media Player](https://jaredalyon.dev/films) | Short films I worked on, with my role on each |
| [Winamp](https://jaredalyon.dev/winamp) | My playlist, played through Spotify's embedded player |
| [Minesweeper](https://jaredalyon.dev/minesweeper) | Three levels, chording and best times |
| [Disk Defragmenter](https://jaredalyon.dev/defrag) | A year of my GitHub contributions, sorted block by block |
| [System Monitor](https://jaredalyon.dev/sysmon) | Live readings from the DGX Spark in my home lab |
| [Internet Explorer](https://jaredalyon.dev/ie) | A few pages of a 1998 web |
| [Outlook Express](https://jaredalyon.dev/contact) | A contact form |
| [Terminal](https://terminal.jaredalyon.dev) | The original text version of the site |

There are also Notepad, Find, Run, Help, Display Properties, screen savers and a Recycle Bin. A few secrets are hidden around the desktop. My Computer keeps count.

## ASCII Art Gallery

| | | |
|---|---|---|
| [![Koi Pond](docs/readme/koi-pond.webp)](https://jaredalyon.dev/gallery/koi-pond) | [![Fireworks over the Bay](docs/readme/fireworks.webp)](https://jaredalyon.dev/gallery/fireworks) | [![Baker Beach](docs/readme/baker-beach.webp)](https://jaredalyon.dev/gallery/baker-beach) |
| **Koi Pond.** Click to feed the koi. | **Fireworks over the Bay** | **Baker Beach.** Drag to draw in the sand. |
| [![Rose](docs/readme/rose.webp)](https://jaredalyon.dev/gallery/rose) | [![Jellyfish](docs/readme/jellyfish.webp)](https://jaredalyon.dev/gallery/jellyfish) | [![Currents](docs/readme/currents.webp)](https://jaredalyon.dev/gallery/currents) |
| **Rose.** Each of seven roses is printed in its own poem. | **Jellyfish** | **Currents** |
| [![Cherry Blossom](docs/readme/cherry-blossom.webp)](https://jaredalyon.dev/gallery/cherry-blossom) | | |
| **Cherry Blossom** | | |

Each piece is a scene model in plain TypeScript plus the cheapest way to draw it:

| Piece | How it is drawn |
|---|---|
| Koi Pond | One texture holds every cell's colour and mark; a WebGL fragment shader shapes the marks |
| Baker Beach | One texture holds every cell's letter and colour; the shader reads the letters from an atlas |
| Fireworks | Every spark is one WebGL point, placed and turned freely instead of sitting on a grid |
| Rose | Petal surfaces are computed on the CPU and uploaded as a texture; about 50,000 letters ride on them, one WebGL2 point each, with a shadow map |
| Currents | A first shader pass picks each cell's character; a second draws it |
| Jellyfish | 2D canvas text, one call per letter |
| Cherry Blossom | Letters are drawn once per colour, then copied into a single image each frame |

Every piece also works as a screen saver, and holds still for visitors who prefer reduced motion.

## Agent Transit

The strip at the top is [herdr-sfmta](https://github.com/jaredlyon/herdr-sfmta), my layout for the Herdr terminal app, running in the browser. Each train is one of my coding agents. Moving means working, stopped at a red signal means waiting for me, and parked means idle.

```mermaid
flowchart LR
  A[Coding agents on a DGX Spark] --> B[Publisher<br>feed/publisher]
  B -->|pushes a snapshot when something changes| C[Cloudflare Worker<br>feed/worker]
  C -->|polled every 10 s| D[Trains in the browser]
  C --> E[System Monitor]
```

Nothing connects in to my home network: the publisher only pushes out. The Worker keeps the latest snapshot and nothing else about the agents. When the feed goes quiet, the strip says so instead of pretending.

## The terminal

The site began as a terminal, and it still runs at [terminal.jaredalyon.dev](https://terminal.jaredalyon.dev) and inside the desktop's Terminal window. It has three skins over the same shell and the same text.

| omp | classic | crt |
|---|---|---|
| ![The omp skin](docs/readme/terminal-omp.webp) | ![The classic skin](docs/readme/terminal-classic.webp) | ![The crt skin](docs/readme/terminal-crt.webp) |

## How it is built

- Plain TypeScript, HTML and CSS, bundled by Vite. No UI framework and no runtime dependencies.
- The root `index.html` is the only source of written content. The terminal renders it directly, and a Vite plugin copies it into the desktop, so both sites always say the same thing. It also reads fine without JavaScript.
- Every program has its own address, and the build writes a page for each one, with its own title and link preview.
- Cloudflare Pages builds `main` twice: once for the desktop, once for the terminal.

```text
index.html, src/     the terminal, and all written content
desktop/src/         the desktop: window manager, shell, programs, art
desktop/src/apps/    one file per program
desktop/src/data/    photos, films, playlist, contributions
feed/                the live feed: publisher and Worker
functions/, server/  byte ranges for the site's audio
tools/               scripts that draw the wallpapers and refresh data
```

## Run it

Needs Node 24 or newer.

```sh
npm install
npm run dev:desktop   # the desktop, http://localhost:5174
npm run dev           # the terminal, http://localhost:5173
npm run check         # types
npm test              # tests
npm run build         # both sites, into dist/ and dist-terminal/
```

To see the trains without the live feed, run `VITE_SFMTA_MODE=demo npm run dev:desktop`.

## Credits and licences

The code and my pixel art are [MIT licensed](LICENSE). That does not cover:

- the photos, film posters and portrait
- the resume and the written content
- the audio in `public/currents`
- herdr-sfmta's art in `public/sfmta`, which is [CC BY 4.0](desktop/src/sfmta/vendor/LICENSE-ART)

Fonts and styles by others:

- [98.css](https://github.com/jdan/98.css) by Jordan Scales, MIT
- W95FA by FontsArena, SIL OFL 1.1
- Terminus by Dimitar Zhekov, TTF build by Tilman Blumenbach, SIL OFL 1.1
- JetBrains Mono by JetBrains, SIL OFL 1.1
- IBM 3270 font by Ricardo Bánffy and contributors, BSD 3-Clause and SIL OFL 1.1

This is a tribute. It is not affiliated with Microsoft, Winamp or Spotify, and it uses none of their artwork.
