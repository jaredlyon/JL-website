# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack
delegated: plain HTML and CSS plus TypeScript, bundled by Vite, no UI framework. Jared left the choice to the implementer; a terminal screen is text in a box and needs no component framework, and content authored as HTML reads without JavaScript. Netlify builds `main` (`npm run build`, publish `dist`).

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
- No analytics or tracking.
- A website cannot read a visitor's browser profile or account name.
- Experience, skills, education and resume-listed projects use the resume's wording verbatim.

## Brand Commitments
- Jared pinned the look in his own words: "a classic black and white terminal"; "when someone opens the page, it should print some funny command line stuff in linux style, before rendering a terminal-style gui for navigation".
- Two skins the visitor chooses between. `omp` (highlighted by default): Jared's own omp TUI, dark-github colours, JetBrains Mono, rounded tool boxes, a pink session accent, a colour photo. `classic`: strict black, white and greys, Terminus, a dithered portrait.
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
Honour `prefers-reduced-motion` (no boot or typing animation). Text contrast at least 4.5:1. Full keyboard operation; every full-screen program has a visible, focusable exit. The theme picker, shown at the start of every new tab or session, has no countdown: it waits until the visitor chooses.
