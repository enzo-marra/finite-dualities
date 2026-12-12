// ui/layout.ts — positions for Hasse diagrams, normalised: u in [0,1] left to
// right, v in [0,1] bottom to top.
import { covers, heights } from '../core/finite.ts';
import type { Preorder, Parts } from '../core/finite.ts';

export interface Pos { u: number; v: number }

/** Layered layout: v = height, u ordered by the barycentre of the lower covers. */
export function layered(P: Preorder): Pos[] {
  if (P.n === 0) return [];
  const h = heights(P), H = Math.max(...h), cov = covers(P);
  const levels = [...Array(H + 1)].map((_, k) => [...Array(P.n).keys()].filter(i => h[i] === k));
  const u: number[] = new Array(P.n).fill(0.5);
  const place = (lv: number[]): void => lv.forEach((i, k) => { u[i] = (k + 1) / (lv.length + 1); });
  levels.forEach(place);
  for (let pass = 0; pass < 4; pass++) for (const lv of levels.slice(1)) {
    const bary = (i: number): number => { const lo = cov.filter(([, j]) => j === i).map(([a]) => u[a]); return lo.length ? lo.reduce((s, x) => s + x, 0) / lo.length : u[i]; };
    lv.sort((a, b) => bary(a) - bary(b)); place(lv);
  }
  const span = Math.max(...levels.map(l => l.length));
  return [...Array(P.n).keys()].map(i => ({ u: span === 1 ? 0.5 : u[i], v: H ? h[i] / H : 0.5 }));
}

/**
 * Additive layout of the parts of a preorder whose points sit at pos: an
 * upset goes to the sum of one vector per point in it, so the picture of the
 * parts is built from the picture of the points. Falls back to the layered
 * layout if two elements would coincide.
 */
export function additive(D: Parts, pos: Pos[], n: number): Pos[] {
  if (n === 0) return D.sets.map(() => ({ u: 0.5, v: 0.5 }));
  const cx = pos.reduce((s, p) => s + p.u, 0) / n;
  const dx = pos.map((p, k) => (p.u - cx) * (1 + 0.13 * k) + 0.002 * k);
  const raw = D.sets.map(m => {
    let x = 0, c = 0;
    for (let k = 0; k < n; k++) if ((m >> k) & 1) { x += dx[k]; c++; }
    return { x, c };
  });
  const xs = raw.map(r => r.x), lo = Math.min(...xs), hi = Math.max(...xs), width = Math.max(hi - lo, 0.45);
  const out = raw.map(r => ({ u: 0.5 + 0.92 * (r.x - (lo + hi) / 2) / width, v: r.c / n }));
  const key = (p: Pos): string => Math.round(p.u * 40) + ':' + Math.round(p.v * 40);
  if (new Set(out.map(key)).size < out.length) return layered(D);
  return out;
}
