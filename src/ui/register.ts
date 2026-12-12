// ui/register.ts — the questions that can be asked about a drawing, and
// their answers. Each question pairs a property with the corresponding one
// on the other side; it is answered only when it is asked. A new feature adds
// questions here; the panel that shows them ("Properties") does not change.
// A cell may point at elements of its object (marks): they are shown on the
// drawing, so a witness can be read with or without labels.
import * as F from '../core/finite.ts';
import type { Entry, View } from '../doc/model.ts';
import { preName, algName } from '../doc/model.ts';
import type { ArrowEntry } from '../doc/arrows.ts';
import { names } from '../doc/arrows.ts';
import type { Term } from './term.ts';
import { el, m } from './term.ts';

/** where: for an arrow, the drawing its marks are in: its source or its target. */
export interface Cell { ok: boolean; text: Term; marks?: number[]; where?: 'from' | 'to' }
export interface Row { left: Cell | null; right: Cell | null }
/** A question about a row: how it reads on each side before it is asked, and its answer. */
export interface Question { id: string; left: Term; right: Term; answer: (e: Entry) => Row }

const labelled = (view: View, xs: number[]): boolean => xs.every(x => view.labels[x] !== '');
const list = (view: View, xs: number[]): Term => xs.flatMap((x, k) => [k ? ', ' : '', m(el(view.labels[x]))]);
const discrete = (S: F.Preorder): boolean => S.leq.every((r, i) => r.every((t, j) => t === (i === j)));

/** Classes of points identified by the unit of a preorder: x ⩽ y ⩽ x. */
function equivalent(S: F.Preorder): number[][] {
  const seen = new Set<number>(), out: number[][] = [];
  for (let i = 0; i < S.n; i++) {
    if (seen.has(i)) continue;
    const cls = [...Array(S.n).keys()].filter(j => S.leq[i][j] && S.leq[j][i]);
    cls.forEach(j => seen.add(j));
    if (cls.length > 1) out.push(cls);
  }
  return out;
}
const UNIT = 'the unit is an isomorphism';
/** "the unit is an isomorphism", with the classes it identifies when it is not. */
function unit(view: View, classes: number[][]): Cell {
  const all = classes.flat();
  if (!classes.length) return { ok: true, text: UNIT };
  return { ok: false, marks: all, text: [UNIT, labelled(view, all) ? [': it identifies ', classes.flatMap((c, k) => [k ? '; ' : '', list(view, c)])] : ''] };
}
function distributive(B: View): Cell {
  const w = F.distributivityWitness(B.lattice!);
  if (!w) return { ok: true, text: 'is distributive' };
  const t = (i: number): Term => el(B.labels[i]), marks = [w.x, w.y, w.z];
  const formula: Term = labelled(B, [w.x, w.y, w.z, w.lhs, w.rhs])
    ? [': ', m([t(w.x), ' ∧ (', t(w.y), ' ∨ ', t(w.z), ') = ', t(w.lhs)]), ', but ', m(['(', t(w.x), ' ∧ ', t(w.y), ') ∨ (', t(w.x), ' ∧ ', t(w.z), ') = ', t(w.rhs)])] : '';
  return { ok: false, marks, text: ['is distributive', formula] };
}

/** The questions about an object and its image. */
export const OBJECT_QUESTIONS: Question[] = [
  { id: 'poset', left: 'is a poset', right: 'is distributive',
    answer: e => ({ left: { ok: F.isAntisymmetric(e.A!.S.leq), text: 'is a poset' }, right: distributive(e.B) }) },
  { id: 'discrete', left: 'is discrete', right: 'is Boolean',
    answer: e => ({ left: { ok: discrete(e.A!.S), text: 'is discrete' }, right: { ok: F.isBoolean(e.B.lattice!), text: 'is Boolean' } }) },
  { id: 'unit', left: UNIT, right: UNIT,
    answer: e => ({ left: unit(e.A!, equivalent(e.A!.S)), right: unit(e.B, e.models ? F.zeta(e.B.lattice!, e.models).identified : []) }) },
];
/** The questions asked until the user chooses otherwise. */
export const BASIC: string[] = ['poset', 'discrete', 'unit'];

/** Why a drawing on the side of the parts is not a lattice: "a and b have no join". */
export function defectReason(e: Entry): Term {
  const d = e.defect!;
  if (d.kind === 'empty') return 'it has no elements';
  const pair: Term = labelled(e.B, [d.a, d.b]) ? [m(el(e.B.labels[d.a])), ' and ', m(el(e.B.labels[d.b]))] : 'two elements';
  return [pair, d.kind === 'order' ? ' are below each other' : ' have no ' + d.kind];
}
/** A drawing that is not a lattice has no image: this is said without being asked. */
export function defectRow(e: Entry): Row {
  const d = e.defect!;
  return { left: null, right: { ok: false, marks: d.kind === 'empty' ? undefined : [d.a, d.b], text: ['is a lattice: ', defectReason(e)] } };
}

/** One arrow of a pair, when it is an arrow of its category: its two drawings and its table. */
export interface ArrowSide { from: View; to: View; map: number[] }
/** A question about an arrow and its image: the arrow on the side of the points, the one on the side of the parts. */
/** applies: when the question can be asked at all (if absent: always). */
export interface ArrowQuestion { id: string; left: Term; right: Term; answer: (points: ArrowSide | null, parts: ArrowSide | null) => Row; applies?: (points: ArrowSide | null, parts: ArrowSide | null) => boolean }

function surjective(a: ArrowSide): Cell {
  const missed = [...Array(a.to.S.n).keys()].filter(y => !a.map.includes(y));
  return missed.length ? { ok: false, text: 'is surjective', marks: missed, where: 'to' } : { ok: true, text: 'is surjective' };
}
function injective(a: ArrowSide): Cell {
  for (let x = 0; x < a.map.length; x++) { const y = a.map.indexOf(a.map[x]); if (y < x) return { ok: false, text: 'is injective', marks: [y, x], where: 'from' }; }
  return { ok: true, text: 'is injective' };
}
function reflects(a: ArrowSide): Cell {
  const n = a.from.S.n;
  for (let x = 0; x < n; x++) for (let y = 0; y < n; y++)
    if (a.to.S.leq[a.map[x]][a.map[y]] && !a.from.S.leq[x][y]) return { ok: false, text: 'reflects the order', marks: [x, y], where: 'from' };
  return { ok: true, text: 'reflects the order' };
}
const EPI = 'is an epimorphism of distributive lattices';
/**
 * Is h: D -> E an epimorphism in the category of distributive lattices?
 * Exactly when two models of E that agree on the image of h are equal (the
 * dual map is injective). It need not be surjective: the chain of three in
 * 2×2. Among all bounded lattices that inclusion is not an epimorphism, which
 * is why the question is asked of distributive lattices only.
 */
function epiDistributive(a: ArrowSide): Cell {
  const seen = new Set<string>();
  for (const k of F.models(a.to.lattice!).list) {
    const key = a.map.map(e => k.values[e]).join('');
    if (seen.has(key)) return { ok: false, text: EPI };
    seen.add(key);
  }
  return { ok: true, text: EPI };
}
const isPoset = (v: View): boolean => F.isAntisymmetric(v.S.leq), isDistributive = (v: View): boolean => !!v.lattice && !F.distributivityWitness(v.lattice);
/** Both rows of the arrow are in the duality: posets on one side, distributive lattices on the other. */
const inDuality = (p: ArrowSide | null, q: ArrowSide | null): boolean => !!p && !!q && isPoset(p.from) && isPoset(p.to) && isDistributive(q.from) && isDistributive(q.to);

/** The questions about an arrow and its image. Each side is answered on its own: outside the duality the two may disagree. */
export const ARROW_QUESTIONS: ArrowQuestion[] = [
  { id: 'onto', left: 'is surjective', right: 'is injective', answer: (p, q) => ({ left: p && surjective(p), right: q && injective(q) }) },
  { id: 'reflects', left: 'reflects the order', right: 'is surjective', answer: (p, q) => ({ left: p && reflects(p), right: q && surjective(q) }) },
];
ARROW_QUESTIONS.push(
  // Injective <-> epimorphism holds between posets, reading "epimorphism" among distributive lattices: asked only there.
  { id: 'into', left: 'is injective', right: EPI, applies: inDuality, answer: (p, q) => ({ left: p && injective(p), right: q && epiDistributive(q) }) });
export const ARROW_BASIC: string[] = ['onto', 'reflects', 'into'];

/** Something the app says without being asked, about the selection: a sentence, and the elements it is about. */
export interface Trouble { text: Term; marks: number[] }

/** A drawing on the side of the parts that is not a lattice (and not empty): "L is not a lattice: ...". */
export function objectTrouble(e: Entry): Trouble | null {
  const d = e.defect;
  if (!d || d.kind === 'empty') return null;
  return { text: ['The drawing ', m(e.B.name), ' is not a lattice: ', defectReason(e)], marks: [d.a, d.b] };
}

/**
 * What is wrong with an arrow: why it is not an arrow of its category, or
 * why it has no image here. A sentence (it begins with a word, not with a
 * symbol) about the stored arrow, with the
 * elements of its source to mark. Null when nothing is wrong.
 */
export function arrowTrouble(a: ArrowEntry): Trouble | null {
  const d = a.defect, from = a.from, f0 = names(a).stored, f = m(f0);
  if (d) {
    if (d.kind === 'missing' || !from) return { text: ['One of the drawings of the arrow ', f, ' is not there'], marks: [] };
    const t = (i: number): Term => el(from.labels[i]);
    if (d.kind === 'undefined') return { text: ['The arrow ', f, d.at.length === 1 ? ' is not defined on one element' : ` is not defined on ${d.at.length} elements`], marks: d.at };
    if (d.kind === 'order') return { marks: [d.x, d.y], text: ['The arrow ', f, ' is not monotone', labelled(from, [d.x, d.y]) ? [': ', m([t(d.x), ' ⩽ ', t(d.y)]), ', but not ', m([f0, ' ', t(d.x), ' ⩽ ', f0, ' ', t(d.y)])] : ''] };
    if (!('a' in d)) return { marks: [d.kind === 'bottom' ? from.lattice!.bottom : from.lattice!.top], text: ['The arrow ', f, ` is not a homomorphism: ${d.kind === 'bottom' ? '0' : '1'} is not preserved`] };
    return { marks: [d.a, d.b], text: ['The arrow ', f, ' is not a homomorphism: the ', d.kind, ' of ', labelled(from, [d.a, d.b]) ? [m(t(d.a)), ' and ', m(t(d.b))] : 'two elements', ' is not preserved'] };
  }
  if (a.image || !from) return null;
  // Its image under the functor lands in the image of the image of its source, which is not on the surface.
  const twice = a.arrow.side === 'points' ? preName(from.name) : algName(from.name);
  return { marks: [], text: ['The arrow ', f, ' has no image here: it would be an arrow to ', m(twice)] };
}
