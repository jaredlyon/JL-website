---
version: 1
slug: "index-html"
primary_target: "index.html"
related_targets: []
---

Scope: `index.html` (the whole site; seven windows render from its `#content`).
Visitor mode: Experience.

Audience: recruiters, hiring managers and engineers deciding whether to hire or work with Jared, with under a minute; friends explore for the jokes.
Job: learn his role, school and focus within seconds, read work and projects.
Action: open the resume PDF (bottom bar, always one click away, including during boot and the picker).
Proof/content: resume wording verbatim; nine projects plus an archive; one publication.
Constraints: two skins with identical content; typing never required; content readable without JavaScript; reduced motion skips boot, typing and the picker countdown.
Memorable moment: the boot log ends in a two-line picker, and the portfolio opens as an omp session or a tmux session.
Build path: code-led (no image generation in this harness; no comps).
Unresolved: none.

## Direction contract

THESIS: The site is a Linux machine named jare-dev that the visitor logs into, and they choose which program shows the portfolio: omp or tmux. It refuses the scrolling portfolio page with a hero, cards and a headshot circle.
OWN-WORLD: Two skins over one console. omp: Jared's own omp TUI, a GitHub-dark ground (#0d1117), JetBrains Mono, rounded tool boxes with the command set into the top edge, a pink-ruled input pinned above a two-row status dock, one pink session accent, a colour photo. classic: strict black, white and grey, Terminus, a reverse-video tmux bar, a 1-bit dithered portrait. Boot, picker, login and power-off are always the black-and-white console. Text glyphs are the native marks in both.
STORY: A hiring visitor watches the boot, picks omp or classic (or omp opens after eight seconds), lands on a neofetch card stating name, role and school, opens the resume from the bottom bar, and reads work and projects as command output. Curious visitors type and find 26 secrets.
FIRST VIEWPORT: Boot text from the top-left with resume.pdf pinned bottom right, ending in the two-option picker. Then, in omp: a rounded box titled "✓ neofetch" holding a 288 px colour photo beside ten fact rows, a box titled "✓ cat about.md" beneath, the pink-ruled input pinned at the bottom, and under it the dock with resume.pdf in pink at the right of its first row and the seven windows on its second.
FORM: a session with seven windows; signature interaction: a working shell prompt in every window; motion grammar: text appears the way a terminal prints it (typed commands, instant output), and nothing fades or slides. seed: none (pinned) "what if we made a version that more closely resembles how omp's tui looks? content stays the same though, im just asking for a reskin".
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
