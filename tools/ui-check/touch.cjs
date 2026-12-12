// Fingers: a tap selects, an element and the selected drawing are dragged, the ground moves the page. (A tablet, emulated.)
const { chromium } = require(process.env.PLAYWRIGHT); const fs = require('fs'); const path = require('path');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME });
  const ctx = await b.newContext({ viewport: { width: 820, height: 1100 }, hasTouch: true, isMobile: true }); const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(f => { if (!localStorage.getItem('finite-dualities:diagram')) localStorage.setItem('finite-dualities:diagram', f); }, fs.readFileSync(path.resolve(__dirname, '../../tests/files/format-1.json'), 'utf8'));
  await p.goto('file://' + path.resolve(__dirname, '../../dist/index.html')); await p.waitForTimeout(300);
  const cdp = await ctx.newCDPSession(p);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const drag = async (x0, y0, x1, y1) => { await touch('touchStart', x0, y0); for (let k = 1; k <= 8; k++) { await touch('touchMove', x0 + (x1 - x0) * k / 8, y0 + (y1 - y0) * k / 8); await p.waitForTimeout(20); } await touch('touchEnd'); await p.waitForTimeout(250); };
  const xs = () => p.locator('.obj.sel .el').evaluateAll(n => n.map(x => Math.round(x.getBoundingClientRect().x)));
  const f = await p.locator('.obj[data-en="0"][data-part="A"] .frame').boundingBox();
  await p.touchscreen.tap(f.x + 8, f.y + f.height - 8); await p.waitForTimeout(300);
  console.log('1 a tap selects: selected', await p.locator('.obj.sel').count(), 'tools', await p.locator('.tool').count());
  const before = await xs(), el = await p.locator('.obj.sel .el').nth(1).boundingBox();
  await drag(el.x + el.width / 2, el.y + el.height / 2, el.x + el.width / 2 + 40, el.y + el.height / 2);
  const after = await xs(); console.log('2 an element dragged: moved', after[1] > before[1] + 10, 'the others stay', after[0] === before[0] && after[2] === before[2], 'page not moved', await p.evaluate(() => scrollY) === 0);
  const f1 = await p.locator('.obj.sel .frame').boundingBox(); await drag(f1.x + 8, f1.y + f1.height - 8, f1.x + 8, f1.y + f1.height + 60);
  const f2 = await p.locator('.obj.sel .frame').boundingBox(); console.log('3 the selected drawing dragged: moved', f2.y > f1.y + 5, 'page not moved', await p.evaluate(() => scrollY) === 0);
  await drag(40, 900, 40, 500); console.log('4 the ground dragged: the page moves', await p.evaluate(() => scrollY) > 50);
  await p.touchscreen.tap(el.x + el.width / 2 + 24, el.y + el.height / 2); await p.waitForTimeout(100);
  console.log('errors', errs); await b.close();
})();
