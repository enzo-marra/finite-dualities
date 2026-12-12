// Checks of doc/units.ts.   node tests/units.test.ts
// The unit of an object, into the bidual drawn in a row that follows it: it
// is a morphism, its image under the pairing is the identity, it is an
// isomorphism exactly when the object is in the duality; and it stays the
// unit while the object is edited, until the tie is cut.
import * as F from '../src/core/finite.ts';
import * as A from '../src/doc/arrows.ts';
import * as E from '../src/doc/edit.ts';
import * as U from '../src/doc/units.ts';
import { derive } from '../src/doc/model.ts';
import { ITEMS } from '../src/library/items.ts';
import { toFile, fromFile } from '../src/doc/file.ts';
import { parse, plain } from '../src/ui/term.ts';
let checks = 0, failures = 0;
const ok = (c, m) => { checks++; if (!c) { failures++; console.error('FAIL', m); } };
const fresh = taken => { for (const c of 'fghk') if (!taken.has(c)) return parse(c); return parse('z'); };
const follow = (prev, next) => U.follow(prev, next, fresh, plain);
let ids = 1;
const obj = (side, n, pairs, name = 'P') => ({ id: 'o' + ids++, side, at: { x: 0, y: 0 }, name: parse(name), labels: new Array(n).fill(''), pairs, pos: [...Array(n).keys()].map(i => ({ u: (i + 1) / (n + 1), v: 0.5 })) });
function* preorders(n) {
  const pairs = []; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j) pairs.push([i, j]);
  const seen = new Set();
  for (let m = 0; m < 1 << pairs.length; m++) { const ps = pairs.filter((_, k) => (m >> k) & 1), key = F.poset(n, ps).leq.flat().map(Number).join(''); if (!seen.has(key)) { seen.add(key); yield ps; } }
}
/** A document with r and its unit shown. */
const shown = r => { const e = U.follower(r, 'o' + ids++, { x: 0, y: 300 }); return follow(null, { version: 1, objects: [r, e], arrows: [{ id: 'a1', name: parse('x'), side: r.side, from: r.id, to: e.id, map: [], unit: true }] }); };
const bijective = (map, m) => map.length === m && new Set(map).size === m;

function check(r, what) {
  const d = shown(r), [R, Eo] = d.objects, a = d.arrows[0], es = d.objects.map(derive), da = A.deriveArrow(a, es);
  ok(Eo.of === R.id && a.unit, 'shown: ' + what);
  ok(a.map.length === R.labels.length && a.map.every(y => y >= 0), 'the unit is defined everywhere: ' + what);
  ok(da.defect === null, 'the unit is a morphism: ' + what + ' ' + JSON.stringify(da.defect));
  ok(da.image && da.image.every((y, i) => y === i), 'its image is the identity: ' + what + ' ' + JSON.stringify(da.image));
  ok(plain(a.name) === plain(U.unitName(r.side, r.name)), 'its name: ' + what);
  // an isomorphism exactly when the object is in the duality
  const target = r.side === 'points' ? es[1].A : es[1].B, source = r.side === 'points' ? es[0].A : es[0].B;
  const iso = bijective(a.map, target.S.n) && source.S.leq.every((row, i) => row.every((le, j) => le === target.S.leq[a.map[i]][a.map[j]]));
  const inDuality = r.side === 'points' ? F.isAntisymmetric(source.S.leq) : (F.distributivityWitness(source.lattice) === null);
  ok(iso === inDuality, 'an isomorphism iff in the duality: ' + what);
  return d;
}
let n = 0;
for (let k = 0; k <= 3; k++) for (const ps of preorders(k)) { check(obj('points', k, ps), `preorder ${k} ${JSON.stringify(ps)}`); n++; }
for (const it of ITEMS) { check({ ...obj(it.side, it.pos.length, it.pairs.map(p => [...p]), it.side === 'points' ? 'P' : 'L') }, 'catalogue ' + it.key); n++; }

// --- it stays the unit while the object is edited
{
  const v = ITEMS.find(i => i.key === 'v'), r = obj('points', 3, v.pairs.map(p => [...p]));
  let d = shown(r);
  const bigger = E.addElement(d.objects[0], { u: 0.5, v: 0.9 });
  let d2 = follow(d, { ...d, objects: [bigger, d.objects[1]] });
  let es = d2.objects.map(derive), da = A.deriveArrow(d2.arrows[0], es);
  ok(d2.objects[1].of === r.id && es[1].B.S.n === es[0].B.S.n, 'a point added: what follows is made again');
  ok(d2.arrows[0].unit && da.defect === null && da.image.every((y, i) => y === i), 'and the unit is the unit of the new preorder');
  const eq = E.link(E.link(bigger, 1, 2), 2, 1) ?? bigger; // two points made equivalent, if the editing allows it
  const d3 = follow(d2, { ...d2, objects: [eq, d2.objects[1]] }), da3 = A.deriveArrow(d3.arrows[0], d3.objects.map(derive));
  ok(da3.defect === null && da3.image.every((y, i) => y === i), 'after another change too');
  const renamed = follow(d3, { ...d3, objects: [{ ...d3.objects[0], name: parse('Q') }, d3.objects[1]] });
  ok(plain(renamed.arrows[0].name) === 'η_Q' && plain(renamed.objects[1].name) === 'Pre[Q,2]', 'names follow: ' + plain(renamed.arrows[0].name) + ', ' + plain(renamed.objects[1].name));
  // positions and labels of what follows are its own, while the structure stays
  const moved = { ...d.objects[1], labels: d.objects[1].labels.map((_, i) => 'x' + i) };
  const d4 = follow(d, { ...d, objects: [d.objects[0], moved] });
  ok(d4.objects[1].of && d4.objects[1].labels[0] === 'x0' && d4.arrows[0].unit, 'labels given to what follows stay, and the tie holds');
  // the tie is cut: the structure of what follows changed by hand
  const cut = E.addElement(d.objects[1], { u: 0.2, v: 0.2 }), d5 = follow(d, { ...d, objects: [d.objects[0], cut] });
  ok(!d5.objects[1].of && !d5.arrows[0].unit && plain(d5.arrows[0].name) === 'f', 'structure changed by hand: let go, and the arrow takes a plain name: ' + plain(d5.arrows[0].name));
  // the tie is cut: the values of the unit changed by hand
  const d6 = follow(d, { ...d, arrows: [{ ...d.arrows[0], map: d.arrows[0].map.map(() => 0) }] });
  ok(d6.objects[1].of && !d6.arrows[0].unit && plain(d6.arrows[0].name) === 'f', 'values changed by hand: an arrow like any other; the row still follows');
  // the object removed: what follows goes too
  const d7 = follow(d, { ...d, objects: [d.objects[1]] });
  ok(d7.objects.length === 0 && d7.arrows.length === 0, 'the object removed: what follows goes');
  // a file
  const back = fromFile(JSON.stringify(toFile(d, 'test')));
  ok('doc' in back && back.doc.objects[1].of === r.id && back.doc.arrows[0].unit === true && JSON.stringify(back.doc.arrows[0].map) === JSON.stringify(d.arrows[0].map), 'in a file and back');
  ok('doc' in back && JSON.stringify(toFile(follow(null, back.doc), 'test')) === JSON.stringify(toFile(d, 'test')), 'read and made to follow: the same diagram');
}
// --- a lattice that stops being one: what follows waits, and follows again
{
  const sq = ITEMS.find(i => i.key === 'sq' && i.side === 'parts'), r = obj('parts', sq.pos.length, sq.pairs.map(p => [...p]), 'L');
  const d = shown(r), broken = { ...d.objects[0], pairs: [] };
  const d2 = follow(d, { ...d, objects: [broken, d.objects[1]] });
  ok(d2.objects[1].of === r.id && d2.objects[1].labels.length === d.objects[1].labels.length && d2.arrows[0].unit, 'not a lattice for a while: what follows waits');
  const d3 = follow(d2, { ...d2, objects: [d.objects[0], d2.objects[1]] }), da = A.deriveArrow(d3.arrows[0], d3.objects.map(derive));
  ok(da.defect === null && da.image.every((y, i) => y === i), 'a lattice again: the unit again');
}
console.log(`${n} objects with their unit, ${checks} checks, ${failures} failures`);
if (failures) process.exit(1);
