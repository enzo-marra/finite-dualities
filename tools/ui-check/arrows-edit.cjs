// A walk through the interface in a headless Chrome, with no network. See tools/ui-check/README.md.
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
(async () => { const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1180, height: 1500 } }); await p.addInitScript(() => { if (!localStorage.getItem('finite-dualities:diagram')) localStorage.setItem('finite-dualities:diagram', '{"format":"finite-dualities","version":1,"app":"test","objects":[],"arrows":[]}'); }); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  const shot = process.env.SHOTS ? n => p.screenshot({ path: `${process.env.SHOTS}/arrows-edit-${n}.png` }) : async () => {};
  await p.goto('file://' + require('node:path').resolve(__dirname, '../../dist/index.html')); await p.waitForTimeout(200);
  const clean = t => t.replace(/​/g, '');
  const frame = (en, part) => p.locator(`.obj[data-en="${en}"][data-part="${part}"] .frame`);
  const el = (en, part, i) => p.locator(`.obj[data-en="${en}"][data-part="${part}"] .el[data-e="${i}"] .node`);
  const fill = async (side, key) => { await p.locator(`.add[data-side=${side}]`).click(); await p.waitForTimeout(450); await p.locator('.examples').click(); await p.locator(`.sizes [data-keys~="${key}"]`).click(); await p.locator(`.item[data-key="${key}"]`).click(); await p.waitForTimeout(200); };
  // where each element of a source goes, read from the connectors drawn
  const table = async image => p.locator(`.fibres[data-image="${image}"] .fibre`).evaluateAll(xs => xs.map(x => x.dataset.x + '>' + x.dataset.y).join(' '));
  const state = async () => ({ arrows: (await p.locator('.arrow').evaluateAll(xs => xs.map(x => x.querySelector('.aname').textContent + (x.classList.contains('bad') ? '(bad)' : '') + (x.classList.contains('sel') ? '(sel)' : '')))).map(clean), count: (await p.locator('#props td.tally').allTextContents()).map(clean).join(' || '), says: clean(await p.textContent('#status')) });
  await fill('points', 'v'); await fill('points', 'c2'); // P = V (0 below 1 and 2), Q = a chain (0 below 1)
  await p.click('#props-toggle'); // the panel says where the arrow is among the arrows there are, and steps through them
  await frame(0, 'A').click({ position: { x: 20, y: 70 } }); await p.waitForTimeout(250); await p.locator('.arrowtool').click(); await frame(1, 'A').click({ position: { x: 20, y: 70 } }); await p.waitForTimeout(150);
  console.log('1 new arrow:', JSON.stringify(await state()), '| f:', await table(0), '| f*:', await table(1));
  // 2. two clicks: an element of the source, then its value
  await el(0, 'A', 1).click(); await p.waitForTimeout(80); console.log('2 picked:', await p.locator('.el.picked').count(), 'its connector', await p.locator('.fibre.chosen').count());
  await el(1, 'A', 1).click(); await p.waitForTimeout(120);
  console.log('  f(1) = 1:', JSON.stringify(await state()), '| f:', await table(0), '| f*:', await table(1));
  await shot(1);
  // 3. a value that breaks monotonicity: the arrow says so, and has no image
  await el(0, 'A', 0).click(); await el(1, 'A', 1).click(); await p.waitForTimeout(120);
  console.log('3 f(0) = 1:', JSON.stringify(await state()), 'marked', await p.locator('.el.bad').count(), 'images', await p.locator('.arrow[data-image="1"]').count());
  await shot(2);
  // 4. browsing: the next arrow there is; the keys; all of them are arrows
  await p.locator('#props .step[data-image="0"][data-step="1"]').click(); await p.waitForTimeout(120); console.log('4 next:', JSON.stringify(await state()), '| f:', await table(0));
  const seen = new Set(); for (let k = 0; k < 12; k++) { await p.keyboard.press('ArrowRight'); await p.waitForTimeout(40); seen.add(await table(0)); if ((await state()).arrows.some(a => a.includes('bad'))) console.log('  NOT AN ARROW while browsing'); }
  console.log('  by the keys: different arrows seen', seen.size, '| now', (await state()).count);
  await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(60); console.log('  back:', (await state()).count);
  // 5. the image can be changed too: the pair keeps its names, and f follows
  await el(1, 'B', 1).click(); await p.waitForTimeout(80); console.log('5 picked in Pre[Q,2]:', JSON.stringify((await state()).arrows));
  await el(0, 'B', 4).click(); await p.waitForTimeout(120);
  console.log('  after the change:', JSON.stringify(await state()), '| stored now:', await p.locator('.arrow[data-image="0"] .aname').evaluateAll(xs => xs.map(x => x.textContent.replace(/​/g, ''))));
  await p.locator('#props .step[data-image="0"][data-step="1"]').click(); await p.waitForTimeout(120);
  console.log('  next among the homomorphisms:', JSON.stringify(await state()), '| f* :', await table(0), '| f:', await table(1));
  await shot(3);
  // 5b. dragging an element of the source to its value, in one gesture; dropped elsewhere, nothing changes
  await p.locator('.arrow[data-image="1"] .grab').click({ force: true }); await p.waitForTimeout(80);
  { const from = await el(0, 'A', 2).boundingBox(), to = await el(1, 'A', 1).boundingBox(), before = await table(1);
    await p.mouse.move(from.x + 6, from.y + 6); await p.mouse.down(); await p.mouse.move(from.x + 30, from.y + 60, { steps: 3 });
    console.log('5b dragging: band', await p.locator('#band').getAttribute('visibility'), 'picked', await p.locator('.el.picked').count());
    await p.mouse.move(to.x + 6, to.y + 6, { steps: 4 }); await p.mouse.up(); await p.waitForTimeout(120);
    console.log('  dropped on the top of Q:', before, '->', await table(0), JSON.stringify((await state()).arrows));
    const now = await table(0);
    await p.mouse.move(from.x + 6, from.y + 6); await p.mouse.down(); await p.mouse.move(from.x + 200, from.y + 10, { steps: 4 }); await p.mouse.up(); await p.waitForTimeout(120);
    console.log('  dropped nowhere: unchanged', now === await table(0), 'picked', await p.locator('.el.picked').count()); }
  // 5c. the questions about the arrow, with a witness; stepping the image from the panel
  console.log('5c questions:', (await p.locator('#props tbody tr').allTextContents()).slice(1).map(clean));
  await p.locator('#props td.marks').first().hover(); await p.waitForTimeout(80); console.log('  witness marked on', await p.locator('.el.mark').count(), 'elements');
  await p.locator('#props .step[data-image="1"][data-step="1"]').click(); await p.waitForTimeout(120);
  console.log('  the image stepped from the panel:', JSON.stringify((await state()).arrows), '|', (await state()).count);
  await shot(4);
  // 6. undo goes back through all of it; Escape drops the pick, then the selection
  for (let k = 0; k < 40; k++) await p.keyboard.press('Control+z'); await p.waitForTimeout(100); console.log('6 all undone: rows', await p.locator('.obj.authored').count(), 'arrows', await p.locator('.arrow').count());
  for (let k = 0; k < 40; k++) await p.keyboard.press('Control+Shift+z'); await p.waitForTimeout(100); console.log('  redone: arrows', await p.locator('.arrow').count());
  await p.locator('.arrow[data-image="0"] .grab').click({ force: true }); await p.waitForTimeout(80); await el(1, 'B', 0).click(); await p.waitForTimeout(80);
  await p.keyboard.press('Escape'); await p.waitForTimeout(60); console.log('  Escape: picked', await p.locator('.el.picked').count(), 'selected', await p.locator('.arrow.sel').count());
  await p.keyboard.press('Escape'); await p.waitForTimeout(60); console.log('  Escape: selected', await p.locator('.arrow.sel').count());
  // 7. the name of an arrow
  await p.locator('.arrow[data-image="0"] .grab').click({ force: true }); await p.waitForTimeout(80); await p.locator('.arrow.sel .aname').click(); await p.waitForTimeout(80);
  await p.keyboard.type('u'); await p.keyboard.press('Enter'); await p.waitForTimeout(100); console.log('7 renamed:', JSON.stringify((await state()).arrows));
  console.log('errors', errs); await b.close(); process.exit(errs.length ? 1 : 0); })();
