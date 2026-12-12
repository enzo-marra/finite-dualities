// Checks of doc/edit.ts.   node tests/edit.test.ts
import * as F from '../src/core/finite.ts';
import * as E from '../src/doc/edit.ts';
let checks = 0, failures = 0;
const ok = (c, m) => { checks++; if (!c) { failures++; console.error('FAIL', m); } };
const obj = (side, pos, pairs = []) => ({ id: 'o', side, at: { x: 0, y: 0 }, name: { k: 'v', s: 'P' }, labels: [...'abcdefgh'].slice(0, pos.length), pairs, pos: pos.map(([u, v]) => ({ u, v })) });
const leq = o => F.poset(o.labels.length, o.pairs).leq;

let o = obj('points', [[.5, 0], [.2, 1], [.8, 1]]);
o = E.link(o, 1, 0); ok(leq(o)[0][1] && !leq(o)[1][0], 'the lower one becomes smaller, whatever the click order');
o = E.link(o, 0, 2); ok(leq(o)[0][2], 'second cover');
ok(E.link(o, 0, 1) && !leq(E.link(o, 0, 1))[0][1], 'linking a cover again removes it');
let k = E.link(o, 1, 2); ok(leq(k)[1][2] && leq(k)[2][1], 'level points become equivalent');
ok(JSON.stringify(E.link(k, 2, 1).pairs) === JSON.stringify(o.pairs), 'and stop being so');
ok(E.link({ ...o, side: 'parts' }, 1, 2) === null, 'no equivalences on the side of the parts');
let c = obj('points', [[.5, 0], [.5, .5], [.5, 1]], [[0, 1], [1, 2]]);
ok(E.link(c, 0, 2) === null, 'already related through another element: nothing changes');
ok(E.move(c, 1, { u: .1, v: .9 }) !== null && E.move(c, 1, { u: .1, v: 1 }) === null && E.move(c, 0, { u: .5, v: .6 }) === null, 'a move may not contradict the order');
let r = E.removeElement(c, 1); ok(r.labels.join('') === 'ac' && leq(r)[0][1], 'removing an element keeps the induced order');
let a = E.addElement(c, { u: .9, v: .5 }); ok(a.labels.length === 4 && a.labels[3] === '' && a.pairs === c.pairs, 'a new element is unrelated and has no label');
let full = obj('points', [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0]]); ok(E.addElement(full, { u: 0, v: 0 }) === null, 'no seventh point in an antichain: 128 parts');
ok(E.addElement(obj('points', [[0, 0], [0, .2], [0, .4], [0, .6], [0, .8], [0, 1]], [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5]]), { u: 1, v: 0 }) !== null, 'a seventh point next to a chain is fine');
ok(JSON.stringify(E.normalise(3, [[0, 1], [1, 2], [0, 2]])) === '[[0,1],[1,2]]', 'normal form drops what follows by transitivity');
// latticeDefect agrees with lattice() on all posets with at most 5 points.
function* posets(n) { const ps = []; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) ps.push([i, j]); for (let m = 0; m < 1 << ps.length; m++) yield F.poset(n, ps.filter((_, q) => (m >> q) & 1)); }
for (let n = 0; n <= 5; n++) for (const P of posets(n)) ok((F.latticeDefect(P) === null) === (F.lattice(P) !== null), 'latticeDefect ⇔ not a lattice');
// Labels and copies.
import { derive } from '../src/doc/model.ts';
import { parse, plain } from '../src/ui/term.ts';
{
  const at = { x: 0, y: 0 };
  const sq = { id: 's', side: 'parts', at, name: parse('L'), labels: ['', '', 'q', ''], pairs: [[0, 1], [0, 2], [1, 3], [2, 3]], pos: [[.5, 0], [.1, .5], [.9, .5], [.5, 1]].map(([u, v]) => ({ u, v })) };
  const e = derive(sq);
  ok(E.autoLabels(e.B).join() === '0,a,q,1', 'automatic labels: 0 and 1 in a lattice, letters elsewhere, existing labels kept');
  ok(E.autoLabels(e.A).join() === 'a,b', 'automatic labels of the image: letters');
  ok(E.autoLabels(e.A, 'greek').join() === 'α,β', 'automatic labels, Greek letters');
  ok(E.schemeOf(['0', 'β', '1']) === 'greek' && E.schemeOf(['0', 'a1']) === 'latin' && E.schemeOf(['0', '1', '']) === null, 'the scheme of a labelled drawing');
  ok(E.offered([]) === 'latin' && E.offered([['a']]) === 'greek' && E.offered([['a'], ['α']]) === 'latin' && E.offered([['0', '1']]) === 'latin', 'the letters offered: the first no other drawing uses');
  { const big = E.autoLabels({ ...e.A, labels: Array(30).fill(''), pos: Array.from({ length: 30 }, (_, i) => ({ u: i / 30, v: 0 })) } as typeof e.A, 'greek'); ok(big[22] === 'ω' && big[23] === 'α1' && !big.includes('ο'), 'Greek letters: no omicron, then subscripts'); }
  ok(plain(e.A.name) === 'Alg_𝜆[L,2]', 'the image of a lattice is named by its functor');
  const cp = { ...E.copyOf(e.A), id: 'c', side: 'points', at }, e2 = derive(cp);
  ok(plain(e2.B.name) === 'Pre[Alg_𝜆[L,2],2]' && e2.B.S.n === 4, 'a copy keeps the name; its image is the double dual');
  const n5 = derive({ id: 'n', side: 'parts', at, name: parse('M'), labels: ['', '', '', '', ''], pairs: [[0, 1], [1, 2], [2, 4], [0, 3], [3, 4]], pos: [[.5, 0], [.9, .33], [.9, .67], [.1, .5], [.5, 1]].map(([u, v]) => ({ u, v })) });
  const refl = derive({ ...E.copyOf(n5.A), id: 'r', side: 'points', at });
  ok(refl.B.S.n === 4 && !F.distributivityWitness(refl.B.lattice), 'the distributive reflection of the pentagon, by copying its models');
  ok(E.fits(E.copyOf(e.B), 'points') && derive({ ...E.copyOf(e.B), id: 'x', side: 'points', at }).B.S.n === 6, 'a lattice copied to the side of the points is a poset');
  const touch = { sig: '4:' + JSON.stringify(sq.pairs), labels: ['h', 'k'], pos: [{ u: .3, v: .2 }, { u: .7, v: .9 }] };
  const kept = derive({ ...sq, image: touch }), lost = derive({ ...sq, pairs: [[0, 1], [1, 2], [2, 3]], image: touch });
  ok(kept.A.labels.join() === 'h,k' && kept.A.pos[1].v === .9, 'retouches of an image are kept while the structure is unchanged');
  ok(lost.A.labels.join('') === '' && lost.A.pos.length === 3, 'and dropped when it changes');
  // Editing the image of the pentagon: the roles are exchanged, and the pentagon gives way to a distributive lattice.
  const adopted = E.adopt(n5, parse('P'));
  ok(adopted.side === 'points' && adopted.labels.length === 2 && plain(derive(adopted).B.name) === 'Pre[P,2]' && derive(adopted).B.S.n === 4, 'adopting the image of the pentagon');
  const three = derive(E.addElement(adopted, { u: .5, v: .5 }));
  ok(three.B.S.n === 8 && F.isBoolean(three.B.lattice), 'then a third model: the cube');
  ok(E.fits({ name: '', labels: new Array(13).fill(''), pairs: [], pos: [] }, 'parts') && !E.fits({ name: '', labels: new Array(7).fill(''), pairs: [], pos: [] }, 'points'), 'size limits by side');
  ok(JSON.stringify(parse('a1')) === JSON.stringify({ k: 'sub', base: { k: 'v', s: 'a' }, x: '1' }) && parse('0') === '0' && plain(parse('Pre[P,2]')) === 'Pre[P,2]', 'typed names');
}
console.log(`${checks} checks, ${failures} failures`);
process.exit(failures ? 1 : 0);
