// Theorem thm:dual-homs, read on monotone maps between small posets:
// for f: P -> Q monotone, f* is a lattice homomorphism, and
// f surjective ⇔ f* injective; f reflects the order ⇔ f* surjective.
// Also: h = f*, h* ≅ f through η; ζ_L as a map is a surjective homomorphism.
import * as F from '../src/core/finite.ts';
let checks = 0, failures = 0;
const ok = (c, m) => { checks++; if (!c) { failures++; console.error('FAIL', m); } };
function* posets(n) {
  const pairs = []; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) pairs.push([i, j]);
  const seen = new Set();
  for (let m = 0; m < 1 << pairs.length; m++) {
    const P = F.poset(n, pairs.filter((_, k) => (m >> k) & 1)), key = P.leq.flat().map(Number).join('');
    if (!seen.has(key)) { seen.add(key); yield P; }
  }
}
function* functions(n, m) { const f = new Array(n).fill(0); if (n === 0) { yield []; return; } while (true) { yield [...f]; let i = 0; while (i < n && ++f[i] === m) f[i++] = 0; if (i === n) return; } }
const all = []; for (let n = 1; n <= 3; n++) for (const P of posets(n)) all.push(P);
let maps = 0;
for (const P of all) for (const Q of all) {
  const pP = F.partsLattice(P), pQ = F.partsLattice(Q), LP = F.lattice(pP), LQ = F.lattice(pQ);
  const XP = F.models(LP), XQ = F.models(LQ), eP = F.eta(P, pP, XP), eQ = F.eta(Q, pQ, XQ);
  for (const f of functions(P.n, Q.n)) {
    if (!F.isMonotone(P, Q, f)) continue;
    maps++;
    const fs = F.dualOfMonotone(f, pP, pQ);
    ok(fs.every(i => i >= 0) && F.isLatticeHom(LQ, LP, fs), 'f* is a homomorphism');
    ok(F.isSurjective(f, Q.n) === F.isInjective(fs), 'f surjective ⇔ f* injective');
    ok(F.reflectsOrder(P, Q, f) === F.isSurjective(fs, pP.n), 'f reflects ⇔ f* surjective');
    const fss = F.dualOfHom(fs, XQ, XP); // f** : X_{Up P} -> X_{Up Q}
    ok(f.every((y, x) => fss[eP.evIndex[x]] === eQ.evIndex[y]), 'naturality of η: f** η_P = η_Q f');
  }
}
for (const [n, cov] of [[5, [[0, 1], [1, 2], [2, 4], [0, 3], [3, 4]]], [5, [[0, 1], [0, 2], [0, 3], [1, 4], [2, 4], [3, 4]]]]) {
  const L = F.lattice(F.poset(n, cov)), X = F.models(L), pX = F.partsLattice(X), z = F.zetaMap(L, X, pX);
  ok(F.isLatticeHom(L, F.lattice(pX), z) && F.isSurjective(z, pX.n), 'ζ_L surjective homomorphism');
}
for (const P of all) { const E = F.hasseEdges(P); ok(E.eq.length === 0 && JSON.stringify(E.strict) === JSON.stringify(F.covers(P)), 'hasseEdges = covers on posets'); }
{ const K = F.poset(3, [[0, 1], [0, 2], [1, 2], [2, 1]]), E = F.hasseEdges(K); ok(JSON.stringify(E) === JSON.stringify({ strict: [[0, 1], [0, 2]], eq: [[1, 2]] }), 'hasseEdges on a preorder'); }
console.log(`${maps} monotone maps, ${checks} checks, ${failures} failures`);
process.exit(failures ? 1 : 0);
