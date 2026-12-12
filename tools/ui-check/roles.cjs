// A walk through the interface in a headless Chrome, with no network. See tools/ui-check/README.md.
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
(async () => { const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] });
  const p = await b.newPage({ viewport: { width: 1180, height: 1000 } }); await p.addInitScript(() => { if (!localStorage.getItem('finite-dualities:diagram')) localStorage.setItem('finite-dualities:diagram', '{"format":"finite-dualities","version":1,"app":"test","objects":[],"arrows":[]}'); }); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('file://' + require('node:path').resolve(__dirname, '../../dist/index.html')); await p.waitForTimeout(200);
  const titles = async () => (await p.locator('.title').allTextContents()).map(t => t.replace(/​/g, ''));
  const kinds = async () => p.locator('.obj').evaluateAll(xs => xs.map(x => x.dataset.part + ':' + (x.classList.contains('authored') ? 'authored' : 'computed')));
  await p.locator('.add[data-side=parts]').click(); await p.waitForTimeout(400);
  await p.locator('.examples').click(); await p.locator('.sizes [data-keys~="n5"]').click(); await p.locator('.item[data-key="n5"]').click(); await p.waitForTimeout(200);
  console.log('1', await titles(), await kinds());
  // select the image and move one of its points: a retouch, no exchange
  const img = p.locator('.obj[data-part="A"]');
  await img.locator('.frame').click({ position: { x: 20, y: 70 } }); await p.waitForTimeout(100);
  let n0 = await img.locator('.el[data-e="0"] .node').boundingBox();
  await p.mouse.move(n0.x + 6, n0.y + 6); await p.mouse.down(); await p.mouse.move(n0.x - 30, n0.y - 40, { steps: 4 }); await p.mouse.up(); await p.waitForTimeout(100);
  let n1 = await img.locator('.el[data-e="0"] .node').boundingBox();
  console.log('2 moved image point:', Math.round(n1.x - n0.x), Math.round(n1.y - n0.y), await kinds());
  // add a point to the image: the roles are exchanged
  await img.locator('.frame').click({ position: { x: 120, y: 230 } }); await p.waitForTimeout(150);
  console.log('3 after adding a point:', await titles(), await kinds(), 'lattice now', await p.locator('.obj[data-part="B"] .el').count(), '|', (await p.textContent('#status')).replace(/​/g, ''));
  await p.keyboard.press('Control+z'); await p.waitForTimeout(80); console.log('4 undo:', await titles(), await p.locator('.obj[data-part="B"] .el').count());
  // edit the image of a poset on the lattice side: remove the top of Pre[P,2] of a chain
  await p.locator('.add[data-side=points]').click(); await p.waitForTimeout(500);
  await p.locator('.examples').click(); await p.locator('.sizes [data-keys~="c2"]').click(); await p.locator('.item[data-key="c2"]').click(); await p.waitForTimeout(200);
  const lat = p.locator('.obj[data-en="1"][data-part="B"]');
  await lat.locator('.frame').click({ position: { x: 20, y: 70 } }); await p.waitForTimeout(300);
  await lat.locator('.el[data-e="2"] .node').click(); await p.waitForTimeout(100); await p.locator('.del[data-del=element]').click(); await p.waitForTimeout(150);
  console.log('5 lattice edited:', (await titles()).slice(2), (await kinds()).slice(2), 'points now', await p.locator('.obj[data-en="1"][data-part="A"] .el').count());
  // paste over: copy the pentagon, paste on the chain row (left side)
  await p.locator('.obj[data-en="0"][data-part="B"] .frame').click({ position: { x: 20, y: 70 } }); await p.waitForTimeout(300); await p.keyboard.press('Control+c');
  const target = await p.locator('.obj[data-en="1"][data-part="A"] .frame').boundingBox();
  await p.mouse.move(target.x + 30, target.y + 80); await p.keyboard.press('Control+v'); await p.waitForTimeout(100);
  console.log('6 ask:', await p.locator('#ask').isVisible(), (await p.textContent('#ask-text')).replace(/​/g, ''));
  await p.click('#ask-yes'); await p.waitForTimeout(150);
  console.log('  replaced:', (await titles()).slice(2), (await kinds()).slice(2), 'image size', await p.locator('.obj[data-en="1"][data-part="B"] .el').count());
  // paste over the drawing just copied from: duplicate, no question
  const src = await p.locator('.obj[data-en="0"][data-part="B"] .frame').boundingBox();
  await p.mouse.move(src.x + 30, src.y + 80); await p.keyboard.press('Control+v'); await p.waitForTimeout(150);
  console.log('7 duplicate: ask', await p.locator('#ask').isVisible(), 'rows', await p.locator('.obj.authored').count());
  console.log('errors', errs); await b.close(); process.exit(errs.length ? 1 : 0); })();
