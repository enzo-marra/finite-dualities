// doc/arrows.ts — arrows and their images. Pure functions.
// An arrow f goes between two drawings of the same side. Its image f* is the
// arrow on the other side, the other way round, given by the pairings of the
// two rows: ⟨f x, y⟩ = ⟨x, f* y⟩. It is Pre[f,2] or Alg_λ[f,2] when both
// ends are authored on the side of f, and the transpose of f under the
// adjunction when the target is an image; f** = f.
import * as F from '../core/finite.ts';
import type { Entry, View, Side, AuthoredArrow, AuthoredObject } from './model.ts';
import { derive } from './model.ts';
import type { Term } from '../ui/term.ts';

export const UNDEFINED = -1;
export const other = (side: Side): Side => (side === 'points' ? 'parts' : 'points');
/** The drawing of a row on a side; on the side of the points there is none while the other is not a lattice. */
export const viewOn = (e: Entry, side: Side): View | null => (side === 'points' ? e.A : e.B);
/** The pairing of a row read from a side: element i of its drawing on that side against element j of the other. */
export const paired = (e: Entry, side: Side, i: number, j: number): number => (side === 'points' ? e.rel[i][j] : e.rel[j][i]);

/** Why an arrow, as it stands, is not an arrow of its category. */
export type ArrowDefect =
  | { kind: 'missing' }                              // one of its two drawings is not there
  | { kind: 'undefined'; at: number[] }              // not defined on these elements of the source
  | { kind: 'order'; x: number; y: number }          // x ⩽ y in the source, but not f x ⩽ f y
  | { kind: 'bottom' | 'top' }                       // 0 or 1 is not preserved
  | { kind: 'join' | 'meet'; a: number; b: number }; // the join, or the meet, of a and b is not preserved

/** An arrow as drawn: its two drawings, what is wrong with it if anything, and its image if it has one here. */
export interface ArrowEntry {
  arrow: AuthoredArrow;
  r: number; s: number;           // the rows of its source and of its target
  from: View | null; to: View | null;
  map: number[];                  // one value per element of the source (-1: not defined)
  defect: ArrowDefect | null;
  image: number[] | null;         // f*: from the other drawing of row s to the other drawing of row r
}

export function defectOf(from: View | null, to: View | null, side: Side, map: number[]): ArrowDefect | null {
  if (!from || !to || (side === 'parts' && (!from.lattice || !to.lattice))) return { kind: 'missing' };
  const at = map.flatMap((v, i) => (v < 0 || v >= to.S.n ? [i] : []));
  if (at.length) return { kind: 'undefined', at };
  if (side === 'points') { const w = F.monotoneDefect(from.S, to.S, map); return w && { kind: 'order', x: w[0], y: w[1] }; }
  return F.homDefect(from.lattice!, to.lattice!, map);
}

/**
 * The image of f, from the drawing on `side` of row er to that of row es:
 * for each element y of the other drawing of es, the element z of the other
 * drawing of er with ⟨f x, y⟩ = ⟨x, z⟩ for every x. Null unless there is
 * exactly one such z for every y: always so when the source of f is authored
 * or its row is in the duality.
 */
export function imageOf(f: number[], side: Side, er: Entry, es: Entry): number[] | null {
  const u = viewOn(er, side), u2 = viewOn(er, other(side)), v2 = viewOn(es, other(side));
  if (!u || !u2 || !v2 || !viewOn(es, side)) return null;
  const xs = [...Array(u.S.n).keys()], index = new Map<string, number>();
  for (let z = 0; z < u2.S.n; z++) {
    const k = xs.map(x => paired(er, side, x, z)).join('');
    index.set(k, index.has(k) ? -1 : z);
  }
  const out: number[] = [];
  for (let y = 0; y < v2.S.n; y++) {
    const z = index.get(xs.map(x => paired(es, side, f[x], y)).join(''));
    if (z === undefined || z < 0) return null;
    out.push(z);
  }
  return out;
}

export function deriveArrow(arrow: AuthoredArrow, entries: Entry[]): ArrowEntry | null {
  const r = entries.findIndex(e => e.obj.id === arrow.from), s = entries.findIndex(e => e.obj.id === arrow.to);
  if (r < 0 || s < 0) return null;
  const from = viewOn(entries[r], arrow.side), to = viewOn(entries[s], arrow.side), n = from?.S.n ?? 0;
  const map = [...Array(n).keys()].map(i => arrow.map[i] ?? UNDEFINED);
  const defect = defectOf(from, to, arrow.side, map);
  return { arrow, r, s, from, to, map, defect, image: defect ? null : imageOf(map, arrow.side, entries[r], entries[s]) };
}

/**
 * The pair {f, f*} with the other one stored: the image becomes the authored
 * arrow, on the other side and the other way round. Since f** = f, the pair
 * is the same; this is what changing the image of an arrow starts from.
 */
export function flip(a: ArrowEntry): AuthoredArrow | null {
  return a.image && { ...a.arrow, side: other(a.arrow.side), from: a.arrow.to, to: a.arrow.from, map: a.image, star: !a.arrow.star };
}

/**
 * The arrows from one drawing to another, in a fixed order: monotone maps on
 * the side of the points, homomorphisms of lattices on the side of the
 * parts. The search is bounded: at most `cap` arrows and `budget` steps;
 * `more` says that it stopped before the end.
 */
export function arrowsBetween(from: View, to: View, side: Side, cap = 1000, budget = side === 'points' ? 200000 : 20000): { list: number[][]; more: boolean } {
  const n = from.S.n, m = to.S.n, list: number[][] = [], f: number[] = new Array(n).fill(UNDEFINED);
  const L = from.lattice, M = to.lattice;
  if (side === 'parts' && (!L || !M)) return { list, more: false };
  let steps = 0, more = false;
  const fits = (i: number, y: number): boolean => {
    if (side === 'points') {
      for (let j = 0; j < i; j++) {
        if (from.S.leq[j][i] && !to.S.leq[f[j]][y]) return false;
        if (from.S.leq[i][j] && !to.S.leq[y][f[j]]) return false;
      }
      return true;
    }
    if (i === L!.bottom && y !== M!.bottom) return false;
    if (i === L!.top && y !== M!.top) return false;
    f[i] = y;
    // Every pair among the elements placed so far whose join (or meet) is placed too, with i among the three.
    for (let a = 0; a <= i; a++) for (let b = 0; b <= a; b++) {
      const j = L!.join[a][b], k = L!.meet[a][b];
      if (j <= i && (a === i || j === i) && f[j] !== M!.join[f[a]][f[b]]) return false;
      if (k <= i && (a === i || k === i) && f[k] !== M!.meet[f[a]][f[b]]) return false;
    }
    return true;
  };
  // On the side of the parts, an element that is the join of two earlier ones has its value forced by theirs.
  const forced: (F.Pair | null)[] = [...Array(n).keys()].map(i => {
    if (L) for (let a = 0; a < i; a++) for (let b = 0; b < a; b++) if (L.join[a][b] === i) return [a, b];
    return null;
  });
  const go = (i: number): boolean => { // false: stop the search
    if (i === n) { list.push([...f]); return list.length < cap; }
    const only = side === 'parts' && forced[i] ? M!.join[f[forced[i]![0]]][f[forced[i]![1]]] : -1;
    for (let y = only < 0 ? 0 : only; y < (only < 0 ? m : only + 1); y++) {
      if (++steps > budget) return false;
      if (fits(i, y)) { f[i] = y; if (!go(i + 1)) return false; }
    }
    f[i] = UNDEFINED;
    return true;
  };
  if (!go(0)) more = true; // (stopping exactly at the cap with nothing left to find also counts as "more")
  return { list, more };
}

/**
 * The names of the two arrows of a pair, as drawn: the stored one and its
 * image. One has the plain name, the other the star, and they keep them
 * whichever is stored (and while one of them is not there).
 */
/**
 * A name with the star. With a subscript, the star goes by the letter and above the subscript: ζ*_L, not (ζ_L)*.
 * (Elsewhere, a thin space before it: the italic letter leans into the star.)
 */
export function starred(name: Term): Term {
  if (Array.isArray(name) && name.length) return [...name.slice(0, -1), starred(name[name.length - 1])];
  if (typeof name === 'object' && !Array.isArray(name) && name.k === 'sub') return { ...name, star: true };
  return [name, '\u2009*'];
}
export function names(a: ArrowEntry): { stored: Term; image: Term } {
  const plain = a.arrow.name, star = starred(plain);
  return a.arrow.star ? { stored: star, image: plain } : { stored: plain, image: star };
}

/** The arrow with one value changed: element x of its source now goes to y. */
export const assign = (a: AuthoredArrow, n: number, x: number, y: number): AuthoredArrow =>
  ({ ...a, map: [...Array(n).keys()].map(i => (i === x ? y : a.map[i] ?? UNDEFINED)) });

/**
 * What is changed when one arrow of a pair is: the stored arrow itself, or,
 * for its image, the pair with the image stored instead (flip).
 */
export const editable = (a: ArrowEntry, image: boolean): AuthoredArrow | null => (image ? flip(a) : { ...a.arrow, map: a.map });

/**
 * A new arrow between the drawings on `side` of two rows: the first arrow
 * there is, or one defined nowhere. found: whether there is one; stopped:
 * the search was cut short before finding any, so there may be some.
 */
export function newArrow(id: string, name: Term, side: Side, er: Entry, es: Entry): { arrow: AuthoredArrow; found: boolean; stopped: boolean } | null {
  const from = viewOn(er, side), to = viewOn(es, side);
  if (!from || !to) return null;
  const search = arrowsBetween(from, to, side, 1), first = search.list[0];
  return { arrow: { id, name, side, from: er.obj.id, to: es.obj.id, map: first ?? new Array<number>(from.S.n).fill(UNDEFINED) }, found: !!first, stopped: !first && search.more };
}

/**
 * The arrows after a change of structure of one row. `touched` is the
 * drawing that was changed (afterwards it is the authored one); keep[i] is
 * where its element i went, or null if it was removed. On that drawing an
 * arrow follows the elements. The other drawing of the row is computed anew:
 * an element of it is found again as the one paired with the same elements
 * of the touched drawing that were already there (a part: the same points;
 * a model: the same true elements), if there is just one; among several,
 * the one paired with none of the new elements. An arrow survives where it still makes sense:
 * elsewhere it is not defined.
 */
export function carry(arrows: AuthoredArrow[], id: string, before: Entry, after: Entry, touched: Side, keep: (number | null)[]): AuthoredArrow[] {
  if (!arrows.some(a => a.from === id || a.to === id)) return arrows;
  const across: (number | null)[] = [], bo = viewOn(before, other(touched)), ao = viewOn(after, other(touched)), at = viewOn(after, touched);
  if (bo) {
    // Among the elements of the changed drawing, those that were there before, and those that are new.
    const n = at?.S.n ?? 0, old = keep.filter((j): j is number => j !== null), fresh = [...Array(n).keys()].filter(j => !old.includes(j));
    const index = new Map<string, number[]>();
    if (ao && at) for (let y = 0; y < ao.S.n; y++) {
      const k = old.map(j => paired(after, touched, j, y)).join('');
      index.set(k, [...(index.get(k) ?? []), y]);
    }
    for (let y = 0; y < bo.S.n; y++) {
      const bits: number[] = new Array(n).fill(0);
      keep.forEach((j, i) => { if (j !== null && paired(before, touched, i, y)) bits[j] = 1; });
      // Paired with the same old elements: the one there is; among several, the one paired with no new element.
      const found = index.get(old.map(j => bits[j]).join('')) ?? [];
      across.push(found.length === 1 ? found[0] : found.find(z => fresh.every(j => !paired(after, touched, j, z))) ?? null);
    }
  }
  return arrows.map(a => {
    if (a.from !== id && a.to !== id) return a;
    const c = a.side === touched ? keep : across;
    let map = a.map;
    if (a.from === id) {
      const n = viewOn(after, a.side)?.S.n ?? 0, seen: boolean[] = new Array(n).fill(false);
      const next: number[] = new Array(n).fill(UNDEFINED);
      map.forEach((v, i) => {
        const j = c[i];
        if (j === null || j === undefined) return;
        if (!seen[j]) { seen[j] = true; next[j] = v; } else if (next[j] !== v) next[j] = UNDEFINED; // two elements now one, sent to different places
      });
      map = next;
    }
    if (a.to === id) map = map.map(v => (v < 0 ? UNDEFINED : c[v] ?? UNDEFINED));
    return { ...a, map };
  });
}

/**
 * A change of structure of a row, with its arrows: carry, and the care of
 * what is held. The arrows on the touched side follow its elements step by
 * step. Those on the other side are carried from the last drawing that had
 * an image to the first one that has one again; in between they wait, and
 * the object remembers where from (held).
 */
export function carryRow(arrows: AuthoredArrow[], before: Entry, next: AuthoredObject, touched: Side, keep: (number | null)[]): { arrows: AuthoredArrow[]; obj: AuthoredObject } {
  const { held: _, ...bare } = next, id = next.id, after = derive(bare), was = before.obj.held;
  const mine = (side: Side) => (a: AuthoredArrow): boolean => a.side === side;
  const stepped = carry(arrows.filter(mine(touched)), id, before, after, touched, keep);
  const waiting = arrows.filter(mine(other(touched)));
  // Where the elements of the last drawing with an image are now.
  const last = was ? derive(was.obj) : before, total = was ? was.keep.map(j => (j === null ? null : keep[j] ?? null)) : keep;
  const hasImage = (e: Entry): boolean => viewOn(e, other(touched)) !== null;
  let carried = waiting, obj: AuthoredObject = bare;
  if (hasImage(after)) carried = carry(waiting, id, last, after, touched, total);
  else if (hasImage(last)) { const { held: __, ...lastBare } = last.obj; obj = { ...bare, held: { obj: lastBare, keep: total } }; }
  let i = 0, j = 0;
  return { arrows: arrows.map(a => (a.side === touched ? stepped[i++] : carried[j++])), obj };
}

/** Only the arrows whose two objects are still there. */
export function prune(arrows: AuthoredArrow[], ids: Set<string>): AuthoredArrow[] {
  return arrows.every(a => ids.has(a.from) && ids.has(a.to)) ? arrows : arrows.filter(a => ids.has(a.from) && ids.has(a.to));
}
