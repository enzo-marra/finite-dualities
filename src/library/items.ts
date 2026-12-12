// library/items.ts — the small drawings: what can be put into an empty object.
// On the side of the points, all the preorders with at most 4 points; on the
// side of the parts, all the lattices with at most 6 elements, and a few
// larger ones that have a name. All: one for each class of isomorphism.
// They are enumerated here, when the app starts (a few milliseconds), not
// listed: so that "all" is true by construction. The ones drawn by hand
// below keep their drawing and their name; the others are laid out in layers.
// An item is what an authored object needs, minus its id and its name in the
// diagram. Elements carry no labels.
import * as F from '../core/finite.ts';
import type { Pair } from '../core/finite.ts';
import { layered } from '../ui/layout.ts';
import type { Side } from '../doc/model.ts';

/** size: the number of elements; LARGER for the larger ones, which are shown together. */
export interface Item { key: string; side: Side; title: string; size: number; pos: [number, number][]; pairs: Pair[] }
export const LARGER = 99, MAX: Record<Side, number> = { points: 4, parts: 6 };
interface Hand { key: string; side: Side; title: string; pos: [number, number][]; pairs: Pair[] }

const P = (key: string, title: string, pos: [number, number][], pairs: Pair[]): Hand => ({ key, side: 'points', title, pos, pairs });
const L = (key: string, title: string, pos: [number, number][], pairs: Pair[]): Hand => ({ key, side: 'parts', title, pos, pairs });

const HAND: Hand[] = [
  P('c2', 'Chain, 2 points', [[.5, 0], [.5, 1]], [[0, 1]]),
  P('c3', 'Chain, 3 points', [[.5, 0], [.5, .5], [.5, 1]], [[0, 1], [1, 2]]),
  P('v', 'V', [[.5, 0], [.1, 1], [.9, 1]], [[0, 1], [0, 2]]),
  P('wedge', 'Λ', [[.1, 0], [.9, 0], [.5, 1]], [[0, 2], [1, 2]]),
  P('n', 'N', [[.1, 0], [.9, 0], [.1, 1], [.9, 1]], [[0, 2], [1, 2], [1, 3]]),
  P('sq', 'Square', [[.5, 0], [.1, .5], [.9, .5], [.5, 1]], [[0, 1], [0, 2], [1, 3], [2, 3]]),
  P('d2', 'Discrete, 2 points', [[.15, .5], [.85, .5]], []),
  P('d3', 'Discrete, 3 points', [[.1, .5], [.5, .5], [.9, .5]], []),
  P('k2', 'Two equivalent points', [[.15, .5], [.85, .5]], [[0, 1], [1, 0]]),
  P('vk', 'V with equivalent tips', [[.5, 0], [.1, 1], [.9, 1]], [[0, 1], [0, 2], [1, 2], [2, 1]]),
  L('two', 'Chain, 2 elements', [[.5, 0], [.5, 1]], [[0, 1]]),
  L('three', 'Chain, 3 elements', [[.5, 0], [.5, .5], [.5, 1]], [[0, 1], [1, 2]]),
  L('sq', 'Square', [[.5, 0], [.1, .5], [.9, .5], [.5, 1]], [[0, 1], [0, 2], [1, 3], [2, 3]]),
  L('sqtop', 'Square with a new top', [[.5, 0], [.1, .33], [.9, .33], [.5, .67], [.5, 1]], [[0, 1], [0, 2], [1, 3], [2, 3], [3, 4]]),
  L('r23', 'Chain 2 times chain 3', [[.6, 0], [.3, .33], [.9, .33], [0, .67], [.6, .67], [.3, 1]], [[0, 1], [0, 2], [1, 3], [1, 4], [2, 4], [3, 5], [4, 5]]),
  L('cube', 'Cube', [[.5, 0], [.05, .33], [.5, .33], [.95, .33], [.05, .67], [.5, .67], [.95, .67], [.5, 1]],
    [[0, 1], [0, 2], [0, 3], [1, 4], [1, 5], [2, 4], [2, 6], [3, 5], [3, 6], [4, 7], [5, 7], [6, 7]]),
  L('n5', 'Pentagon', [[.5, 0], [.9, .33], [.9, .67], [.1, .5], [.5, 1]], [[0, 1], [1, 2], [2, 4], [0, 3], [3, 4]]),
  L('m3', 'Diamond', [[.5, 0], [.05, .5], [.5, .5], [.95, .5], [.5, 1]], [[0, 1], [0, 2], [0, 3], [1, 4], [2, 4], [3, 4]]),
];

const perms = (n: number): number[][] => (n === 0 ? [[]] : perms(n - 1).flatMap(p => [...Array(n).keys()].map(i => [...p.slice(0, i), n - 1, ...p.slice(i)])));
const PERMS = [...Array(7).keys()].map(perms);
/** The same for isomorphic preorders, and only for them: the least of the tables of the order, over all the numberings. */
function shape(n: number, leq: boolean[][]): string {
  let best = '';
  for (const p of PERMS[n]) { let s = ''; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) s += leq[p[i]][p[j]] ? '1' : '0'; if (!best || s < best) best = s; }
  return n + ':' + best;
}
/** All the preorders on m points, one for each class of isomorphism: the posets first, then by the number of pairs. */
function preorders(m: number): boolean[][][] {
  const cand: Pair[] = []; for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) if (i !== j) cand.push([i, j]);
  const seen = new Set<string>(), out: { leq: boolean[][]; poset: boolean; pairs: number }[] = [];
  for (let mask = 0; mask < 1 << cand.length; mask++) {
    const leq = Array.from({ length: m }, (_, i) => Array.from({ length: m }, (_, j) => i === j));
    cand.forEach(([i, j], k) => { if ((mask >> k) & 1) leq[i][j] = true; });
    let ok = true;
    for (let i = 0; i < m && ok; i++) for (let j = 0; j < m && ok; j++) if (leq[i][j]) for (let k = 0; k < m && ok; k++) if (leq[j][k] && !leq[i][k]) ok = false;
    if (!ok) continue;
    const key = shape(m, leq); if (seen.has(key)) continue; seen.add(key);
    out.push({ leq, poset: F.isAntisymmetric(leq), pairs: cand.filter(([i, j]) => leq[i][j]).length });
  }
  return out.sort((a, b) => Number(b.poset) - Number(a.poset) || a.pairs - b.pairs).map(o => o.leq);
}
const pairsOf = (leq: boolean[][]): Pair[] => leq.flatMap((row, i) => row.flatMap((le, j): Pair[] => (le && i !== j ? [[i, j]] : [])));
/** All the lattices with n elements, one for each class of isomorphism: a least and a greatest element around a poset. */
function lattices(n: number): boolean[][][] {
  if (n === 1) return [[[true]]];
  const out: boolean[][][] = [];
  for (const mid of preorders(n - 2)) {
    if (!F.isAntisymmetric(mid)) continue;
    const leq = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => i === j || i === 0 || j === n - 1 || (i > 0 && j > 0 && i < n - 1 && j < n - 1 && mid[i - 1][j - 1])));
    if (!F.latticeDefect(F.poset(n, pairsOf(leq)))) out.push(leq);
  }
  return out;
}
/** Layers. Equivalent points sit side by side at the same height: the layers are those of the poset of their classes. */
function layout(S: F.Preorder): [number, number][] {
  if (F.isAntisymmetric(S.leq)) return layered(S).map(p => [p.u, p.v]);
  const n = S.n, cls = [...Array(n).keys()].map(i => [...Array(n).keys()].find(j => S.leq[i][j] && S.leq[j][i])!), reps = [...new Set(cls)];
  const Q = F.poset(reps.length, reps.flatMap((a, x) => reps.flatMap((b, y): Pair[] => (x !== y && S.leq[a][b] ? [[x, y]] : [])))), at = layered(Q);
  const pos: [number, number][] = new Array(n), heights = [...new Set(at.map(p => p.v))];
  const rows = heights.map(v => reps.map((r, x) => ({ r, x })).filter(c => at[c.x].v === v).sort((a, b) => at[a.x].u - at[b.x].u).flatMap(c => [...Array(n).keys()].filter(i => cls[i] === c.r)));
  const span = Math.max(...rows.map(r => r.length));
  rows.forEach((row, k) => row.forEach((i, j) => { pos[i] = [span === 1 ? 0.5 : (j + 1) / (row.length + 1), heights[k]]; }));
  return pos;
}

function all(): Item[] {
  const hand = new Map<string, Hand>(), out: Item[] = [];
  for (const h of HAND) if (h.pos.length <= MAX[h.side]) hand.set(h.side + shape(h.pos.length, F.poset(h.pos.length, h.pairs).leq), h);
  const add = (side: Side, n: number, leq: boolean[][], k: number): void => {
    const h = hand.get(side + shape(n, leq));
    if (h) { out.push({ ...h, size: n }); return; }
    const S = F.poset(n, pairsOf(leq)), E = F.hasseEdges(S);
    out.push({ key: `${side === 'points' ? 'p' : 'l'}${n}-${k}`, side, size: n, title: side === 'points' ? `A preorder with ${n} points` : `A lattice with ${n} elements`,
      pos: layout(S), pairs: [...E.strict, ...E.eq.flatMap(([i, j]): Pair[] => [[i, j], [j, i]])] });
  };
  for (let n = 1; n <= MAX.points; n++) preorders(n).forEach((leq, k) => add('points', n, leq, k));
  for (let n = 1; n <= MAX.parts; n++) lattices(n).forEach((leq, k) => add('parts', n, leq, k));
  for (const h of HAND) if (h.pos.length > MAX[h.side]) out.push({ ...h, size: LARGER });
  return out;
}
export const ITEMS: Item[] = all();
