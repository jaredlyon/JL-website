---
name: jare-dev
description: Two visitor-selectable terminal skins for Jared Lyon's portfolio.
colors:
  dark-bg: "#000000"
  dark-fg: "#c8c8c8"
  dark-bright: "#ffffff"
  dark-dim: "#a8a8a8"
  light-bg: "#ffffff"
  light-fg: "#2b2b2b"
  light-bright: "#000000"
  light-dim: "#5c5c5c"
  omp-bg: "#0d1117"
  omp-fg: "#c9d1d9"
  omp-bright: "#f0f6fc"
  omp-dim: "#9da7b3"
  omp-accent: "#58a6ff"
  omp-session: "#f778ba"
  omp-ok: "#3fb950"
  omp-err: "#f85149"
  omp-purple: "#d2a8ff"
  omp-cyan: "#79c0ff"
  omp-bullet: "#f2cc60"
  omp-frame: "#6e7681"
  omp-rule: "#30363d"
  ansi-red: "#ff7b72"
  ansi-green: "#3fb950"
  ansi-yellow: "#d29922"
  ansi-blue: "#58a6ff"
  ansi-purple: "#bc8cff"
  ansi-cyan: "#39c5cf"
  ansi-white: "#b1bac4"
  ansi-grey: "#6e7681"
typography:
  body:
    fontFamily: '"Terminus", ui-monospace, "Cascadia Mono", Menlo, Consolas, monospace'
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.25
  body-desktop:
    fontFamily: '"Terminus", ui-monospace, "Cascadia Mono", Menlo, Consolas, monospace'
    fontSize: "20px"
    fontWeight: 400
    lineHeight: 1.25
  body-wide:
    fontFamily: '"Terminus", ui-monospace, "Cascadia Mono", Menlo, Consolas, monospace'
    fontSize: "24px"
    fontWeight: 400
    lineHeight: 1.25
  emphasis:
    fontWeight: 700
  art:
    lineHeight: 1
  crt:
    fontFamily: '"IBM VGA 8x16", "Terminus", monospace'
  omp-body:
    fontFamily: '"JetBrains Mono", "Terminus", ui-monospace, "Cascadia Mono", Menlo, Consolas, monospace'
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.5
  omp-body-desktop:
    fontFamily: '"JetBrains Mono", "Terminus", ui-monospace, "Cascadia Mono", Menlo, Consolas, monospace'
    fontSize: "17px"
    fontWeight: 400
    lineHeight: 1.5
  omp-body-wide:
    fontFamily: '"JetBrains Mono", "Terminus", ui-monospace, "Cascadia Mono", Menlo, Consolas, monospace'
    fontSize: "20px"
    fontWeight: 400
    lineHeight: 1.5
rounded:
  square: "0px"
  tool: "6px"
spacing:
  column: "1ch"
  columns-pair: "2ch"
  columns-group: "3ch"
  half-line: "0.5lh"
  line: "1lh"
components:
  text-button:
    backgroundColor: "{colors.dark-bg}"
    textColor: "{colors.dark-fg}"
    rounded: "{rounded.square}"
    padding: "0"
  text-button-light:
    backgroundColor: "{colors.light-bg}"
    textColor: "{colors.light-fg}"
  statusbar:
    backgroundColor: "{colors.dark-fg}"
    textColor: "{colors.dark-bg}"
    padding: "0 1ch"
  statusbar-light:
    backgroundColor: "{colors.light-fg}"
    textColor: "{colors.light-bg}"
  portrait:
    width: "288px"
    height: "288px"
    padding: "0"
  omp-tool:
    backgroundColor: "{colors.omp-bg}"
    textColor: "{colors.omp-fg}"
    rounded: "{rounded.tool}"
    padding: "0.75lh 1ch 0.25lh"
  omp-composer:
    backgroundColor: "{colors.omp-bg}"
    textColor: "{colors.omp-fg}"
    rounded: "{rounded.square}"
    padding: "0.25lh 1ch"
  omp-dock:
    backgroundColor: "{colors.omp-bg}"
    textColor: "{colors.omp-dim}"
    padding: "0.25lh 1ch 0.5lh"
---

# Design System: jare-dev

## Overview

**Creative North Star: "The jare-dev Linux Console"**

The interface is a Linux console with two visitor-selectable skins over the same content, commands and seven windows. Classic is the crisp bitmap tmux session: left-aligned command output, a working prompt and a reverse-video bar. Omp resembles Jared's own dark-github TUI: rounded command frames, JetBrains Mono, a pink-ruled composer and a two-row status dock. Dense text is the material, not decoration around a conventional portfolio. The voice is dry and lightly self-deprecating; actual content stays readable without using the shell.

Classic uses black, white and grey, a dithered portrait and square character-cell geometry. Omp uses a GitHub-dark ground, semantic coloured inks, one pink session accent and the real colour photo. Both establish hierarchy through ink, weight and spacing rather than a marketing-size headline. Boot, picker, login, power-off and detached screens always use the classic console tokens; omp styling applies only to the attached session. Light and CRT are classic-only modes.

**Key Characteristics:**
- Two skins, identical content and persistent scrollback; switching does not reset a window.
- One character-cell scale per skin and viewport, with semantic headings but no display-size ramp.
- Classic: four neutral inks, two-character output indent and reverse-video tmux navigation.
- Omp: command tool boxes, pink-ruled sticky input and a two-row status dock.
- Square photographic portraits: dithered interactive pixels in classic, colour photo in omp.
- Immediate output; short command typing and opt-in terminal programs.

## Colors

The frontmatter records classic dark/light assignments and omp's dark-github inks from `src/tokens.css`, plus the ANSI palette strip from `src/skin-omp.css`.

### Primary

- **Classic bright ink** (`--bright`): commands, bold headings, labels, errors, hover emphasis and the caret; dark-bright or light-bright. Classic errors never introduce red.
- **Omp session pink** (`--session`): the single session accent, used for composer rules, the session mark, the current window and resume action.
- **Omp GitHub blue** (`--accent`): links, section headings, copy actions, keyboard focus outlines and the running command border. It is functional ink, not another session accent.

### Secondary

- **Omp purple** (`--purple`): bold semantic emphasis, definition labels and the secrets counter.
- **Omp cyan** (`--cyan`): the working-directory segment.
- **Omp bullet gold** (`--bullet`): list markers.
- **Omp success / error** (`--ok`, `--err`): completed / failed command marks; error text and failed frames use error ink.

### Neutral

- **Console ground / working ink / quiet ink** (`--bg`, `--fg`, `--dim`): screen, prose and metadata. Classic dark metadata now uses dark-dim; classic light retains light-dim.
- **Omp ground / working ink / bright ink / quiet ink**: omp-bg, omp-fg, omp-bright and omp-dim. Quiet ink is readable metadata and italic terminal hints, not the darker frame ink.
- **Omp frame / rule** (`--frame`, `--rule`): border and separator inks only, never reading text. Box-drawing divider glyphs, dock separator glyphs and scrollbar chrome count as separators, not labels.

**The Four Inks Rule.** In classic and console screens, use the active theme's background, foreground, bright and dim variables; inversion changes their assignment, not the palette. Omp's attached session uses its separate semantic inks.

Selection uses foreground as its background and ground as its text. Standard keyboard focus retains inversion and a one-pixel outline with a two-pixel offset: bright in classic, accent in omp. The classic portrait has a two-pixel foreground outline with a four-pixel offset.

The omp facts palette is an eight-character, hard-edged strip of equal ANSI swatches, in frontmatter order from ansi-red through ansi-grey. These eight colours are a terminal palette sample, not additional body-text roles or a decorative surface gradient.

## Typography

**Classic display and body font:** self-hosted Terminus, regular and bold, with the exact fallback stack in frontmatter. There is no independent display face or headline size.

**Omp display and body font:** self-hosted JetBrains Mono, regular, italic and bold, with Terminus as the first fallback. Preserve its SIL OFL credit alongside the other font credits.

**Alternate font:** self-hosted IBM VGA 8x16 in classic CRT mode, followed by Terminus and monospace. Preserve its font-pack attribution in the existing credits.

### Hierarchy

- **Body and labels:** classic uses body (16px), body-desktop (20px) from 900px and body-wide (24px) from 1800px, at line-height 1.25. Omp uses omp-body (15px), omp-body-desktop (17px) and omp-body-wide (20px) at those same breakpoints, at line-height 1.5.
- **Titles, commands and emphasis:** inherit the active body size. Classic uses bright ink; omp uses blue section headings, purple semantic emphasis and ordinary foreground command titles, with separate status marks.
- **Metadata:** the current body size in quiet ink; omp terminal hints may be italic. File dates alone shrink to 0.875em below 720px.
- **Art:** preformatted box-drawing and ASCII art use the art line height and internal horizontal scrolling. Program tables normally retain the body line height.
- **Data:** monospace columns; Minesweeper explicitly requests tabular numerals.

**The One Cell Rule.** Do not add a marketing type ramp; each skin uses one body size per viewport and distinguishes roles with weight, ink, whitespace and state. The flat hierarchy is deliberate, not permission to remove semantic headings.

## Layout

The enhanced page occupies the dynamic viewport (100dvh), with an independently scrolling main area and content-height navigation at the bottom. Main padding is half a line vertically and one character horizontally. Classic output and prompts have a maximum width of 82ch, allowing 80-column output inside the 2ch command-output indent. Omp buffers use 84ch; their tool boxes replace the output indent. Articles and facts retain an 80ch maximum reading measure. Unused desktop space stays empty on the right.

Omp's terminal window is a flex column with a growing buffer. Its full-width sticky composer sits immediately above the dock, stays visible during a running command and does not reserve a marketing footer region. Classic hides the prompt while busy. Command frames have 1.25lh top and half-line bottom margins; classic command groups have a half-line bottom margin.

The portrait/facts display uses a 288px first column, a flexible facts column and a three-character gap. Facts use ten-character labels; ordinary definition rows use sixteen-character labels. Below 720px, the portrait stacks above facts with a one-line gap, facts labels narrow to nine characters, and ordinary definition rows stack label above value.

The bottom bar wraps rather than shrinking text. Classic is a reverse-video row. Omp uses a two-row grid: session, working directory, secrets and resume above; seven windows and the theme switch below. Below 720px, session and auxiliary segments disappear, the omp dock becomes wrapping flex with 1.5ch gaps and no dot separators, and classic hides its clock. Window names, theme switch and resume remain available. File listings change from aligned columns to blocks with a two-character-indented, quiet summary.

Paragraphs, entries and program footer separation follow the one-line rhythm; adjacent bullets are separated by half a line. Wide art scrolls within its own block. Without JavaScript the same content becomes a normal readable document, with navigation above it and three-line section separation.

## Elevation & Depth

Both skins are flat: no box shadows, glass or decorative surface gradients. Classic uses inversion and spacing; omp uses thin command frames and semantic border state, not simulated elevation. The ANSI strip is a hard-edged palette sample, not a depth treatment.

**The CRT Exception Rule.** Only classic CRT mode adds scanlines, a vignette and flicker. Its dark-theme text glow is `0 0 .35em color-mix(in srgb, var(--bright) 60%, transparent)`; light CRT disables the text glow. The overlay is fixed and pointer-transparent. Scanlines alternate transparent two-pixel bands with a one-pixel band mixed from console ground at 35%; the vignette starts at 60% and reaches a 70% ground mix at the edge. Omp never enables CRT or light mode; switching back to classic restores the stored choices.

## Shapes

Classic and console screens retain square, borderless text controls and rectangular screen regions: no rounded cards or framed portrait circles. Omp introduces only the native tool-box silhouette: a one-pixel frame with gently rounded 6px corners, a command title set into its top edge and otherwise square text controls. Focus outlines and login/composer rules are functional strokes. Both portraits are square: classic is a 144-by-144 pixel canvas displayed at 288px with nearest-neighbour rendering; omp displays the colour photo at 288px, constrained to the available width. Text glyphs, box-drawing and block elements are native terminal marks, not a separate illustrated icon family.

## Components

### Text actions

Links and buttons inherit the current type. They are underlined with a 0.15em underline offset; ordinary text buttons have no border or padding. Classic uses working ink; omp links and copy actions use accent blue, but program and Minesweeper buttons keep foreground ink. Hover brightens actions. Keyboard focus retains reverse video and the skin's outline. Program exit buttons also invert on hover. Preserve visible, descriptive labels such as `[copy]`, `[q]` and `[F10 Quit]`; these are actions, not chips.

### Prompt and login field

The shell uses a transparent real input over a visible mirrored command line and block cursor. Classic focuses with a quiet outline and a bright native caret. Omp's sticky composer has one-pixel pink top and bottom rules, quarter-line vertical and one-character horizontal padding, a pink caret and no focus outline on the composer itself. Its cursor is filled and blinks when focused, hollow and steady when unfocused. Cursor blinking uses one-second steps and becomes solid under reduced motion. Login always uses the console's visible borderless input with a quiet one-pixel bottom rule, limited to 70vw.

### Navigation

Classic's tmux bar uses reversed colours, one-character column gaps and two-character gaps on the right. The current window reverses back to ordinary console colours; a star and `aria-current` identify it. The previous window has a hyphen. Hover uses bold weight without introducing an accent.

Omp's dock uses the screen ground, quiet labels and no clock. The first row reads `π jare-dev · ▪ <cwd> · ◫ <found>/26 secrets`, with optional real status text and `resume.pdf` in pink at the right. The second row holds seven numbered window links and the theme switch. Dot separators use frame ink; path is cyan and secrets purple. The current window is pink and bold, without a reverse-video background; window hover brightens and underlines. Both skins keep real window links, an underlined theme switch and a separate one-click resume action.

### Output, facts and file listings

Entries are semantic headings, metadata, bullets and link rows, not portfolio cards. Definition labels and aligned values form the facts display. File names are bright in classic and blue in omp; permissions and dates are quiet. Prose wraps; wide art scrolls independently.

Each non-empty command groups its prompt/title and output. Classic leaves the command prompt visible and indents only its output by 2ch; out-of-command hints remain unindented. Omp places output inside a tool box: one-pixel frame, 6px radius, padding of 0.75lh 1ch 0.25lh, with no additional output indent. Its title crosses the top edge after three character cells, hides the shell prefix and truncates with ellipsis. Completed titles show a success-green `✓`, running titles a quiet `…` with a blue frame, and failed titles a red `✗` with a red frame. Below 720px horizontal box padding becomes half a character and the title starts one character in. Empty prompt lines are hidden only in omp.

### Portrait

Classic's labelled square button contains a 1-bit Atkinson-dithered image. On mounting or replay it decodes from noise over one second, with a top-to-bottom bias. Every 250ms its dither is refreshed with pixel noise of plus or minus 10. Eyelid patches blink for 140ms at random intervals of four to seven seconds. Clicking toggles pixel sunglasses over twelve 50ms steps; the slide is a portrait-specific exception, not a navigation transition. Reduced motion disables decode, shimmer and blink and switches sunglasses immediately.

Omp shows the real colour photo, with no click behaviour or sunglasses. It shares the crop with the dithered portrait; the 576px asset is displayed at 288px. Switching skins exchanges the visible portrait without replacing the surrounding facts.

### Boot and special screens

Boot, picker, login, power-off and detached screens always retain the classic console tokens, never omp frames or pink chrome. Boot lines start at the top-left; the skip instruction and one-click resume sit at the bottom. Kernel cadence is 80ms, service cadence 170ms and login typing 60ms per character. Returning visitors launch their chosen skin with a command typed at 25ms per character: `omp --continue` or `tmux attach -t portfolio`. Reduced motion and a completed session skip the ordinary boot.

At the start of every new tab or session the two-button theme picker replaces the attach line at 3250ms; an early skip reveals it immediately. The last chosen skin (omp for new visitors) is highlighted, and the picker waits until the visitor chooses; there is no countdown. Reloads, `?boot=0` and in-session reboots skip it once a skin is chosen. Buttons use plain console text and reverse-video selection; clicking, tapping or pressing 1/2 chooses a skin. Arrow keys move focus; Enter/Space activate the focused choice. The skip instruction disappears while the picker is shown, but the resume remains. `?theme=omp|classic`, the bottom-bar switch and `theme omp|classic` offer alternate entry points. Login and power-on reuse the empty console, not a modal.

### Programs and motion

Programs replace the output region with a flexible, independently scrollable body and a wrapping footer of visible exit controls. They inherit the active skin's type and base colours. Pagers use reverse-video status text; music uses text rows, with quarter-line gaps. Minesweeper uses nine columns of three characters, cells at least 1.75em tall (2.25em on phones), a reverse-video cursor and wrapping controls; its buttons are not blue link controls.

Clicked/default commands type over 200ms, then output appears at once; submitted commands run immediately. Streams print at their own program cadence and can finish early through a key. The process monitor updates once per second; matrix frames run every 50ms with an 8% background wash; the train crosses in three seconds. Reduced motion removes command typing and decorative animation, leaves the process display static, disables matrix and prints the train statically. CRT flicker alternates opacity between 1 and 0.97 every 120ms with steps(1), and is disabled under reduced motion. No general fade, slide or hover-transition system exists.

## Do's and Don'ts

### Do:
- **Do** use the four active colour variables in classic and console screens, and the documented semantic inks in omp.
- **Do** keep output left-aligned: classic 82ch buffers with 2ch output indent; omp 84ch buffers with framed output; article text at most 80ch.
- **Do** express hierarchy with weight, readable metadata and the active skin's ink and state vocabulary.
- **Do** preserve underlined actions, visible keyboard focus, the theme switch and a visible program exit.
- **Do** honour reduced motion, keep classic portrait pixels crisp and preserve the colour photo in omp.

### Don't:
- **Don't** introduce accent colours, rounded cards or decorative gradients into classic or console screens.
- **Don't** use omp frame or rule ink for reading text, or turn the ANSI palette strip into extra interface accents.
- **Don't** replace either skin's monospace face with a proportional display face or add a headline-size ramp.
- **Don't** turn terminal text glyphs into an unrelated drawn-icon language.
- **Don't** generalize portrait slides, matrix trails or classic CRT glow into ordinary interface transitions.
- **Don't** make typing the only route to content or hide the resume behind a command.

Documentation evidence: `src/tokens.css`, `src/skin-omp.css`, `src/style.css`, `src/term/boot.ts`, skin application in `src/state.ts` and `src/term/screen.ts`, and the durable Brand Commitments in `PRODUCT.md`. Existing portrait/program rules are retained. The flat-type detector finding is deliberate terminal geometry; the explicitly chosen terminal glyph language is not an unrelated icon system. No unrelated source defects are canonized or repaired by this documentation pass.
