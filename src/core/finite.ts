// core/finite.ts — finite preorders, finite lattices, and the two functors
// Pre[-,2] and Alg_λ[-,2] between them. Pure functions, no DOM.
// A model of a lattice L is a homomorphism L -> 2; models are ordered
// pointwise; the parts of a preorder P are its monotone maps P -> 2. A model
// is stored as its table of values; the extensional readings (prime filter,
// least true proposition, upset) are computed from it, never the other way round.

/** A finite preorder on {0, …, n-1}: leq[i][j] iff i ⩽ j. */
export interface Preorder { n: number; leq: boolean[][] }
/** The parts of a preorder: its upsets, as bitmasks, ordered by inclusion. */
export interface Parts extends Preorder { sets: number[] }
export interface LatticeOps { join: number[][]; meet: number[][]; bottom: number; top: number }
export interface Lattice extends Preorder, LatticeOps {}
/** A model: its table of values, and its least true proposition. */
export interface Model { values: number[]; least: number }
export interface Models extends Preorder { list: Model[] }
/** A map between finite structures: f[i] is the index of the image of i. */
export type FinMap = number[];
export type Pair = [number, number];
export interface Witness { x: number; y: number; z: number; lhs: number; rhs: number }

const range = (n: number): number[] => [...Array(n).keys()];
// ------------------------------------------------------------- preorders

/** Reflexive-transitive closure of a relation given by pairs [i, j] (i <= j). */
export function closure(n: number, pairs: Pair[]): boolean[][] {
  const leq = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => i === j));
  for (const [i, j] of pairs) leq[i][j] = true;
  for (let k = 0; k < n; k++)
    for (let i = 0; i < n; i++)
      if (leq[i][k]) for (let j = 0; j < n; j++) if (leq[k][j]) leq[i][j] = true;
  return leq;
}

export function isAntisymmetric(leq: boolean[][]): boolean {
  const n = leq.length;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (leq[i][j] && leq[j][i]) return false;
  return true;
}

export const poset = (n: number, pairs: Pair[]): Preorder => ({ n, leq: closure(n, pairs) });

/** Cover pairs [i, j]: i < j with nothing strictly in between (the Hasse diagram). */
export function covers({ n, leq }: Preorder): Pair[] {
  const out: Pair[] = [];
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++) {
      if (i === j || !leq[i][j]) continue;
      let cover = true;
      for (let k = 0; k < n && cover; k++)
        if (k !== i && k !== j && leq[i][k] && leq[k][j]) cover = false;
      if (cover) out.push([i, j]);
    }
  return out;
}

/** Height of each element: length of the longest chain below it. */
export function heights(P: Preorder): number[] {
  const cov = covers(P), h: number[] = new Array(P.n).fill(0);
  let changed = true;
  while (changed) {
    changed = false;
    for (const [i, j] of cov) if (h[j] < h[i] + 1) { h[j] = h[i] + 1; changed = true; }
  }
  return h;
}

const popcount = (m: number): number => { let c = 0; while (m) { m &= m - 1; c++; } return c; };
export const members = (m: number, n: number): number[] => range(n).filter(i => (m >> i) & 1);
export const upOf = ({ n, leq }: Preorder, x: number): number[] => range(n).filter(y => leq[x][y]);

// ------------------------------------------------------- parts of a poset
/** All upsets of P, as bitmasks, sorted by size. (n <= 20.) */
export function upsets({ n, leq }: Preorder): number[] {
  const out: number[] = [];
  for (let m = 0; m < 1 << n; m++) {
    let ok = true;
    for (let i = 0; i < n && ok; i++)
      if ((m >> i) & 1) for (let j = 0; j < n; j++) if (leq[i][j] && !((m >> j) & 1)) { ok = false; break; }
    if (ok) out.push(m);
  }
  return out.sort((a, b) => popcount(a) - popcount(b) || a - b);
}

/** The lattice of parts Pre[P,2] ≅ Up P, ordered by inclusion (pointwise). */
export function partsLattice(P: Preorder): Parts {
  const sets = upsets(P), m = sets.length;
  const leq = sets.map(a => sets.map(b => (a & b) === a));
  return { n: m, leq, sets };
}

// -------------------------------------------------------------- lattices
/** Supremum / infimum tables of a finite poset, or null if it is not a lattice. */
export function latticeOps(P: Preorder): LatticeOps | null {
  const { n, leq } = P;
  if (n === 0) return null; // a lattice has 0 and 1
  const best = (i: number, j: number, above: boolean): number => {
    const bounds = range(n).filter(k => above ? leq[i][k] && leq[j][k] : leq[k][i] && leq[k][j]);
    const opt = bounds.filter(k => bounds.every(l => above ? leq[k][l] : leq[l][k]));
    return opt.length === 1 ? opt[0] : -1;
  };
  const join: number[][] = [], meet: number[][] = [];
  for (let i = 0; i < n; i++) {
    join.push([]); meet.push([]);
    for (let j = 0; j < n; j++) {
      const s = best(i, j, true), t = best(i, j, false);
      if (s < 0 || t < 0) return null;
      join[i].push(s); meet[i].push(t);
    }
  }
  const bottom = range(n).find(k => leq[k].every(Boolean))!;
  const top = range(n).find(k => leq.every(r => r[k]))!;
  return { join, meet, bottom, top };
}

/** A lattice: { n, leq, join, meet, bottom, top }. */
export function lattice<T extends Preorder>(P: T): (T & LatticeOps) | null {
  const ops = latticeOps(P);
  return ops && { ...P, ...ops };
}

/** First triple (x, y, z) with x ∧ (y ∨ z) ≠ (x ∧ y) ∨ (x ∧ z), or null. */
export function distributivityWitness(L: Lattice): Witness | null {
  const { n, join, meet } = L;
  for (let x = 0; x < n; x++) for (let y = 0; y < n; y++) for (let z = 0; z < n; z++) {
    const lhs = meet[x][join[y][z]], rhs = join[meet[x][y]][meet[x][z]];
    if (lhs !== rhs) return { x, y, z, lhs, rhs };
  }
  return null;
}

export function isBoolean(L: Lattice): boolean {
  if (distributivityWitness(L)) return false;
  for (let x = 0; x < L.n; x++) {
    let has = false;
    for (let y = 0; y < L.n && !has; y++) has = L.meet[x][y] === L.bottom && L.join[x][y] === L.top;
    if (!has) return false;
  }
  return true;
}

/** Join-irreducible elements: j ≠ 0, and j = a ∨ b implies j = a or j = b. */
export function joinIrreducibles(L: Lattice): number[] {
  const out: number[] = [];
  for (let j = 0; j < L.n; j++) {
    if (j === L.bottom) continue;
    let irr = true;
    for (let a = 0; a < L.n && irr; a++) for (let b = 0; b < L.n; b++)
      if (L.join[a][b] === j && a !== j && b !== j) { irr = false; break; }
    if (irr) out.push(j);
  }
  return out;
}

/** Join-prime elements: j ≠ 0, and j ⩽ a ∨ b implies j ⩽ a or j ⩽ b. */
export function joinPrimes(L: Lattice): number[] {
  const out: number[] = [];
  for (let j = 0; j < L.n; j++) {
    if (j === L.bottom) continue;
    let prime = true;
    for (let a = 0; a < L.n && prime; a++) for (let b = 0; b < L.n; b++)
      if (L.leq[j][L.join[a][b]] && !L.leq[j][a] && !L.leq[j][b]) { prime = false; break; }
    if (prime) out.push(j);
  }
  return out;
}

// ---------------------------------------------------------------- models
/** Is the function v: L -> {0,1} (an array) a homomorphism of λ-algebras? */
export function isModel(L: Lattice, v: number[]): boolean {
  if (v[L.bottom] !== 0 || v[L.top] !== 1) return false;
  for (let a = 0; a < L.n; a++) for (let b = 0; b < L.n; b++) {
    if (v[L.join[a][b]] !== (v[a] | v[b])) return false;
    if (v[L.meet[a][b]] !== (v[a] & v[b])) return false;
  }
  return true;
}

/**
 * The poset of models X_L = Alg_λ[L,2], ordered pointwise. For |L| <= 16 by
 * brute force over all functions L -> 2: the definition, not a shortcut. For
 * larger L, the candidates are the characteristic functions of the principal
 * filters ↑x (a model is determined by its least true proposition, Lemma
 * lem:principal-extension), each still checked with isModel; the tests check
 * that the two methods agree. Each model carries its table of values and,
 * extensionally, its least true proposition.
 */
export function models(L: Lattice, { brute = L.n <= 16 }: { brute?: boolean } = {}): Models {
  const list: Model[] = [];
  const push = (v: number[]): void => {
    const trueSet = v.flatMap((t, i) => (t ? [i] : []));
    list.push({ values: v, least: trueSet.reduce((a, b) => L.meet[a][b]) });
  };
  if (brute) {
    for (let m = 0; m < 1 << L.n; m++) {
      const v = range(L.n).map(i => (m >> i) & 1);
      if (isModel(L, v)) push(v);
    }
  } else {
    for (let x = 0; x < L.n; x++) {
      const v = L.leq[x].map(t => (t ? 1 : 0));
      if (isModel(L, v)) push(v);
    }
    list.sort((h, k) => k.values.reduce((s, t) => s + t, 0) - h.values.reduce((s, t) => s + t, 0));
  }
  const leq = list.map(h => list.map(k => h.values.every((t, i) => t <= k.values[i])));
  return { n: list.length, leq, list };
}

/** The extension of a ∈ L: the set (indices into X.list) of models where a is true. */
export const ext = (X: Models, a: number): number[] => X.list.flatMap((h, i) => (h.values[a] ? [i] : []));

/**
 * ζ_L: L -> Pre[X_L,2], a ↦ ev_a, read as a ↦ ext(a). Reports injectivity
 * (with the classes of elements it identifies) and surjectivity (every upset of
 * X_L is an extension).
 */
export function zeta(L: Lattice, X: Models): { injective: boolean; identified: number[][]; surjective: boolean } {
  const key = (a: number): string => ext(X, a).join(',');
  const classes = new Map<string, number[]>();
  for (let a = 0; a < L.n; a++) {
    const k = key(a);
    if (!classes.has(k)) classes.set(k, []);
    classes.get(k)!.push(a);
  }
  const identified = [...classes.values()].filter(c => c.length > 1);
  const extMasks = new Set(range(L.n).map(a => ext(X, a).reduce((m, i) => m | (1 << i), 0)));
  const surjective = upsets(X).every(u => extMasks.has(u));
  return { injective: identified.length === 0, identified, surjective };
}

/**
 * η_P: P -> X_{Pre[P,2]}, x ↦ ev_x, where ev_x evaluates a part at x. Returns
 * the index of ev_x among the models of the parts lattice, for each x, and
 * whether η_P is bijective and reflects the order.
 */
export function eta(P: Preorder, D: { sets: number[] }, X: Models): { evIndex: number[]; injective: boolean; surjective: boolean; reflects: boolean } {
  const evIndex = range(P.n).map(x => {
    const v = D.sets.map(s => (s >> x) & 1);
    return X.list.findIndex(h => h.values.every((t, i) => t === v[i]));
  });
  const injective = new Set(evIndex).size === P.n && evIndex.every(i => i >= 0);
  const surjective = injective && P.n === X.n;
  let reflects = true;
  for (let x = 0; x < P.n; x++) for (let y = 0; y < P.n; y++)
    if (evIndex[x] >= 0 && evIndex[y] >= 0 && X.leq[evIndex[x]][evIndex[y]] && !P.leq[x][y]) reflects = false;
  return { evIndex, injective, surjective, reflects };
}

// ------------------------------------------------------------------ maps
// A map is an array f with f[i] the index of the image of element i.

export const isMonotone = (P: Preorder, Q: Preorder, f: FinMap): boolean =>
  P.leq.every((row, i) => row.every((t, j) => !t || Q.leq[f[i]][f[j]]));

export function isLatticeHom(L: Lattice, M: Lattice, f: FinMap): boolean {
  if (f[L.bottom] !== M.bottom || f[L.top] !== M.top) return false;
  for (let a = 0; a < L.n; a++) for (let b = 0; b < L.n; b++) {
    if (f[L.join[a][b]] !== M.join[f[a]][f[b]]) return false;
    if (f[L.meet[a][b]] !== M.meet[f[a]][f[b]]) return false;
  }
  return true;
}

/** Why f is not monotone: the first pair x ⩽ y whose images are not in that order; or null. */
export function monotoneDefect(P: Preorder, Q: Preorder, f: FinMap): Pair | null {
  for (let x = 0; x < P.n; x++) for (let y = 0; y < P.n; y++) if (P.leq[x][y] && !Q.leq[f[x]][f[y]]) return [x, y];
  return null;
}
/** Why f is not a homomorphism of lattices: 0 or 1 not preserved, or a pair whose join or meet is not; or null. */
export type HomDefect = { kind: 'bottom' | 'top' } | { kind: 'join' | 'meet'; a: number; b: number };
export function homDefect(L: Lattice, M: Lattice, f: FinMap): HomDefect | null {
  if (f[L.bottom] !== M.bottom) return { kind: 'bottom' };
  if (f[L.top] !== M.top) return { kind: 'top' };
  for (let a = 0; a < L.n; a++) for (let b = a + 1; b < L.n; b++) {
    if (f[L.join[a][b]] !== M.join[f[a]][f[b]]) return { kind: 'join', a, b };
    if (f[L.meet[a][b]] !== M.meet[f[a]][f[b]]) return { kind: 'meet', a, b };
  }
  return null;
}

export const isInjective = (f: FinMap): boolean => new Set(f).size === f.length;
export const isSurjective = (f: FinMap, m: number): boolean => new Set(f).size === m;
/** f reflects the order: f(i) ⩽ f(j) implies i ⩽ j. */
export const reflectsOrder = (P: Preorder, Q: Preorder, f: FinMap): boolean =>
  P.leq.every((row, i) => row.every((t, j) => t || !Q.leq[f[i]][f[j]]));

const maskOf = (xs: number[]): number => xs.reduce((m, i) => m | (1 << i), 0);

/**
 * f* = Pre[f,2]: Pre[Q,2] -> Pre[P,2], χ ↦ χ∘f, for f: P -> Q monotone.
 * Parts are indexed as in partsLattice; returns the table of f*.
 */
export function dualOfMonotone(f: FinMap, partsP: { sets: number[] }, partsQ: { sets: number[] }): FinMap {
  return partsQ.sets.map(s => {
    const pre = maskOf(f.flatMap((y, x) => ((s >> y) & 1 ? [x] : [])));
    return partsP.sets.indexOf(pre);
  });
}

/** h* = Alg_λ[h,2]: X_E -> X_D, k ↦ k∘h, for h: D -> E a lattice homomorphism. */
export function dualOfHom(h: FinMap, XD: Models, XE: Models): FinMap {
  return XE.list.map(k => {
    const v = h.map(e => k.values[e]);
    return XD.list.findIndex(m => m.values.every((t, i) => t === v[i]));
  });
}

/** ζ_L: L -> Pre[X_L,2] as a table into partsLattice(X_L). */
export function zetaMap(L: Lattice, X: Models, partsX: { sets: number[] }): FinMap {
  return range(L.n).map(a => partsX.sets.indexOf(maskOf(ext(X, a))));
}

/**
 * Edges for drawing a finite preorder: strict covers between distinct
 * equivalence classes (i < j, nothing strictly in between), and the
 * equivalences i ~ j (i ⩽ j ⩽ i, i < j as indices). For a poset, eq is empty
 * and strict is the Hasse diagram.
 */
export function hasseEdges({ n, leq }: Preorder): { strict: Pair[]; eq: Pair[] } {
  const lt = (i: number, j: number): boolean => leq[i][j] && !leq[j][i];
  const strict: Pair[] = [], eq: Pair[] = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    if (i < j && leq[i][j] && leq[j][i]) eq.push([i, j]);
    if (!lt(i, j)) continue;
    let cover = true;
    for (let k = 0; k < n && cover; k++) if (lt(i, k) && lt(k, j)) cover = false;
    if (cover) strict.push([i, j]);
  }
  return { strict, eq };
}

/** Why a finite preorder is not a lattice, or null if it is one. */
export type LatticeDefect = { kind: 'empty' } | { kind: 'order'; a: number; b: number } | { kind: 'join' | 'meet'; a: number; b: number };
export function latticeDefect(P: Preorder): LatticeDefect | null {
  const { n, leq } = P;
  if (n === 0) return { kind: 'empty' };
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) if (leq[a][b] && leq[b][a]) return { kind: 'order', a, b };
  const unique = (a: number, b: number, above: boolean): boolean => {
    const bounds = range(n).filter(k => (above ? leq[a][k] && leq[b][k] : leq[k][a] && leq[k][b]));
    return bounds.filter(k => bounds.every(l => (above ? leq[k][l] : leq[l][k]))).length === 1;
  };
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
    if (!unique(a, b, true)) return { kind: 'join', a, b };
    if (!unique(a, b, false)) return { kind: 'meet', a, b };
  }
  return null;
}
