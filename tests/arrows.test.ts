// Checks of doc/arrows.ts.   node tests/arrows.test.ts
// The image of an arrow, given by the pairing: it is Pre[f,2] between
// authored preorders, the transpose when the target is an image, a morphism
// in every case, and f** = f; where it does not exist; the enumeration of
// the arrows between two drawings; arrows through changes of structure.
import * as F from '../src/core/finite.ts';
import * as A from '../src/doc/arrows.ts';
import * as E from '../src/doc/edit.ts';
import { derive } from '../src/doc/model.ts';
import { ARROW_QUESTIONS } from '../src/ui/register.ts';
let checks = 0, failures = 0;
const ok = (c, m) => { checks++; if (!c) { failures++; console.error('FAIL', m); } };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
let ids = 0;
const obj = (side, n, pairs) => ({ id: 'o' + ids++, side, at: { x: 0, y: 0 }, name: { k: 'v', s: 'P' }, labels: new Array(n).fill(''), pairs, pos: [...Array(n).keys()].map(i => ({ u: (i + 1) / (n + 1), v: 0.5 })) }); // positions play no part here
function* preorders(n, anti) {
  const pairs = []; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (anti ? i < j : i !== j) pairs.push([i, j]);
  const seen = new Set();
  for (let m = 0; m < 1 << pairs.length; m++) {
    const ps = pairs.filter((_, k) => (m >> k) & 1), key = F.poset(n, ps).leq.flat().map(Number).join('');
    if (!seen.has(key)) { seen.add(key); yield ps; }
  }
}
function* functions(n, m) { const f = new Array(n).fill(0); if (n === 0) { yield []; return; } if (m === 0) return; while (true) { yield [...f]; let i = 0; while (i < n && ++f[i] === m) f[i++] = 0; if (i === n) return; } }
const arrow = (side, er, es, map) => ({ id: 'a', name: { k: 'v', s: 'f' }, side, from: er.obj.id, to: es.obj.id, map });
const morphism = (side, from, to, f) => A.defectOf(from, to, side, f) === null;

// --- all preorders with at most 3 points (posets and not), on the side of the points
const P = []; for (let n = 0; n <= 3; n++) for (const ps of preorders(n, false)) P.push(derive(obj('points', n, ps)));
const isPoset = e => F.isAntisymmetric(e.A.S.leq);
// --- some lattices, on the side of the parts: chains, 2x2, the pentagon, the diamond, 2x3, the one-element lattice
const lat = (n, cov) => derive(obj('parts', n, cov));
const L = [lat(1, []), lat(2, [[0, 1]]), lat(3, [[0, 1], [1, 2]]), lat(4, [[0, 1], [0, 2], [1, 3], [2, 3]]),
  lat(5, [[0, 1], [1, 2], [2, 4], [0, 3], [3, 4]]), lat(5, [[0, 1], [0, 2], [0, 3], [1, 4], [2, 4], [3, 4]]),
  lat(6, [[0, 1], [0, 2], [1, 3], [2, 3], [2, 4], [3, 5], [4, 5]])];
const distributive = e => !F.distributivityWitness(e.B.lattice);
ok(L.every(e => e.A && e.B.lattice), 'the lattices are lattices');

// 1. Between authored preorders: f* = Pre[f,2], a homomorphism; f** = f exactly when the target is a poset.
let maps = 0;
for (const er of P) for (const es of P) {
  const list = A.arrowsBetween(er.A, es.A, 'points').list, brute = [...functions(er.A.S.n, es.A.S.n)].filter(f => F.isMonotone(er.A.S, es.A.S, f));
  ok(same(list.map(String).sort(), brute.map(String).sort()), 'the enumeration finds exactly the monotone maps');
  for (const f of brute) {
    maps++;
    const g = A.imageOf(f, 'points', er, es);
    ok(g !== null && same(g, F.dualOfMonotone(f, { sets: F.upsets(er.A.S) }, { sets: F.upsets(es.A.S) })), 'the image of f: P -> Q is Pre[f,2]');
    ok(morphism('parts', es.B, er.B, g), 'and a homomorphism');
    const back = A.imageOf(g, 'parts', es, er); // the source of g is computed: unique exactly when f is the only map with this image
    const alone = brute.filter(h => same(A.imageOf(h, 'points', er, es), g)).length === 1;
    ok(isPoset(es) ? same(back, f) : (back === null) === !alone && (back === null || same(back, f)), 'f** = f; no image back exactly when f* does not determine f');
    // the questions about an arrow: the two sides, each answered on its own, agree between posets
    { const p = { from: er.A, to: es.A, map: f }, q = { from: es.B, to: er.B, map: g };
      for (const Q of ARROW_QUESTIONS) {
        const asked = !Q.applies || Q.applies(p, q), r = asked ? Q.answer(p, q) : null;
        if (Q.id === 'into') ok(asked === (isPoset(er) && isPoset(es)), 'injective <-> epimorphism is asked exactly between posets');
        if (r && isPoset(er) && isPoset(es)) ok(r.left.ok === r.right.ok, 'between posets the two sides agree: ' + Q.id);
        if (r && Q.id === 'into') ok(r.left.ok === F.isInjective(f), 'is injective');
      } }
    const ae = A.deriveArrow(arrow('points', er, es, f), [er, es]), fl = A.flip(ae);
    ok(ae.defect === null && same(ae.image, g) && fl.side === 'parts' && fl.from === es.obj.id && fl.to === er.obj.id && same(fl.map, g), 'deriveArrow and flip');
  }
}
// 2. The transpose: f: P -> Alg_λ[L,2] and its image L -> Pre[P,2]; both ways, and back.
let transposes = 0;
for (const er of P.filter(e => e.A.S.n <= 2)) for (const es of L) {
  const fs = A.arrowsBetween(er.A, es.A, 'points').list, hs = A.arrowsBetween(es.B, er.B, 'parts').list;
  const bruteH = [...functions(es.B.S.n, er.B.S.n)].filter(h => F.isLatticeHom(es.B.lattice, er.B.lattice, h));
  ok(same(hs.map(String).sort(), bruteH.map(String).sort()), 'the enumeration finds exactly the homomorphisms');
  ok(fs.length === hs.length, 'as many monotone maps P -> Alg[L,2] as homomorphisms L -> Pre[P,2]');
  for (const f of fs) {
    transposes++;
    const g = A.imageOf(f, 'points', er, es);
    ok(g !== null && morphism('parts', es.B, er.B, g), 'the transpose of f is a homomorphism L -> Pre[P,2]');
    ok(g.every((z, a) => er.A.S.leq.every((_, x) => er.rel[x][z] === es.rel[f[x]][a])), 'with ⟨f x, a⟩ = ⟨x, f* a⟩');
    ok(same(A.imageOf(g, 'parts', es, er), f), 'and f** = f');
  }
  for (const h of hs) { const f = A.imageOf(h, 'parts', es, er); ok(f !== null && morphism('points', er.A, es.A, f) && same(A.imageOf(f, 'points', er, es), h), 'h: L -> Pre[P,2], its transpose, and back'); }
}
// 3. Between authored lattices: h* = Alg_λ[h,2], monotone; back to h when the target is distributive.
for (const er of L) for (const es of L) for (const h of A.arrowsBetween(er.B, es.B, 'parts').list) {
  const g = A.imageOf(h, 'parts', er, es);
  ok(g !== null && same(g, F.dualOfHom(h, er.models, es.models)) && morphism('points', es.A, er.A, g), 'the image of h: L -> M is Alg_λ[h,2], monotone');
  if (distributive(es)) ok(same(A.imageOf(g, 'points', es, er), h), 'h** = h when M is distributive');
}
// 4. Out of an image outside the duality: from Alg_λ[N5,2] (two points) to the two-point antichain.
{
  const n5 = L[4], two = P.find(e => e.A.S.n === 2 && e.A.S.leq.flat().filter(Boolean).length === 2);
  const withImage = A.arrowsBetween(n5.A, two.A, 'points').list.filter(f => A.imageOf(f, 'points', n5, two) !== null);
  ok(n5.A.S.n === 2 && withImage.length === 2 && withImage.every(f => f[0] === f[1]), 'only the constant maps out of Alg[N5,2] have an image here');
  const m3 = L[5]; ok(m3.A.S.n === 0 && A.imageOf([], 'points', m3, two) === null, 'the empty map out of Alg[M3,2] has none');
}
// 5. What is wrong with an arrow.
{
  const chain = P.find(e => e.A.S.n === 2 && e.A.S.leq[0][1] && !e.A.S.leq[1][0]), sq = L[3], three = L[2];
  ok(same(A.defectOf(chain.A, chain.A, 'points', [1, 0]), { kind: 'order', x: 0, y: 1 }), 'not monotone, with the pair');
  ok(same(A.defectOf(chain.A, chain.A, 'points', [0, -1]), { kind: 'undefined', at: [1] }), 'not defined');
  ok(A.defectOf(sq.B, three.B, 'parts', [0, 1, 1, 1]).kind === 'top' && A.defectOf(sq.B, three.B, 'parts', [1, 1, 1, 2]).kind === 'bottom', '0 and 1');
  ok(same(A.defectOf(sq.B, three.B, 'parts', [0, 1, 1, 2]), { kind: 'join', a: 1, b: 2 }) && same(A.defectOf(sq.B, three.B, 'parts', [0, 1, 2, 2]), { kind: 'meet', a: 1, b: 2 }), 'a join, a meet not kept');
  const bad = derive(obj('parts', 2, []));
  ok(A.defectOf(bad.A, chain.A, 'points', []).kind === 'missing' && A.defectOf(bad.B, three.B, 'parts', [0, 0]).kind === 'missing', 'a drawing that is not there, or not a lattice');
  { const none = A.newArrow('a', 'f', 'parts', L[5], L[1]); ok(A.arrowsBetween(L[5].B, L[1].B, 'parts').list.length === 0 && none.arrow.map.every(v => v === -1) && !none.found && !none.stopped, 'no homomorphism M3 -> 2: a new arrow is defined nowhere, and the search was complete'); }
  ok(same(A.newArrow('a', 'f', 'points', chain, chain).arrow.map, [0, 0]) && A.newArrow('a', 'f', 'points', chain, chain).found, 'a new arrow is the first there is');
  const big = derive(obj('points', 6, [])); const r = A.arrowsBetween(big.A, big.A, 'points', 1000);
  ok(r.list.length === 1000 && r.more, 'the enumeration stops at its cap');
}
// 6. Through changes of structure. P = a < c > b, Q = a chain x < y; f: P -> Q.
{
  const p = obj('points', 3, [[0, 2], [1, 2]]), q = obj('points', 2, [[0, 1]]), eq = derive(q);
  const f = { ...arrow('points', derive(p), eq, [0, 0, 1]) }, back = { ...arrow('points', eq, derive(p), [0, 2]), id: 'b' };
  const fstar = { id: 's', name: 'g', side: 'parts', from: q.id, to: p.id, map: A.imageOf([0, 0, 1], 'points', derive(p), eq) };
  const step = (o, next, touched, keep, arrows) => A.carry(arrows, o.id, derive(o), derive(next), touched, keep);
  const id = n => [...Array(n).keys()];
  // an element added to the source: not defined there; the rest stays
  let p1 = E.addElement(p, { u: .5, v: .2 }), after = step(p, p1, 'points', id(3), [f, back, fstar]);
  ok(same(after[0].map, [0, 0, 1, -1]) && same(after[1].map, [0, 2]), 'added to the source: undefined there');
  // the arrow into Pre[P,2]: each part is found again as the part with the same points
  const partsOf = o => F.upsets(F.poset(o.labels.length, o.pairs));
  ok(after[2].map.every((v, y) => partsOf(p1)[v] === partsOf(p)[fstar.map[y]]), 'values in the image are found again: the same points');
  // an element removed: restriction, and undefined where the arrow pointed at it
  let p2 = E.removeElement(p, 2); after = step(p, p2, 'points', [0, 1, null], [f, back, fstar]);
  ok(same(after[0].map, [0, 0]) && same(after[1].map, [0, -1]), 'removed: restriction; undefined where it pointed');
  ok(after[2].map.every((v, y) => v >= 0 && partsOf(p2)[v] === (partsOf(p)[fstar.map[y]] & 3)), 'in the image: the same points, but the one removed');
  // an arrow out of Pre[P,2]: parts that become one part keep a value only if they agreed
  const out = { id: 'u', name: 'h', side: 'parts', from: p.id, to: q.id, map: partsOf(p).map(s => (s === 7 ? 2 : s ? 1 : 0)) }; // into Pre[Q,2], a chain of three
  after = step(p, p2, 'points', [0, 1, null], [out]);
  ok(same(partsOf(p2), [0, 1, 2, 3]) && same(after[0].map, [-1, 1, 1, 2]), 'two parts now one (the empty one and {c}), with different values: undefined there');
  // linking: the table stays, the defect is computed
  let p3 = E.link({ ...p, pos: [{ u: .2, v: 0 }, { u: .8, v: .4 }, { u: .5, v: 1 }] }, 0, 1); after = step(p, p3, 'points', id(3), [f]);
  ok(same(after[0].map, f.map) && A.deriveArrow(after[0], [derive(p3), eq]).defect === null, 'linking keeps the table');
  // the roles of the row exchanged: Pre[P,2] is edited (its atom {c} removed) and becomes the authored lattice 2x2
  const ep = derive(p), atom = partsOf(p).indexOf(4), adopted = E.removeElement(E.adopt(ep, 'M'), atom), keep = id(ep.B.S.n).map(i => (i === atom ? null : i > atom ? i - 1 : i));
  after = A.carry([f, back, fstar, out], p.id, ep, derive(adopted), 'parts', keep);
  const en = derive(adopted), old = b => (b < atom ? b : b + 1); // an element of the new lattice, as it was numbered
  ok(en.A && en.A.S.n === 2 && en.B.S.n === 4, 'the new row: 2x2 and its two models');
  ok(same(after[3].map, out.map.filter((_, b) => b !== atom)) && same(after[2].map, fstar.map.map(v => (v === atom ? -1 : v > atom ? v - 1 : v))), 'exchange of roles: arrows on the touched side follow the elements');
  // on the other side, a point is found again as the model true on the same parts, if there is one: a and b are, c is not
  const found = x => en.rel.findIndex(h => h.every((t, b) => t === ep.rel[x][old(b)]));
  ok(found(0) >= 0 && found(1) >= 0 && found(2) < 0, 'the points a and b are models of the new lattice, c is not');
  ok(same(after[1].map, [found(0), -1]) && after[0].map.length === 2 && after[0].map[found(0)] === 0 && after[0].map[found(1)] === 0, 'and the arrows there are looked up again');
  // names of a pair: the stored arrow is f, its image f*; flipped, the stored one is f* and its image f
  { const ae = A.deriveArrow(f, [derive(p), eq]), fl = A.deriveArrow(A.flip(ae), [derive(p), eq]);
    ok(same(A.assign(f, 3, 1, 1).map, [0, 1, 1]) && same(A.editable(ae, true), A.flip(ae)) && same(A.editable(ae, false).map, f.map), 'assign, and what is changed');
    ok(same(A.names({ ...fl, image: null }).stored, A.starred(f.name)), 'the names stay while an arrow has no image');
    ok(same(A.names(ae), { stored: f.name, image: A.starred(f.name) }) && same(A.names(fl), { stored: A.starred(f.name), image: f.name }) && same(fl.image, f.map), 'the pair keeps its names when the other arrow is stored'); }
  // a lattice redrawn through drawings that are not lattices: the arrows at its image wait, and come back
  {
    const sq = obj('parts', 4, [[0, 1], [0, 2], [1, 3], [2, 3]]), e0 = derive(sq), one = derive(obj('points', 1, []));
    const g = { id: 'g', name: 'g', side: 'points', from: one.obj.id, to: sq.id, map: [1] }, h = { id: 'h', name: 'h', side: 'parts', from: sq.id, to: sq.id + 'x', map: [0, 1, 2, 3] };
    // remove the top: two maximal elements, not a lattice
    const s1 = A.carryRow([g, h], e0, E.removeElement(sq, 3), 'parts', [0, 1, 2, null]);
    ok(derive(s1.obj).A === null && s1.obj.held && same(s1.arrows[0].map, [1]) && same(s1.arrows[1].map, [0, 1, 2]), 'not a lattice: the arrow at the image waits, the other follows the elements');
    // add an element (still not a lattice), then link it above both: 2x2 again, with a new top
    const o2 = E.addElement(s1.obj, { u: .5, v: 1 }), s2 = A.carryRow(s1.arrows, derive(s1.obj), o2, 'parts', [0, 1, 2]);
    ok(derive(s2.obj).A === null && same(s2.obj.held.keep, [0, 1, 2, null]) && same(s2.arrows[0].map, [1]) && same(s2.arrows[1].map, [0, 1, 2, -1]), 'still waiting');
    const o3 = E.link(s2.obj, 1, 3), s3 = A.carryRow(s2.arrows, derive(s2.obj), o3, 'parts', [0, 1, 2, 3]);
    const o4 = E.link(s3.obj, 2, 3), s4 = A.carryRow(s3.arrows, derive(s3.obj), o4, 'parts', [0, 1, 2, 3]);
    const e4 = derive(s4.obj);
    ok(e4.A !== null && !s4.obj.held && e4.A.S.n === 2, 'a lattice again: nothing is held');
    // the model that was the value of g made true the old elements 2 and 3 (say); it is found as the model true on the same elements still there
    const was = e0.rel[1], now = e4.rel[s4.arrows[0].map[0]];
    ok(s4.arrows[0].map[0] >= 0 && [0, 1, 2].every(b => now[b] === was[b]), 'and the arrow at the image is found again');
  }
  // an object that goes takes its arrows with it
  ok(A.prune([f, back], new Set([p.id])).length === 0 && A.prune([f], new Set([p.id, q.id])).length === 1, 'prune');
}
console.log(`${maps} monotone maps, ${transposes} transposes, ${checks} checks, ${failures} failures`);
process.exit(failures ? 1 : 0);
