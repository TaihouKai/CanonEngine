---
name: CanonEngine
description: A narrative world engine. AI writes the story; CanonEngine runs the world.
colors:
  paper: "#f2f4f7"
  paper-2: "#e6eaf0"
  paper-3: "#d7dde6"
  ink: "#0c1222"
  ink-2: "#3a4560"
  ink-3: "#535e77"
  world: "#0a0f1e"
  world-2: "#121a31"
  world-3: "#1b2542"
  world-text: "#dde6fb"
  world-muted: "#97a3c4"
  kept: "#56d6e2"
  kept-ink: "#0a6577"
  holds: "#f1b84c"
  holds-ink: "#8a5a00"
  you: "#ff78ac"
  you-ink: "#b81f58"
typography:
  story-display:
    fontFamily: "Literata, Georgia, serif"
    fontSize: "clamp(38px, 4.6vw, 68px)"
    fontWeight: 600
    lineHeight: 1.06
    letterSpacing: "-0.02em"
  engine-display:
    fontFamily: "Archivo, PingFang SC, Microsoft YaHei, system-ui, sans-serif"
    fontSize: "clamp(36px, 4.4vw, 65px)"
    fontWeight: 700
    lineHeight: 1.08
    letterSpacing: "-0.028em"
  heading:
    fontFamily: "Archivo, PingFang SC, Microsoft YaHei, system-ui, sans-serif"
    fontSize: "clamp(30px, 3.4vw, 46px)"
    fontWeight: 700
    lineHeight: 1.12
  body:
    fontFamily: "Archivo, PingFang SC, Microsoft YaHei, system-ui, sans-serif"
    fontSize: "17.5px"
    fontWeight: 400
    lineHeight: 1.7
  story:
    fontFamily: "Literata, Kaiti SC, STKaiti, KaiTi, Georgia, serif"
    fontSize: "19px"
    fontWeight: 400
    lineHeight: 1.55
  record:
    fontFamily: "JetBrains Mono, ui-monospace, Consolas, monospace"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.5
rounded:
  sm: "6px"
  md: "10px"
  lg: "12px"
spacing:
  gutter: "28px"
  block: "44px"
  section: "104px"
  page: "1240px"
components:
  button-primary:
    backgroundColor: "{colors.holds}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
  button:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
  record-row:
    backgroundColor: "{colors.world-2}"
    textColor: "{colors.world-text}"
    typography: "{typography.record}"
    rounded: "{rounded.sm}"
  window:
    backgroundColor: "{colors.world}"
    textColor: "{colors.world-text}"
    rounded: "{rounded.lg}"
---

# CanonEngine design system

## Overview

The brand is one sentence in two halves: **AI writes the story. CanonEngine runs the world.** (Chinese: AI 执笔故事。CanonEngine 执掌世界。) The design makes that sentence visible everywhere, as two materials that meet at a seam.

- **Paper** (cool white, ink text) is where things are *told*: a story's prose, an explanation, a guide.
- **The world field** (deep blue-black) is where things are *kept*: records, state, the engine's own panels, code, diagrams of what the program does.

A page is mostly one or the other, and shows the other where the content changes kind. The home page opens as a spread split by a vertical seam; a Technology article is paper with world-field figures and code; the Kernel API reference and CanonEngine Play are tools that live in the world field.

The identity is the engine's own. It does not borrow the look of any work whose data is used as an example, and it is not a neon "AI product" page or a literary beige one. It is not tied to one use (canon roleplay, tabletop records): what it shows is the division between telling and keeping.

Records of the product and of this direction: `PRODUCT.md`, `.impeccable/surfaces/site-index-html.md`.

## Colors

Two grounds, three roles. Every role has a strength for each ground.

| Token | Value | Use |
| --- | --- | --- |
| `paper`, `paper-2`, `paper-3` | #f2f4f7, #e6eaf0, #d7dde6 | The told ground, and its two tints (inline code, quiet panels). |
| `ink`, `ink-2`, `ink-3` | #0c1222, #3a4560, #535e77 | Text on paper: primary, secondary, tertiary. `ink-3` is the lightest that still meets 4.5:1 on `paper-3`. |
| `world`, `world-2`, `world-3` | #0a0f1e, #121a31, #1b2542 | The kept ground, a record row on it, a header strip. |
| `world-text`, `world-muted` | #dde6fb, #97a3c4 | Text on the world field. |
| `kept` / `kept-ink` | #56d6e2 / #0a6577 | **What the engine keeps**: record kinds, "knows", links. `kept` on the world field, `kept-ink` on paper. Never `kept-ink` on the world field. |
| `holds` / `holds-ink` | #f1b84c / #8a5a00 | **What holds**: the clock, anchors (HARD), the one primary action, the highlighted sentence of a story beat. |
| `you` / `you-ink` | #ff78ac / #b81f58 | **The player**: ACTUAL history, the player in the engine's panels. Not used for "a model". |

A model's part in a diagram is neutral (dashed `world-muted`); code's part is `kept`; a hold or a check is `holds`.

## Typography

Three voices, each with one job.

- **Literata** (serif, with the system Kai faces for Chinese): story text only. The beats of a story, the complaints a player would say out loud. One exception: the first half of the brand sentence, "AI writes the story.", is set in it (in Chinese, in a bold Song face).
- **Archivo**: CanonEngine speaking. Every heading, body text, label and control. Headings are 700 and set tight.
- **JetBrains Mono**: records and code only. Never for small labels or decoration.

Wordmark: *Canon* in Literata italic 600 + **Engine** in Archivo 700, written as one word.

No all-caps tracked labels, no kickers above headings, no gradient text, no section numbers except in a real sequence (the numbered steps of a pipeline). Reading text is held to about 70 characters a line (`.prose` 37em).

All three faces are served from the site (`site/assets/fonts/`, `site/css/fonts.css`): no font CDN, because many readers are in mainland China. Chinese falls back to system faces; a self-hosted Chinese text face is not shipped.

## Layout

- Page width 1240px with 28px gutters; sections are 104px apart.
- **Widths.** Everything sits inside the page measure (`--page`). The world appears in two ways only: as a panel set into the paper (the hero's right half, the pairs, the ask panel: rounded, inside the measure), or as one full-width band (the three running-engine sections of the home page, on one ground). Nothing dark runs to one edge of the window and not the other, and nothing is wider than the measure. Check a change at 1920 and 2560 wide, not only at 1440.
- **The seam.** A told | kept split puts paper at 54% and the world at 46% of the page width, and the seam is at the same x on the hero spread, the pairs and the ask panel. On the hero the two column heads ("The story, as told" / "The world, as kept") start on one line (subgrid).
- Below 900px the halves stack, and a story beat is placed directly above the records it made, as a paper strip inside the world field, so cause and record are on screen together.
- Engine panels (timeline, setting graph, mind cards) sit in a `.window`: a world-field frame with a one-line bar saying what is running and linking to the Technology page that explains it. Windows may run wider than the text column.
- Long reading: a sticky list of topics at the left, one text column, world-field figures.

## Elevation & Depth

Flat. Two materials and hairline rules do the work; there are no drop shadows, glows, glass or blurred panels on the site's own surfaces. (The embedded engine panels are the product's own UI and keep their styling.)

## Shapes

Radii: 6px for controls and record rows, 10px for code blocks and figures, 12px for windows and split panels. No one-sided accent bars on rounded boxes; a current item is shown by a fill or an underline.

## Components

- **Button**: 1.5px ink outline; primary is `holds` fill with ink text; quiet is an underlined text link. One primary per view.
- **Record row** (`.recs li`): a `world-2` row with the record's kind in `kept` mono and its content; a new row flashes once.
- **Knows table** (`.know`): people by events, "knows" in `kept`, "does not know" muted.
- **Pair** (`.pair`): a told complaint on white paper beside what changes when the world is kept, on the world field.
- **Switch / segmented control** (`.switch`, `.seg`): change the records in the ask demo; the answer panel is the kernel's output with the query shown above it.
- **Window** (`.window`, `.window-bar`): frame for an engine panel.
- **Flow / stack figures** (`.flow`, `.node.code|model|hold`, `.stack`, `.ledger-fig`): diagrams in the world field. Solid teal border: code. Dashed neutral: a model call. Gold: a hold or check.
- **Note** (`.note`, `.note.limit`): an aside on paper; `.limit` for what is not guaranteed.

## Do's and Don'ts

Do:
- Put the limit beside the claim. Say what is computed and what is a model's judgement.
- Label hand-written examples as examples, and say which numbers were measured.
- Run the real engine in a demo, and say so in the frame.
- Write English and Chinese each as its own text.

Don't:
- Call the example packs of existing works open source (the software is MIT; those packs are not), or compare CanonEngine with products by name.
- Use the serif outside story text and the brand sentence, mono outside records and code, or rose for anything but the player.
- Add glow, glass, gradients, kickers, all-caps labels or decorative numbering.
- Present CanonEngine as a SillyTavern extension, a memory plugin, or a tool for one kind of story.
