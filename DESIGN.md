---
name: jare-dev
description: A black-and-white Linux console for Jared Lyon's portfolio.
colors:
  dark-bg: "#000000"
  dark-fg: "#c8c8c8"
  dark-bright: "#ffffff"
  dark-dim: "#8a8a8a"
  light-bg: "#ffffff"
  light-fg: "#2b2b2b"
  light-bright: "#000000"
  light-dim: "#5c5c5c"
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
rounded:
  square: "0px"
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
---

# Design System: jare-dev

## Overview

**Creative North Star: "The jare-dev Linux Console"**

The interface is a crisp virtual console: left-aligned command output, a working prompt, bitmap lettering and a reverse-video tmux bar. Dense text is the material, not decoration around a conventional portfolio. The voice is dry and lightly self-deprecating; actual content stays readable without using the shell.

Black, white and grey carry every ordinary state. Weight, spacing and inversion establish hierarchy rather than a display-size headline or accent colour. The dithered photographic portrait gives the console a human subject without softening its square, character-cell geometry. CRT is an explicit alternate mode, not the default atmosphere.

**Key Characteristics:**
- One character-cell scale per viewport, with bold bright emphasis.
- Flat, full-bleed output with an 80-column reading measure.
- Underlined text actions and reverse-video navigation and focus.
- Pixelated photographic portrait and terminal-native text glyphs.
- Immediate output; short command typing and opt-in terminal programs.

## Colors

The palette is neutral only; the frontmatter records the two theme assignments from `src/tokens.css`.

### Primary

- **Bright ink** (`--bright`): commands, bold headings, labels, errors, hover emphasis and the caret; dark-bright in the default theme and light-bright in light mode. Errors never introduce red.

### Neutral

- **Console ground** (`--bg`): the full screen and control surfaces; dark-bg or light-bg.
- **Working ink** (`--fg`): ordinary prose, links and program text; dark-fg or light-fg. It becomes the background for reverse-video states.
- **Quiet ink** (`--dim`): metadata, hints, dates, permissions, scrollbar thumbs and subdued program text; dark-dim or light-dim.

**The Four Inks Rule.** Use the active theme's background, foreground, bright and dim variables; inversion changes their assignment, not the palette.

Selection uses foreground as its background and console ground as its text. Standard keyboard focus adds a bright one-pixel outline with a two-pixel offset. The portrait has a two-pixel foreground outline with a four-pixel offset. Scrollbars use quiet ink over console ground.

## Typography

**Display and body font:** self-hosted Terminus, regular and bold, with the exact fallback stack in frontmatter. There is no independent display face or headline size.

**Alternate font:** self-hosted IBM VGA 8x16 in CRT mode, followed by Terminus and monospace. Preserve its font-pack attribution in the existing credits.

### Hierarchy

- **Body and labels:** body below 900px, body-desktop from 900px, body-wide from 1800px; line height uses the body token throughout prose and controls.
- **Titles, commands and emphasis:** the current body size with bright ink; headings and semantic emphasis use the emphasis weight. Command lines are bright but need not be bold.
- **Metadata:** the current body size in quiet ink. File dates alone shrink to 0.875em below 720px.
- **Art:** preformatted box-drawing and ASCII art use the art line height and internal horizontal scrolling. Program tables normally retain the body line height.
- **Data:** monospace columns; Minesweeper explicitly requests tabular numerals.

**The One Cell Rule.** Do not add a marketing type ramp; distinguish console roles with weight, ink, whitespace and reverse video.

## Layout

The enhanced page occupies the dynamic viewport (100dvh), with an independently scrolling main area and a content-height navigation row at the bottom. Main padding is half a line vertically and one character horizontally. Output and prompts have a maximum, not fixed, width of 80ch; unused desktop space stays empty on the right.

The portrait/facts display uses a 288px first column, a flexible facts column and a three-character gap. Facts use ten-character labels; ordinary definition rows use sixteen-character labels. Below 720px, the portrait stacks above facts with a one-line gap, facts labels narrow to nine characters, and ordinary definition rows stack label above value.

The bottom bar wraps rather than shrinking text. Below 720px, the session name, clock and file permissions disappear; window names and the resume action remain. File listings change from aligned columns to blocks with a two-character-indented, quiet summary. At the sampled 390px viewport the bar occupied two lines and the page had no horizontal overflow.

Paragraphs, entries and program footer separation follow the one-line rhythm; adjacent bullets are separated by half a line. Wide art scrolls within its own block. Without JavaScript the same content becomes a normal readable document, with navigation above it and three-line section separation.

## Elevation & Depth

The default console is flat: no box shadows, glass or decorative surface gradients. Foreground/background inversion and spacing distinguish states, not simulated elevation.

**The CRT Exception Rule.** Only CRT mode adds scanlines, a vignette and flicker. Its dark-theme text glow is `0 0 .35em color-mix(in srgb, var(--bright) 60%, transparent)`; light CRT disables the text glow. The overlay is fixed and pointer-transparent. Scanlines alternate transparent two-pixel bands with a one-pixel band mixed from console ground at 35%; the vignette starts at 60% and reaches a 70% ground mix at the edge.

## Shapes

Square, borderless text controls and rectangular screen regions are the normal forms. There are no rounded cards or framed portrait circles. One-pixel focus outlines and a login field's bottom rule are functional strokes, not decorative containers. The portrait is a square 144-by-144 pixel canvas displayed at 288px with nearest-neighbour rendering. Text glyphs, box-drawing and block elements are native terminal marks, not a separate illustrated icon family.

## Components

### Text actions

Links and buttons inherit the current type and ink. They are underlined with a 0.15em underline offset; ordinary text buttons have no border or padding. Hover brightens them. Keyboard focus uses reverse video and the standard outline. Program exit buttons also invert on hover. Preserve visible, descriptive labels such as `[copy]`, `[q]` and `[F10 Quit]`; these are actions, not chips.

### Prompt and login field

The shell uses a transparent real input over a visible mirrored command line and block cursor. Focus outlines the prompt in quiet ink; the native caret is bright. The cursor blinks at one second using steps(1), becoming solid under reduced motion. Login instead shows a visible borderless input with a quiet one-pixel bottom rule, limited to 70vw.

### Navigation

The tmux bar uses reversed colours, one-character column gaps and two-character gaps on the right. The current window reverses back to ordinary console colours; a star and `aria-current` identify it. The previous window has a hyphen. Hover uses bold weight without introducing an accent. All seven windows are real links; the resume stays a separate underlined action.

### Output, facts and file listings

Entries are semantic headings, metadata, bullets and link rows, not cards. Bright definition labels and aligned values form the facts display. File names are bright links; permissions and dates are quiet. A command is followed by its output, with wrapping for prose and independent scrolling for wide art.

### Portrait

The labelled square button contains a 1-bit Atkinson-dithered image. On mounting or replay it decodes from noise over one second, with a top-to-bottom bias. Every 250ms its dither is refreshed with pixel noise of plus or minus 10. Eyelid patches blink for 140ms at random intervals of four to seven seconds. Clicking toggles pixel sunglasses over twelve 50ms steps; the slide is a portrait-specific exception, not a navigation transition. Reduced motion disables decode, shimmer and blink and switches sunglasses immediately.

### Boot and special screens

Boot lines start at the top-left; a dim skip instruction and resume link sit at the bottom. The authored sequence lasts four seconds: kernel lines every 80ms, services every 170ms, login typing at 60ms per character and attach typing at 25ms per character. Any key or a non-link click skips it. Reduced motion, a completed session or `?boot=0` bypasses it. Login and power-on reuse the empty console, not a modal.

### Programs and motion

Programs replace the output region with a flexible, independently scrollable body and a wrapping footer of visible exit controls. They retain console type and colours. Pagers use reverse-video status text; music uses text rows, with quarter-line gaps. Minesweeper uses nine columns of three characters, cells at least 1.75em tall (2.25em on phones), a reverse-video cursor and wrapping controls.

Clicked/default commands type over 200ms, then output appears at once; submitted commands run immediately. Streams print at their own program cadence and can finish early through a key. The process monitor updates once per second; matrix frames run every 50ms with an 8% background wash; the train crosses in three seconds. Reduced motion removes command typing and decorative animation, leaves the process display static, disables matrix and prints the train statically. CRT flicker alternates opacity between 1 and 0.97 every 120ms with steps(1), and is disabled under reduced motion. No general fade, slide or hover-transition system exists.

## Do's and Don'ts

### Do:
- **Do** use the four active colour variables for text, controls and canvas drawing.
- **Do** keep output left-aligned and at most 80ch wide.
- **Do** express hierarchy with bright bold ink, quiet metadata and reverse-video state.
- **Do** preserve underlined actions, visible keyboard focus and a visible program exit.
- **Do** honour reduced motion and keep portrait pixels crisp.

### Don't:
- **Don't** introduce accent colours, rounded cards or decorative gradients into the normal console.
- **Don't** replace Terminus with a proportional display face or add a headline-size ramp.
- **Don't** turn terminal text glyphs into an unrelated drawn-icon language.
- **Don't** generalize portrait slides, matrix trails or CRT glow into ordinary interface transitions.
- **Don't** make typing the only route to content or hide the resume behind a command.

Documentation evidence: `src/tokens.css`, `src/style.css`, `src/portrait.css`, `src/portrait.ts`, `src/term/boot.ts`, `src/term/screen.ts`, and the program stylesheets and motion implementations. Live preview sampled at 1440×900 and 390×844, including light and CRT computed styles. The flat-type detector finding is deliberate terminal geometry, not permission to remove semantic headings. No unrelated source defects were repaired by this documentation pass.
