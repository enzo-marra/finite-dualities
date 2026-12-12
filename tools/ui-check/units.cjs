// The unit of an object, shown on request: the row that follows, the arrow, what the panel says; editing; letting go.
const { chromium } = require(process.env.PLAYWRIGHT); const path = require('path');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME });
  const p = await b.newPage({ viewport: { width: 1180, height: 1250 } }); await p.addInitScript(() => { if (!localStorage.getItem('finite-dualities:diagram')) localStorage.setItem('finite-dualities:diagram', '{"format":"finite-dualities","version":1,"app":"test","objects":[],"arrows":[]}'); });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const shot = async n => { if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/units-${n}.png`, fullPage: true }); };
  await p.goto('file://' + path.resolve(__dirname, '../../dist/index.html'));
  const fill = async (side, key) => { await p.locator(`.add[data-side=${side}]`).click(); await p.waitForTimeout(450); await p.locator('.examples').click(); await p.waitForTimeout(150); await p.locator(`.sizes [data-keys~="${key}"]`).click(); await p.locator(`.item[data-key="${key}"]`).click(); await p.waitForTimeout(250); };
  const names = async () => [await p.locator('.obj .title').allTextContents(), await p.locator('.arrow .aname, .arrow text').allTextContents()];
  const frame = (en, part) => p.locator(`.obj[data-en="${en}"][data-part="${part}"] .frame`);
  await fill('parts', 'n5'); await p.locator('.tool.lbl').click(); await p.waitForTimeout(100);
  await frame(0, 'B').click({ button: 'right', position: { x: 20, y: 70 } }); await p.waitForTimeout(150);
  console.log('1 the menu of an authored drawing', await p.locator('#menu button').allTextContents());
  await p.locator('#menu button', { hasText: 'Show the unit' }).click(); await p.waitForTimeout(400);
  console.log('2 the unit of the pentagon', JSON.stringify(await names())); await shot(1);
  await p.locator('#props-toggle').click(); await p.waitForTimeout(200);
  console.log('3 the panel', (await p.locator('#props-body').innerText()).replace(/\s+/g, ' ').slice(0, 400)); await shot(2);
  console.log('4 messages', await p.locator('#status').textContent());
  // the same request again selects it; from the panel of the object
  await frame(0, 'B').click({ position: { x: 20, y: 70 } }); await p.waitForTimeout(150);
  console.log('5 the panel of the object', (await p.locator('#props-body').innerText()).replace(/\s+/g, ' ').slice(0, 300));
  await p.locator('[data-show-unit]').click(); await p.waitForTimeout(300); console.log('6 asked again: rows', await p.locator('.obj.authored').count(), 'arrows', await p.locator('.arrow').count());
  // the image of a drawing has no such request
  await frame(0, 'A').click({ button: 'right', position: { x: 20, y: 70 } }); await p.waitForTimeout(150); console.log('7 the menu of an image', await p.locator('#menu button').allTextContents()); await p.keyboard.press('Escape');
  // editing the pentagon: remove an element; the unit follows
  await frame(0, 'B').click({ position: { x: 20, y: 70 } }); await p.waitForTimeout(100);
  await p.locator('.obj[data-en="0"][data-part="B"] .el').nth(1).click(); await p.waitForTimeout(100); await p.keyboard.press('Delete'); await p.waitForTimeout(400);
  console.log('8 an element removed', JSON.stringify(await names()), '|', await p.locator('#status').textContent()); await shot(3);
  await p.keyboard.press('Control+z'); await p.waitForTimeout(300);
  // a step along the arrows lets the unit go
  await p.locator('.arrow').first().click({ force: true }); await p.waitForTimeout(200); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(300);
  console.log('9 after a step', JSON.stringify((await names())[1])); await p.keyboard.press('Control+z'); await p.waitForTimeout(300);
  // removing the pentagon removes what follows
  await frame(0, 'B').click({ position: { x: 20, y: 70 } }); await p.waitForTimeout(100); await p.keyboard.press('Escape'); await frame(0, 'B').click({ position: { x: 20, y: 70 } }); await p.keyboard.press('Delete'); await p.waitForTimeout(300);
  console.log('10 the pentagon removed: rows', await p.locator('.obj.authored').count(), 'arrows', await p.locator('.arrow').count()); await p.keyboard.press('Control+z'); await p.waitForTimeout(300);
  // a preorder with two equivalent points
  await fill('points', 'vk'); await frame(await p.locator('.obj.authored').count() - 1, 'A').click({ button: 'right', position: { x: 20, y: 70 } }); await p.waitForTimeout(150);
  await p.locator('#menu button', { hasText: 'Show the unit' }).click(); await p.waitForTimeout(400);
  console.log('11 a preorder', JSON.stringify(await names())); await shot(4);
  console.log('errors', errs); await b.close();
})();
