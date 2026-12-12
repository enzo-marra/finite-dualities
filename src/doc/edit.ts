// doc/edit.ts — editing an authored object. Pure functions: each returns the
// new object, or null when the edit does not apply. Convention of the
// drawing: what is smaller is drawn lower; equivalent points sit at the same
// height.
import * as F from '../core/finite.ts';
import type { AuthoredObject, ObjectData, View, Side, Entry } from './model.ts';
import type { Term } from '../ui/term.ts';
import type { Pos } from '../ui/layout.ts';

export const MAX_POINTS = 12, MAX_PARTS = 64;
/** Small enough to compute and to draw: a preorder with at most 12 points and at most 64 parts; a lattice with at most 64 elements. */
export const fits = (o: ObjectData, side: Side): boolean =>
  side === 'parts' ? o.labels.length <= MAX_PARTS : o.labels.length <= MAX_POINTS && F.upsets(F.poset(o.labels.length, o.pairs)).length <= MAX_PARTS;
const LEVEL = 0.07; // two elements closer than this in height count as level

/** Generating pairs in normal form: strict covers, and equivalences in both directions. */
export function normalise(n: number, pairs: F.Pair[]): F.Pair[] {
  const E = F.hasseEdges(F.poset(n, pairs));
  return [...E.strict, ...E.eq.flatMap(([i, j]): F.Pair[] => [[i, j], [j, i]])];
}

export function addElement(o: AuthoredObject, at: Pos): AuthoredObject | null {
  const next = { ...o, labels: [...o.labels, ''], pos: [...o.pos, at] };
  return fits(next, o.side) ? next : null;
}

/** Remove an element; the order on the others is kept (the induced preorder). */
export function removeElement(o: AuthoredObject, i: number): AuthoredObject {
  const S = F.poset(o.labels.length, o.pairs), keep = o.labels.map((_, k) => k).filter(k => k !== i);
  const pairs: F.Pair[] = [];
  keep.forEach((a, ia) => keep.forEach((b, ib) => { if (a !== b && S.leq[a][b]) pairs.push([ia, ib]); }));
  return { ...o, labels: keep.map(k => o.labels[k]), pos: keep.map(k => o.pos[k]), pairs: normalise(keep.length, pairs) };
}

/**
 * Link two elements, or remove the link between them. At different heights:
 * the lower one becomes smaller (or, if that is already a cover, the cover is
 * removed). Level, on the side of the points: they become equivalent (or stop
 * being so). Returns null when nothing changes.
 */
export function link(o: AuthoredObject, i: number, j: number): AuthoredObject | null {
  if (i === j) return null;
  const n = o.labels.length, S = F.poset(n, o.pairs), E = F.hasseEdges(S);
  const same = (p: F.Pair, a: number, b: number): boolean => (p[0] === a && p[1] === b) || (p[0] === b && p[1] === a);
  const equivalent = S.leq[i][j] && S.leq[j][i];
  if (equivalent || Math.abs(o.pos[i].v - o.pos[j].v) < LEVEL) {
    if (o.side === 'parts') return null;
    if (equivalent) {
      const eq = E.eq.filter(p => !same(p, i, j));
      return { ...o, pairs: normalise(n, [...E.strict, ...eq.flatMap(([a, b]): F.Pair[] => [[a, b], [b, a]])]) };
    }
    if (S.leq[i][j] || S.leq[j][i]) return null;
    const pos = o.pos.map((p, k) => (k === j ? { u: p.u, v: o.pos[i].v } : p));
    return { ...o, pos, pairs: normalise(n, [...o.pairs, [i, j], [j, i]]) };
  }
  const [lo, hi] = o.pos[i].v < o.pos[j].v ? [i, j] : [j, i];
  if (E.strict.some(p => p[0] === lo && p[1] === hi)) {
    return { ...o, pairs: normalise(n, [...E.strict.filter(p => !(p[0] === lo && p[1] === hi)), ...E.eq.flatMap(([a, b]): F.Pair[] => [[a, b], [b, a]])]) };
  }
  if (S.leq[lo][hi] || S.leq[hi][lo]) return null;
  return { ...o, pairs: normalise(n, [...o.pairs, [lo, hi]]) };
}

/** New positions with element i moved, or null if the drawing would then contradict the order. */
export function movePos(S: F.Preorder, pos: Pos[], i: number, at: Pos): Pos[] | null {
  for (let k = 0; k < S.n; k++) {
    if (k === i) continue;
    const below = S.leq[i][k] && !S.leq[k][i], above = S.leq[k][i] && !S.leq[i][k];
    if ((below && at.v >= pos[k].v) || (above && at.v <= pos[k].v)) return null;
  }
  return pos.map((p, k) => (k === i ? at : p));
}
export function move(o: AuthoredObject, i: number, at: Pos): AuthoredObject | null {
  const pos = movePos(F.poset(o.labels.length, o.pairs), o.pos, i, at);
  return pos && { ...o, pos };
}

/**
 * The roles of a row exchanged: its image, as drawn, becomes the authored
 * object (under a new name), in the same row. Used when the structure of an
 * image is edited: what was the source is then recomputed as the image.
 */
export function adopt(e: Entry, name: Term): AuthoredObject {
  const view = e.obj.side === 'points' ? e.B : e.A!;
  return { ...copyOf(view), name, id: e.obj.id, side: view.side, at: e.obj.at };
}

/**
 * Labels for a whole drawing: the labels already there are kept; in a
 * lattice the least and the greatest element become 0 and 1; the others get
 * letters, bottom to top and left to right. The letters are those of a
 * scheme: Latin (a b c ...) or Greek (α β γ ..., without the omicron, which
 * is an o); when they are over, they go on with subscripts.
 */
export type Scheme = 'latin' | 'greek';
export const SCHEMES: Scheme[] = ['latin', 'greek'];
const ALPHABET: Record<Scheme, string> = { latin: 'abcdefghijklmnopqrstuvwxyz', greek: 'αβγδεζηθικλμνξπρστυφχψω' };
/** The scheme a drawing is labelled in, if any: the one of its first letter. */
export function schemeOf(labels: string[]): Scheme | null {
  for (const l of labels) { if (/[α-ω]/u.test(l)) return 'greek'; if (/[a-z]/.test(l)) return 'latin'; }
  return null;
}
/** The scheme offered for a drawing: the first that no other drawing uses; the first of all, if all are in use. */
export function offered(others: string[][]): Scheme {
  const used = new Set(others.map(schemeOf));
  return SCHEMES.find(s => !used.has(s)) ?? SCHEMES[0];
}
export function autoLabels(view: View, scheme: Scheme = 'latin'): string[] {
  const labels = [...view.labels], used = new Set(labels.filter(Boolean));
  const give = (i: number, s: string): void => { if (!labels[i] && !used.has(s)) { labels[i] = s; used.add(s); } };
  if (view.lattice) { give(view.lattice.bottom, '0'); if (view.lattice.top !== view.lattice.bottom) give(view.lattice.top, '1'); }
  const abc = [...ALPHABET[scheme]], letters = [...abc, ...['1', '2', '3'].flatMap(k => abc.map(c => c + k))]; // a ... z, a1 ... z1, a2 ...
  const order = labels.map((_, i) => i).sort((i, j) => view.pos[i].v - view.pos[j].v || view.pos[i].u - view.pos[j].u);
  for (const i of order) if (!labels[i]) { const s = letters.find(c => !used.has(c)); if (s) give(i, s); }
  return labels;
}

/** The data of any drawing, authored or computed: what is copied. It does not follow its source. */
export function copyOf(view: View): ObjectData {
  const E = F.hasseEdges(view.S), clamp = (t: number): number => Math.max(0, Math.min(1, t));
  return {
    name: view.name, labels: [...view.labels],
    pairs: [...E.strict, ...E.eq.flatMap(([i, j]): F.Pair[] => [[i, j], [j, i]])],
    pos: view.pos.map(p => ({ u: clamp(p.u), v: clamp(p.v) })),
  };
}
