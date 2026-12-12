// doc/model.ts — the document (only what the user authored) and what is
// computed from it. Rule: every authored object has an image on the other
// side, under Pre[-,2] or Alg_λ[-,2]; nothing computed is ever stored.
import * as F from '../core/finite.ts';
import type { Pos } from '../ui/layout.ts';
import { layered, additive } from '../ui/layout.ts';
import type { Term } from '../ui/term.ts';
import { cat, sub } from '../ui/term.ts';

export type Side = 'points' | 'parts';

/**
 * What a drawing is, apart from where it sits: the format of the clipboard
 * and, later, of files. A finite preorder given by generating pairs, with
 * the positions of its elements (u right, v up, in [0,1]) and their labels.
 */
export interface ObjectData {
  name: Term;
  labels: string[];   // one per element; '' = no label
  pairs: F.Pair[];
  pos: Pos[];
}
/** An authored object: a drawing on one side, at a place on the surface (the centre of its diagram). */
export interface AuthoredObject extends ObjectData {
  id: string;
  side: Side;
  at: { x: number; y: number };
  /** Retouches of the image (labels, positions of its elements); they hold only while the structure (sig) is unchanged. */
  image?: ImageTouch;
  /**
   * While a drawing on the side of the parts is not a lattice it has no
   * image, and the arrows at that image have nowhere to be. They are kept as
   * they were: held is the last drawing that was a lattice, and where each of
   * its elements has gone since (null: removed). When the drawing is a
   * lattice again, the arrows are carried over from there.
   */
  held?: { obj: AuthoredObject; keep: (number | null)[] };
  /** The object whose image this drawing follows: it is made again from that image whenever it changes (doc/units.ts). */
  of?: string;
}
export interface ImageTouch { sig: string; labels: string[] | null; pos: Pos[] | null }
export const signature = (o: AuthoredObject): string => o.labels.length + ':' + JSON.stringify(o.pairs);
/**
 * An authored arrow, between two drawings of the same side: from the drawing
 * on that side of the row of one object to that of another. The drawings may
 * be authored or computed. map[i] is the element that element i of the source
 * goes to, as they are numbered in the two drawings; -1 where the arrow is
 * not defined. Any function may be stored: whether it is monotone, or a
 * homomorphism, is computed. Its image on the other side is computed too.
 * An arrow and its image are a pair {f, f*}, and either can be the one that
 * is stored: star says that the stored one is the one written with the star.
 * unit says that the arrow is the unit of its source, into the bidual drawn
 * in the row of its target: it is computed again whenever they change (doc/units.ts).
 */
export interface AuthoredArrow { id: string; name: Term; side: Side; from: string; to: string; map: number[]; star?: boolean; unit?: boolean }
export interface Doc { version: 1; objects: AuthoredObject[]; arrows: AuthoredArrow[] }
export const emptyDoc = (): Doc => ({ version: 1, objects: [], arrows: [] });

/** An object as drawn: authored, or the image of an authored one. */
export interface View {
  part: 'A' | 'B';
  side: Side;
  name: Term;
  S: F.Preorder;
  lattice: F.Lattice | null;
  labels: string[];   // '' = no label
  pos: Pos[];
  authored: boolean;
  bad: number[]; // elements to flag: the pair that keeps a drawing from being a lattice
}
/**
 * An authored object with its image: A on the side of the points, B on the
 * side of the parts, and the evaluation pairing rel[x][b] ∈ {0,1} between
 * them (b is true at x). All highlighting comes from this pairing.
 * A drawing on the side of the parts that is not (yet) a lattice has no
 * image: A is null, and defect says why.
 */
export interface Entry {
  obj: AuthoredObject;
  A: View | null;
  B: View;
  rel: number[][];
  models: F.Models | null; // the models of B, when B is authored
  defect: F.LatticeDefect | null;
}

// The mathematics of an object depends only on its size and its pairs: cache
// it, so that dragging an element (positions only) recomputes nothing.
interface PointsMath { S: F.Preorder; D: F.Parts; L: F.Lattice }
interface PartsMath { S: F.Preorder; L: F.Lattice | null; X: F.Models | null; defect: F.LatticeDefect | null }
const cache = new Map<string, PointsMath | PartsMath>();
function math<T extends PointsMath | PartsMath>(obj: AuthoredObject, compute: () => T): T {
  const key = obj.side + ':' + signature(obj);
  if (!cache.has(key)) { if (cache.size > 200) cache.clear(); cache.set(key, compute()); }
  return cache.get(key) as T;
}

export const algName = (x: Term): Term => [sub(cat('Alg'), '\u{1D706}'), '[', x, ',2]'];
export const preName = (x: Term): Term => [cat('Pre'), '[', x, ',2]'];

export function derive(obj: AuthoredObject): Entry {
  const n = obj.labels.length;
  const touch = obj.image?.sig === signature(obj) ? obj.image : null;
  const imageLabels = (m: number): string[] => (touch?.labels?.length === m ? touch.labels : new Array<string>(m).fill(''));
  const imagePos = (m: number, computed: () => Pos[]): Pos[] => (touch?.pos?.length === m ? touch.pos : computed());
  if (obj.side === 'points') {
    const { S, D, L } = math<PointsMath>(obj, () => { const S = F.poset(n, obj.pairs), D = F.partsLattice(S); return { S, D, L: F.lattice(D)! }; });
    return {
      obj, models: null, defect: null,
      A: { part: 'A', side: 'points', name: obj.name, S, lattice: null, labels: obj.labels, pos: obj.pos, authored: true, bad: [] },
      B: { part: 'B', side: 'parts', name: preName(obj.name), S: L, lattice: L, labels: imageLabels(L.n), pos: imagePos(L.n, () => additive(D, obj.pos, n)), authored: false, bad: [] },
      rel: [...Array(n).keys()].map(x => D.sets.map(s => (s >> x) & 1)),
    };
  }
  const { S, L, X, defect } = math<PartsMath>(obj, () => {
    const S = F.poset(n, obj.pairs), defect = F.latticeDefect(S), L = defect ? null : F.lattice(S);
    return { S, L, X: L ? F.models(L) : null, defect };
  });
  const bad = defect && defect.kind !== 'empty' ? [defect.a, defect.b] : [];
  const B: View = { part: 'B', side: 'parts', name: obj.name, S: L ?? S, lattice: L, labels: obj.labels, pos: obj.pos, authored: true, bad };
  if (!L || !X) return { obj, A: null, B, rel: [], models: null, defect };
  return {
    obj, B, models: X, defect: null,
    A: { part: 'A', side: 'points', name: algName(obj.name), S: X, lattice: null, labels: imageLabels(X.n), pos: imagePos(X.n, () => layered(X)), authored: false, bad: [] },
    rel: X.list.map(h => h.values),
  };
}

/** The retouches of the image that still hold, or a blank set for the present structure. */
export function imageTouch(o: AuthoredObject): ImageTouch {
  const sig = signature(o);
  return o.image?.sig === sig ? o.image : { sig, labels: null, pos: null };
}
