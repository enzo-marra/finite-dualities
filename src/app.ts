// app.ts — the standalone page: state, rendering, events.
import * as F from './core/finite.ts';
import type { Doc, Entry, Side, AuthoredObject, AuthoredArrow, ObjectData, View } from './doc/model.ts';
import { emptyDoc, derive, imageTouch } from './doc/model.ts';
import * as Edit from './doc/edit.ts';
import * as Arrows from './doc/arrows.ts';
import { ITEMS, LARGER } from './library/items.ts';
import { EXAMPLES } from './library/examples.ts';
import { toFile, fromFile, REFUSAL } from './doc/file.ts';
import * as Units from './doc/units.ts';
import { OBJECT_QUESTIONS, BASIC, ARROW_QUESTIONS, ARROW_BASIC, defectRow, objectTrouble, arrowTrouble } from './ui/register.ts';
import type { Cell, Row } from './ui/register.ts';
import { drawSurface, miniature, place, floor, snap, sideAt, centre, W, offerFor, SCHEME_LETTERS, SMALL } from './ui/surface.ts';
import type { Selection, ArrowSelection, ArrowUI } from './ui/surface.ts';
import { html as thtml, plain, parse, capital, m } from './ui/term.ts';
import type { Term } from './ui/term.ts';

const $ = <T extends Element>(sel: string): T => document.querySelector<T>(sel)!;
const surface = $<SVGSVGElement>('#surface'), props = $<HTMLElement>('#props'), propsBody = $<HTMLElement>('#props-body'), library = $<HTMLElement>('#library');
const undoBtn = $<HTMLButtonElement>('#undo'), redoBtn = $<HTMLButtonElement>('#redo'), propsBtn = $<HTMLButtonElement>('#props-toggle');
const inline = $<HTMLInputElement>('#inline'), menu = $<HTMLElement>('#menu'), statusLine = $<HTMLElement>('#status'), ask = $<HTMLElement>('#ask');
type Point = { x: number; y: number };

// ----------------------------------------------------------------- state
let doc: Doc = emptyDoc();
const past: Doc[] = [], future: Doc[] = [];
let entries: Entry[] = [];
let sel: Selection | null = null; // the selected drawing: a row and one of its two sides
let picked = -1;                  // the picked element of the selected drawing, while editing
let preview: Doc | null = null;   // the document while something is being dragged
let clipboard: { data: ObjectData; side: Side; from: string } | null = null; // from: the drawing it was copied from
let pointer: Point | null = null; // where the pointer is on the free ground of the surface, if it is there
let over: Selection | null = null; // the drawing under the pointer, if any
let nextId = 1;
let arrows: Arrows.ArrowEntry[] = [];      // the arrows as drawn
let selArrow: ArrowSelection | null = null; // the selected arrow (or its image); then no drawing is selected
let making: Selection | null = null;       // the drawing an arrow is being drawn from
let lastSel: Selection | null = null;
let arrowPick = -1;                        // the element of the source of the selected arrow whose value is being chosen
// The arrows between two drawings: found once for each pair of drawings (a few are remembered).
type Found = { list: number[][]; more: boolean };
const foundBy = new Map<string, Found>();
function arrowsFound(from: View, to: View, side: Side): Found {
  const rows = (v: View): string => v.S.leq.map(r => r.map(Number).join('')).join('|'), key = side + '/' + rows(from) + '/' + rows(to);
  let f = foundBy.get(key);
  if (!f) { if (foundBy.size > 12) foundBy.clear(); f = Arrows.arrowsBetween(from, to, side); foundBy.set(key, f); }
  return f;
}
const sameMap = (a: number[], b: number[]): boolean => a.length === b.length && a.every((v, i) => v === b[i]);
// The panel of the properties: open or not, and the questions asked. Of the session, not of the document.
let propsOpen = false;
// The questions asked, in the order they were asked, for each kind of thing.
const asked: Record<'object' | 'arrow', string[]> = { object: [...BASIC], arrow: [...ARROW_BASIC] };

/** Every change of the document goes through here: it can be undone. */
function commit(next: Doc): void {
  past.push(doc); future.length = 0;
  const led = following(doc, next); // what follows is made to follow, or let go (doc/units.ts)
  doc = { ...led, arrows: Arrows.prune(led.arrows, new Set(led.objects.map(o => o.id))) }; // an arrow goes with either of its objects
  if (sel && sel.en >= doc.objects.length) sel = null;
  keep(); render();
}
const following = (prev: Doc | null, next: Doc): Doc => Units.follow(prev, next, taken => {
  for (let round = 0; ; round++) for (const c of 'fghkpqrs') { const n = c + "'".repeat(round); if (!taken.has(n)) return parse(n); }
}, plain);
function undo(): void { const d = past.pop(); if (!d) return; future.push(doc); doc = d; picked = -1; keep(); render(); }
function redo(): void { const d = future.pop(); if (!d) return; past.push(doc); doc = d; picked = -1; keep(); render(); }

// ------------------------------------------------------------------ files
// The diagram is kept by the browser at every change, and found again at the next visit; it is saved to a file and
// opened from one. Both are the same text (doc/file.ts). What is not of the document is not kept: the selection,
// the panel, what can be undone.
const APP_VERSION = '__APP_VERSION__', KEPT = 'finite-dualities:diagram', UNSAVED = 'finite-dualities:unsaved';
let keeps = true; // false once the browser has refused to keep the diagram: it is said once
// The states of the diagram that are in a file (saved, or opened): while the present one is one of them, nothing
// would be lost with it. (Going back to one with Undo counts.) The browser remembers whether it was, for the next visit.
const inFile = new WeakSet<Doc>();
const unsaved = (): boolean => !inFile.has(doc) && doc.objects.length > 0;
function keep(): void {
  try { localStorage.setItem(KEPT, JSON.stringify(toFile(doc, APP_VERSION))); localStorage.setItem(UNSAVED, unsaved() ? '1' : '0'); }
  catch { if (keeps) { keeps = false; say('This browser does not keep the diagram: save it to a file.', 9000); } }
}
/** Identifiers of new objects and arrows never meet those of a diagram that was opened. */
function clearOf(d: Doc): void {
  const top = (xs: { id: string }[], re: RegExp): number => Math.max(0, ...xs.map(x => Number(re.exec(x.id)?.[1] ?? 0)));
  nextId = Math.max(nextId, top(d.objects, /^o(\d+)$/) + 1); nextArrow = Math.max(nextArrow, top(d.arrows, /^a(\d+)$/) + 1);
}
/**
 * Another diagram in place of the present one. It can be undone; but what can be undone is lost with the page, so if
 * the present diagram has changes that are in no file, it is asked first whether to save it.
 */
function replaceDiagram(d: Doc, isSaved: boolean): void {
  const go = (): void => {
    sel = null; selArrow = null; making = null; picked = -1; arrowPick = -1; lastSel = null;
    clearOf(d); commit(d);
    if (isSaved) { inFile.add(doc); keep(); }
  };
  if (!unsaved()) { go(); return; }
  $<HTMLElement>('#ask-text').textContent = 'Save the diagram first?';
  const yes = $<HTMLElement>('#ask-yes'), other = $<HTMLElement>('#ask-other');
  yes.classList.add('plain'); yes.textContent = 'Save'; other.textContent = 'Don\u2019t save'; other.hidden = false;
  ask.hidden = false; yes.focus();
  ask.onclick = ev => {
    const id = (ev.target as Element).id;
    if (id !== 'ask-yes' && id !== 'ask-no' && id !== 'ask-other' && ev.target !== ask) return;
    ask.hidden = true;
    if (id === 'ask-other') go(); else if (id === 'ask-yes') void saveFile().then(done => { if (done) go(); });
  };
}
function openText(text: string): void {
  const r = fromFile(text);
  if ('refused' in r) say(REFUSAL[r.refused], 7000); else replaceDiagram(following(null, r.doc), true);
}
/**
 * Saves the diagram to a file. Where the browser lets a page ask where (Chrome, Edge), the window of the system to
 * choose folder and name; elsewhere (Safari, Firefox) a download, which goes where the browser is set to put it.
 * False if the user gave up.
 */
async function saveFile(): Promise<boolean> {
  const text = JSON.stringify(toFile(doc, APP_VERSION), null, 1) + '\n', name = 'finite-dualities.json', what = doc;
  type Picker = (o: object) => Promise<{ createWritable(): Promise<{ write(t: string): Promise<void>; close(): Promise<void> }> }>;
  const picker = (window as unknown as { showSaveFilePicker?: Picker }).showSaveFilePicker;
  if (picker) {
    try {
      const handle = await picker.call(window, { suggestedName: name, types: [{ description: 'Finite dualities diagram', accept: { 'application/json': ['.json'] } }] });
      const w = await handle.createWritable(); await w.write(text); await w.close();
    } catch (err) {
      if ((err as Error).name !== 'AbortError') say('The file could not be saved.', 7000);
      return false;
    }
  } else {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    a.download = name;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  inFile.add(what); keep();
  return true;
}
const fileInput = $<HTMLInputElement>('#file-open'), fileBtn = $<HTMLButtonElement>('#file-menu');
fileInput.addEventListener('change', () => { const f = fileInput.files?.[0]; fileInput.value = ''; if (f) void f.text().then(openText); });
fileBtn.addEventListener('click', () => {
  const r = fileBtn.getBoundingClientRect();
  openMenu({ clientX: r.left, clientY: r.bottom + 4 }, [['file-new', 'New', true], ['file-open', 'Open…', true], ['file-save', 'Save…', true], ['file-about', 'About Finite dualities', true]]); // the examples will be here, when there is a series of them
});
// What the app is, its version, who made it, under which licence: asked for from the File menu.
const about = $<HTMLElement>('#about');
function openAbout(): void {
  $<HTMLElement>('#about-body').innerHTML =
    `<p class="version">Version ${APP_VERSION}</p>` +
    `<p>${thtml(['Finite preorders and finite lattices, and the two functors between them: ', m(parse('Pre[–,2]')), ' and ', m([{ k: 'sub', base: { k: 'c', s: 'Alg' }, x: '\u{1D706}' }, '[–,2]']), '.'])}</p>` +
    '<p>Designed by <a href="https://vincenzomarra.com/" target="_blank" rel="noopener">Vincenzo Marra</a>. Implemented with Claude (Anthropic) and Cursor (Anysphere).</p>' +
    '<p>Free software, under the MIT licence.<br>Sources: <a href="https://github.com/enzo-marra/finite-dualities" target="_blank" rel="noopener">github.com/enzo-marra/finite-dualities</a></p>' +
    '<p class="small">Set in TeX Gyre Bonum and Fira Sans.</p>';
  about.hidden = false; $<HTMLElement>('#about-close').focus();
}
about.addEventListener('click', ev => { if (ev.target === about || (ev.target as Element).id === 'about-close') about.hidden = true; });
// A file dropped on the window is opened.
window.addEventListener('dragover', ev => { if (ev.dataTransfer?.types.includes('Files')) ev.preventDefault(); });
window.addEventListener('drop', ev => { const f = ev.dataTransfer?.files[0]; if (f) { ev.preventDefault(); void f.text().then(openText); } });
const replaceObject = (d: Doc, k: number, o: AuthoredObject): Doc => ({ ...d, objects: d.objects.map((x, i) => (i === k ? o : x)) });

const viewOf = (e: Entry, part: 'A' | 'B'): View | null => (part === 'A' ? e.A : e.B);
const selectedView = (): View | null => (sel && entries[sel.en] ? viewOf(entries[sel.en], sel.part) : null);
const authoredPart = (e: Entry): 'A' | 'B' => (e.obj.side === 'points' ? 'A' : 'B');

// ---------------------------------------------------------------- render
function render(): void {
  entries = (preview ?? doc).objects.map(derive);
  arrows = (preview ?? doc).arrows.flatMap(a => { const e = Arrows.deriveArrow(a, entries); return e ? [e] : []; });
  if (sel && !selectedView()) { sel = null; picked = -1; }
  // One selection: a drawing newly selected takes it from the arrow.
  if (sel && sel !== lastSel) selArrow = null;
  lastSel = sel;
  const chosen = selArrow && arrows.find(a => a.arrow.id === selArrow!.id);
  if (selArrow) selArrow = chosen ? { id: selArrow.id, image: selArrow.image && chosen.image !== null } : null;
  if (selArrow) { sel = null; lastSel = null; picked = -1; }
  if (making && !(entries[making.en] && viewOf(entries[making.en], making.part))) making = null;
  const act = active();
  if (!act || arrowPick >= act.from.S.n) arrowPick = -1;
  const ui: ArrowUI | null = act ? { pick: arrowPick } : null;
  const { svg, height } = drawSurface(entries, sel, picked, arrows, selArrow, making, ui);
  surface.classList.toggle('making', making !== null);
  propsBtn.setAttribute('aria-pressed', String(propsOpen));
  surface.setAttribute('viewBox', `0 0 ${W} ${height}`);
  surface.innerHTML = svg;
  undoBtn.disabled = past.length === 0; redoBtn.disabled = future.length === 0;
  renderProps();
  renderStatus();
}
// Yes and no are signs, drawn here: a tick and a cross (with their names for those who do not see them).
const sign = (ok: boolean): string =>
  `<svg class="sign ${ok ? 'yes' : 'no'}" viewBox="0 0 14 14" role="img" aria-label="${ok ? 'Yes' : 'No'}"><path d="${ok ? 'M2.2,7.6 L5.6,11 L11.8,3.4' : 'M3,3 L11,11 M11,3 L3,11'}"/></svg>`;
const chevron = (by: number): string => `<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M${5 + by * -1.6},1.6 L${5 + by * 1.8},5 L${5 + by * -1.6},8.4"/></svg>`;
const cell = (c: Cell | null, en: number, part: 'A' | 'B'): string =>
  c ? `<td${c.marks ? ` class="marks" tabindex="0" data-en="${en}" data-part="${part}" data-marks="${c.marks.join(',')}"` : ''}><div class="ans">${sign(c.ok)}<span>${thtml(capital(c.text))}</span></div></td>` : '<td class="na"></td>'; // what the panel says begins with a capital
const dropCell = (id: string, what: string): string => `<td class="drop"><button type="button" data-drop="${id}" aria-label="Remove the question: ${what}">×</button></td>`;
/** "Add a question…": the questions that apply and are not asked yet. */
function addSelect(kind: 'object' | 'arrow', all: { id: string; left: Term; right: Term }[]): string {
  const rest = all.filter(q => !asked[kind].includes(q.id));
  if (!rest.length) return '';
  return `<div class="more"><select id="props-add" data-kind="${kind}" aria-label="Add a question"><option value="">Add a question…</option>` +
    rest.map(q => `<option value="${q.id}">${plain(capital(q.left))} / ${plain(q.right)}</option>`).join('') + '</select></div>';
}
const tableOf = (left: string, right: string, rows: string[], foot: string): string =>
  `<table><colgroup><col><col><col class="drop"></colgroup><thead><tr><th>${left}</th><th>${right}</th><th></th></tr></thead><tbody>${rows.join('')}</tbody></table>${foot}`;
/**
 * "Properties": a floating panel for the selection. It shows the questions
 * asked, each pairing a property with the corresponding one on the other
 * side, with their answers, which follow the drawing as it changes. A
 * question is dropped by its cross, and asked from "Add a question…".
 */
function renderProps(): void {
  const e = sel ? entries[sel.en] : undefined, a = selArrow ? arrows.find(x => x.arrow.id === selArrow!.id) : undefined;
  props.hidden = !(propsOpen && (e || a));
  if (props.hidden) { propsBody.innerHTML = ''; return; }
  propsBody.innerHTML = a ? arrowPanel(a) : objectPanel(e!, sel!.en);
}
function objectPanel(e: Entry, en: number): string {
  const head = [e.A ? thtml(e.A.name) : '', thtml(e.B.name)];
  if (!e.A) { const r = defectRow(e); return tableOf(head[0], head[1], [`<tr>${cell(r.left, en, 'A')}${cell(r.right, en, 'B')}<td></td></tr>`], ''); }
  const rows = asked.object.flatMap(id => { const q = OBJECT_QUESTIONS.find(x => x.id === id); if (!q) return []; const r = q.answer(e);
    // The unit can be seen: asked for here, beside what is said of it, on the side of the drawing that has one (the authored one).
    const show = (c: string, part: 'A' | 'B'): string => (id === 'unit' && part === authoredPart(e) ? c.replace('</div></td>', '</div><button type="button" class="show" data-show-unit>Show</button></td>') : c);
    return [`<tr>${show(cell(r.left, en, 'A'), 'A')}${show(cell(r.right, en, 'B'), 'B')}${dropCell(id, plain(q.left))}</tr>`]; });
  return tableOf(head[0], head[1], rows, addSelect('object', OBJECT_QUESTIONS));
}
/** One arrow of a pair, as the panel shows it. */
interface Half { image: boolean; side: Side; name: Term; src: number; dst: number; part: 'A' | 'B'; from: View; to: View; map: number[]; ok: boolean }
function halves(a: Arrows.ArrowEntry): { points: Half | null; parts: Half | null } {
  const nm = Arrows.names(a), make = (image: boolean): Half | null => {
    const side = image ? Arrows.other(a.arrow.side) : a.arrow.side, part = side === 'points' ? 'A' : 'B', [src, dst] = image ? [a.s, a.r] : [a.r, a.s];
    const from = viewOf(entries[src], part), to = viewOf(entries[dst], part), map = image ? a.image : a.map;
    return from && to && map ? { image, side, name: image ? nm.image : nm.stored, src, dst, part, from, to, map, ok: image || !a.defect } : null;
  };
  const stored = make(false), image = make(true);
  return a.arrow.side === 'points' ? { points: stored, parts: image } : { points: image, parts: stored };
}
/**
 * Where an arrow is among the arrows between its two drawings, said in
 * words, with the steps to the previous and the next one. What is counted
 * is named; a search that was stopped says so here.
 */
function tally(h: Half | null): string {
  if (!h) return '';
  const f = arrowsFound(h.from, h.to, h.side), n = f.list.length, at = h.ok ? f.list.findIndex(x => sameMap(x, h.map)) : -1;
  const one = h.side === 'points' ? 'monotone map' : 'homomorphism', many = one + 's', ends: Term = [' from ', m(h.from.name), ' to ', m(h.to.name)];
  const text: Term = !h.ok ? (n ? ['not one of the ', String(n), f.more ? '+ ' : ' ', n === 1 && !f.more ? one : many, ends] : ['not a ', one, f.more ? '' : [': there is none', ends]])
    : at >= 0 ? (n === 1 && !f.more ? ['the only ', one, ends] : [one, ' ', String(at + 1), ' of ', f.more ? 'the first ' : '', String(n), f.more ? ' found' : '', ',', ends])
      : ['a ', one, ends, ', not among the first ', String(n), ' found'];
  const stopped = f.more ? ' <span class="stopped">The search was stopped: there may be more.</span>' : '';
  const btn = (by: number): string => `<button type="button" class="step" data-image="${h.image ? 1 : 0}" data-step="${by}"${n ? '' : ' disabled'} aria-label="${by < 0 ? 'Previous' : 'Next'} ${one}">${chevron(by)}</button>`;
  return `<div class="tally"><span class="steps">${btn(-1)}${btn(1)}</span><span>${thtml(capital(text))}${stopped}</span></div>`;
}
function arrowPanel(a: Arrows.ArrowEntry): string {
  const { points, parts } = halves(a), typed = (h: Half | null): string => (h ? thtml([h.name, ' : ', h.from.name, ' → ', h.to.name]) : '');
  const side = (h: Half | null): { from: View; to: View; map: number[] } | null => (h && h.ok ? h : null);
  const at = (c: Cell | null, h: Half | null): string => cell(c, h ? (c?.where === 'to' ? h.dst : h.src) : 0, h?.part ?? 'A');
  const applies = ARROW_QUESTIONS.filter(q => !q.applies || q.applies(side(points), side(parts))); // some questions are asked only of some arrows
  // The first row runs across the panel: one line for each arrow of the pair, so that neither is broken in two.
  const rows = [`<tr><td colspan="2" class="tallies">${tally(points)}${tally(parts)}</td><td></td></tr>`, ...asked.arrow.flatMap(id => {
    const q = applies.find(x => x.id === id);
    if (!q) return [];
    const r = q.answer(side(points), side(parts));
    if (!r.left && !r.right) return []; // nothing to answer about: the arrow is not an arrow
    return [`<tr>${at(r.left, points)}${at(r.right, parts)}${dropCell(id, plain(q.left))}</tr>`];
  })];
  return tableOf(typed(points), typed(parts), rows, addSelect('arrow', applies));
}
function openProps(): void { propsOpen = true; render(); }
function closeProps(): void { propsOpen = false; clearLights(); render(); }
propsBody.addEventListener('click', ev => {
  if ((ev.target as Element).closest('[data-show-unit]') && sel) { showUnit(sel.en); return; }
  const t = ev.target as Element, drop = t.closest<HTMLElement>('[data-drop]'), st = t.closest<HTMLElement>('button.step');
  if (drop) {
    const kind = selArrow ? 'arrow' : 'object';
    asked[kind] = asked[kind].filter(id => id !== drop.dataset.drop);
    clearLights(); renderProps(); (propsBody.querySelector<HTMLElement>('#props-add') ?? propsBody.querySelector<HTMLElement>('[data-drop]'))?.focus();
  } else if (st) stepAndStay(Number(st.dataset.step), st.dataset.image === '1', true);
});
/** A step along the arrows; the panel is drawn anew, so the focus is put back on the button of that step. */
function stepAndStay(by: number, image: boolean, inPanel: boolean): void {
  step(by, image);
  if (inPanel) propsBody.querySelector<HTMLElement>(`button.step[data-step="${by}"][data-image="${selArrow?.image ? 1 : 0}"]`)?.focus();
}
propsBody.addEventListener('change', ev => {
  const sl = ev.target as HTMLSelectElement;
  if (sl.id !== 'props-add' || !sl.value) return;
  asked[sl.dataset.kind as 'object' | 'arrow'].push(sl.value);
  renderProps(); (propsBody.querySelector<HTMLElement>('#props-add') ?? propsBody.querySelector<HTMLElement>(`[data-drop="${sl.value}"]`))?.focus();
});
$<HTMLElement>('#props-close').addEventListener('click', closeProps);
// One switch for the whole app: when it is on, the panel shows the properties of what is selected.
propsBtn.addEventListener('click', () => { if (propsOpen) closeProps(); else openProps(); });
// The panel is moved by its bar, and stays inside the window.
{
  const bar = $<HTMLElement>('#props-bar');
  let grip: Point | null = null;
  const put = (left: number, top: number): void => {
    const r = props.getBoundingClientRect();
    Object.assign(props.style, { left: Math.max(4, Math.min(window.innerWidth - r.width - 4, left)) + 'px', top: Math.max(4, Math.min(window.innerHeight - 44, top)) + 'px', right: 'auto', bottom: 'auto' });
  };
  bar.addEventListener('pointerdown', ev => {
    if (ev.button !== 0 || (ev.target as Element).closest('button')) return;
    const r = props.getBoundingClientRect();
    grip = { x: ev.clientX - r.left, y: ev.clientY - r.top }; bar.setPointerCapture(ev.pointerId); ev.preventDefault();
  });
  bar.addEventListener('pointermove', ev => { if (grip) put(ev.clientX - grip.x, ev.clientY - grip.y); });
  const drop = (): void => { grip = null; };
  bar.addEventListener('pointerup', drop); bar.addEventListener('pointercancel', drop);
  window.addEventListener('resize', () => { if (props.style.left) { const r = props.getBoundingClientRect(); put(r.left, r.top); } });
}
/** Keep the selected row inside the window. */
function reveal(en = -1): void { // the selected row; or the row en
  const frames = [...surface.querySelectorAll(en < 0 ? '.obj.sel .frame, .obj.partner .frame' : `.obj[data-en="${en}"] .frame`)].map(f => f.getBoundingClientRect());
  if (!frames.length) return;
  const top = Math.min(...frames.map(r => r.top)), bottom = Math.max(...frames.map(r => r.bottom));
  const limit = window.innerHeight - 12;
  if (bottom > limit) window.scrollBy({ top: Math.min(bottom - limit, top - 12), behavior: 'smooth' });
  else if (top < 12) window.scrollBy({ top: top - 12, behavior: 'smooth' });
}
// ---------------------------------------------------- the line of messages
// One fixed line, above the surface, for what the app says without being
// asked: what is wrong with the selected drawing or arrow, a search that was
// stopped, and, for a few seconds, what it answers to an action (say).
interface Said { text: Term; tone: 'alert' | 'info'; marks?: { en: number; part: 'A' | 'B'; at: number[] } }
let spoken: Term | null = null, sayTimer = 0;
function say(text: Term, ms = 4000): void {
  spoken = text; clearTimeout(sayTimer);
  sayTimer = window.setTimeout(() => { spoken = null; renderStatus(); }, ms);
  renderStatus();
}
function renderStatus(): void {
  const out: Said[] = [];
  if (spoken) out.push({ text: spoken, tone: 'alert' });
  const e = sel ? entries[sel.en] : undefined, t = e && objectTrouble(e);
  if (t && sel) out.push({ text: t.text, tone: 'alert', marks: { en: sel.en, part: 'B', at: t.marks } });
  const act = active();
  if (act) {
    const a = act.entry, w = arrowTrouble(a);
    if (w) out.push({ text: w.text, tone: 'alert', marks: { en: a.r, part: a.arrow.side === 'points' ? 'A' : 'B', at: w.marks } });
  }
  statusLine.innerHTML = out.map(o => `<span class="said ${o.tone}${o.marks?.at.length ? ' marks' : ''}"${o.marks?.at.length ? ` tabindex="0" data-en="${o.marks.en}" data-part="${o.marks.part}" data-marks="${o.marks.at.join(',')}"` : ''}>${thtml(o.text)}</span>`).join('');
}
// A message may point at elements: show them on the drawing.
function showSaid(target: Element): void {
  clearLights();
  const s = target.closest<HTMLElement>('span.marks');
  if (s) s.dataset.marks!.split(',').forEach(k => node(Number(s.dataset.en), s.dataset.part!, Number(k))?.classList.add('mark'));
}
statusLine.addEventListener('pointerover', ev => showSaid(ev.target as Element));
statusLine.addEventListener('focusin', ev => showSaid(ev.target as Element));
statusLine.addEventListener('pointerleave', clearLights);
statusLine.addEventListener('focusout', clearLights);

// ------------------------------------------------- the evaluation pairing
// Hovering an element lights up, on the other side, what it is paired with:
// for a point x, the parts true at x; for a part b, the points where b is true.
const node = (en: number, part: string, k: number): Element | null => surface.querySelector(`.el[data-en="${en}"][data-part="${part}"][data-e="${k}"]`);
function clearLights(): void { surface.querySelectorAll('.on, .focus, .same, .doomed, .mark, .ring, .strong').forEach(n => n.classList.remove('on', 'focus', 'same', 'doomed', 'mark', 'ring', 'strong')); }
/**
 * The arrow of the selected pair that is acted on (the stored one, or its
 * image): its side, its two drawings and the rows they are in, its table.
 */
function active(): { entry: Arrows.ArrowEntry; image: boolean; side: Side; src: number; dst: number; part: 'A' | 'B'; from: View; to: View; map: number[] } | null {
  const entry = selArrow && arrows.find(a => a.arrow.id === selArrow!.id);
  if (!entry || !selArrow) return null;
  const image = selArrow.image, side = image ? Arrows.other(entry.arrow.side) : entry.arrow.side, part = side === 'points' ? 'A' : 'B';
  const [src, dst] = image ? [entry.s, entry.r] : [entry.r, entry.s], from = viewOf(entries[src], part), to = viewOf(entries[dst], part), map = image ? entry.image : entry.map;
  return from && to && map ? { entry, image, side, src, dst, part, from, to, map } : null;
}
/**
 * A change of the arrow acted on. When that is the image, the pair is first
 * stored the other way round: the pair stays {f, f*}, and what was stored is
 * computed from now on.
 */
function changeArrow(op: (a: AuthoredArrow, n: number) => AuthoredArrow): void {
  const act = active(), base = act && Arrows.editable(act.entry, act.image);
  if (!act || !base) return;
  const next = op(base, act.from.S.n);
  selArrow = { id: next.id, image: false };
  commit({ ...doc, arrows: doc.arrows.map(a => (a.id === next.id ? next : a)) });
}
/** To the next (or the previous) of the arrows between the two drawings: of the stored arrow, or of its image. */
function step(by: number, image = selArrow?.image ?? false): void {
  if (selArrow) selArrow = { id: selArrow.id, image };
  const act = active();
  if (!act) return;
  const list = arrowsFound(act.from, act.to, act.side).list, n = list.length;
  if (!n) return;
  const at = list.findIndex(m => sameMap(m, act.map)), to = list[at < 0 ? (by > 0 ? 0 : n - 1) : (at + by + n) % n];
  arrowPick = -1;
  changeArrow(a => ({ ...a, map: [...to] }));
}
function editArrowName(): void {
  const act = active(), title = surface.querySelector<SVGTextElement>('.arrow.sel .aname');
  if (!act || !title) return;
  const id = act.entry.arrow.id;
  editInline(title.getBoundingClientRect(), plain(act.entry.arrow.name), 8, text => { if (text) commit({ ...doc, arrows: doc.arrows.map(a => (a.id === id ? { ...a, name: parse(text) } : a)) }); });
}
/** Is this drawing the source of an arrow of the selected pair? false: of the stored arrow; true: of its image; null: of neither. */
function sourceOf(en: number, part: 'A' | 'B'): boolean | null {
  const entry = selArrow && arrows.find(a => a.arrow.id === selArrow!.id);
  if (!entry) return null;
  const p = entry.arrow.side === 'points' ? 'A' : 'B', q = p === 'A' ? 'B' : 'A';
  return en === entry.r && part === p ? false : en === entry.s && part === q && entry.image ? true : null;
}
/**
 * With an arrow selected, a click on an element of one of the four drawings
 * of its pair: in the source of either arrow it picks the element whose
 * value is to be chosen (that arrow is then the one acted on); in the target
 * of the arrow acted on, with an element picked, it is the value. True if
 * the click was taken.
 */
function arrowClick(en: number, part: 'A' | 'B', i: number): boolean {
  const entry = selArrow && arrows.find(a => a.arrow.id === selArrow!.id);
  if (!entry || !selArrow) return false;
  const source = sourceOf(en, part);
  if (source !== null) {
    arrowPick = selArrow.image === source && arrowPick === i ? -1 : i;
    selArrow = { id: selArrow.id, image: source };
    render(); return true;
  }
  const act = active();
  if (act && en === act.dst && part === act.part) {
    if (arrowPick < 0) return true; // a target, but nothing to send there
    const x = arrowPick; arrowPick = -1;
    changeArrow((a, n) => Arrows.assign(a, n, x, i));
    return true;
  }
  return en === entry.r || en === entry.s; // another drawing of the pair: nothing to do there
}

/** What the pairing of a row gives for one element: the elements of the other drawing it is paired with. */
function shine(en: number, part: 'A' | 'B', i: number): void {
  const e = entries[en];
  if (!e.A) return;
  if (part === 'A') e.rel[i].forEach((t, b) => { if (t) node(en, 'B', b)?.classList.add('on'); });
  else e.rel.forEach((row, x) => { if (row[i]) node(en, 'A', x)?.classList.add('on'); });
}
/**
 * With an arrow selected, an element under the pointer is followed along the
 * arrow and along its image: an element of a source shows where it goes
 * (ringed) and what that is paired with, so that ⟨f x, y⟩ = ⟨x, f* y⟩ can be
 * read; an element of a target shows what goes to it.
 */
function follow(en: number, part: 'A' | 'B', i: number): void {
  const a = selArrow && arrows.find(x => x.arrow.id === selArrow!.id);
  if (!a) return;
  for (const image of [false, true]) {
    const map = image ? a.image : a.map;
    if (!map) continue;
    const side = image ? Arrows.other(a.arrow.side) : a.arrow.side, p = side === 'points' ? 'A' : 'B', [src, dst] = image ? [a.s, a.r] : [a.r, a.s];
    const strong = (x: number): void => surface.querySelector(`.fibres[data-image="${image ? 1 : 0}"] .fibre[data-x="${x}"]`)?.classList.add('strong');
    if (en === src && part === p && map[i] >= 0) { node(dst, p, map[i])?.classList.add('ring'); shine(dst, p, map[i]); strong(i); }
    if (en === dst && part === p) map.forEach((y, x) => { if (y === i) { node(src, p, x)?.classList.add('ring'); strong(x); } });
  }
}
function light(target: Element): void {
  clearLights();
  const del = target.closest<SVGGElement>('.del');
  if (del && selArrow) { surface.querySelectorAll(`.arrow[data-arrow="${selArrow.id}"]`).forEach(n => n.classList.add('doomed')); return; }
  if (del && sel) { // show what the cross would remove: the whole row with its arrows, or one element
    if (del.dataset.del === 'object') surface.querySelectorAll(`.obj[data-en="${sel.en}"], .arrow[data-r="${sel.en}"], .arrow[data-s="${sel.en}"]`).forEach(n => n.classList.add('doomed'));
    else surface.querySelector('.el.picked')?.classList.add('doomed');
    return;
  }
  const g = target.closest<SVGGElement>('.el');
  if (!g) return;
  const en = Number(g.dataset.en), part = g.dataset.part as 'A' | 'B', i = Number(g.dataset.e), e = entries[en];
  g.classList.add('focus');
  follow(en, part, i);
  if (!e.A) return;
  shine(en, part, i);
  if (part === 'A') {
    e.A.S.leq[i].forEach((t, j) => { if (t && j !== i && e.A!.S.leq[j][i]) node(en, 'A', j)?.classList.add('same'); });
  } else {
    // Elements with the same extension as this one: the unit does not tell them apart.
    for (let b = 0; b < e.B.S.n; b++) if (b !== i && e.rel.every(row => row[b] === row[i])) node(en, 'B', b)?.classList.add('same');
  }
}
surface.addEventListener('pointerover', ev => { if (ev.pointerType === 'mouse' && !drag) light(ev.target as Element); });
surface.addEventListener('pointerleave', () => { pointer = null; if (!drag) clearLights(); });
surface.addEventListener('focusin', ev => light(ev.target as Element));
surface.addEventListener('focusout', clearLights);
// An answer may point at elements: show them on the drawing.
function showMarks(target: Element): void {
  clearLights();
  const td = target.closest<HTMLElement>('td.marks');
  if (td) td.dataset.marks!.split(',').forEach(k => node(Number(td.dataset.en), td.dataset.part!, Number(k))?.classList.add('mark'));
}
propsBody.addEventListener('pointerover', ev => showMarks(ev.target as Element));
propsBody.addEventListener('focusin', ev => showMarks(ev.target as Element));
propsBody.addEventListener('click', ev => showMarks(ev.target as Element));
propsBody.addEventListener('pointerleave', clearLights);
propsBody.addEventListener('focusout', clearLights);

// ------------------------------------------------------ names and labels
/** A text field over the surface, for the name of an object or the label of an element. */
let closeInline: ((keep: boolean) => void) | null = null;
function editInline(at: DOMRect, value: string, maxLength: number, done: (s: string) => void): void {
  closeInline?.(true);
  const host = inline.parentElement!.getBoundingClientRect(), width = Math.max(64, at.width + 36);
  Object.assign(inline.style, { left: at.left - host.left - 8 + 'px', top: at.top - host.top + at.height / 2 - 17 + 'px', width: width + 'px' });
  inline.value = value; inline.maxLength = maxLength; inline.hidden = false;
  inline.focus(); inline.select();
  closeInline = keep => { closeInline = null; inline.hidden = true; if (keep && inline.value.trim() !== value) done(inline.value.trim()); };
}
inline.addEventListener('keydown', ev => {
  ev.stopPropagation();
  if (ev.key === 'Enter') closeInline?.(true); else if (ev.key === 'Escape') closeInline?.(false);
});
inline.addEventListener('blur', () => closeInline?.(true));

/** Set the labels of a drawing: of the authored object, or of its image. */
function setLabels(s: Selection, labels: string[]): void {
  const o = doc.objects[s.en];
  commit(replaceObject(doc, s.en, s.part === authoredPart(entries[s.en]) ? { ...o, labels } : { ...o, image: { ...imageTouch(o), labels } }));
}
function editLabel(i: number): void {
  const view = selectedView(), s = sel, g = s && node(s.en, s.part, i);
  if (!view || !s || !g) return;
  editInline(g.querySelector('.node')!.getBoundingClientRect(), view.labels[i], 4, text => setLabels(s, view.labels.map((l, k) => (k === i ? text : l))));
}
function editName(): void {
  const s = sel, title = surface.querySelector<SVGTextElement>('.obj.sel .name');
  if (!s || !title) return;
  editInline(title.getBoundingClientRect(), plain(doc.objects[s.en].name), 24, text => { if (text) commit(replaceObject(doc, s.en, { ...doc.objects[s.en], name: parse(text) })); });
}

// ------------------------------------------------- new, copy, paste, remove
const NAMES: Record<Side, string> = { points: 'PQRSTUVW', parts: 'LMKHGFED' };
function freshName(side: Side): string {
  const used = new Set(doc.objects.map(o => plain(o.name)));
  for (let round = 0; ; round++) for (const c of NAMES[side]) { const n = c + "'".repeat(round); if (!used.has(n)) return n; }
}
/** Snap an object to the grid and keep it inside its half: its place is where it is then drawn. */
function settle(o: AuthoredObject): AuthoredObject {
  const p = place(derive({ ...o, at: { x: snap(o.at.x), y: snap(o.at.y) } })), b = o.side === 'points' ? p.A! : p.B;
  return { ...o, at: { x: b.x0 + b.w / 2, y: b.y0 + b.h / 2 } };
}
/** The default place of a new object: under everything, in the middle of its half. */
const below = (side: Side): Point => ({ x: centre(side), y: entries.length ? floor(entries) + 250 : 190 }); // room between two rows for an arrow, its name and what it says
function addObject(data: ObjectData, side: Side, at: Point): void {
  const obj = settle({ ...data, labels: [...data.labels], pairs: data.pairs.map(p => [...p] as F.Pair), pos: data.pos.map(p => ({ ...p })), id: 'o' + nextId++, side, at });
  sel = { en: doc.objects.length, part: side === 'points' ? 'A' : 'B' }; picked = -1;
  commit({ ...doc, objects: [...doc.objects, obj] });
  reveal();
}
const newObject = (at: Point): void => { const side = sideAt(at.x); addObject({ name: parse(freshName(side)), labels: [], pairs: [], pos: [] }, side, at); };
function copySelected(): void {
  const view = selectedView();
  if (!view) return;
  clipboard = { data: Edit.copyOf(view), side: view.side, from: entries[sel!.en].obj.id + sel!.part };
  const f = surface.querySelector('.obj.sel .frame');
  f?.classList.remove('flash'); void (f as SVGElement | null)?.getBoundingClientRect(); f?.classList.add('flash');
}
function paste(at: Point): void {
  if (!clipboard) return;
  // The empty side of a row whose drawing has no image belongs to that row: pasting there replaces the row.
  const row = entries.findIndex(e => { const b = place(e).B; return !e.A && Math.abs(at.x - (W - b.x0 - b.w / 2)) <= b.w / 2 + 30 && at.y >= b.y0 - 62 && at.y <= b.y0 + b.h + 30; });
  if (row >= 0) { pasteOver({ en: row, part: 'A' }); return; }
  if (!Edit.fits(clipboard.data, sideAt(at.x))) { say('Too large for this side.'); return; }
  addObject(clipboard.data, sideAt(at.x), at);
}
function removeSelected(): void {
  if (selArrow) { const id = selArrow.id; selArrow = null; commit({ ...doc, arrows: doc.arrows.filter(a => a.id !== id) }); return; }
  if (!sel) return;
  if (picked >= 0) { const k = picked; picked = -1; change(sel, o => Edit.removeElement(o, k), '', k); return; }
  const k = sel.en; sel = null;
  commit({ ...doc, objects: doc.objects.filter((_, i) => i !== k) });
}

/**
 * A change of structure of the drawing s. Either drawing of a row can be
 * changed: when it is the image, the roles of the row are exchanged first —
 * the image, as drawn, becomes the authored object, under a new name, and
 * what was the source is recomputed as its image.
 */
function change(s: Selection, op: (o: AuthoredObject) => AuthoredObject | null, refusal = '', gone = -1): void {
  const e = entries[s.en], own = s.part === authoredPart(e);
  const base = own ? doc.objects[s.en] : { ...Edit.adopt(e, parse(freshName(viewOf(e, s.part)!.side))), at: { x: W - e.obj.at.x, y: e.obj.at.y } };
  if (!own && !Edit.fits(base, base.side)) { say('Too large to edit on this side.'); render(); return; }
  const next = op(base);
  if (!next) { if (refusal) say(refusal); render(); return; }
  if (!Edit.fits(next, next.side)) { say('That would be too large.'); render(); return; }
  const placed = own ? next : settle(next), view = viewOf(e, s.part)!;
  // The arrows of the row follow: gone is the element removed, if one was.
  const keep = [...Array(view.S.n).keys()].map(i => (i === gone ? null : i > gone && gone >= 0 ? i - 1 : i));
  const row = Arrows.carryRow(doc.arrows, e, placed, view.side, keep);
  commit({ ...replaceObject(doc, s.en, row.obj), arrows: row.arrows });
}
/** Paste over a drawing: it is replaced, where it is, after asking. */
function pasteOver(s: Selection): void {
  const clip = clipboard, e = entries[s.en];
  if (!clip || !e) return;
  // On the empty side of a row, what is replaced is the drawing on the other side.
  const view = viewOf(e, s.part), side: Side = s.part === 'A' ? 'points' : 'parts', gone = view ?? e.B;
  if (!Edit.fits(clip.data, side)) { say('Too large for this side.'); return; }
  $<HTMLElement>('#ask-text').innerHTML = thtml(['Replace ', m(gone.name), ' with a copy of ', m(clip.data.name), '?']);
  $<HTMLElement>('#ask-yes').textContent = 'Replace'; $<HTMLElement>('#ask-yes').classList.remove('plain'); $<HTMLElement>('#ask-other').hidden = true;
  ask.hidden = false;
  $<HTMLElement>('#ask-yes').focus();
  ask.onclick = ev => {
    const id = (ev.target as Element).id;
    if (id !== 'ask-yes' && id !== 'ask-no' && ev.target !== ask) return;
    ask.hidden = true;
    if (id !== 'ask-yes') return;
    const p = place(e), b = p[s.part] ?? p.B, d = clip.data, x = b.x0 + b.w / 2;
    sel = s; picked = -1;
    commit(replaceObject(doc, s.en, settle({ ...d, labels: [...d.labels], pairs: d.pairs.map(q => [...q] as F.Pair), pos: d.pos.map(q => ({ ...q })), id: 'o' + nextId++, side, at: { x: view ? x : W - x, y: b.y0 + b.h / 2 } })));
  };
}

// ---------------------------------------------------------------- arrows
// An arrow is made from the selected drawing (its "→", or the menu): then
// the drawing it goes to is chosen, on the same side, by a click, or by
// dragging from the "→" to it. It starts as the first arrow there is.
/**
 * The unit of the object of a row, shown: a new row below, whose authored drawing follows the image of the object and
 * whose image is its bidual, and the unit as an arrow into it (doc/units.ts). If it is there already, it is selected.
 */
function showUnit(en: number): void {
  const r = doc.objects[en], there = doc.arrows.find(a => a.unit && a.from === r.id);
  if (there) { selArrow = { id: there.id, image: false }; sel = null; picked = -1; render(); reveal(doc.objects.findIndex(o => o.id === there.to)); return; }
  const image = r.side === 'points' ? entries[en].B : entries[en].A;
  if (!image) return;
  const made = Units.follower(r, 'o' + nextId++, below(image.side));
  if (!made || !Edit.fits(made, made.side)) { say('The image is too large to be drawn again.'); return; }
  const e = settle(made), id = 'a' + nextArrow++;
  selArrow = { id, image: false }; sel = null; picked = -1;
  commit({ ...doc, objects: [...doc.objects, e], arrows: [...doc.arrows, { id, name: Units.unitName(r.side, r.name), side: r.side, from: r.id, to: e.id, map: [], unit: true }] });
  reveal(doc.objects.length - 1);
}
function freshArrowName(): string {
  const used = new Set(doc.arrows.map(a => plain(a.name)));
  for (let round = 0; ; round++) for (const c of 'fghkpqrs') { const n = c + "'".repeat(round); if (!used.has(n)) return n; }
}
let nextArrow = 1;
function startArrow(from: Selection): void { making = from; picked = -1; render(); }
/** The arrow being made ends at the drawing under t, if that can be its target; otherwise it is given up. */
function finishArrow(t: Element | null): void {
  const from = making, target = t?.closest<SVGGElement>('.obj.target');
  making = null;
  if (!from || !target) { render(); return; }
  const side: Side = from.part === 'A' ? 'points' : 'parts', er = entries[from.en], es = entries[Number(target.dataset.en)];
  const made = Arrows.newArrow('a' + nextArrow++, parse(freshArrowName()), side, er, es);
  if (!made) { render(); return; }
  const kind = side === 'points' ? 'monotone map' : 'homomorphism', ends: Term = ['from ', m(viewOf(er, from.part)!.name), ' to ', m(viewOf(es, from.part)!.name)];
  if (!made.found && !made.stopped) { say(['There is no ', kind, ' ', ends, '.'], 6000); render(); return; }
  // A search that was cut short is never passed off as complete.
  if (made.stopped) say(['The search for a ', kind, ' ', ends, ' was stopped before it found one: there may be some.'], 8000);
  selArrow = { id: made.arrow.id, image: false }; sel = null;
  commit({ ...doc, arrows: [...doc.arrows, made.arrow] });
}
/** While an arrow is being made, a line follows the pointer from where it starts. */
function stretch(ev: { clientX: number; clientY: number }): void {
  const f = surface.querySelector<SVGRectElement>('.obj.origin .frame');
  if (!f) return;
  const n = (k: string): number => Number(f.getAttribute(k));
  band({ x: n('x') + n('width') / 2, y: n('y') + n('height') / 2 }, ev);
}
/** The line that follows the pointer, from a place on the surface. */
function band(from: Point, ev: { clientX: number; clientY: number }): void {
  const line = surface.querySelector('#band'), p = toSurface(ev);
  if (!line) return;
  for (const [k, v] of [['x1', from.x], ['y1', from.y], ['x2', p.x], ['y2', p.y]] as const) line.setAttribute(k, String(v));
  line.setAttribute('visibility', 'visible');
}

// The menu of the right button (or of a long press): on an object, Copy,
// Properties and Remove; on the ground, New and Paste, there.
let menuAt: Point = { x: 0, y: 0 };
function openMenu(ev: { clientX: number; clientY: number }, items: [string, string, boolean][]): void { // an item '-' is a heading
  const host = menu.parentElement!.getBoundingClientRect();
  menu.innerHTML = items.map(([act, text, enabled]) => act === '-' ? `<div class="head">${text}</div>` : `<button type="button" data-act="${act}"${enabled ? '' : ' disabled'}>${text}</button>`).join('');
  Object.assign(menu.style, { left: Math.min(ev.clientX - host.left, host.width - 170) + 'px', top: ev.clientY - host.top + 'px' });
  menu.hidden = false;
  menu.querySelector<HTMLElement>('button:not([disabled])')?.focus();
}
surface.addEventListener('contextmenu', ev => {
  ev.preventDefault();
  const obj = (ev.target as Element).closest<SVGGElement>('.obj'), arrow = (ev.target as Element).closest<SVGGElement>('.arrow');
  menuAt = toSurface(ev);
  if (making) { finishArrow(null); return; }
  if (arrow) {
    selArrow = { id: arrow.dataset.arrow!, image: arrow.dataset.image === '1' }; sel = null; render();
    openMenu(ev, [['remove', 'Remove', true]]);
  } else if (obj) {
    sel = { en: Number(obj.dataset.en), part: obj.dataset.part as 'A' | 'B' }; picked = -1; render();
    const ok = clipboard !== null && Edit.fits(clipboard.data, sideAt(menuAt.x));
    openMenu(ev, [['copy', 'Copy', true], ['replace', clipboard && !ok ? 'Paste here: too large' : 'Paste here', ok], ['arrow', 'Arrow from here', true], ...(sel.part === authoredPart(entries[sel.en]) && entries[sel.en].A ? [['unit', 'Show the unit', true] as [string, string, boolean]] : []), ['props', 'Properties', true], ['remove', 'Remove', true]]);
  } else {
    const ok = clipboard !== null && Edit.fits(clipboard.data, sideAt(menuAt.x));
    openMenu(ev, [['new', 'New', true], ['paste', clipboard && !ok ? 'Paste: too large here' : 'Paste', ok]]);
  }
});
menu.addEventListener('click', ev => {
  const act = (ev.target as Element).closest<HTMLElement>('button')?.dataset.act;
  menu.hidden = true;
  if (act === 'file-about') { openAbout(); return; }
  if (act === 'file-new') replaceDiagram(emptyDoc(), true); else if (act === 'file-open') fileInput.click(); else if (act === 'file-save') void saveFile();
  else if (act === 'copy') copySelected(); else if (act === 'remove') removeSelected(); else if (act === 'new') newObject(menuAt); else if (act === 'paste') paste(menuAt);
  else if (act?.startsWith('letters-') && sel) { const view = selectedView()!; setLabels(sel, Edit.autoLabels({ ...view, labels: view.labels.map(() => '') }, act.slice(8) as Edit.Scheme)); } // the letters chosen replace the labels there are
  else if (act === 'unit' && sel) showUnit(sel.en);
  else if (act === 'replace' && sel) pasteOver(sel); else if (act === 'props') openProps(); else if (act === 'arrow' && sel) startArrow(sel);
});
document.addEventListener('pointerdown', ev => { if (!menu.hidden && !menu.contains(ev.target as Node)) menu.hidden = true; });

// ------------------------------------------------------------- editing
// The selected authored object is edited in place: a click on its ground adds
// an element; two elements clicked one after the other are linked (the lower
// one becomes smaller; level points become equivalent) or unlinked; an
// element can be dragged; a cross removes the picked element, or the row.
// Any object can be dragged by its frame: its image follows, mirrored.
const clamp = (t: number): number => Math.max(0, Math.min(1, t));
function toSurface(ev: { clientX: number; clientY: number }): Point {
  const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(surface.getScreenCTM()!.inverse());
  return { x: p.x, y: p.y };
}
function toView(en: number, part: 'A' | 'B', ev: { clientX: number; clientY: number }): { u: number; v: number } {
  const b = place(entries[en])[part]!, p = toSurface(ev);
  return { u: clamp((p.x - b.x0) / b.w), v: clamp((b.y0 + b.h - p.y) / b.h) };
}

type Drag = { kind: 'element'; i: number } | { kind: 'object'; en: number; mirrored: boolean; from: Point; at: Point }
  | { kind: 'assign'; en: number; part: 'A' | 'B'; i: number; image: boolean }; // an element of the source of an arrow, dragged to its value
let drag: (Drag & { x: number; y: number; moved: boolean }) | null = null;
let suppressClick = false;
let press: Point | null = null; // where the "→" was pressed, while the button is down
surface.addEventListener('pointerdown', ev => {
  const t = ev.target as Element;
  if (ev.button !== 0) return;
  // Pressing the "→" starts an arrow: it can be dragged to its target, or the target clicked afterwards.
  if (t.closest('.arrowtool') && sel) { press = { x: ev.clientX, y: ev.clientY }; startArrow(sel); return; }
  if (making || t.closest('.del, .tool, .examples, .add, .arrow')) return;
  const g = t.closest<SVGGElement>('.obj.editable .el'), obj = t.closest<SVGGElement>('.obj');
  const base = { x: ev.clientX, y: ev.clientY, moved: false };
  // With an arrow selected, an element of a source can be dragged to the element it should go to.
  const end = selArrow ? t.closest<SVGGElement>('.obj.end .el') : null;
  if (end) {
    const en = Number(end.dataset.en), part = end.dataset.part as 'A' | 'B', image = sourceOf(en, part);
    if (image !== null) { drag = { kind: 'assign', en, part, i: Number(end.dataset.e), image, ...base }; return; }
  }
  if (g) drag = { kind: 'element', i: Number(g.dataset.e), ...base };
  else if (obj) {
    const en = Number(obj.dataset.en), e = entries[en];
    drag = { kind: 'object', en, mirrored: obj.dataset.part !== authoredPart(e), from: toSurface(ev), at: doc.objects[en].at, ...base };
  }
});
window.addEventListener('pointermove', ev => {
  const r = surface.getBoundingClientRect();
  // Only the free ground counts as a place to paste at.
  const onGround = ev.target instanceof Element && surface.contains(ev.target) && !ev.target.closest('.obj, .add');
  pointer = onGround && ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom ? toSurface(ev) : null;
  const under = ev.target instanceof Element && surface.contains(ev.target) ? ev.target.closest<SVGGElement>('.obj') : null;
  over = under ? { en: Number(under.dataset.en), part: under.dataset.part as 'A' | 'B' } : null;
  if (making) stretch(ev);
  if (!drag) return;
  if (!drag.moved && Math.hypot(ev.clientX - drag.x, ev.clientY - drag.y) < 5) return;
  if (drag.kind === 'assign') {
    if (!drag.moved && selArrow) { drag.moved = true; selArrow = { id: selArrow.id, image: drag.image }; arrowPick = drag.i; render(); }
    const c = node(drag.en, drag.part, drag.i)?.querySelector('.node');
    if (c) band({ x: Number(c.getAttribute('cx')), y: Number(c.getAttribute('cy')) }, ev);
    return;
  }
  drag.moved = true;
  if (drag.kind === 'element' && sel) {
    const o = doc.objects[sel.en], view = selectedView()!, at = toView(sel.en, sel.part, ev), i = drag.i;
    const pos = view.pos.map((p, k) => (k === i ? at : p));
    preview = replaceObject(doc, sel.en, view.authored ? { ...o, pos } : { ...o, image: { ...imageTouch(o), pos } });
  } else if (drag.kind === 'object') {
    const p = toSurface(ev), dx = (p.x - drag.from.x) * (drag.mirrored ? -1 : 1);
    preview = replaceObject(doc, drag.en, { ...doc.objects[drag.en], at: { x: drag.at.x + dx, y: drag.at.y + p.y - drag.from.y } });
  }
  render();
});
window.addEventListener('pointerup', ev => {
  if (press) {
    const far = Math.hypot(ev.clientX - press.x, ev.clientY - press.y) > 8;
    press = null; suppressClick = true; setTimeout(() => { suppressClick = false; }, 0);
    if (far) finishArrow(document.elementFromPoint(ev.clientX, ev.clientY)); // dragged: it ends here, or nowhere
    return;
  }
  if (!drag) return;
  const d = drag; drag = null;
  if (!d.moved) return;
  suppressClick = true; setTimeout(() => { suppressClick = false; }, 0);
  const shown = preview; preview = null;
  if (d.kind === 'assign') { // dropped on an element of the target: that is the value; anywhere else: nothing
    const to = document.elementFromPoint(ev.clientX, ev.clientY)?.closest<SVGGElement>('.el'), act = active();
    arrowPick = -1;
    if (to && act && Number(to.dataset.en) === act.dst && to.dataset.part === act.part) changeArrow((a, n) => Arrows.assign(a, n, d.i, Number(to.dataset.e)));
    else render();
    return;
  }
  if (d.kind === 'element' && sel) {
    // Moving an element is a retouch, also of an image: the roles of the row do not change.
    const o = doc.objects[sel.en], view = selectedView()!, pos = Edit.movePos(view.S, view.pos, d.i, toView(sel.en, sel.part, ev));
    if (pos) commit(replaceObject(doc, sel.en, view.authored ? { ...o, pos } : { ...o, image: { ...imageTouch(o), pos } })); else render(); // a move against the order springs back
  } else if (d.kind === 'object' && shown) {
    const o = settle(shown.objects[d.en]);
    if (o.at.x !== d.at.x || o.at.y !== d.at.y) commit(replaceObject(doc, d.en, o)); else render();
  }
});

surface.addEventListener('click', ev => {
  if (suppressClick) return;
  const t = ev.target as Element, del = t.closest<SVGGElement>('.del');
  if (making) { finishArrow(t); return; }
  if (del) { if (del.dataset.del === 'object') picked = -1; removeSelected(); return; }
  if (t.closest('.arrowtool') && sel) { startArrow(sel); return; }
  const arrow = t.closest<SVGGElement>('.arrow');
  if (arrow) {
    if (t.closest('.aname') && arrow.classList.contains('sel')) { editArrowName(); return; }
    selArrow = { id: arrow.dataset.arrow!, image: arrow.dataset.image === '1' }; sel = null; picked = -1; arrowPick = -1; render(); return;
  }
  // With an arrow selected, the elements of its drawings are where its values are chosen.
  { const g = t.closest<SVGGElement>('.el'); if (selArrow && g && arrowClick(Number(g.dataset.en), g.dataset.part as 'A' | 'B', Number(g.dataset.e))) return; }
  if (t.closest('.lbl') && sel) { const view = selectedView()!; setLabels(sel, view.labels.every(Boolean) ? view.labels.map(() => '') : Edit.autoLabels(view, Edit.schemeOf(view.labels) ?? offerFor(entries, view))); return; }
  if (t.closest('.lblmenu') && sel) { openMenu(ev, Edit.SCHEMES.map(s => ['letters-' + s, `<span class="tm">${thtml(parse(SCHEME_LETTERS[s]))}</span>`, true])); return; }
  if (t.closest('.copy')) { copySelected(); return; }
  const add = t.closest<SVGGElement>('.add');
  if (add) { newObject(below(add.dataset.side as Side)); return; }
  const obj = t.closest<SVGGElement>('.obj');
  if (!obj) { if (sel || selArrow) { sel = null; selArrow = null; picked = -1; render(); } return; }
  const en = Number(obj.dataset.en), part = obj.dataset.part as 'A' | 'B', g = t.closest<SVGGElement>('.el');
  if (t.closest('.examples')) { sel = { en, part }; picked = -1; render(); openExamples(en); return; }
  const relight = (): void => { if (g) { const n = node(en, part, Number(g.dataset.e)); if (n) light(n); } };
  if (!sel || sel.en !== en || sel.part !== part) { sel = { en, part }; picked = -1; render(); relight(); reveal(); return; }
  if (t.closest('.name')) { editName(); return; }
  // A double click on an element edits its label. (ev.detail, not a dblclick listener: the first click redraws the surface.)
  if (g && ev.detail >= 2) { picked = -1; render(); editLabel(Number(g.dataset.e)); return; }
  if (!g) { // the ground of the object: a new element, or dropping the pick
    if (picked >= 0) { picked = -1; render(); return; }
    const at = toView(en, part, ev);
    change(sel, o => Edit.addElement(o, at), 'No room for more elements here.');
    return;
  }
  const i = Number(g.dataset.e);
  if (picked < 0) { picked = i; render(); relight(); return; }
  if (picked === i) { picked = -1; render(); relight(); return; }
  const from = picked;
  picked = -1;
  change(sel, o => Edit.link(o, from, i));
});
surface.addEventListener('keydown', ev => {
  const t = ev.target as Element;
  if (ev.key !== 'Enter' && ev.key !== ' ') return;
  if (ev.key === 'Enter' && t.closest('.obj.sel .el')) { ev.preventDefault(); editLabel(Number((t.closest('.el') as SVGGElement).dataset.e)); return; }
  if (t.closest('.add, .del, .tool, .examples, .el, .arrow')) { ev.preventDefault(); t.dispatchEvent(new MouseEvent('click', { bubbles: true })); }
});
document.addEventListener('keydown', ev => {
  if (!about.hidden) { if (ev.key === 'Escape') about.hidden = true; return; }
  if (!library.hidden) { if (ev.key === 'Escape') library.hidden = true; return; }
  if (!ask.hidden) { if (ev.key === 'Escape') ask.hidden = true; return; }
  if (!menu.hidden && ev.key === 'Escape') { menu.hidden = true; return; }
  if (ev.key === 'Escape' && props.contains(document.activeElement)) { closeProps(); return; }
  // In the panel, undo, copy and the steps along the arrows work as elsewhere; but nothing is removed from there,
  // and a menu keeps its own keys.
  const inPanel = props.contains(ev.target as Node);
  if (inPanel && ((ev.target as Element).tagName === 'SELECT' || ev.key === 'Delete' || ev.key === 'Backspace')) return;
  const mod = ev.metaKey || ev.ctrlKey, key = ev.key.toLowerCase();
  if (mod && key === 'z') { ev.preventDefault(); if (ev.shiftKey) redo(); else undo(); }
  else if (mod && key === 's') { ev.preventDefault(); void saveFile(); }
  else if (mod && key === 'o') { ev.preventDefault(); fileInput.click(); }
  else if (mod && key === 'c') { if (sel) { ev.preventDefault(); copySelected(); } }
  else if (mod && key === 'v') {
    if (!clipboard) return;
    ev.preventDefault();
    // On a drawing: replace it (after asking), unless it is the one just copied, which is duplicated.
    if (over && entries[over.en] && entries[over.en].obj.id + over.part !== clipboard.from) pasteOver(over);
    else paste(pointer ?? below(clipboard.side));
  }
  else if (ev.key === 'Delete' || ev.key === 'Backspace') { if (sel || selArrow) { ev.preventDefault(); removeSelected(); } }
  else if (ev.key === 'Escape') { if (making) making = null; else if (arrowPick >= 0) arrowPick = -1; else if (picked >= 0) picked = -1; else { sel = null; selArrow = null; } render(); }
  else if ((ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') && selArrow && !mod) { ev.preventDefault(); stepAndStay(ev.key === 'ArrowLeft' ? -1 : 1, selArrow.image, inPanel); }
});
undoBtn.addEventListener('click', undo);
redoBtn.addEventListener('click', redo);

// -------------------------------------------------------------- examples
// An empty object can be filled with an example (later: from a file).
let examplesFor = -1;
// The catalogue of the small drawings shows one size at a time: the one last looked at, on each side.
const sizeShown: Record<Side, number> = { points: 3, parts: 4 };
function openExamples(en: number, focus = ''): void {
  const side = doc.objects[en].side, items = ITEMS.filter(it => it.side === side), sizes = [...new Set(items.map(it => it.size))].sort((x, y) => x - y);
  if (!sizes.includes(sizeShown[side])) sizeShown[side] = sizes[0];
  examplesFor = en;
  $<HTMLElement>('#library-title').textContent = SMALL[side];
  const what = side === 'points' ? 'points' : 'elements';
  $<HTMLElement>('#library-body').innerHTML =
    `<div class="sizes" role="group" aria-label="Number of ${what}">` + sizes.map(n => `<button type="button" data-size="${n}" data-keys="${items.filter(it => it.size === n).map(it => it.key).join(' ')}" aria-pressed="${n === sizeShown[side]}"${n === LARGER ? '' : ` aria-label="${n} ${n === 1 ? what.slice(0, -1) : what}"`}>${n === LARGER ? 'Larger' : n}</button>`).join('') + '</div>' +
    '<div class="grid">' + items.filter(it => it.size === sizeShown[side]).map(it =>
      `<button type="button" class="item" data-key="${it.key}" aria-label="${it.title}">${miniature(F.poset(it.pos.length, it.pairs), it.pos.map(([u, v]) => ({ u, v })))}</button>`).join('') + '</div>';
  library.hidden = false;
  (library.querySelector<HTMLElement>(focus || '.item'))?.focus();
}
library.addEventListener('click', ev => {
  const t = ev.target as Element, item = t.closest<HTMLButtonElement>('.item'), o = doc.objects[examplesFor];
  const size = t.closest<HTMLElement>('.sizes [data-size]');
  if (size && examplesFor >= 0) { const side = doc.objects[examplesFor].side; sizeShown[side] = Number(size.dataset.size); openExamples(examplesFor, `.sizes [data-size="${size.dataset.size}"]`); return; }
  if (item && o) {
    const it = ITEMS.find(x => x.side === o.side && x.key === item.dataset.key)!;
    library.hidden = true;
    const filled = settle({ ...o, labels: it.pos.map(() => ''), pairs: it.pairs.map(p => [...p] as F.Pair), pos: it.pos.map(([u, v]) => ({ u, v })) });
    commit({ ...replaceObject(doc, examplesFor, filled), arrows: Arrows.carry(doc.arrows, o.id, derive(o), derive(filled), o.side, []) });
  } else if (t.id === 'library-close' || t === library) library.hidden = true;
});

// The diagram of the last visit; at the first one, an example.
{
  let kept: string | null = null;
  try { kept = localStorage.getItem(KEPT); } catch { /* no memory here: it is said at the first change */ }
  const r = fromFile(kept ?? EXAMPLES[0].file);
  if ('doc' in r) { doc = following(null, r.doc); clearOf(doc); }
  let was = '0';
  try { was = localStorage.getItem(UNSAVED) ?? '0'; } catch { /* as above */ }
  if (was !== '1') inFile.add(doc);
}
render();
