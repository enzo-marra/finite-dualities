// Build dist/index.html: one self-contained page (fonts as data URIs, modules
// inlined). No dependencies: types are stripped by Node itself (>= 22.13).
//   node tools/build.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { resolve, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..'), src = resolve(root, 'src');
// Modules in dependency order.
const order = ['core/finite.ts', 'ui/term.ts', 'ui/layout.ts', 'doc/model.ts', 'doc/edit.ts', 'doc/arrows.ts', 'doc/units.ts', 'doc/file.ts', 'library/items.ts', 'library/examples.ts', 'ui/register.ts', 'ui/surface.ts', 'app.ts'];
const id = (from, spec) => JSON.stringify(relative(src, resolve(src, dirname(from), spec)));
const mods = order.map(path => {
  let code = stripTypeScriptTypes(readFileSync(resolve(src, path), 'utf8'));
  const names = [];
  code = code.replace(/^import \* as (\w+) from '([^']+)';?[ \t]*$/gm, (_, x, spec) => `const ${x} = __m[${id(path, spec)}];`);
  code = code.replace(/^import \{([^}]*)\} from '([^']+)';?[ \t]*$/gm, (_, xs, spec) => (xs.trim() ? `const {${xs.replace(/(\w+) as (\w+)/g, '$1: $2')}} = __m[${id(path, spec)}];` : ''));
  if (/^import /m.test(code)) throw new Error(`unhandled import in ${path}`);
  code = code.replace(/^export (function\*?|const|class) (\w+)/gm, (_, kw, n) => { names.push(n); return `${kw} ${n}`; });
  if (/^export /m.test(code)) throw new Error(`unhandled export in ${path}`);
  return `__m[${JSON.stringify(path)}] = (() => {\n${code}\nreturn { ${names.join(', ')} };\n})();`;
});
const face = (family, file, style = 'normal', weight = 400) =>
  `@font-face { font-family: "${family}"; font-style: ${style}; font-weight: ${weight}; src: url(data:font/woff;base64,${readFileSync(resolve(root, 'fonts', file)).toString('base64')}) format("woff"); }`;
const fonts = [face('TeX Gyre Bonum', 'bonum-regular.woff'), face('TeX Gyre Bonum', 'bonum-italic.woff', 'italic'),
  face('Bonum Math', 'bonum-math.woff'), face('Bonum Math', 'bonum-math.woff', 'italic'),
  face('Fira Sans', 'fira-sans-regular.woff'), face('Fira Sans', 'fira-sans-semibold.woff', 'normal', 600)].join('\n');
const html = readFileSync(resolve(src, 'index.html'), 'utf8')
  .replace('/*FONTS*/', () => fonts)
  .replace('/*CSS*/', () => readFileSync(resolve(src, 'app.css'), 'utf8'))
  .replace('<!--SCRIPT-->', () => `<script>\n{\nconst __m = {};\n${mods.join('\n')}\n}\n</script>`)
  .replaceAll('__APP_VERSION__', () => JSON.parse(readFileSync(resolve(src, '../package.json'), 'utf8')).version) // the version is said in one place: package.json;
mkdirSync(resolve(root, 'dist'), { recursive: true });
writeFileSync(resolve(root, 'dist/index.html'), html);
console.log(`dist/index.html: ${(html.length / 1024).toFixed(0)} KB`);
