---
version: 1
slug: "index-html"
primary_target: "index.html"
related_targets: []
---

Scope: `index.html` (the whole site; seven tmux windows render from its `#content`).
Visitor mode: Experience.

Audience: recruiters, hiring managers and engineers deciding whether to hire or work with Jared, arriving from a resume, LinkedIn or GitHub link with under a minute; friends explore for the jokes.
Job: learn his role, school and focus within seconds, read work and projects.
Action: open the resume PDF (status bar, always one click away, including during boot).
Proof/content: resume wording verbatim; nine projects plus an archive; one publication. No testimonials or metrics exist.
Constraints: strict black/white/greys; typing never required; content readable without JavaScript; reduced motion skips boot and typing.
Memorable moment: the four-second boot log with jokes, then a dithered portrait that decodes in from noise and puts on pixel sunglasses when clicked.
Build path: code-led (no image generation in this harness; no comps).
Unresolved: none.

## Direction contract

THESIS: The site is a Linux machine named jare-dev that the visitor logs into. It refuses the scrolling portfolio page with a hero, cards and a headshot circle.
OWN-WORLD: A Linux virtual console in strict black, white and grey. Terminus bitmap type, a reverse-video tmux status bar, a block cursor, box-drawing rules and a 1-bit dithered portrait. Text glyphs (box-drawing, block elements, ►, ♪, ●) are this world's native marks. No colour, no rounded cards, no drawn icons.
STORY: A hiring visitor watches a four-second boot, lands on a neofetch card stating name, role and school, opens the resume from the status bar, and reads work and projects as command output. Curious visitors type and find 26 secrets.
FIRST VIEWPORT: Boot text fills the screen from the top-left for four seconds with resume.pdf pinned at the bottom right. Then a tmux status bar spans the bottom (seven windows, resume.pdf at the right); at the top-left the neofetch command, a 288 px dithered portrait beside ten fact rows, and the about paragraph beneath, wrapped at 80 columns.
FORM: a tmux session with seven windows; signature interaction: a working shell prompt in every window; motion grammar: text appears the way a terminal prints it (typed commands, instant output), and nothing fades or slides. seed: none (pinned) "a classic black and white terminal"; "when someone opens the page, it should print some funny command line stuff in linux style, before rendering a terminal-style gui for navigation".
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
