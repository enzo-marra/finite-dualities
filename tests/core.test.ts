// Exhaustive checks of core/finite.js against the theorems of Stages 4–5.
//   node tests/core.test.js
import * as F from '../src/core/finite.ts';

let checks = 0, failures = 0;
const ok = (cond, msg) => { checks++; if (!cond) { failures++; console.error('FAIL', msg); } };

// All posets on {0..n-1} up to isomorphism (with repetitions): closures of
// edge sets i < j (every finite poset has a linear extension).
function* allPosets(n) {
  const pairs = [];
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) pairs.push([i, j]);
  const seen = new Set();
  for (let m = 0; m < 1 << pairs.length; m++) {
    const P = F.poset(n, pairs.filter((_, k) => (m >> k) & 1));
    const key = P.leq.flat().map(Number).join('');
    if (seen.has(key)) continue;
    seen.add(key);
    yield P;
  }
}

// Birkhoff: for every finite poset P, Pre[P,2] is a distributive lattice,
// η_P is an isomorphism and ζ_{Pre[P,2]} is an isomorphism.
let posets = 0;
for (let n = 0; n <= 5; n++) for (const P of allPosets(n)) {
  posets++;
  const D = F.partsLattice(P), L = F.lattice(D);
  ok(L, `Up P is a lattice (n=${n})`);
  if (!L) continue;
  ok(!F.distributivityWitness(L), 'Up P distributive');
  const X = F.models(L);
  if (L.n <= 16) {
    const Y = F.models(L, { brute: false });
    const key = Z => Z.list.map(h => h.values.join('')).sort().join('|');
    ok(key(X) === key(Y), 'brute force and principal filters agree');
  }
  const e = F.eta(P, D, X);
  ok(e.injective && e.surjective && e.reflects, `η_P iso (n=${n})`);
  const z = F.zeta(L, X);
  ok(z.injective && z.surjective, 'ζ iso');
  const J = F.joinIrreducibles(L), JP = F.joinPrimes(L);
  const least = X.list.map(h => h.least).sort((a, b) => a - b);
  ok(J.join() === JP.join() && J.join() === least.join(), 'J D = join-primes = least true propositions');
  ok(J.length === P.n, '|J Up P| = |P|');
}

// Theorem thm:finite-lattices on every lattice with at most 7 elements:
// ζ_L surjective; injective iff L distributive. Lemma lem:atoms-ji for J vs join-primes.
let lattices = 0;
for (let n = 1; n <= 7; n++) for (const P of allPosets(n)) {
  const L = F.lattice(P);
  if (!L) continue;
  lattices++;
  const X = F.models(L), z = F.zeta(L, X), dist = !F.distributivityWitness(L);
  ok(z.surjective, 'ζ_L surjective');
  ok(z.injective === dist, 'ζ_L injective iff distributive');
  const J = F.joinIrreducibles(L), JP = F.joinPrimes(L);
  ok(JP.every(j => J.includes(j)), 'join-prime ⇒ join-irreducible');
  if (dist) ok(J.join() === JP.join(), 'distributive: J = join-primes');
  ok(X.list.map(h => h.least).sort((a, b) => a - b).join() === JP.join(), 'models ↔ join-primes');
}

// The two lattices of Example ex:m3-n5.
const N5 = F.lattice(F.poset(5, [[0, 1], [1, 2], [2, 4], [0, 3], [3, 4]])); // 0 x z y 1
const XN = F.models(N5), zN = F.zeta(N5, XN);
ok(XN.n === 2 && !XN.leq[0][1] && !XN.leq[1][0], 'N5: two incomparable models');
ok(JSON.stringify(zN.identified) === '[[1,2]]' && zN.surjective, 'N5: ζ identifies x and z');
ok(F.distributivityWitness(N5), 'N5 not distributive');
ok(F.joinIrreducibles(N5).includes(2) && !F.joinPrimes(N5).includes(2), 'N5: z join-irreducible, not join-prime');
const M3 = F.lattice(F.poset(5, [[0, 1], [0, 2], [0, 3], [1, 4], [2, 4], [3, 4]]));
const XM = F.models(M3), zM = F.zeta(M3, XM);
ok(XM.n === 0, 'M3 has no models');
ok(zM.identified.length === 1 && zM.identified[0].length === 5 && zM.surjective, 'M3: ζ onto the trivial algebra');
const B3 = F.partsLattice(F.poset(3, []));
const LB = F.lattice(B3);
ok(F.isBoolean(LB), '2^3 Boolean');
const XB = F.models(LB);
ok(XB.leq.every((r, i) => r.every((t, j) => t === (i === j))), 'Boolean: models discrete');

console.log(`${posets} posets, ${lattices} lattices, ${checks} checks, ${failures} failures`);
process.exit(failures ? 1 : 0);
