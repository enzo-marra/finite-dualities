// ui/surface.ts — the one surface, split by the mirror: authored objects
// where the user put them, and their images at the mirrored places. Pure
// rendering: state in, SVG out.
import * as F from '../core/finite.ts';
import type { Scheme } from '../doc/edit.ts';
import { schemeOf, offered } from '../doc/edit.ts';
import type { Entry, View, Side } from '../doc/model.ts';
import type { Term } from './term.ts';
import { svg as tsvg, el, plain } from './term.ts';
import { arrowTrouble } from './register.ts';
import type { ArrowEntry } from '../doc/arrows.ts';
import { names, other as otherSide } from '../doc/arrows.ts';

export const W = 1100, GAP = 14, GRID = 40;
const HEAD = 34;                         // the strip with the names of the two sides
const PAD = { x: 30, top: 62, bottom: 30 }; // of a frame around its diagram
export const sideAt = (x: number): Side => (x < W / 2 ? 'points' : 'parts');
export const snap = (t: number): number => Math.round(t / GRID) * GRID;
export const centre = (side: Side): number => snap(side === 'points' ? (W / 2 - GAP) / 2 : W - (W / 2 - GAP) / 2);

const size = (n: number): { w: number; h: number } =>
  n <= 4 ? { w: 180, h: 170 } : n <= 8 ? { w: 250, h: 200 } : { w: 330, h: 240 };

export interface Box { x0: number; y0: number; w: number; h: number }
/**
 * Where the two diagrams of a row sit: the authored one at its place, pushed
 * inside its half if need be, the image at the mirrored place.
 */
export function place(e: Entry): { A: Box | null; B: Box } {
  const sa = e.A ? size(e.A.S.n) : null, sb = size(e.B.S.n);
  const hw = Math.max(sa?.w ?? 0, sb.w) / 2 + PAD.x + 4, hh = Math.max(sa?.h ?? 0, sb.h) / 2;
  const mine = e.obj.side === 'points' ? e.obj.at.x : W - e.obj.at.x; // as an abscissa in the left half
  const xl = Math.max(hw, Math.min(W / 2 - GAP - hw, mine)), y = Math.max(HEAD + PAD.top + hh + 10, e.obj.at.y);
  const box = (cx: number, s: { w: number; h: number }): Box => ({ x0: cx - s.w / 2, y0: y - s.h / 2, w: s.w, h: s.h });
  return { A: sa ? box(xl, sa) : null, B: box(W - xl, sb) };
}
/** The frame of a diagram. */
const frame = (b: Box): { x: number; y: number; w: number; h: number } => ({ x: b.x0 - PAD.x, y: b.y0 - PAD.top, w: b.w + 2 * PAD.x, h: b.h + PAD.top + PAD.bottom });

const cross = (kind: string, x: number, y: number, r: number, label: string): string =>
  `<g class="del" data-del="${kind}" tabindex="0" role="button" aria-label="${label}"><circle cx="${x}" cy="${y}" r="${r}"/><path d="M${x - r * 0.38},${y - r * 0.38} l${r * 0.76},${r * 0.76} M${x + r * 0.38},${y - r * 0.38} l${-r * 0.76},${r * 0.76}"/></g>`;
/** Two equivalent points are joined by a double line, like the sign of equality: two lines, each d aside. */
function equal(x1: number, y1: number, x2: number, y2: number, d: number): string {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1, nx = (-(y2 - y1) / len) * d, ny = ((x2 - x1) / len) * d;
  return [1, -1].map(k => `<line class="edge eq" x1="${x1 + k * nx}" y1="${y1 + k * ny}" x2="${x2 + k * nx}" y2="${y2 + k * ny}"/>`).join('');
}
/** The catalogue of small drawings, as it is called on each side. */
export const SMALL: Record<Side, string> = { points: 'Small preorders', parts: 'Small lattices' };
export const SCHEME_LETTERS: Record<Scheme, string> = { latin: 'a b c', greek: 'α β γ' };
// The button shows the letters it will give; it is on (filled) while the drawing is labelled, and then it removes them; the small one beside it opens the choice of the letters.
const labelButton = (x: number, y: number, clear: boolean, scheme: Scheme): string =>
  `<g class="tool lbl${clear ? ' pressed' : ''}" aria-pressed="${clear}" data-scheme="${scheme}" tabindex="0" role="button" aria-label="${clear ? 'Remove the labels' : 'Label the elements'}"><rect x="${x - 19}" y="${y - 12}" width="38" height="24" rx="12"/><text x="${x}" y="${y + 4.5}" text-anchor="middle">${tsvg(el(SCHEME_LETTERS[scheme]))}</text></g>` +
  `<g class="tool lblmenu" tabindex="0" role="button" aria-label="Choose the letters"><circle cx="${x + 30}" cy="${y}" r="9"/><path class="chev" d="M${x + 26.2},${y - 1.6} L${x + 30},${y + 2.2} L${x + 33.8},${y - 1.6}"/></g>`; // "remove the labels": struck through aslant (level, the stroke looked like the edge of the frame showing through)
const copyButton = (x: number, y: number): string =>
  `<g class="tool copy" tabindex="0" role="button" aria-label="Copy"><circle cx="${x}" cy="${y}" r="12"/><rect class="glyph" x="${x - 6}" y="${y - 3.5}" width="8" height="9" rx="1.5"/><rect class="glyph" x="${x - 2}" y="${y - 6.5}" width="8" height="9" rx="1.5"/></g>`;

const arrowButton = (x: number, y: number): string =>
  `<g class="tool arrowtool" tabindex="0" role="button" aria-label="Arrow from here"><circle cx="${x}" cy="${y}" r="12"/><path d="M${x - 6.5},${y} h12 M${x + 1.5},${y - 4} l4.5,4 l-4.5,4"/></g>`;

/** selected: this view is the selection; partner: the other view of its row is; element: the picked element, or -1. */
/** flag: elements to mark (what is wrong with the selected arrow); role: in the making of an arrow, where it starts or where it may end. */
/** pick: the element of the source of the selected arrow whose value is being chosen; role 'end': a drawing of the selected pair. */
export interface Marks { selected: boolean; partner: boolean; element: number; flag?: number[]; pick?: number; role?: 'origin' | 'target' | 'end'; offer?: Scheme }

/** One object: frame, name, Hasse diagram. Elements carry data-en / data-part / data-e. */
export function drawView(view: View, en: number, b: Box, m: Marks): string {
  const { x0, y0, w, h } = b, f = frame(b);
  const X = (i: number): number => x0 + view.pos[i].u * w, Y = (i: number): number => y0 + h - view.pos[i].v * h;
  const E = F.hasseEdges(view.S), editable = m.selected; // either drawing of a row can be edited
  const cls = ['obj', view.authored ? 'authored' : 'computed', m.selected && 'sel', m.partner && 'partner', editable && 'editable',
    view.authored && !view.lattice && view.side === 'parts' && 'invalid', m.role].filter(Boolean).join(' ');
  let s = `<g class="${cls}" data-en="${en}" data-part="${view.part}">`;
  s += `<rect class="frame" x="${f.x}" y="${f.y}" width="${f.w}" height="${f.h}" rx="10"/>`;
  s += `<text class="title${view.authored && m.selected ? ' name' : ''}" x="${x0 - 14}" y="${y0 - 34}">${tsvg(view.name)}</text>`;
  if (view.S.n === 0 && !view.authored) s += `<text class="empty" x="${x0 + w / 2}" y="${y0 + h / 2 + 8}" text-anchor="middle">∅</text>`;
  if (view.S.n === 0 && view.authored) s += `<g class="examples" tabindex="0" role="button"><rect x="${x0 + w / 2 - 72}" y="${y0 + h / 2 - 16}" width="144" height="32" rx="16"/><text x="${x0 + w / 2}" y="${y0 + h / 2 + 5}" text-anchor="middle">${SMALL[view.side]}</text></g>`; // an empty drawing can be filled from the small ones
  for (const [i, j] of E.strict) s += `<line class="edge" x1="${X(i)}" y1="${Y(i)}" x2="${X(j)}" y2="${Y(j)}"/>`;
  for (const [i, j] of E.eq) s += equal(X(i), Y(i), X(j), Y(j), 2.4);
  for (let i = 0; i < view.S.n; i++) {
    const lab = view.labels[i], left = view.pos[i].u > 0.6;
    const c = 'el' + (view.bad.includes(i) || m.flag?.includes(i) ? ' bad' : '') + ((editable && m.element === i) || m.pick === i ? ' picked' : '');
    s += `<g class="${c}" data-en="${en}" data-part="${view.part}" data-e="${i}" tabindex="0" role="img" aria-label="${lab || 'element ' + (i + 1)} of ${plain(view.name)}">` +
      `<circle class="hit" cx="${X(i)}" cy="${Y(i)}" r="15"/><circle class="node" cx="${X(i)}" cy="${Y(i)}" r="6.5"/>` +
      (lab ? `<text class="lab" x="${X(i) + (left ? -13 : 13)}" y="${Y(i) + 5.5}" text-anchor="${left ? 'end' : 'start'}">${tsvg(el(lab))}</text>` : '') + '</g>';
  }
  if (m.selected) {
    const right = f.x + f.w;
    s += cross('object', right, f.y, 12, 'Remove this object and its image');
    if (view.S.n) s += labelButton(right - 64, f.y, view.labels.every(Boolean), schemeOf(view.labels) ?? m.offer ?? 'latin') + copyButton(right - 104, f.y);
    s += arrowButton(view.S.n ? right - 136 : right - 34, f.y);
    if (editable && m.element >= 0 && m.element < view.S.n) s += cross('element', X(m.element) + (view.pos[m.element].u > 0.6 ? 17 : -17), Y(m.element) - 17, 9, 'Remove this element');
  }
  return s + '</g>';
}

const plus = (side: Side, cy: number): string =>
  `<g class="add" data-side="${side}" tabindex="0" role="button" aria-label="New object on the side of the ${side}"><circle cx="${centre(side)}" cy="${cy}" r="24"/><path d="M${centre(side) - 9},${cy} h18 M${centre(side)},${cy - 9} v18"/></g>`;

export interface Selection { en: number; part: 'A' | 'B' }
/** A selected arrow: the stored one, or its image. */
export interface ArrowSelection { id: string; image: boolean }

// --------------------------------------------------------------- arrows
type Pt = { x: number; y: number };
const partOn = (side: Side): 'A' | 'B' => (side === 'points' ? 'A' : 'B');
/** Where element i of a drawing is. */
export const spot = (view: View, b: Box, i: number): Pt => ({ x: b.x0 + view.pos[i].u * b.w, y: b.y0 + b.h - view.pos[i].v * b.h });
/** The segment of an arrow between two frames, along the line of their centres, moved sideways by `off`. */
function between(a: Box, b: Box, off: number): { p: Pt; q: Pt; n: Pt } | null {
  const fa = frame(a), fb = frame(b), ca = { x: fa.x + fa.w / 2, y: fa.y + fa.h / 2 }, cb = { x: fb.x + fb.w / 2, y: fb.y + fb.h / 2 };
  const len = Math.hypot(cb.x - ca.x, cb.y - ca.y);
  if (len < 1) return null;
  const d = { x: (cb.x - ca.x) / len, y: (cb.y - ca.y) / len }, n = { x: -d.y, y: d.x };
  // How far from a point inside a frame, along a direction, to its border.
  const out = (f: { x: number; y: number; w: number; h: number }, o: Pt, dir: Pt): number => Math.max(0, Math.min(
    dir.x > 0 ? (f.x + f.w - o.x) / dir.x : dir.x < 0 ? (f.x - o.x) / dir.x : Infinity,
    dir.y > 0 ? (f.y + f.h - o.y) / dir.y : dir.y < 0 ? (f.y - o.y) / dir.y : Infinity));
  const oa = { x: ca.x + n.x * off, y: ca.y + n.y * off }, ob = { x: cb.x + n.x * off, y: cb.y + n.y * off };
  const ta = out(fa, oa, d) + 9, tb = out(fb, ob, { x: -d.x, y: -d.y }) + 9;
  if (ta + tb > len - 12) return null; // the two frames touch: no room for an arrow
  return { p: { x: oa.x + d.x * ta, y: oa.y + d.y * ta }, q: { x: ob.x - d.x * tb, y: ob.y - d.y * tb }, n };
}
const head = (p: Pt, q: Pt, size: number): string => {
  const a = Math.atan2(q.y - p.y, q.x - p.x), w = 0.44;
  return `M${q.x - size * Math.cos(a - w)},${q.y - size * Math.sin(a - w)} L${q.x},${q.y} L${q.x - size * Math.cos(a + w)},${q.y - size * Math.sin(a + w)}`;
};
/** What the selected arrow shows besides itself: pick, the element of its source whose value is being chosen (-1: none). */
export interface ArrowUI { pick: number }

/** Above this many elements in its source, a selected arrow shows only the connector under the pointer. */
const MANY = 16;

/**
 * The arrows and their images. Each stored arrow is drawn on its side, its
 * image (if it has one) on the other side, the other way round. The
 * selected pair shows its connectors, element by element, and what is wrong
 * with it, if anything.
 */
export function drawArrows(arrows: ArrowEntry[], entries: Entry[], selected: ArrowSelection | null, ui: ArrowUI | null = null): string {
  const places = entries.map(place), lanes = new Map<string, number>(), drawn: string[] = [], over: string[] = [];
  // Parallel arrows are drawn side by side: count those between the same two rows on each side.
  const total = new Map<string, number>();
  const key = (side: Side, a: ArrowEntry): string => side + ':' + Math.min(a.r, a.s) + ':' + Math.max(a.r, a.s);
  for (const a of arrows) for (const side of [a.arrow.side, ...(a.image ? [otherSide(a.arrow.side)] : [])]) total.set(key(side, a), (total.get(key(side, a)) ?? 0) + 1);
  for (const a of arrows) {
    const sel = selected?.id === a.arrow.id, trouble = arrowTrouble(a), nm = names(a);
    const one = (image: boolean): void => {
      const side = image ? otherSide(a.arrow.side) : a.arrow.side, part = partOn(side);
      const [en0, en1] = image ? [a.s, a.r] : [a.r, a.s], b0 = places[en0][part], b1 = places[en1][part];
      const v0 = part === 'A' ? entries[en0].A : entries[en0].B, v1 = part === 'A' ? entries[en1].A : entries[en1].B;
      if (!b0 || !b1 || !v0 || !v1) return;
      const k = key(side, a), lane = lanes.get(k) ?? 0, n = total.get(k) ?? 1;
      lanes.set(k, lane + 1);
      // Geometry is worked out from the lower row to the higher one, whatever the direction of the arrow, so that
      // parallel arrows keep their lanes (mirrored on the other side, like everything else); then the arrow is turned the right way.
      const up = en0 < en1, off = (lane - (n - 1) / 2) * 30 * (side === 'points' ? 1 : -1), seg = up ? between(b0, b1, off) : between(b1, b0, off);
      if (!seg) return;
      const nv = seg.n, [p, q] = up ? [seg.p, seg.q] : [seg.q, seg.p], mid = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }, sign = up ? 1 : -1;
      // The name sits beside the middle of the arrow: on the outer side of its lane; a single arrow, away from the mirror.
      const outer = off !== 0 ? Math.sign(off) : n > 1 ? 1 : (side === 'points' ? -1 : 1) * (Math.abs(nv.x) > 0.3 ? Math.sign(nv.x) : 1);
      const away = outer, lab = { x: mid.x + nv.x * 21 * away, y: mid.y + nv.y * 21 * away };
      const mine = sel && selected!.image === image, bad = !image && a.defect;
      const cls = ['arrow', sel && 'pair', mine && 'sel', bad && 'bad'].filter(Boolean).join(' ');
      let s = `<g class="${cls}" data-arrow="${a.arrow.id}" data-image="${image ? 1 : 0}" data-r="${a.r}" data-s="${a.s}" tabindex="0" role="button" aria-label="${plain(image ? nm.image : nm.stored)}">` +
        `<line class="grab" x1="${p.x}" y1="${p.y}" x2="${q.x}" y2="${q.y}"/><line class="shaft" x1="${p.x}" y1="${p.y}" x2="${q.x}" y2="${q.y}"/><path class="tip" d="${head(p, q, 11)}"/>` +
        `<text class="aname" x="${lab.x}" y="${lab.y + 6}" text-anchor="middle">${tsvg(image ? nm.image : nm.stored)}</text>`;
      if (mine) {
        s += cross('arrow', lab.x + nv.x * 26 * away, lab.y + nv.y * 26 * away, 10, 'Remove this arrow and its image');
      }
      drawn.push(s + '</g>');
      if (!sel) return;
      // Connectors, element by element.
      const map = image ? a.image! : a.map;
      let c = `<g class="fibres${v0.S.n > MANY ? ' many' : ''}" data-image="${image ? 1 : 0}">`;
      map.forEach((y, x) => {
        if (y < 0 || y >= v1.S.n) return;
        const s0 = spot(v0, b0, x), s1 = spot(v1, b1, y), len = Math.hypot(s1.x - s0.x, s1.y - s0.y) || 1, u = { x: (s1.x - s0.x) / len, y: (s1.y - s0.y) / len };
        const from = { x: s0.x + u.x * 9, y: s0.y + u.y * 9 }, to = { x: s1.x - u.x * 10, y: s1.y - u.y * 10 }, bend = Math.min(40, len * 0.12) * sign;
        const ctl = { x: (from.x + to.x) / 2 - u.y * bend, y: (from.y + to.y) / 2 + u.x * bend };
        c += `<g class="fibre${mine && ui?.pick === x ? ' chosen' : ''}" data-x="${x}" data-y="${y}"><path d="M${from.x},${from.y} Q${ctl.x},${ctl.y} ${to.x},${to.y}"/><path d="${head(ctl, to, 6)}"/></g>`;
      });
      over.push(c + '</g>');
    };
    one(false);
    if (a.image) one(true);
  }
  // The selected pair is drawn last; the connectors above everything.
  return drawn.sort((x, y) => Number(x.includes('class="arrow pair')) - Number(y.includes('class="arrow pair'))).join('') + over.join('');
}

/** The ordinate below everything drawn: where a new object goes by default. */
export function floor(entries: Entry[]): number {
  const bottoms = entries.map(e => { const p = place(e); return Math.max(p.B.y0 + p.B.h, p.A ? p.A.y0 + p.A.h : 0) + PAD.bottom; });
  return bottoms.length ? Math.max(...bottoms) : HEAD;
}

/** making: the drawing an arrow is being drawn from, if one is. */
/** The letters offered for a drawing: those no other drawing on the surface has. */
export const offerFor = (entries: Entry[], view: View): Scheme => offered(entries.flatMap(e => [e.A, e.B]).filter((w): w is View => !!w && w !== view).map(w => w.labels));

export function drawSurface(entries: Entry[], sel: Selection | null, element: number, arrows: ArrowEntry[] = [], arrow: ArrowSelection | null = null, making: Selection | null = null, ui: ArrowUI | null = null): { svg: string; height: number } {
  const chosen = arrows.find(a => a.arrow.id === arrow?.id), trouble = chosen && arrowTrouble(chosen);
  // The drawings of the selected pair, and the one where the value of an element is being chosen.
  const ends = (k: number): boolean => !!chosen && (k === chosen.r || k === chosen.s);
  const source = chosen && arrow ? { en: arrow.image ? chosen.s : chosen.r, part: partOn(arrow.image ? otherSide(chosen.arrow.side) : chosen.arrow.side) } : null;
  const base = floor(entries), addY = entries.length ? base + 70 : 190, H = Math.max(380, addY + 70);
  let s = `<rect class="half" data-side="points" x="0" y="${HEAD}" width="${W / 2 - GAP}" height="${H - HEAD}" rx="8"/><rect class="half" data-side="parts" x="${W / 2 + GAP}" y="${HEAD}" width="${W / 2 - GAP}" height="${H - HEAD}" rx="8"/>` +
    `<text class="side" x="4" y="22">The side of the points</text><text class="side" x="${W / 2 + GAP + 4}" y="22">The side of the parts</text>`;
  // The selected row is drawn last, so that it and its controls stay on top of its neighbours.
  const order = entries.map((_, k) => k).sort((a, b) => Number(sel?.en === a) - Number(sel?.en === b));
  for (const k of order) {
    const e = entries[k], p = place(e), here = sel?.en === k;
    for (const view of [e.A, e.B]) if (view) s += drawView(view, k, view.part === 'A' ? p.A! : p.B, { selected: here && sel!.part === view.part, partner: here && sel!.part !== view.part, element, offer: offerFor(entries, view),
      flag: chosen && trouble && chosen.r === k && view.part === partOn(chosen.arrow.side) ? trouble.marks : undefined,
      pick: ui && source && source.en === k && source.part === view.part && ui.pick >= 0 ? ui.pick : undefined,
      role: making ? (view.part !== making.part ? undefined : k === making.en ? 'origin' : 'target') : ends(k) ? 'end' : undefined });
  }
  s += drawArrows(arrows, entries, arrow, ui);
  s += '<line id="band" class="band" x1="0" y1="0" x2="0" y2="0" visibility="hidden"/>'; // follows the pointer while an arrow is made, or a value dragged
  s += plus('points', addY) + plus('parts', addY);
  return { svg: s, height: H };
}

/** A small Hasse diagram, for the examples. */
export function miniature(S: F.Preorder, pos: { u: number; v: number }[]): string {
  const w = 96, h = 64, pad = 9, E = F.hasseEdges(S);
  const X = (i: number): number => pad + pos[i].u * (w - 2 * pad), Y = (i: number): number => h - pad - pos[i].v * (h - 2 * pad);
  return `<svg class="mini" width="${w}" height="${h}" aria-hidden="true">` +
    E.strict.map(([i, j]) => `<line class="edge" x1="${X(i)}" y1="${Y(i)}" x2="${X(j)}" y2="${Y(j)}"/>`).join('') +
    E.eq.map(([i, j]) => equal(X(i), Y(i), X(j), Y(j), 1.6)).join('') +
    pos.map((_, i) => `<circle cx="${X(i)}" cy="${Y(i)}" r="3.4"/>`).join('') + '</svg>';
}
