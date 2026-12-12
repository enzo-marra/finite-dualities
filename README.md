# Finite dualities

An app for experimenting with Birkhoff duality between finite posets and
finite distributive lattices, inside the dual adjunction between finite
preorders and finite lattices.

You draw a preorder or a lattice, or select one from the catalogue of all the
small ones, and its image under the Birkhoff dual adjunction appears on the
other side. You draw an arrow, and its image appears too. Under the pointer,
what lights up is the evaluation pairing. The app answers questions about what
you drew (is it a poset? is the lattice distributive? is this map surjective,
and what is its image then?), each with its dual, and shows the unit of an
object when asked.

It is one self-contained page: no installation, no account, no network once
it is open. The diagram is kept by your browser, and can be saved to a file.

## Use it

Open <https://dualities.vincenzomarra.com> in a browser. Or open `index.html`
from this repository, or build it from the sources (below). There are no
instructions on the screen: every control is a button, a menu of the right
mouse button, or a gesture on the drawings (click to add an element, click
two elements to join or separate them, drag to move).

## What to expect

- **Sizes.** A preorder has at most 12 points, and its dual lattice at most 64
  elements. A lattice has at most 64 elements. Searches among arrows are
  bounded; when they stop early, the app says so.
- **Screens.** The app is made for a screen as wide as a tablet or wider. On a
  smartphone the surface is scaled to the width and is small: it works with
  the zoom of the browser, no better.
- **Browsers.** Developed and tested in Chrome. Safari tested less thoroughly.
  Firefox and Edge not tested yet. "Save…" opens the window of the system
  where the browser has one (Chrome and the browsers built on it) and is a
  download elsewhere.
- **Fingers.** Tap to select, then drag. Without a secondary button there is
  no menu on a drawing, and so no "Paste here"; everything else has a button.
- **Files.** Every version 1.y opens the files saved by every earlier version
  1.x (see `CHANGELOG.md`).

## Build and test

Node ≥ 22.18 runs the TypeScript sources directly; nothing is needed to test
or to build.

    npm test          # the mathematics, the document, arrows, files, units
    npm run build     # dist/index.html, one self-contained page
    npm run check     # type check (needs TypeScript ≥ 5.8)

`tools/ui-check/` holds walks through the interface in a real browser, as
tests; they need Playwright and a Chrome, which are not dependencies of the
app (see the README there).

## The sources

- `src/core/` — the mathematics: pure functions, no DOM.
- `src/doc/` — the document (what the user drew), what is computed from it,
  editing, arrows and their images, units, the format of the files.
- `src/ui/` — typesetting of terms, layout, the surface, the questions.
- `src/library/` — the catalogue of the small drawings; examples.
- `src/app.ts`, `src/app.css`, `src/index.html` — the page.
- `fonts/` — the bundled fonts, with their licences.
- `tests/` — exhaustive checks on small structures.
- `docs/DESIGN.md` — what the app is, how it is made, and why.

This repository receives one commit for each version. Reports of problems
are welcome; the development happens elsewhere, so a proposed change is
taken over by hand rather than merged.

## Credits and licence

Designed by Vincenzo Marra (Università degli Studi di Milano). Implemented
with Claude (Anthropic) and Cursor (Anysphere).

The app is free software, under the MIT licence (`LICENSE`). The fonts keep
their own licences (`fonts/README.md`).
