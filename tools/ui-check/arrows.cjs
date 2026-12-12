// A walk through the interface in a headless Chrome, with no network. See tools/ui-check/README.md.
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
(async () => { const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1180, height: 1700 } }); await p.addInitScript(() => { if (!localStorage.getItem('finite-dualities:diagram')) localStorage.setItem('finite-dualities:diagram', '{"format":"finite-dualities","version":1,"app":"test","objects":[],"arrows":[]}'); }); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  const shot = process.env.SHOTS ? n => p.screenshot({ path: `${process.env.SHOTS}/arrows-${n}.png` }) : async () => {};
  await p.goto('file://' + require('node:path').resolve(__dirname, '../../dist/index.html')); await p.waitForTimeout(200);
  const clean = t => t.replace(/​/g, '');
  const names = async () => (await p.locator('.arrow .aname').allTextContents()).map(clean);
  const frame = (en, part) => p.locator(`.obj[data-en="${en}"][data-part="${part}"] .frame`);
  const select = async (en, part) => { await frame(en, part).click({ position: { x: 20, y: 70 } }); await p.waitForTimeout(250); };
  const fill = async (side, key) => { await p.locator(`.add[data-side=${side}]`).click(); await p.waitForTimeout(450); await p.locator('.examples').click(); await p.locator(`.sizes [data-keys~="${key}"]`).click(); await p.locator(`.item[data-key="${key}"]`).click(); await p.waitForTimeout(200); };
  const arrow = async (from, to, part) => { await select(from, part); await p.locator('.arrowtool').click(); await p.waitForTimeout(80); await frame(to, part).click({ position: { x: 20, y: 70 } }); await p.waitForTimeout(150); };
  const note = async () => clean(await p.textContent('#status'));
  await fill('points', 'v'); await fill('points', 'c2'); // P = V, Q = a chain of two points
  // 1. an arrow P -> Q, by "→" and a click on the target: it comes with its image, and is selected
  await select(0, 'A'); await p.locator('.arrowtool').click(); await p.waitForTimeout(80);
  console.log('1 making: targets', await p.locator('.obj.target').count(), 'origin', await p.locator('.obj.origin').count());
  await p.mouse.move(300, 500); await p.waitForTimeout(50); console.log('  band', await p.locator('#band').getAttribute('visibility'));
  await frame(1, 'A').click({ position: { x: 20, y: 70 } }); await p.waitForTimeout(150);
  console.log('  arrows', await names(), 'selected', await p.locator('.arrow.sel').count(), 'connectors', await p.locator('.fibres').count(), await p.locator('.fibre').count(), 'says', JSON.stringify(await note()));
  await shot(1);
  // 2. under the pointer: an element of the source, where it goes, and what the pairing gives in both rows
  await p.locator('.obj[data-en="0"][data-part="A"] .el[data-e="1"]').hover(); await p.waitForTimeout(80);
  console.log('2 on a point of P: ringed', await p.locator('.el.ring').count(), 'on in Pre[P,2]', await p.locator('.obj[data-en="0"][data-part="B"] .el.on').count(), 'on in Pre[Q,2]', await p.locator('.obj[data-en="1"][data-part="B"] .el.on').count(), 'strong', await p.locator('.fibre.strong').count());
  await shot(2);
  await p.locator('.obj[data-en="1"][data-part="B"] .el[data-e="1"]').hover(); await p.waitForTimeout(80);
  console.log('  on a part of Q: ringed', await p.locator('.el.ring').count(), 'its extension', await p.locator('.obj[data-en="1"][data-part="A"] .el.on').count(), 'pulled back on P', await p.locator('.obj[data-en="0"][data-part="A"] .el.on').count());
  await p.locator('.obj[data-en="1"][data-part="A"] .el[data-e="0"]').hover(); await p.waitForTimeout(80);
  console.log('  on a point of Q: its fibre, ringed', await p.locator('.obj[data-en="0"][data-part="A"] .el.ring').count());
  // 3. the image can be selected; Escape drops the selection
  await p.locator('.arrow[data-image="1"] .grab').click({ force: true }); await p.waitForTimeout(100);
  console.log('3 image selected:', (await p.locator('.arrow.sel .aname').allTextContents()).map(clean), 'drawings selected', await p.locator('.obj.sel').count());
  await p.keyboard.press('Escape'); await p.waitForTimeout(80); console.log('  after Escape: selected', await p.locator('.arrow.sel').count());
  // 4. by dragging from the "→": Q -> P; two arrows between the same rows are side by side
  await select(1, 'A'); const tool = await p.locator('.arrowtool').boundingBox(), target = await frame(0, 'A').boundingBox();
  await p.mouse.move(tool.x + 12, tool.y + 12); await p.mouse.down(); await p.mouse.move(target.x + 40, target.y + 120, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(150);
  console.log('4 dragged:', await names(), 'making still', await p.locator('.obj.target').count());
  await shot(3);
  // given up: Escape, or a click that is not on a target
  await select(0, 'A'); await p.locator('.arrowtool').click(); await p.keyboard.press('Escape'); await p.waitForTimeout(80);
  console.log('  given up: targets', await p.locator('.obj.target').count(), 'arrows', (await names()).length);
  // 5. the pentagon; from P to Alg[L,2]: the image is the transpose, from L to Pre[P,2]
  await fill('parts', 'n5'); await arrow(0, 2, 'A');
  console.log('5 P -> Alg[L,2]:', await names(), 'images', await p.locator('.arrow[data-image="1"]').count());
  await shot(4);
  // 6. no arrow at all: from a lattice of one element to the pentagon
  await p.locator('.add[data-side=parts]').click(); await p.waitForTimeout(450); const f = await p.locator('.obj.sel .frame').boundingBox();
  await p.mouse.click(f.x + 60, f.y + 110); await p.waitForTimeout(350);
  await p.locator('.arrowtool').click(); await p.waitForTimeout(80); await frame(2, 'B').click({ position: { x: 20, y: 70 } }); await p.waitForTimeout(150);
  console.log('6 no homomorphism:', await note(), '| arrows', (await names()).length);
  // 7. removal and undo; a row goes with its arrows
  await p.locator('.arrow[data-image="0"] .grab').first().click({ force: true }); await p.waitForTimeout(100); await p.keyboard.press('Delete'); await p.waitForTimeout(100);
  console.log('7 removed one:', await names()); await p.keyboard.press('Control+z'); await p.waitForTimeout(100); console.log('  undo:', await names());
  // 8. a change of structure: a point added to P; the arrows out of P are not defined there, and say so
  await select(0, 'A'); await frame(0, 'A').click({ position: { x: 150, y: 200 } }); await p.waitForTimeout(300);
  console.log('8 a point added to P: arrows', await names(), 'not arrows', await p.locator('.arrow.bad').count());
  await p.locator('.arrow.bad .grab').first().click({ force: true }); await p.waitForTimeout(100);
  console.log('  it says:', await note(), 'marked', await p.locator('.el.bad').count());
  await shot(5);
  await p.keyboard.press('Control+z'); await p.waitForTimeout(100);
  await select(0, 'A'); await p.locator('.del[data-del=object]').hover(); await p.waitForTimeout(60); console.log('  the row would go with', await p.locator('.arrow.doomed').count(), 'arrows drawn');
  await p.locator('.del[data-del=object]').click(); await p.waitForTimeout(150); console.log('  P removed: arrows', await names());
  console.log('errors', errs); await b.close(); process.exit(errs.length ? 1 : 0); })();
