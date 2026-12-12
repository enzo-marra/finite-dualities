// ui/term.ts — formulas of the interface as structured terms, typeset by the
// app itself (no TeX engine): variables in italics, category names in the
// sans font, everything else upright. Rendered to HTML or to SVG tspans.

export type Term =
  | string                                   // upright text: digits, brackets, operators, prose
  | { k: 'v'; s: string }                    // a variable, in italics
  | { k: 'c'; s: string }                    // a category or operator name, in the sans font
  | { k: 'sub' | 'sup'; base: Term; x: Term; star?: boolean } // star: a star above the subscript (ζ*_L), the two stacked
  | { k: 'm'; t: Term }                      // mathematics inside a sentence: a name, a formula
  | Term[];

export const v = (s: string): Term => ({ k: 'v', s });
export const cat = (s: string): Term => ({ k: 'c', s });
export const sub = (base: Term, x: Term): Term => ({ k: 'sub', base, x });
export const sup = (base: Term, x: Term): Term => ({ k: 'sup', base, x });
/**
 * Mathematics inside a sentence. The words of the app are set in the sans
 * font, mathematics in the serif one: a name or a formula that occurs in a
 * sentence says so, and is set accordingly.
 */
export const m = (t: Term): Term => ({ k: 'm', t });
/**
 * A typed name as a term: letters are variables, digits are upright, digits
 * right after a letter are a subscript (a1), _x is a subscript too, primes
 * stay primes; Pre and Alg are category names. Greek letters are variables
 * too.
 */
export function parse(s: string): Term {
  const out: Term[] = [];
  const re = /(Pre|Alg)|([A-Za-zα-ω])|_(\{[^}]*\}|.)|(\d+)|([\s\S])/gu;
  for (let m = re.exec(s); m; m = re.exec(s)) {
    if (m[1]) out.push(cat(m[1]));
    else if (m[2]) out.push(v(m[2]));
    else if (m[3] !== undefined) out.push(sub(out.pop() ?? '', parse(m[3].startsWith('{') ? m[3].slice(1, -1) : m[3])));
    else if (m[4]) {
      const prev = out[out.length - 1];
      if (prev && typeof prev === 'object' && !Array.isArray(prev) && prev.k === 'v') { out.pop(); out.push(sub(prev, m[4])); } else out.push(m[4]);
    } else out.push(m[5]);
  }
  return out.length === 1 ? out[0] : out;
}
/** The same term as the beginning of a sentence: its first word with a capital. A name (a variable) is left as it is. */
export function capital(t: Term): Term {
  if (typeof t === 'string') return t.charAt(0).toUpperCase() + t.slice(1);
  if (Array.isArray(t)) { const k = t.findIndex(x => !(typeof x === 'string' && x === '') && !(Array.isArray(x) && x.length === 0)); return k < 0 ? t : t.map((x, i) => (i === k ? capital(x) : x)); }
  return t;
}
/** The label of an element. */
export const el = parse;

// A Greek variable is set with the italic Greek of the mathematics font (the text font has no Greek): α is U+1D6FC.
// Its alpha is close to an italic a: accepted, rather than upright Greek beside italic Latin (tried).
const greek = (s: string): string | null => (/^[α-ω]$/u.test(s) ? String.fromCodePoint(0x1d6fc + s.codePointAt(0)! - 0x3b1) : null);
const esc = (s: string): string => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

export function html(t: Term): string {
  if (typeof t === 'string') return esc(t);
  if (Array.isArray(t)) return t.map(html).join('');
  if (t.k === 'v') { const g = greek(t.s); return g ? `<span class="tg">${g}</span>` : `<i class="tv">${esc(t.s)}</i>`; }
  if (t.k === 'c') return `<span class="tc">${esc(t.s)}</span>`;
  if (t.k === 'm') return `<span class="tm">${html(t.t)}</span>`;
  // The star and the subscript are stacked: the subscript is drawn back by the width of the star (STAR, in the font of the names).
  if (t.k === 'sub' && t.star) return `${html(t.base)}<span class="tstar">*</span><sub class="tsub under">${html(t.x)}</sub>`;
  return `${html(t.base)}<${t.k} class="t${t.k}">${html(t.x)}</${t.k}>`;
}

/** The advance of the star in the serif font (TeX Gyre Bonum: 0.44 em), and the room before it: the italic letter leans into it. */
const STAR = 0.44, LEAD = 0.1, LIFT = 0.12; // LIFT: the star a little higher, clear of the subscript
/** SVG tspans. Sub- and superscripts shift the baseline and then restore it. */
export function svg(t: Term): string {
  if (typeof t === 'string') return esc(t);
  if (Array.isArray(t)) return t.map(svg).join('');
  if (t.k === 'v') { const g = greek(t.s); return `<tspan class="${g ? 'tg' : 'tv'}">${g ?? esc(t.s)}</tspan>`; }
  if (t.k === 'c') return `<tspan class="tc">${esc(t.s)}</tspan>`;
  if (t.k === 'm') return svg(t.t); // on the surface everything is mathematics already
  const d = t.k === 'sub' ? 0.32 : -0.5;
  if (t.k === 'sub' && t.star) return `${svg(t.base)}<tspan dx="${LEAD}em" dy="${-LIFT}em">*</tspan><tspan class="tsub" dx="${(0.06 - LEAD - STAR) / 0.72}em" dy="${d + LIFT / 0.72}em" font-size="72%">${svg(t.x)}</tspan><tspan dy="${-d * 0.72}em">​</tspan>`;
  return `${svg(t.base)}<tspan class="t${t.k}" dx="0.06em" dy="${d}em" font-size="72%">${svg(t.x)}</tspan><tspan dy="${-d * 0.72}em">​</tspan>`;
}

/** Plain text, for accessible names. */
export function plain(t: Term): string {
  if (typeof t === 'string') return t;
  if (Array.isArray(t)) return t.map(plain).join('');
  if (t.k === 'v' || t.k === 'c') return t.s;
  if (t.k === 'm') return plain(t.t);
  const x = plain(t.x);
  return plain(t.base) + (t.k === 'sub' && t.star ? '*' : '') + (t.k === 'sub' ? '_' : '^') + ([...x].length > 1 ? `{${x}}` : x);
}
