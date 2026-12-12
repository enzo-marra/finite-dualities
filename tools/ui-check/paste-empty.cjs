// A walk through the interface in a headless Chrome, with no network. See tools/ui-check/README.md.
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
(async () => { const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1180, height: 1000 } }); await p.addInitScript(() => { if (!localStorage.getItem('finite-dualities:diagram')) localStorage.setItem('finite-dualities:diagram', '{"format":"finite-dualities","version":1,"app":"test","objects":[],"arrows":[]}'); }); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto('file://' + require('node:path').resolve(__dirname, '../../dist/index.html')); await p.waitForTimeout(200);
  await p.locator('.add[data-side=points]').click(); await p.waitForTimeout(400); await p.locator('.examples').click(); await p.locator('.sizes [data-keys~="v"]').click(); await p.locator('.item[data-key="v"]').click(); await p.waitForTimeout(200);
  await p.keyboard.press('Control+c');
  await p.locator('.add[data-side=parts]').click(); await p.waitForTimeout(500); // an empty drawing on the right: no image
  const f = await p.locator('.obj.sel .frame').boundingBox(), half = await p.locator('.half[data-side=points]').boundingBox(), right = await p.locator('.half[data-side=parts]').boundingBox();
  const mx = half.x + (right.x + right.width - (f.x + f.width / 2)); // the mirrored place
  await p.mouse.move(mx, f.y + f.height / 2); await p.keyboard.press('Control+v'); await p.waitForTimeout(150);
  console.log('ask:', await p.locator('#ask').isVisible(), (await p.textContent('#ask-text')).replace(/​/g, ''));
  await p.click('#ask-yes'); await p.waitForTimeout(150);
  console.log('rows', await p.locator('.obj.authored').count(), (await p.locator('.title').allTextContents()).map(t => t.replace(/​/g, '')), 'undo ->'); await p.click('#undo');
  console.log('rows', await p.locator('.obj.authored').count(), (await p.locator('.title').allTextContents()).map(t => t.replace(/​/g, '')), errs); console.log('errors', errs); await b.close(); })();
