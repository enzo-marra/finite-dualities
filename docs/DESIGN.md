# Finite dualities — design

What the app is, how it is made, and why: the decisions, with what was tried
and dropped. Version 1.0 has: objects drawn by hand or taken from the
catalogue of all the small ones, on either side, each with its image at the
mirrored place; the evaluation pairing under the pointer; arrows and their
images; the "Properties" panel; units on request; files. Not in it:
constructions (products, coproducts, equalisers, coequalisers), composition
of arrows, pan and zoom, export as an image, settings for the bounds of the
searches.

## What the app is
A standalone app for experimenting with Birkhoff duality. It does not refer
to any book or course; hosts (a book page, a site) embed a fixed build and
may add their own links.

## Mathematical frame
1. **One rule.** The app is the pair of contravariant functors `Pre[-,2]`
   and `Alg_λ[-,2]` between finite preorders and finite lattices (the dual
   adjunction, restricted to finite objects). Every object and every arrow
   always has an image on the other side. Being "in the duality" is a
   property (the unit is an isomorphism), not a different regime: it holds
   exactly for posets and for distributive lattices.
2. **Units on demand.** For a finite lattice `L`, the unit
   `ζ_L: L → Pre[Alg_λ[L,2],2]` is its distributive reflection; for a finite
   preorder `X`, the unit `η_X` is the quotient identifying `x`, `y` with
   `x ⩽ y ⩽ x`. They are shown only when asked for.
3. **One highlighting mechanism.** Everything that lights up comes from the
   evaluation pairing `⟨x, χ⟩ ∈ 2` between an object and its image; for an
   arrow, from `⟨f x, χ⟩ = ⟨x, f* χ⟩`.
4. **Constructions.** Both functors turn colimits into limits, always:
   coproducts and coequalisers of preorders have a guaranteed image. Among
   finite lattices, products, equalisers and coequalisers always exist; the
   coproduct is offered only among distributive lattices (in the category
   of lattices it may be infinite), computed as the image of the product of
   the posets of models. The app offers what exists.
5. **Boolean case.** Not a separate mode: "discrete" on one side, "Boolean"
   on the other, as properties.
6. **Intensional first.** An element of an image is a map into 2 and is
   seen by colouring the source object. Extensional translations that change
   the object (`X_D ≅ (J D)^op`, `Pre[P,2] ≅ Up P`) may later enter as
   objects with their isomorphism, never as a global switch.

## Interface
- **One surface, split by a mirror.** Left: the side of the points
  (preorders). Right: the side of the parts (lattices). Hasse diagrams at a
  readable size are the nodes of the diagram. An authored object sits where
  the user puts it (dragged by its frame, snapped to a grid, kept inside its
  half); its image sits at the mirrored place; arrows are reversed. Pan and
  zoom: to come.
- **One workspace = one diagram.** It starts empty. The "+" of a side, or
  "New" in the menu of the right button, makes an empty object; an empty
  object offers "Examples" to fill it (later also: from a file).
- A selected arrow shows element-by-element connectors.
- **Properties:** a floating panel, not modal, moved by its bar, opened on
  demand and closed by the user. "Properties" in the bar, next to Undo and
  Redo, is one switch for the whole app (also "Properties" in the menu of
  the right button): when it is on, the panel shows the properties of what
  is selected, if anything is. One panel: it follows the selection. It
  shows only the questions asked, each pairing a property with the
  corresponding one on the other side, with their answers, which follow the
  drawing as it changes. A question is dropped by its cross, and asked from
  "Add a question…", a menu of the questions that apply and are not asked
  yet (an earlier version listed all the questions with a tick each: with
  few it was friction, with many it would have been a long fixed list).
  Which questions are asked is a choice of the session, per kind of thing
  (objects; arrows), not of the document; the basic ones are asked at first.
- For an arrow the panel is headed by the two arrows with their types
  (`f : P → Q`, `f* : Pre[Q,2] → Pre[P,2]`), and its first row, always
  there and across the panel (one line for each arrow, so that neither is
  broken in two), says where each is among the arrows between its two
  drawings, in words ("Monotone map 3 of 5, from P to Q"; "Not one of the 5
  monotone maps…"), with the steps to the previous and the next one; a search that
  was stopped says so there. Then the questions: surjective ↔ injective;
  reflects the order ↔ surjective; between posets, injective ↔ epimorphism
  of distributive lattices. That an arrow is monotone, or a
  homomorphism, is not a question: when it is not, the line of messages
  says so.
  What explains a visible anomaly is said without being asked, in the line
  of messages.
- **The line of messages:** a bar fixed to the bottom of the window, there
  only when there is something to say (so it stays in view while the page
  scrolls, and nothing moves when it speaks), for what the app says without
  being asked. About the selection: a drawing that is not a lattice ("The
  drawing M is not a lattice: two elements have no join"), an arrow that is
  not an arrow ("The arrow f is not monotone", "The arrow f is not a
  homomorphism: 0 is not preserved") or has no image here. And, for a few
  seconds, what the app answers to an action ("There is no homomorphism from
  M to L."). A message is a sentence: it begins with a capital and with a
  word, never with a symbol. It is set in the colour of the text, after a
  small dot in the colour of what is not as it should be. A message that is
  about elements shows them on the drawing under the pointer. Nothing is
  written next to the drawings (it overlapped them, and had no room). Tried
  and dropped: a line under the title (it scrolled out of view).
- **Checks.** `npm test`: the mathematics, the document, arrows, files,
  units (about 90 000 checks). `npm run ui`: ten walks through the built
  page in a real browser, each held to what it must say
  (`tools/ui-check/`). Looked at by eye, in the light and in the dark
  theme: frames, the veil on a row about to be removed, the target of an
  arrow being made, a non-lattice, an arrow that is not a morphism, a search
  that was stopped, long subscripts, a narrow screen.
- **Screens and fingers.** The surface is scaled to the width of the window,
  so the two sides are always both in view; on a telephone it is small (it
  works, with the zoom of the browser: a limit, to be said in the README). On a
  narrow screen the bar wraps under the title. Under a finger an element and
  the selected drawing are dragged, and the page is moved by the ground and
  by the other drawings (so: tap to select, then drag). There is no
  long press: on devices without a secondary button the menu of a drawing is
  out of reach, and with it only "Paste here" (the rest has a button).
- **Files (`src/doc/file.ts`).** The diagram is kept by the browser at
  every change and found again at the next visit (a first visit opens an
  example); "File" in the bar has New, Open… and Save… (also Ctrl/Cmd+O and
  S, and a file dropped on the window). Save… is the window of the system
  where the browser lets a page ask where (Chrome, Edge), a download named
  `finite-dualities.json` elsewhere. Whatever replaces the diagram (New,
  Open) can be undone, but what can be undone is lost with the page: so, if
  the diagram is not empty and has changes that are in no file, it is asked
  first, "Save the diagram first?" (the browser remembers this too). A file
  that cannot be read changes nothing and says why in the line of messages:
  not a diagram, written by a newer version, too large.
  **The format** is a promise: every 1.y opens the files of every earlier
  1.x. It has its own number (1), apart from that of the app. It is not the
  document as the app holds it: every entry says its kind (`drawing`, `map`;
  later versions add kinds, and a kind not known is refused as "newer",
  never half opened); things refer to each other by identifier; an element
  of a computed drawing is written as the set of the authored elements it is
  paired with (a part by its points, a point of Alg_λ[L,2] by the elements
  it sends to 1), never as a number, so a file does not depend on how parts
  are enumerated. States that are not valid are written as they are, and so
  are the arrows that wait at the image of a drawing that is no longer a
  lattice. What a later version adds beside the known fields is passed over.
  `tests/files/` keeps files of the format with what they hold: every later
  version must open them. Not in 1.0: a link that carries the diagram (long
  links; files do the same), export as an image (1.1: what is exported, and
  SVG/PDF before PNG), a series of examples in the File menu (the mechanism
  is there: `src/library/examples.ts`).
- **The small drawings (`src/library/items.ts`).** An empty drawing is
  filled from a catalogue, called "Small preorders" on one side and "Small
  lattices" on the other (not "examples": an example is a whole diagram
  that shows something). It holds *all* the small ones, one for each class
  of isomorphism: the 46 preorders with at most 4 points (1, 3, 9, 33) and
  the 25 lattices with at most 6 elements (1, 1, 1, 2, 5, 15); and, under
  "Larger", a few that have a name (the cube). They are enumerated when the
  app starts, not listed, so that "all" is true by construction; the ones
  that were drawn by hand keep their drawing, the others are laid out in
  layers (equivalent points side by side). One size is shown at a time,
  chosen by a row of buttons; each side remembers the last one. No names
  under the drawings, and distributive lattices are not told apart: that is
  for Properties to say. Sizes beyond these are too many (63 posets with 5
  points, 53 lattices with 7 elements).
- **Units, on request (`src/doc/units.ts`).** η_P : P → Alg_λ[Pre[P,2],2]
  for a preorder, ζ_L : L → Pre[Alg_λ[L,2],2] for a lattice. A unit needs no
  machinery of its own: with a second copy E of the image of P on the
  surface, as an object, the bidual of P is the image of E, and the unit is
  the arrow from P to it whose image under the pairing is the identity from
  E to the image of P (⟨η x, y⟩ = y(x) = ⟨x, y⟩). So "Show the unit" (menu of
  an authored drawing; and beside the answer to "The unit is an isomorphism"
  in Properties) adds a row and an arrow, and everything said of arrows
  holds of the unit: connectors, the pairing under the pointer, the
  questions (the unit of the pentagon is not injective; that of a preorder
  identifies its equivalent points). Only for authored drawings: the unit of
  an image is always an isomorphism.
  The new row **follows** the object (`of`): whenever the document changes,
  its drawing is made again from the image of the object and the unit is
  computed again, in the one place every change goes through; its name and
  the name of the unit follow too, the positions and labels of the row are
  its own. It is the first *constructed* thing of the app, neither authored
  nor an image: products and equalisers will be of this kind. The tie is
  cut when it would be false: the structure of the row that follows, or the
  values of the unit, changed by hand (then they are a drawing and an arrow
  like any other, and the arrow takes a plain name: it is not the unit any
  more; a step along the arrows in Properties counts); the roles of the row
  of the object exchanged. Removing the object removes what follows it.
  While a lattice is being redrawn and is not one, what follows waits.
  The image of the unit is written η*_P, like any image: the star goes by
  the letter, before a subscript, for every name (ζ*_L, f*_1), not after it (it is the identity
  between the two copies of Pre[P,2]): no exception to the rule of the pair.
  In a file: `follows` on the drawing, `unit` on the arrow. Tried in the
  tests on all preorders with at most 3 points and on the catalogue: the
  unit is a morphism, its image is the identity, it is an isomorphism
  exactly in the duality. Not here: the counit and the triangle identities
  as diagrams, the squares of naturality (they can be drawn by hand).
- **No line between the two sides.** The two grounds, with their titles and
  the gap between them, tell the sides apart; a line down the middle added
  nothing (and stuck out above the grounds). The mirror is where it was:
  images are at the mirrored places.
- **Frames.** Every drawing, authored or computed, has the same frame,
  always: a thin grey border on white. The border says one thing only:
  accent and thicker, this is the drawing acted on (the selection; while an
  arrow is being made, the target under the pointer). No dashes and no
  other colour on a frame, ever. What the border used to say is said
  elsewhere or not at all: authored or computed, by the name; the other
  drawing of the selected row, by its place in the mirror; a drawing that is
  not a lattice, by its marked elements, the empty place opposite and the
  line of messages; the possible targets of an arrow are all the other
  drawings of that side. Two passing effects are on the ground of the frame,
  not on its border: a rust veil on the row about to be removed (pointer on
  the cross), a flash after a paste. Dashes mean one thing in the whole app:
  an arrow that is not a morphism. (So two equivalent points are joined by
  a double line in the colour of the other lines, like the sign of equality, and
  the line that follows the pointer while an arrow is made is plain.)
- **Labels.** Two schemes of letters: Latin (a b c ...) and Greek (α β γ
  ..., without the omicron; in italics like the Latin ones, though the
  italic alpha of the font is close to an a: upright Greek was tried and
  dropped), each going on with subscripts; 0 and 1 stay for the least
  and greatest element of a lattice. The button on the selected drawing
  shows the letters it will give: those of the first scheme that no other
  drawing on the surface uses. While the drawing is labelled the button is
  on (filled), and a click removes the labels. A small button beside it
  opens the choice of the scheme; choosing one labels the drawing anew.
  Tried and dropped: capitals (they are the names of the drawings), numbers
  (0 and 1 in lattices), x y z (over at once), a struck-through button.
- **Type and colour.** Fira Sans is the voice of the app: every word of the
  interface (title, buttons, menus, the sentences of the panel, messages).
  Bonum is mathematics only: names of objects and arrows, labels of
  elements, formulas, also inside a sentence (a term says that it is
  mathematics: `m(...)`). Words come in three sizes: 13, 15, 20. Every sign
  that is not in the bundled fonts is drawn (the steps, yes and no). What is
  not as it should be (a drawing that is not a lattice, an arrow that is not
  an arrow, a "no") is rust, not red: it is a fact, not an error of the
  user. In the panel, yes and no are a tick and a cross, and what it says
  begins with a capital.
- **Editors:** free drawing on both sides, in place, classified as you draw
  (smaller is lower; level points become equivalent, which makes a preorder; a drawing that is not a lattice cannot become an object
  of the right side, and the offending pair is shown). Arrows: assign
  images, or browse all arrows between two objects.
- **Examples** fill an empty object; later: diagrams, and the user's own
  files.
- No on-screen instructions.

## Notation, names, labels
- Images are always written with their functor, on both sides: `Pre[P,2]`
  and `Alg_λ[L,2]`. No abbreviation such as `X_L`.
- **Copy and paste.** Any drawing on the surface, authored or computed, can
  be copied (button on the selected drawing, Ctrl/Cmd+C, or the menu of the
  right button) and pasted on the free ground of either side (Ctrl/Cmd+V at
  the pointer, or the menu of the right button): a new authored object
  there, with its image opposite. A copy keeps the name of its source and
  does not follow it. So the distributive reflection of a lattice `L` is
  made by hand: copy `Alg_λ[L,2]`, paste it, and look at its image
  `Pre[Alg_λ[L,2],2]`.
- **Paste over a drawing** (Ctrl/Cmd+V with the pointer on it, or "Paste
  here" in the menu of the right button) replaces it, where it is, after
  asking. Exception: on the very drawing just copied, the copy goes to the
  default place and nothing is asked. The empty side of a row whose drawing
  has no image belongs to that row: pasting there also asks, and replaces
  the row.
- **Either drawing of a row can be edited.** Moving or labelling the
  elements of an image is a retouch of the image, kept while the structure
  of its source is unchanged. A change of structure of an image (adding,
  removing, linking elements) exchanges the roles of the row: the image, as
  drawn, becomes the authored object, under a new simple name, and what was
  the source is recomputed as its image. Outside the duality this loses the
  source (the pentagon gives way to a distributive lattice); undo brings it
  back. While a drawing on the side of the parts is not a lattice, the
  other side of its row is empty.
- **The format of a drawing** (`ObjectData` in `src/doc/model.ts`: name,
  labels, generating pairs, positions of the elements) is what the
  clipboard holds; files will use the same format.
- **Names** of authored objects can be edited (click on the name of the
  selected object).
- **Labels.** Elements have no labels by default, on either side. One
  command labels a whole drawing, authored or computed: in a lattice 0 and
  1 for the least and the greatest element, letters for the others. Each
  label can be edited or deleted (double click; at most 4 characters).
  Typed names follow one rule: letters are italic, digits upright, a digit
  after a letter is a subscript. Labels of a computed drawing are dropped
  when the structure of its source changes.
- **Removal** works from either side of a row and always removes the row.
- Size limits: a preorder has at most 12 points and at most 64 parts; a
  lattice at most 64 elements.
- "Properties" never depends on labels: a row that needs a witness marks
  its elements on the drawing; with labels, it also writes the formula.

## Property register
Each entry is a question: what it applies to (object, arrow, construction,
diagram), how it reads on each side, how it is answered, a witness when it
fails. It is answered only when asked. Examples: poset ↔ distributive; discrete ↔ Boolean; unit is
an isomorphism; `f` surjective ↔ `f*` injective; `f` reflects the order ↔
`f*` surjective; `f` injective ↔ `f*` epi; coproduct ↔ product. New
features add entries; the panel does not change.

## Arrows
- **The image of an arrow is defined by the pairing.** An arrow `f` is drawn
  between two drawings of the same side, authored or computed. Its image is
  the unique arrow `f*` on the other side, the other way round, with
  `⟨f x, y⟩ = ⟨x, f* y⟩` for the pairings of the two rows. It is `Pre[f,2]`
  or `Alg_λ[f,2]` when both ends are authored on the side of `f`, and the
  transpose of `f` under the adjunction when the target is an image. One
  notation, `f*`, for both; `f** = f` holds exactly. The functorial image in
  the strict sense is written with its functor (`f* = Pre[f,2] ∘ ζ_L`).
- `f*` exists and is unique when the source of `f` is authored, or its row is
  in the duality. Otherwise the arrow is drawn, the other side stays empty,
  and the reason is said (its image lands in `Pre[Alg_λ[L,2],2]`, not in
  `L`).
- **Making one:** a "→" button on the selected drawing (and "Arrow from here"
  in the menu), then the target on the same side. It starts as the first
  arrow there is; if there is none, a short note and no arrow. Several
  parallel arrows are allowed. Not yet: endomorphisms, composition.
- **Changing one:** with the arrow selected, click an element of the source,
  then one of the target. An authored arrow is any function: when it is not
  monotone, or not a homomorphism, it is dashed, has no image, and the
  witness is shown. `‹ k / N ›` on the selected arrow (and the left and right
  keys) browses all the arrows between the two drawings.
- **Either arrow of a pair can be changed.** The pair stays `{f, f*}`: only
  which of the two is stored changes (no new name, since `f** = f`). The two
  keep their names also while one of them is not there (an arrow being
  changed by hand is often not an arrow for a while: its name must not
  flicker).
- **Drawing:** a segment from frame to frame; the image is its mirror image,
  reversed. Selected: element-by-element connectors on both sides, faint,
  the one of the element under the pointer strong (beyond about 16 elements,
  only that one). Under the pointer: the element, its image along the arrow
  (ringed), and what the pairing gives on the other drawings; on an element
  of the target, its fibre.
- **Questions** (each side computed on its own, so outside the duality they
  may disagree): surjective ↔ injective; reflects the order ↔ surjective.
  And injective ↔ "is an epimorphism of distributive lattices", asked only
  when both rows are in the duality (posets on one side, distributive
  lattices on the other): it holds reading "epimorphism" among distributive
  lattices (the chain of three into 2×2 is one, not surjective; among all
  bounded lattices it is not: two homomorphisms into M3 agree on the chain
  and differ), and between posets ("injective" up to equivalence
  otherwise).
- **When an object changes,** an arrow survives where it still makes sense.
  Values at computed elements are stored intrinsically (a part: which points
  it contains; a model: which elements it makes true) and looked up again.
  Linking: the table stays, validity is recomputed. An element added to the
  source: the arrow is not defined there (dashed, the element marked).
  Removed: restriction, or undefined where it pointed. When the roles of a
  row are exchanged the arrows stay attached; on the recomputed drawing each
  value is found again if it exists and is unique. Removing or replacing a
  row removes its arrows; a copy carries none.
- Enumeration is bounded (a budget; beyond a threshold "k / 1000+").
- **As built (core).** An authored arrow is `{ id, name, side, from, to,
  map }`: a table by the numbering of the elements in its two drawings, -1
  where it is not defined. Nothing intrinsic is stored: at each change of
  structure of a row its arrows are carried over (`carry`): on the drawing
  that was changed they follow the elements; on the other one, computed
  anew, an element is found again as the one paired with the same elements
  of the changed drawing. `imageOf` asks, arrow by arrow, for exactly one
  `z` with `⟨f x, y⟩ = ⟨x, z⟩` for each `y`: so out of an image outside the
  duality some arrows do have an image here (the constant maps out of
  `Alg_λ[N5,2]`), the others do not.
- While a drawing on the side of the parts is not a lattice it has no image,
  and the arrows at that image wait: the object keeps the last drawing that
  was a lattice, and where its elements have gone since (`held`); when it is
  a lattice again they are carried over from there. So a lattice can be
  redrawn through drawings that are not lattices without losing its arrows.
- **As built (surface).** The "→" of the selected drawing (pressed and then
  a click on the target, or dragged to it; Escape gives up) and "Arrow from
  here" in the menu; the possible targets are shown. An arrow is a segment
  between the two frames with its name beside it; parallel arrows side by
  side; its image at the mirrored place. Selecting either arrow of a pair
  shows the connectors of both; a cross, the Delete key or the menu removes
  the pair. What is wrong with the selected arrow is said in the line of
  messages, and the elements concerned are marked. A row is removed with its
  arrows.
- **As built (changing and browsing).** With an arrow selected, a click on
  an element of the source of either arrow of the pair picks it (that arrow
  is then the one acted on; its connector is shown strong); a click on an
  element of its target is its new value. The same in one gesture: the
  element of the source is dragged (a line follows the pointer) and dropped
  on its value; dropped elsewhere, nothing changes. (Until 8 Dec the steps
  were on the surface:) Under the name of the arrow acted
  on: `‹ k / N ›`, the previous and the next of the arrows between its two
  drawings (also the left and right keys); `–` when it is not one of them;
  `N+` when the search was stopped, which the line of messages says in
  words. The arrows browsed are all and only the arrows of the category
  (monotone maps, homomorphisms). Since 8 Dec this is in "Properties", where
  it is said what is counted; on the surface an arrow has only its name. The
  left and right keys still step. A new
  arrow is the first of these: usually a constant one. A click on the name
  of the selected arrow edits it. The default distance between rows leaves
  room for the name, the steps and what the arrow says.
- Known limits: an arrow is a straight segment, and may cross other frames
  (the layout is the user's); among large lattices the bounded search may
  find only some homomorphisms, or none, before it stops; files will have to
  store values at computed elements intrinsically, since their numbering is
  the app's.

## Bounded searches
Some computations are cut short so that they end (the enumeration of the
arrows between two drawings, for now). **The user is always told when a
search was stopped before its end**, wherever its result is shown: an
answer that rests on a truncated search may be wrong, and must never be
passed off as complete ("there is no arrow" is said only when the search was
complete). Later: the limits as parameters in a "Settings" section, so that
whoever wants a long computation can ask for it and wait.

## Code
- `src/core`: pure mathematics behind a general interface (categories of
  finite structures, functors given by a dualising object); only Birkhoff
  for now.
- The saved document contains only what the user authored (objects, arrows,
  constructions, positions), in a versioned format; everything else is
  computed. A library item is a saved diagram.
- Changes are commands (undo, redo).
- TypeScript, erasable syntax only; light build for the hosts.
- **Typography:** formulas of the interface are typeset by the app from
  structured terms (not TeX strings), with TeX Gyre Bonum (text, italics),
  a subset of TeX Gyre Bonum Math (∨, ∧, ⩽, Greek) and Fira Sans (category
  names, labels). No MathJax, no CDN.
- No UI framework: the surface is hand-written SVG, drawn anew from the
  state at every change.

## Next
1. Constructions: products, coproducts, equalisers, coequalisers (they are
   constructed things, like the row that follows an object for its unit).
2. Export as an image; settings for the bounds of the searches; pan and
   zoom; a series of example diagrams.
3. Hosts: a page of a site or of a book embeds a released build.

## Open
- Connectors of an arrow between large objects.
- An arrow is a straight segment, and may cross other drawings.
- A telephone: the surface is small.
- Without a secondary button there is no menu on a drawing.
