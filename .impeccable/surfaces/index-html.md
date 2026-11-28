---
version: 1
slug: "index-html"
primary_target: "index.html"
related_targets: []
---

Scope: `index.html` (the whole site; seven sections render from its `#content`).
Visitor mode: Experience.

Audience: recruiters, hiring managers and engineers deciding whether to hire or work with Jared, with under a minute; friends explore for the jokes.
Job: learn his role, school and focus within seconds, read work and projects.
Action: open the resume PDF (bottom bar, always one click away, including during boot and the picker).
Proof/content: resume wording verbatim; nine projects plus an archive; one publication.
Constraints: three skins with identical content; typing never required; content readable without JavaScript; reduced motion skips boot, typing, print animations and the crt power-on; any key, click or scroll finishes a print animation.
Memorable moment: the boot log ends in a three-line picker, and the portfolio opens as an omp session, a tmux session or a green-phosphor terminal that prints character by character.
Build path: code-led (no image generation in this harness; no comps).
Unresolved: none.

## Direction contract

THESIS: The site is a Linux machine named jare-dev that the visitor logs into, and they choose which terminal shows the portfolio: omp, tmux or a 1980s phosphor tube. It refuses the scrolling portfolio page with a hero, cards and a headshot circle.
OWN-WORLD: Three skins over one console. omp: Jared's own omp TUI, a GitHub-dark ground (#0d1117), JetBrains Mono, rounded tool boxes with the command set into the top edge, a pink-ruled input pinned above a two-row status dock, one pink session accent, a colour photo. classic: strict black, white and grey, Terminus, a reverse-video tmux bar, a 1-bit dithered portrait. crt: a 1980s strategic-command terminal, green phosphor (#33ff66) on a near-black tube, the IBM 3270 typeface, emphasis by brightness instead of bold, capitals on the bar, headings and labels, a Zulu-time clock, soft scanlines, glow and darkened rounded corners, the dithered portrait in green; no insignia, radiation symbols or launch jokes. Boot, picker, login and power-off are always the black-and-white console. Text glyphs are the native marks in all three.
STORY: A hiring visitor watches the boot, picks omp, classic or crt, lands on a neofetch card stating name, role and school, opens the resume from the bottom bar, and reads work and projects as command output that prints under what came before, in one scrollback they can scroll all the way up. Curious visitors type and find 26 secrets.
FIRST VIEWPORT: Boot text from the top-left with resume.pdf pinned bottom right, ending in the three-option picker. Then the first print stays at the top of the screen; in omp: a rounded box titled "✓ neofetch" holding a 288 px colour photo beside ten fact rows, a box titled "✓ cat about.md" beneath, the pink-ruled input pinned at the bottom, and under it the dock with resume.pdf in pink at the right of its first row and the seven sections on its second.
FORM: one terminal with one scrollback and seven sections; signature interaction: a working shell prompt, and tabs that type their command into it; motion grammar: text appears the way each skin's real terminal prints it (omp grows a running tool box line by line, classic lands in a fast line burst, crt prints characters behind a block cursor), nothing fades or slides, and the crt tube powers on and off. seed: none (pinned) "let's split it out into it's own theme, and adjust its look and font to actually reflect that of, like, idk, a 80s nuclear missile terminal".
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
