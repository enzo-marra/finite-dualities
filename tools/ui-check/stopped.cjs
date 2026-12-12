// A search that is stopped says so: two lattices of 64 elements, an arrow between them, what the panel says.
const { chromium } = require(process.env.PLAYWRIGHT); const path = require('path');
(async () => {
  const n = 64, order = [], pos = [];
  for (let a = 0; a < n; a++) { for (let i = 0; i < 6; i++) if (!((a >> i) & 1)) order.push([a, a | (1 << i)]); pos.push([Math.min(1, Math.max(0, 0.5 + ((a * 37) % 64 - 32) / 70)), [...a.toString(2)].filter(c => c === '1').length / 6]); }
  const o = (id, name, y) => ({ kind: 'drawing', id, side: 'parts', at: [880, y], name, labels: new Array(n).fill(''), order, positions: pos });
  const file = JSON.stringify({ format: 'finite-dualities', version: 1, app: 'test', objects: [o('o1', 'L', 250), o('o2', 'M', 700)], arrows: [] });
  const b = await chromium.launch({ executablePath: process.env.CHROME }); const p = await b.newPage({ viewport: { width: 1180, height: 1100 } }); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  await p.addInitScript(f => { if (!localStorage.getItem('finite-dualities:diagram')) localStorage.setItem('finite-dualities:diagram', f); }, file);
  await p.goto('file://' + path.resolve(__dirname, '../../dist/index.html')); await p.waitForTimeout(300);
  const frame = en => p.locator(`.obj[data-en="${en}"][data-part="B"] .frame`);
  console.log('1 two lattices of 64 elements: rows', await p.locator('.obj.authored').count());
  await frame(0).click({ position: { x: 14, y: 80 } }); await p.waitForTimeout(150); await p.locator('.tool.arrowtool').click(); await p.waitForTimeout(100); await frame(1).click({ position: { x: 14, y: 80 } }); await p.waitForTimeout(2500);
  console.log('2 an arrow between them: arrows', await p.locator('.arrow').count());
  await p.locator('#props-toggle').click(); await p.waitForTimeout(2500);
  const said = (await p.locator('#props-body').innerText()).replace(/\s+/g, ' ');
  console.log('3 the panel says that the search was stopped:', (said.match(/The search was stopped: there may be more\./g) ?? []).length, 'times;', said.match(/Homomorphism \d+ of the first \d+ found/)?.[0] ?? '(no count)');
  console.log('errors', errs); await b.close();
})();
