// Checks of doc/file.ts.   node tests/file.test.ts
// A diagram written to a file and read again is the same diagram: the
// drawings, the retouches of the images, the arrows (also those at computed
// drawings, written by what their elements are), the states that are not
// valid. What is not a diagram is refused, and says why. And the promise:
// the files of tests/files are opened by every later version.
import { readFileSync, readdirSync } from 'node:fs';
import * as F from '../src/core/finite.ts';
import * as A from '../src/doc/arrows.ts';
import { derive, signature } from '../src/doc/model.ts';
import { ITEMS } from '../src/library/items.ts';
import { EXAMPLES } from '../src/library/examples.ts';
import { toFile, fromFile, FORMAT } from '../src/doc/file.ts';
import { parse, plain } from '../src/ui/term.ts';
let checks = 0, failures = 0;
const ok = (c, m) => { checks++; if (!c) { failures++; console.error('FAIL', m); } };
const text = d => JSON.stringify(toFile(d, 'test'));
const again = d => { const r = fromFile(text(d)); return 'doc' in r ? r.doc : null; };
let ids = 1;
const object = (it, name) => ({ id: 'o' + ids++, side: it.side, at: { x: 100 + ids, y: 200 }, name: parse(name), labels: it.pos.map((_, i) => (i % 2 ? 'a' + i : '')), pairs: it.pairs.map(p => [...p]), pos: it.pos.map(([u, v]) => ({ u, v })) });
const sameDrawing = (a, b) => plain(a.name) === plain(b.name) && a.side === b.side && JSON.stringify([a.labels, a.pairs, a.id]) === JSON.stringify([b.labels, b.pairs, b.id]) &&
  a.pos.every((p, i) => Math.abs(p.u - b.pos[i].u) < 1e-4 && Math.abs(p.v - b.pos[i].v) < 1e-4);

// --- every small drawing of the catalogue, with the retouches of its image
for (const it of ITEMS) {
  let o = object(it, 'P_1');
  const e = derive(o), m = (e.obj.side === 'points' ? e.B : e.A)?.S.n ?? 0;
  if (m) o = { ...o, image: { sig: signature(o), labels: [...Array(m).keys()].map(j => (j % 3 ? '' : 'β' + (j % 4))), pos: [...Array(m).keys()].map(j => ({ u: (j + 1) / (m + 1), v: j / m })) } };
  const d = { version: 1, objects: [o], arrows: [] }, back = again(d);
  ok(back && sameDrawing(back.objects[0], o), 'a drawing comes back: ' + it.key);
  ok(!m || (back?.objects[0].image && JSON.stringify(back.objects[0].image.labels) === JSON.stringify(o.image.labels) && back.objects[0].image.sig === o.image.sig), 'the labels of its image come back: ' + it.key);
  ok(!m || back?.objects[0].image.pos.every((p, j) => Math.abs(p.u - o.image.pos[j].u) < 1e-4 && Math.abs(p.v - o.image.pos[j].v) < 1e-4), 'the positions of its image come back: ' + it.key);
  ok(back && text(back) === text(d), 'written again, the same file: ' + it.key);
}

// --- arrows between all pairs of small drawings: on the side of the drawings, and between their images
const small = ITEMS.filter(it => it.pos.length <= 5 && !/^[pl]\d-/.test(it.key)); // those drawn by hand: enough here
let arrows = 0;
for (const s of small) for (const t of small) {
  if (s.side !== t.side) continue;
  const os = object(s, 'P'), ot = object(t, 'Q'), es = derive(os), et = derive(ot);
  for (const side of ['points', 'parts']) {
    const from = A.viewOn(es, side), to = A.viewOn(et, side);
    if (!from || !to) continue;
    const found = A.arrowsBetween(from, to, side, 6).list;
    // some arrows that are morphisms, one that is any function, one that is not defined everywhere
    const maps = [...found, from.S.n && to.S.n ? from.labels.map((_, i) => (i * 7 + 3) % to.S.n) : null, from.S.n > 1 && to.S.n ? from.labels.map((_, i) => (i ? 0 : -1)) : null].filter(Boolean);
    maps.forEach((map, k) => {
      const a = { id: 'a1', name: parse('f'), side, from: os.id, to: ot.id, map, ...(k % 2 ? { star: true } : {}) };
      const d = { version: 1, objects: [os, ot], arrows: [a] }, back = again(d);
      arrows++;
      ok(back && JSON.stringify(back.arrows[0].map) === JSON.stringify(map) && !!back.arrows[0].star === !!a.star && back.arrows[0].side === side, `an arrow comes back: ${s.key} to ${t.key}, ${side}, ${map}`);
    });
  }
}
ok(arrows > 500, 'arrows were tried: ' + arrows);

// --- written by what they are: the same file read after the parts were numbered otherwise would give the same arrow.
// Here: the file names a part by its points.
{
  const v = ITEMS.find(it => it.key === 'v'), c2 = ITEMS.find(it => it.key === 'c2'), ov = object(v, 'P'), oc = object(c2, 'Q'), ev = derive(ov), ec = derive(oc);
  const map = A.arrowsBetween(ec.B, ev.B, 'parts', 50).list.at(-1);
  const f = toFile({ version: 1, objects: [ov, oc], arrows: [{ id: 'a1', name: parse('g'), side: 'parts', from: oc.id, to: ov.id, map }] }, 'test');
  ok(f.arrows[0].values.every(([s, t]) => Array.isArray(s) && Array.isArray(t)), 'elements of computed drawings are written as sets');
  ok(f.arrows[0].values.every(([s, t], i) => s.every(x => ec.rel[x][i]) && t.every(x => ev.rel[x][map[i]])), 'and the sets are the points of the parts');
}

// --- a drawing that is not a lattice, and the arrows that wait at its image
{
  const sq = ITEMS.find(it => it.key === 'sq' && it.side === 'parts'), two = ITEMS.find(it => it.key === 'two');
  const good = object(sq, 'L'), ot = object(two, 'M'), eg = derive(good), et = derive(ot);
  const map = A.arrowsBetween(eg.A, et.A, 'points', 5).list[0];
  const broken = { ...good, pairs: [], held: { obj: good, keep: good.labels.map((_, i) => i) } }; // no order: not a lattice
  ok(derive(broken).A === null, 'the broken drawing has no image');
  const d = { version: 1, objects: [broken, ot], arrows: [{ id: 'a1', name: parse('h'), side: 'points', from: broken.id, to: ot.id, map }] }, back = again(d);
  ok(back && back.objects[0].held && sameDrawing(back.objects[0].held.obj, good) && JSON.stringify(back.objects[0].held.keep) === JSON.stringify(broken.held.keep), 'what is held comes back');
  ok(back && JSON.stringify(back.arrows[0].map) === JSON.stringify(map), 'the arrow that waits comes back');
  ok(back && text(back) === text(d), 'written again, the same file');
}

// --- what is not a diagram
const refused = (t, why, m) => { const r = fromFile(t); ok('refused' in r && r.refused === why, m); };
const base = () => toFile({ version: 1, objects: [object(ITEMS[0], 'P')], arrows: [] }, 'test');
refused('', 'not a diagram', 'empty text');
refused('{', 'not a diagram', 'not JSON');
refused('[]', 'not a diagram', 'not an object');
refused(JSON.stringify({ ...base(), format: 'other' }), 'not a diagram', 'another format');
refused(JSON.stringify({ ...base(), version: 2 }), 'newer', 'a later version of the format');
refused(JSON.stringify({ ...base(), objects: [{ ...base().objects[0], kind: 'product' }] }), 'newer', 'a kind of object not known');
refused(JSON.stringify({ ...base(), objects: [{ ...base().objects[0], order: [[0, 9]] }] }), 'not a diagram', 'an order among elements that are not there');
{ const b = base(); refused(JSON.stringify({ ...b, objects: [b.objects[0], b.objects[0]] }), 'not a diagram', 'the same identifier twice'); }
refused(JSON.stringify({ ...base(), arrows: [{ kind: 'map', id: 'a', name: 'f', side: 'points', from: 'nowhere', to: 'nowhere', values: [] }] }), 'not a diagram', 'an arrow from nowhere');
{
  const n = 13, big = { kind: 'drawing', id: 'o', side: 'points', at: [0, 0], name: 'P', labels: new Array(n).fill(''), order: [], positions: new Array(n).fill([0.5, 0.5]) };
  refused(JSON.stringify({ format: FORMAT, version: 1, app: 't', objects: [big], arrows: [] }), 'too large', 'thirteen points');
  const anti = { ...big, labels: new Array(7).fill(''), positions: new Array(7).fill([0.5, 0.5]) };
  refused(JSON.stringify({ format: FORMAT, version: 1, app: 't', objects: [anti], arrows: [] }), 'too large', 'seven points with 128 parts');
}
{ const r = fromFile(JSON.stringify({ ...base(), later: { anything: 1 }, objects: [{ ...base().objects[0], colour: 'red' }] })); ok('doc' in r && r.doc.objects.length === 1, 'what a later version adds beside is passed over'); }

// --- the examples of the app are files that open
for (const x of EXAMPLES) { const r = fromFile(x.file); ok('doc' in r, 'an example opens: ' + x.title); }

// --- the promise: the files of the earlier versions, kept here, open; and they hold what they held
for (const name of readdirSync(new URL('./files/', import.meta.url)).filter(n => n.endsWith('.json'))) {
  const t = readFileSync(new URL('./files/' + name, import.meta.url), 'utf8'), r = fromFile(t), expect = JSON.parse(readFileSync(new URL('./files/' + name.replace(/\.json$/, '.expect'), import.meta.url), 'utf8'));
  ok('doc' in r, 'a kept file opens: ' + name);
  if ('doc' in r) {
    const es = r.doc.objects.map(derive), as = r.doc.arrows.map(a => A.deriveArrow(a, es));
    const got = { objects: es.map(e => [plain(e.obj.name), e.obj.side, e.B.S.n, e.A?.S.n ?? null]), arrows: as.map(a => [plain(a.arrow.name), a.map, a.defect?.kind ?? null, a.image]) };
    ok(JSON.stringify(got) === JSON.stringify(expect), 'and holds what it held: ' + name + '\n  ' + JSON.stringify(got));
  }
}
console.log(`${arrows} arrows, ${checks} checks, ${failures} failures`);
if (failures) process.exit(1);
