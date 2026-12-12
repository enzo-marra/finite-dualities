// The walks through the interface, as tests. Each script of this folder walks the app in a real browser and says
// what it sees, line by line; what it must say is kept in expected/<name>.txt. A walk fails if it says anything
// else, or if the page raised an error.
//
//   PLAYWRIGHT=<path of the playwright module> CHROME=<path of Chrome> node tools/ui-check/run.cjs [name ...]
//   UPDATE=1 ... run.cjs [name ...]   writes what the walks say now as what they must say: read the difference first.
//
// Build first (npm run build): the walks open dist/index.html.
const { spawnSync } = require('child_process'); const fs = require('fs'); const path = require('path');
const here = __dirname, expected = path.join(here, 'expected');
if (!process.env.PLAYWRIGHT || !process.env.CHROME) { console.error('Set PLAYWRIGHT and CHROME (see the README of this folder).'); process.exit(2); }
const all = fs.readdirSync(here).filter(f => f.endsWith('.cjs') && f !== 'run.cjs').map(f => f.slice(0, -4)).sort();
const names = process.argv.slice(2).length ? process.argv.slice(2) : all;
let failed = 0;
for (const name of names) {
  const r = spawnSync(process.execPath, [path.join(here, name + '.cjs')], { encoding: 'utf8', timeout: 240000, env: { ...process.env, SHOTS: '' } });
  const said = r.stdout ?? '', file = path.join(expected, name + '.txt');
  if (process.env.UPDATE) { fs.writeFileSync(file, said); console.log(`written  ${name}`); continue; }
  const want = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
  const a = said.split('\n'), b = (want ?? '').split('\n'), bad = [];
  if (r.status !== 0 || r.error) bad.push(`the walk did not finish (${r.error?.message ?? 'status ' + r.status}): ${(r.stderr ?? '').split('\n').filter(l => /Error|error:/.test(l)).slice(0, 3).join(' | ')}`);
  if (want === null) bad.push('nothing is kept of what it must say (run with UPDATE=1)');
  else for (let i = 0; i < Math.max(a.length, b.length); i++) if (a[i] !== b[i]) bad.push(`line ${i + 1}\n    must say: ${b[i] ?? '(nothing)'}\n    says:     ${a[i] ?? '(nothing)'}`);
  if (!/^errors \[\]$/m.test(said)) bad.push('the page raised errors, or the walk did not reach its end');
  if (bad.length) { failed++; console.log(`FAIL     ${name}\n  ${bad.slice(0, 6).join('\n  ')}${bad.length > 6 ? `\n  … and ${bad.length - 6} more` : ''}`); } else console.log(`ok       ${name} (${a.length - 1} lines)`);
}
console.log(failed ? `${failed} of ${names.length} walks failed` : `${names.length} walks, all as expected`);
process.exit(failed ? 1 : 0);
