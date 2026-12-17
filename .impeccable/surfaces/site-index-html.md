---
version: 1
slug: "site-index-html"
primary_target: "site/index.html"
related_targets: ["site/technology/index.html","site/docs/index.html","site/api/index.html"]
---

# Surface brief: the site (home, Technology, Documentation, API reference)

Scope: `site/index.html` (Persuade), `site/technology/` (Read), `site/docs/` (Read), `site/api/` (Read), and the
shell they share. `site/play/` (Operate) keeps its own dark application UI and takes the wordmark and tokens only.

Audience and job: see PRODUCT.md. The home page must let someone who has never used SillyTavern say what
CanonEngine is after one screen, show it working, and hand them to Play, the SillyTavern integration or the
engine itself. Technology must let an engineer learn the design without the code. Documentation routes to exact steps.

Proof on hand: the kernel running in the page; the chronicle demo and setting graph on real packs; character minds
recorded from real model runs; measured cost and latency.

Constraints: static, no framework; both languages; engine panels (`engine.css`) are dark and are not restyled;
no web-font CDN (many readers are in mainland China): Latin faces are self-hosted, Chinese uses system faces.

The owner's steer (2026-12-17): the look must be the engine's own, not that of one use of it — not the canon
timeline, not a host's scene.

## Direction contract

- **THESIS:** A story is told; a world is kept. Every surface shows both at once: what is told on paper, what is
  kept in the dark field beside it. Refused: the dark neon AI landing page, and the cream literary page.
- **OWN-WORLD:** Two materials. Paper (cool white, ink text) carries what is told and explained. The world field
  (deep blue-black) carries what the engine keeps: records, state, the engine's own panels, code. Three voices:
  a book serif (Kai for Chinese) only for story text; a grotesque (Archivo, set tight) for CanonEngine speaking; the one sentence of the brand may be split between the two voices ("AI writes the story." in the serif, "CanonEngine keeps the world." in the grotesque); mono only for
  records and code. Three colour roles: teal for what is kept, gold for what holds, rose for the player (used where the player is marked: ACTUAL, the engine panels), never for "a model".
- **STORY:** The visitor reads a few lines of a story, watches the world beside it record them, understands that
  the model writes and the engine keeps, and goes to Play, SillyTavern or the engine.
- **FIRST VIEWPORT:** One spread split by a vertical seam. Left, paper: the headline's first sentence and a short
  scene that advances beat by beat. Right, world field: the second sentence and the records the kernel computes
  for each beat, live. Primary action "Play in your browser" under the headline, left.
- **FORM:** an annotated text and its apparatus (story column, world column), chosen by the owner's steer over the
  dealt hand; seed: seed:15ddf2fa87810db6.
- **FINISH:** "unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance"

Signature interaction: a beat of story is told, and the world column answers with what changed — computed by the
kernel in the page, never drawn by hand.

Open decisions: none for this surface.
