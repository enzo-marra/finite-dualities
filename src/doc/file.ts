// doc/file.ts — a diagram as a file: what Save writes and Open reads, and
// what the browser keeps between two visits.
//
// The promise: every version 1.y of the app opens the files written by every
// earlier 1.x. So the format is not the document as the app holds it:
//  - every entry says what kind of thing it is (for now: a drawing, a map);
//    later versions add kinds, and never change how the old ones are written;
//  - things refer to each other by identifier, never by position in a list;
//  - an element of a computed drawing is written as what it is, not as a
//    number: a part of P is the set of its points, a point of Alg_λ[L,2] is
//    the set of the elements of L it sends to 1. However a later version
//    enumerates parts and points, the file still says which is which.
// States that are not valid are written as they are (a drawing that is not a
// lattice, an arrow that is not monotone): the app allows them, so does the
// file. A file that cannot be read changes nothing.
import type * as F from '../core/finite.ts';
import type { Pos } from '../ui/layout.ts';
import type { Doc, AuthoredObject, AuthoredArrow, Entry, Side, View, ImageTouch } from './model.ts';
import { derive, signature } from './model.ts';
import { fits } from './edit.ts';
import { plain, parse } from '../ui/term.ts';

export const FORMAT = 'finite-dualities', FORMAT_VERSION = 1;

/** An element in a file: its number in an authored drawing; in a computed one, the authored elements it is paired with. */
type Ref = number | number[];
interface FileDrawing { name: string; labels: string[]; order: [number, number][]; positions: [number, number][] }
interface FileImage { labels?: [number[], string][]; positions?: [number[], number, number][] }
interface FileObject extends FileDrawing {
  kind: 'drawing'; id: string; side: Side; at: [number, number];
  image?: FileImage;
  held?: FileDrawing & { kept: (number | null)[] };
  follows?: string; // the object whose image this drawing follows (doc/units.ts)
}
interface FileArrow { kind: 'map'; id: string; name: string; side: Side; from: string; to: string; star?: boolean; unit?: boolean; values: [Ref, Ref][] }
export interface DiagramFile { format: string; version: number; app: string; objects: FileObject[]; arrows: FileArrow[] }

export type Refusal = 'not a diagram' | 'newer' | 'too large';
export const REFUSAL: Record<Refusal, string> = {
  'not a diagram': 'This file is not a diagram of Finite dualities.',
  'newer': 'This file was written by a newer version of Finite dualities.',
  'too large': 'This file holds a drawing that is too large.',
};

const round = (x: number): number => Math.round(x * 1e4) / 1e4;
const drawing = (o: { name: AuthoredObject['name']; labels: string[]; pairs: F.Pair[]; pos: Pos[] }): FileDrawing =>
  ({ name: plain(o.name), labels: [...o.labels], order: o.pairs.map(([a, b]) => [a, b]), positions: o.pos.map(p => [round(p.u), round(p.v)]) });

/**
 * The row an arrow at this object lives on. While a drawing on the side of
 * the parts is not a lattice, the arrows at its image wait on the last
 * drawing that was one (held): their elements are read there.
 */
const basis = (o: AuthoredObject, side: Side): Entry => {
  const e = derive(o);
  return o.side !== side && !e.A && o.held ? derive(o.held.obj) : e;
};
const viewOf = (e: Entry, side: Side): View | null => (side === 'points' ? e.A : e.B);
/** The elements of the computed drawing of a row, as the sets of authored elements they are paired with. */
function computedRefs(e: Entry): number[][] {
  if (!e.A) return [];
  const n = e.A.S.n, m = e.B.S.n;
  return e.obj.side === 'points'
    ? [...Array(m).keys()].map(b => [...Array(n).keys()].filter(x => e.rel[x][b]))
    : [...Array(n).keys()].map(x => [...Array(m).keys()].filter(b => e.rel[x][b]));
}
const key = (r: number[]): string => r.join(',');

export function toFile(doc: Doc, app: string): DiagramFile {
  const byId = new Map(doc.objects.map(o => [o.id, o]));
  const objects = doc.objects.map((o): FileObject => {
    const out: FileObject = { kind: 'drawing', id: o.id, side: o.side, at: [round(o.at.x), round(o.at.y)], ...drawing(o) };
    const e = derive(o), touch = o.image?.sig === signature(o) ? o.image : null;
    if (touch && e.A) {
      const refs = computedRefs(e), image: FileImage = {};
      if (touch.labels?.length === refs.length) image.labels = touch.labels.flatMap((l, j): [number[], string][] => (l ? [[refs[j], l]] : []));
      if (touch.pos?.length === refs.length) image.positions = touch.pos.map((p, j): [number[], number, number] => [refs[j], round(p.u), round(p.v)]);
      if (image.labels?.length || image.positions) out.image = image;
    }
    if (o.held) out.held = { ...drawing(o.held.obj), kept: [...o.held.keep] };
    if (o.of) out.follows = o.of;
    return out;
  });
  const arrows = doc.arrows.flatMap((a): FileArrow[] => {
    const from = byId.get(a.from), to = byId.get(a.to);
    if (!from || !to) return [];
    const refsOf = (o: AuthoredObject): ((i: number) => Ref | null) => {
      if (o.side === a.side) return i => (i >= 0 && i < o.labels.length ? i : null);
      const refs = computedRefs(basis(o, a.side));
      return i => refs[i] ?? null;
    };
    const src = refsOf(from), tgt = refsOf(to);
    const values = a.map.flatMap((y, x): [Ref, Ref][] => { const s = src(x), t = y < 0 ? null : tgt(y); return s === null || t === null ? [] : [[s, t]]; });
    return [{ kind: 'map', id: a.id, name: plain(a.name), side: a.side, from: a.from, to: a.to, ...(a.star ? { star: true } : {}), ...(a.unit ? { unit: true } : {}), values }];
  });
  return { format: FORMAT, version: FORMAT_VERSION, app, objects, arrows };
}

// ------------------------------------------------------------------ reading
const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
const isIndex = (x: unknown, n: number): x is number => Number.isInteger(x) && (x as number) >= 0 && (x as number) < n;
const isSide = (x: unknown): x is Side => x === 'points' || x === 'parts';
const isId = (x: unknown): x is string => typeof x === 'string' && x.length > 0 && x.length <= 40;
const clamp = (x: number): number => Math.min(1, Math.max(0, x));
class Refused extends Error { why: Refusal; constructor(why: Refusal) { super(why); this.why = why; } }
const need = (ok: boolean): void => { if (!ok) throw new Refused('not a diagram'); };

function readDrawing(x: Record<string, unknown>, side: Side): { name: AuthoredObject['name']; labels: string[]; pairs: F.Pair[]; pos: Pos[] } {
  need(typeof x.name === 'string' && x.name.length <= 60 && Array.isArray(x.labels) && Array.isArray(x.order) && Array.isArray(x.positions));
  const labels = x.labels as unknown[], n = labels.length;
  if (n > 64) throw new Refused('too large');
  need(labels.every(l => typeof l === 'string' && [...l].length <= 4));
  const positions = x.positions as unknown[];
  need(positions.length === n && positions.every(p => Array.isArray(p) && p.length === 2 && isNum(p[0]) && isNum(p[1])));
  const order = x.order as unknown[];
  need(order.length <= n * n && order.every(p => Array.isArray(p) && p.length === 2 && isIndex(p[0], n) && isIndex(p[1], n)));
  const d = { name: parse(x.name as string), labels: labels as string[], pairs: (order as [number, number][]).map(([a, b]) => [a, b] as F.Pair), pos: (positions as [number, number][]).map(([u, v]) => ({ u: clamp(u), v: clamp(v) })) };
  if (!fits(d, side)) throw new Refused('too large');
  return d;
}
const isRefList = (x: unknown): x is number[] => Array.isArray(x) && x.length <= 64 && x.every(i => Number.isInteger(i) && i >= 0);

/** A diagram read from the text of a file; or why it cannot be read. */
export function fromFile(text: string): { doc: Doc } | { refused: Refusal } {
  try {
    let f: unknown;
    try { f = JSON.parse(text); } catch { throw new Refused('not a diagram'); }
    need(isObj(f) && f.format === FORMAT && Number.isInteger(f.version));
    const file = f as Record<string, unknown>;
    if ((file.version as number) > FORMAT_VERSION) throw new Refused('newer');
    need(file.version === FORMAT_VERSION && Array.isArray(file.objects) && Array.isArray(file.arrows));
    need((file.objects as unknown[]).length <= 200 && (file.arrows as unknown[]).length <= 1000);
    const ids = new Set<string>();
    const objects = (file.objects as unknown[]).map((x): AuthoredObject => {
      need(isObj(x));
      const o = x as Record<string, unknown>;
      if (o.kind !== 'drawing') throw new Refused(typeof o.kind === 'string' ? 'newer' : 'not a diagram'); // a kind of thing this version does not know
      need(isId(o.id) && !ids.has(o.id as string) && isSide(o.side) && Array.isArray(o.at) && o.at.length === 2 && isNum(o.at[0]) && isNum(o.at[1]));
      ids.add(o.id as string);
      const side = o.side as Side, at = o.at as [number, number];
      let obj: AuthoredObject = { ...readDrawing(o, side), id: o.id as string, side, at: { x: at[0], y: at[1] } };
      if (o.held !== undefined) {
        need(isObj(o.held) && Array.isArray((o.held as Record<string, unknown>).kept));
        const h = o.held as Record<string, unknown>, held = readDrawing(h, side), kept = h.kept as unknown[];
        need(kept.length === held.labels.length && kept.every(k => k === null || isIndex(k, obj.labels.length)));
        obj = { ...obj, held: { obj: { ...held, id: obj.id, side, at: obj.at }, keep: kept as (number | null)[] } };
      }
      if (o.follows !== undefined) { need(isId(o.follows)); obj = { ...obj, of: o.follows as string }; }
      if (o.image !== undefined) {
        need(isObj(o.image));
        const im = o.image as Record<string, unknown>, e = derive(obj);
        if (e.A) { // the retouches of an image that is not there are dropped
          const refs = computedRefs(e), at = new Map(refs.map((r, j) => [key(r), j]));
          const touch: ImageTouch = { sig: signature(obj), labels: null, pos: null };
          if (im.labels !== undefined) {
            need(Array.isArray(im.labels) && im.labels.every(l => Array.isArray(l) && l.length === 2 && isRefList(l[0]) && typeof l[1] === 'string' && [...l[1]].length <= 4));
            const labels = new Array<string>(refs.length).fill('');
            for (const [r, l] of im.labels as [number[], string][]) { const j = at.get(key(r)); if (j !== undefined) labels[j] = l; }
            if (labels.some(Boolean)) touch.labels = labels;
          }
          if (im.positions !== undefined) {
            need(Array.isArray(im.positions) && im.positions.every(p => Array.isArray(p) && p.length === 3 && isRefList(p[0]) && isNum(p[1]) && isNum(p[2])));
            const pos = new Array<Pos | null>(refs.length).fill(null);
            for (const [r, u, v] of im.positions as [number[], number, number][]) { const j = at.get(key(r)); if (j !== undefined) pos[j] = { u: clamp(u), v: clamp(v) }; }
            if (pos.every(Boolean)) touch.pos = pos as Pos[]; // positions hold for the whole drawing, or not at all
          }
          if (touch.labels || touch.pos) obj = { ...obj, image: touch };
        }
      }
      return obj;
    });
    const byId = new Map(objects.map(o => [o.id, o])), arrowIds = new Set<string>();
    const arrows = (file.arrows as unknown[]).map((x): AuthoredArrow => {
      need(isObj(x));
      const a = x as Record<string, unknown>;
      if (a.kind !== 'map') throw new Refused(typeof a.kind === 'string' ? 'newer' : 'not a diagram');
      need(isId(a.id) && !arrowIds.has(a.id as string) && typeof a.name === 'string' && a.name.length <= 60 && isSide(a.side) && Array.isArray(a.values));
      need(typeof a.from === 'string' && typeof a.to === 'string' && byId.has(a.from) && byId.has(a.to) && (a.star === undefined || typeof a.star === 'boolean') && (a.unit === undefined || typeof a.unit === 'boolean'));
      arrowIds.add(a.id as string);
      const side = a.side as Side;
      const end = (o: AuthoredObject): { n: number; find: (r: unknown) => number } => {
        if (o.side === side) return { n: o.labels.length, find: r => (isIndex(r, o.labels.length) ? r : -1) };
        const refs = computedRefs(basis(o, side)), at = new Map(refs.map((r, j) => [key(r), j]));
        return { n: refs.length, find: r => (isRefList(r) ? at.get(key(r)) ?? -1 : -1) };
      };
      const src = end(byId.get(a.from as string)!), tgt = end(byId.get(a.to as string)!);
      const map = new Array<number>(src.n).fill(-1);
      need((a.values as unknown[]).length <= 64 && (a.values as unknown[]).every(p => Array.isArray(p) && p.length === 2));
      for (const [s, t] of a.values as [unknown, unknown][]) { const i = src.find(s); if (i >= 0) map[i] = tgt.find(t); } // an element that is not found: the arrow is not defined there
      return { id: a.id as string, name: parse(a.name as string), side, from: a.from as string, to: a.to as string, map, ...(a.star ? { star: true } : {}), ...(a.unit ? { unit: true } : {}) };
    });
    return { doc: { version: 1, objects, arrows } };
  } catch (err) {
    if (err instanceof Refused) return { refused: err.why };
    return { refused: 'not a diagram' };
  }
}
