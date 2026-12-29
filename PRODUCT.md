# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack
delegated: plain HTML and CSS plus TypeScript, bundled by Vite, no UI framework. Jared left the choice to the implementer; a terminal screen is text in a box and needs no component framework, and content authored as HTML reads without JavaScript. Cloudflare Pages builds `main` as two projects: the Waffle 98 desktop (`desktop/`, `vite.desktop.config.ts`, `npm run build:desktop` → `dist`) at `jaredalyon.dev`, and the terminal (`index.html`, `src/`, `vite.terminal.config.ts`, `npm run build:terminal` → `dist-terminal`) at `terminal.jaredalyon.dev`. The desktop build writes one HTML page per address (`desktop/pages.ts`), each with its own title and link preview, plus `404.html`, `sitemap.xml` and `robots.txt`; the terminal relies on Pages' single-page fallback.

## Waffle 98 desktop
Since December 2026 the site opens as "Waffle 98", a Windows 98-style desktop. Jared on the terminal: "the terminal makes it too hard to read anything", so the desktop prioritizes readable documents and visual fun. Spec: `/home/jlyon/work/WAFFLE98_DESIGN.md`.
- The terminal is unchanged: same code, same content, opened from the Terminal icon (an iframe of `terminal.jaredalyon.dev`).
- Every homepage visit opens with the ASCII Art Gallery front and centre, About Me to its left and Resume.doc to its right, in the arrangement Jared set by hand (phones and narrow screens open Resume.doc alone). Windows size themselves to the screen.
- The default wallpaper is Baker Beach: pixel art of Jared's own film photo, drawn by `tools/wallpaper/draw.py`, shown at whole device pixels per art pixel.
- Icons sit in groups (resume top left, work tools top right, fun bottom left, Recycle Bin bottom right); visitors can drag them, and Arrange Icons restores the groups.
- Seven best projects get their own `.exe` icons with custom pixel art, in a loose cluster in the sky over the Marin headland (`desktop/src/projects.ts`); each opens its write-up, which has a View on GitHub button. The landing windows cover the cluster until moved.
- The Start menu follows Windows 98: Programs (Projects, Games, Accessories with System Tools, Internet), Favorites, Documents, Hobbies, Find, Help (no credits) and Run…, which opens apps by name and has a few joke commands.
- The terminal's `index.html` stays the only content source; the desktop copies its `#content` at build time (`desktop/vite-content-plugin.ts`) and reads the `data-path` articles into windows.
- Every section is an app: WordPad documents, Explorer folders, System Properties, Add/Remove Programs (skills), Outlook Express (contact), Internet Explorer (a few 1998-style pages), Winamp (eight of his Spotify playlists through Spotify's own player, a random one first on each visit; the list is `src/playlists.ts`, shared with the terminal's `music`; the site hosts no songs), Minesweeper, Photos (his 32 public Flickr photos), Media Player (films he worked on, roles from his LinkedIn), Disk Defragmenter (a year of his public GitHub contributions; refresh with `tools/commits/update.py`), System Monitor (live readings from waffle), Notepad, an ASCII Art Gallery (Koi Pond, which is also the default screen saver, Fireworks over the Bay, Baker Beach, Rose, Jellyfish, Currents, built for Chris Zazueta's site, and Cherry Blossom; each one can be the screen saver and has its own address), Recycle Bin and the Terminal.
- Finding all six secrets unlocks the Neowise wallpaper, pixel art of his own photo (`tools/wallpaper/neowise.py`).
- The top strip is herdr-sfmta running in the browser (vendored by `scripts/sync-sfmta.sh`, drawn through a DOM `gpui-kit` shim). It shows Jared's live coding agents at full fidelity (titles, branches and space names are public by his choice), fed by `feed/publisher` on waffle-spark pushing to the `feed/worker` Cloudflare Worker at `feed.jaredalyon.dev`. The same snapshot carries the System Monitor readings (GPU, memory, uptime, a rounded count of agent requests). The Worker also delivers the contact form to his inbox. It is the site's only backend; it keeps one snapshot, and for the form's limits a salted hash of a sender's IP for one hour.
- Original pixel icons and art, the W95FA font (OFL) and 98.css (MIT); no Microsoft assets.

## Users
People deciding whether to hire or work with Jared Lyon: recruiters, hiring managers and engineers, usually arriving from a resume, LinkedIn or GitHub link and giving the site under a minute. Friends and fellow engineers are a secondary audience who explore for fun.

## Product Purpose
Jared's personal site. It states who he is and what he does, keeps his resume one click away, and lets a visitor read his experience and projects. Success: a hiring visitor learns his role, school and focus within seconds and opens the resume or contacts him.

## Positioning
ML/AI engineer who builds LLM agents and RAG systems for a living, runs his own GPU hardware at home, and lives in the terminal.

## Operating Context
Visitors arrive on desktop and phone browsers from links in applications and profiles. Jared can send a personalised link (`?user=<name>`).

## Capabilities and Constraints
- Sections: home, work, projects, skills, school, fun, contact; a resume PDF; hidden easter-egg commands.
- The availability statement is deliberately quiet: "always happy to talk about interesting ML/AI work". No job-hunting claim.
- No tracking. Cloudflare Web Analytics (no cookies, no personal profiles) is on, by Jared's choice in December 2026. Nothing else third-party loads until a visitor opens the program that needs it.
- A website cannot read a visitor's browser profile or account name.
- Experience, skills, education and resume-listed projects use the resume's wording verbatim.

## Brand Commitments
- Jared pinned the look in his own words: "a classic black and white terminal"; "when someone opens the page, it should print some funny command line stuff in linux style, before rendering a terminal-style gui for navigation".
- Three skins the visitor chooses between. `omp` (highlighted by default): Jared's own omp TUI, dark-github colours, JetBrains Mono, rounded tool boxes, a pink session accent, a colour photo. `classic`: strict black, white and greys, Terminus, a dithered portrait. `crt`: a 1980s strategic-command terminal on a green-phosphor tube: the IBM 3270 typeface, emphasis by brightness instead of bold, capitals on the bar, headings and labels, a Zulu-time clock, soft scanlines and glow. No insignia, radiation symbols or launch jokes.
- One terminal, one scrollback: tabs and typed commands print under what is already there and land at the end, and the whole history stays scrollable. The first print after boot stays at the top.
- Output prints the way each skin's real counterpart does: omp grows a running tool box line by line, classic lands in a fast line burst, crt prints characters behind a block cursor. Capped at about half a second (crt two seconds); any key, click or scroll finishes it.
- Jared on the third skin: "let's split it out into it's own theme, and adjust its look and font to actually reflect that of, like, idk, a 80s nuclear missile terminal". On the flow: "typing in commands and clicking the tabs at the bottom of all themes should push existing content up in the 'terminal' and just reprint the result - as if the user was on an actual terminal".
- Boot, theme picker, login and power-off screens are always the black-and-white console. Host name `jare-dev`.
- Jared on the second skin: "looks sick, but it's not very legible. what if we made a version that more closely resembles how omp's tui looks? content stays the same though, im just asking for a reskin".
- Voice: dry, nerdy, lightly self-deprecating; nothing a recruiter would wince at.

## Evidence on Hand
- Resume: Google Doc `1YLYs_4Mnw0AMs1txNsW99vAyzX4o-Dq9evxJ7tTETQk`, exported to `public/resume_jared_lyon.pdf`.
- Photo: `assets-src/website-pic.jpg`.
- Public repos under https://github.com/jaredlyon; one publication (doi:10.3389/fimmu.2024.1439434).
- No testimonials, client names or usage metrics exist; do not invent any.

## Product Principles
1. The resume is always one click away.
2. Typing is never required; everything is clickable and tappable.
3. Facts match the resume; jokes never state false facts about Jared's work.
4. The content reads without JavaScript.

## Accessibility & Inclusion
Honour `prefers-reduced-motion` (no boot or typing animation). Text contrast at least 4.5:1. Full keyboard operation; every full-screen program has a visible, focusable exit. The theme picker, shown at the start of every new tab or session, has no countdown: it waits until the visitor chooses. Print animations and the crt power-on are off under reduced motion.
