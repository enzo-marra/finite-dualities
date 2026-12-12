# Checks of the interface

Walks through the built page (`dist/index.html`) in a headless Chrome: they
click, drag, type, tap, and say what they find, line by line. They are
tests: what each walk must say is kept in `expected/<name>.txt`, and a walk
fails if it says anything else, or if the page raises an error.

    cd ~/git/app-2026-finite-dualities && npm run build
    cd ~/git/app-2026-finite-dualities && PLAYWRIGHT=/path/to/node_modules/playwright CHROME=/path/to/chrome npm run ui

`npm run ui -- arrows units` runs only those. After a change that is meant
to change what a walk says, read the difference it reports, then write the
new text with `UPDATE=1` before the command. One walk alone, to read it:
`node tools/ui-check/editing.cjs` (with the same two variables).

- `editing.cjs` — draw a preorder, link, label, edit a label, copy, paste, undo.
- `roles.cjs` — retouch an image; change its structure (the roles of the row
  are exchanged); paste over a drawing, with the question.
- `paste-empty.cjs` — pasting on the empty side of a row asks too.
- `properties.cjs` — the panel of the properties: open it, drop a question
  and ask it again, a witness on the drawing, answers that follow the drawing, move
  and close the panel; what a drawing that is not a lattice says by itself.
- `arrows.cjs` — make an arrow (by a click, by dragging), its image, the
  connectors and what lights up under the pointer, the transpose, no arrow
  at all, removal and undo, arrows through a change of structure.

- `arrows-edit.cjs` — change an arrow by two clicks, an arrow that is not
  monotone, browse (buttons and keys), change the image (the pair keeps its
  names), drag an element to its value, the questions about an arrow and
  the steps in the panel, undo and redo, Escape, the name of
  an arrow.
- `files.cjs` — the diagram kept by the browser, New, Open, Save, the
  question before a diagram with unsaved changes is replaced, files that are
  refused, the file of format 1 kept in `tests/files`.
- `units.cjs` — the unit of an object shown from the menu and from the panel,
  what the panel says of it, the row that follows while the object is edited,
  letting go after a step, removal.
- `stopped.cjs` — a search that is stopped says so (two lattices of 64
  elements).
- `touch.cjs` — fingers, on an emulated tablet: a tap selects, an element and
  the selected drawing are dragged, the ground moves the page.

The walks start from an empty diagram put in the memory of the browser (a
first visit would open an example).

`SHOTS=/some/folder` makes `properties.cjs`, `arrows.cjs` and `arrows-edit.cjs` save pictures there.

They need Playwright and a Chrome; neither is a dependency of the app.
Not covered: Safari and Firefox; real touch devices; the window of the system for Save… (the walks save by download).
