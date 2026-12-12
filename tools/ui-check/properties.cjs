// A walk through the interface in a headless Chrome, with no network. See tools/ui-check/README.md.
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
(async () => { const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1180, height: 1500 } }); await p.addInitScript(() => { if (!localStorage.getItem('finite-dualities:diagram')) localStorage.setItem('finite-dualities:diagram', '{"format":"finite-dualities","version":1,"app":"test","objects":[],"arrows":[]}'); }); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  const shot = process.env.SHOTS ? n => p.screenshot({ path: `${process.env.SHOTS}/properties-${n}.png` }) : async () => {};
  await p.goto('file://' + require('node:path').resolve(__dirname, '../../dist/index.html')); await p.waitForTimeout(200);
  const body = async () => (await p.textContent('#props-body')).replace(/​/g, '').replace(/\s+/g, ' ');
  // the pentagon, on the side of the parts
  await p.locator('.add[data-side=parts]').click(); await p.waitForTimeout(400);
  await p.locator('.examples').click(); await p.locator('.sizes [data-keys~="n5"]').click(); await p.locator('.item[data-key="n5"]').click(); await p.waitForTimeout(200);
  console.log('1 closed at first:', !(await p.locator('#props').isVisible()));
  await p.click('#props-toggle'); await p.waitForTimeout(100);
  console.log('2 open, basic questions asked:', await p.locator('#props').isVisible(), '|', await body());
  await shot(1);
  // a witness: the answer points at elements of the drawing
  await p.locator('#props td.marks').first().hover(); await p.waitForTimeout(80);
  console.log('3 witness marked on', await p.locator('.el.mark').count(), 'elements');
  // drop a question by its cross; ask it again from "Add a question…"
  console.log('4 at first: nothing to add', await p.locator('#props-add').count());
  await p.locator('#props [data-drop="discrete"]').click(); await p.waitForTimeout(80);
  console.log('  dropped:', await p.locator('#props [data-drop]').count(), 'asked |', await body(), '| to add:', (await p.locator('#props-add option').allTextContents()).slice(1));
  await p.selectOption('#props-add', 'discrete'); await p.waitForTimeout(80);
  console.log('  asked again:', await p.locator('#props [data-drop]').count(), 'asked, the last one', await p.locator('#props tbody tr').last().textContent());
  // the answers follow the drawing: remove an element of the pentagon
  await p.locator('.obj.sel .el[data-e="1"] .node').click(); await p.waitForTimeout(100); await p.locator('.del[data-del=element]').click(); await p.waitForTimeout(150);
  console.log('5 after removing an element:', await body());
  await p.keyboard.press('Control+z'); await p.waitForTimeout(80);
  // move the panel by its bar; it stays where it is put
  const bar = await p.locator('#props-bar').boundingBox();
  await p.mouse.move(bar.x + 60, bar.y + 12); await p.mouse.down(); await p.mouse.move(bar.x - 40, bar.y - 100, { steps: 5 }); await p.mouse.up();
  const moved = await p.locator('#props-bar').boundingBox();
  console.log('6 moved by', Math.round(moved.x - bar.x), Math.round(moved.y - bar.y));
  await shot(2);
  // the panel follows the selection, and goes when nothing is selected
  await p.locator('.add[data-side=points]').click(); await p.waitForTimeout(500);
  console.log('7 follows the selection:', await body());
  await p.keyboard.press('Escape'); await p.waitForTimeout(80);
  console.log('  nothing selected: visible', await p.locator('#props').isVisible());
  // closed, it stays closed; the menu of the right button opens it
  await p.locator('.obj[data-en="0"][data-part="B"] .frame').click({ position: { x: 20, y: 70 } }); await p.waitForTimeout(300);
  await p.click('#props-close'); await p.waitForTimeout(80);
  await p.locator('.obj[data-en="0"][data-part="A"] .frame').click({ position: { x: 20, y: 70 } }); await p.waitForTimeout(300);
  console.log('8 closed stays closed:', !(await p.locator('#props').isVisible()));
  await p.locator('.obj[data-en="0"][data-part="A"] .frame').click({ button: 'right', position: { x: 20, y: 70 } }); await p.waitForTimeout(80);
  await p.locator('#menu button[data-act="props"]').click(); await p.waitForTimeout(80);
  console.log('  from the menu:', await p.locator('#props').isVisible());
  // a drawing that is not a lattice says why, in the line of messages and in the panel
  await p.locator('.add[data-side=parts]').click(); await p.waitForTimeout(500);
  const f = await p.locator('.obj.sel .frame').boundingBox();
  await p.mouse.click(f.x + 80, f.y + 200); await p.waitForTimeout(350); await p.mouse.click(f.x + 160, f.y + 200); await p.waitForTimeout(350);
  console.log('9 not a lattice:', (await p.textContent('#status')).replace(/​/g, ''), '|', await body());
  await shot(3);
  console.log('errors', errs); await b.close(); process.exit(errs.length ? 1 : 0); })();
