// doc/units.ts — the units, shown on request: η_P : P → Alg_λ[Pre[P,2],2] for
// a preorder, ζ_L : L → Pre[Alg_λ[L,2],2] for a lattice.
//
// A unit needs no machinery of its own. Put on the surface a second copy E of
// the image of P, as an object: its image is the bidual of P. The unit is the
// arrow from P to that bidual whose image, under the pairing, is the identity
// from E to the image of P: ⟨η x, y⟩ = y(x) = ⟨x, y⟩.
//
// What is new is that E *follows* P (E.of is the object it follows): it is the
// first constructed thing of the app, not authored and not an image. Whenever
// the document changes, E is made again from the image of P, and the unit is
// computed again; so the unit of P stays the unit of P while P is edited.
// The tie is cut when it is no longer true: the user changes the structure of
// E, or the values of the unit (then they are a drawing and an arrow like any
// other, and the arrow takes a plain name, for it is not the unit any more);
// the roles of the row of P are exchanged. Removing P removes what follows it.
import type { Doc, AuthoredObject, AuthoredArrow, View, Side } from './model.ts';
import { derive, signature } from './model.ts';
import { copyOf } from './edit.ts';
import type { Term } from '../ui/term.ts';
import { sub, v } from '../ui/term.ts';

/** η on the side of the points, ζ on the side of the parts, with the name of the object below. */
export const unitName = (side: Side, of: Term): Term => sub(v(side === 'points' ? 'η' : 'ζ'), of);
const shape = (o: AuthoredObject): string => o.side + ':' + signature(o);
const imageOf = (o: AuthoredObject): View | null => { const e = derive(o); return o.side === 'points' ? e.B : e.A; };
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/** A new object that follows the image of r: a copy of it, as it is drawn now. Null if r has no image. */
export function follower(r: AuthoredObject, id: string, at: { x: number; y: number }): AuthoredObject | null {
  const image = imageOf(r);
  return image ? { ...copyOf(image), id, side: image.side, at, of: r.id } : null;
}

/** The unit of r into the bidual drawn in the row of e (which follows r): where each element of r goes. Null while it cannot be computed. */
export function unitMap(r: AuthoredObject, e: AuthoredObject): number[] | null {
  const R = derive(r), E = derive(e);
  if (!R.A || !E.A) return null;
  const n = R.A.S.n, m = R.B.S.n;
  if (r.side === 'points') { // x in R.A; the bidual is E.A (the points of E.B, which is R.B again)
    if (E.B.S.n !== m) return null;
    return [...Array(n).keys()].map(x => E.rel.findIndex(z => z.every((t, y) => t === R.rel[x][y])));
  }
  if (E.A.S.n !== n) return null; // b in R.B; the bidual is E.B (the parts of E.A, which is R.A again)
  return [...Array(m).keys()].map(b => [...Array(E.B.S.n).keys()].findIndex(z => E.rel.every((row, y) => row[z] === R.rel[y][b])));
}

/**
 * The document, with what follows made to follow. prev is the document
 * before the change (null: none, a file just read): it tells a change made
 * by the user to what follows, which cuts the tie, from the changes that the
 * tie itself brings. fresh gives a plain name for an arrow that is no longer
 * a unit.
 */
export function follow(prev: Doc | null, next: Doc, fresh: (taken: Set<string>) => Term, nameOf: (t: Term) => string): Doc {
  if (!next.objects.some(o => o.of) && !next.arrows.some(a => a.unit)) return next;
  const now = new Map(next.objects.map(o => [o.id, o])), before = new Map((prev?.objects ?? []).map(o => [o.id, o]));
  const steady = (id: string): boolean => { const a = before.get(id), b = now.get(id); return !!a && !!b && shape(a) === shape(b); };
  const objects = next.objects.flatMap((e): AuthoredObject[] => {
    if (!e.of) return [e];
    const r = now.get(e.of), free = (): AuthoredObject => { const { of: _, ...rest } = e; return rest; };
    if (!r || r.of) return before.has(e.id) && !r ? [] : [free()];             // what it followed is gone: it goes too
    const was = before.get(e.id), wasR = before.get(r.id);
    if (was && wasR && was.of === e.of && shape(was) !== shape(e) && shape(wasR) === shape(r)) return [free()]; // its structure was changed by hand
    if (wasR && wasR.side !== r.side) return [free()];                         // the roles of the row it follows were exchanged
    const image = imageOf(r);
    if (!image) return [e];                                                    // no image for now: it waits as it is
    const want = copyOf(image);
    if (e.side === image.side && e.labels.length === want.labels.length && same(e.pairs, want.pairs)) return [same(e.name, image.name) ? e : { ...e, name: image.name }];
    const { image: _i, held: _h, ...rest } = e;
    return [{ ...rest, ...want, side: image.side }];
  });
  const made = new Map(objects.map(o => [o.id, o])), wasArrow = new Map((prev?.arrows ?? []).map(a => [a.id, a]));
  const taken = new Set(next.arrows.filter(a => !a.unit).map(a => nameOf(a.name)));
  const arrows = next.arrows.flatMap((a): AuthoredArrow[] => {
    if (!a.unit) return [a];
    const r = made.get(a.from), e = made.get(a.to);
    if (!r || !e) return [];
    const plain = (): AuthoredArrow => { const { unit: _, ...rest } = a, name = fresh(taken); taken.add(nameOf(name)); return { ...rest, name }; };
    if (e.of !== r.id) return [plain()];
    const was = wasArrow.get(a.id);
    if (was?.unit && steady(r.id) && steady(e.id) && (was.side !== a.side || !!was.star !== !!a.star || !same(was.map, a.map))) return [plain()]; // its values were changed by hand
    const map = unitMap(r, e), name = unitName(r.side, r.name);
    if (!map) return [same(a.name, name) ? a : { ...a, name }];
    const { star: _s, ...rest } = a;
    return [same(rest.map, map) && rest.side === r.side && same(a.name, name) && !a.star ? a : { ...rest, side: r.side, map, name }];
  });
  return { ...next, objects, arrows };
}
