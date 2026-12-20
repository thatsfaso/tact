// Exhibition pieces (core/exhibit.js): a drawing read, measured and raised, and
// its caption.
//
//   node tests/exhibit/check.mjs
//
//   - drawings as a file, as a marker on paper, as a photo with shadows and
//     grain, white on black: the same lines come out, with their real width;
//   - thin lines and lines too close are said, never changed unless asked;
//   - a photo or an empty sheet is refused;
//   - captions of every length: in the board, 3 mm from the edge, all of the
//     braille printed, or refused with the number of lines;
//   - STL, swell-paper PDF and BRF come out right;
//   - the page never sends the drawing anywhere.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { loadCore, ROOT } from '../load-core.mjs';
import { ink } from '../../tools/raster.mjs';
import { checkSTL } from '../stl.mjs';

const { TACT: T } = loadCore(['braille', 'print', 'lettering', 'outline', 'tactdoc', 'exhibit']), X = T.exhibit, DOC = T.doc, N = 700;
let failures = 0, n = 0;
const ok = (c, msg) => { n++; if (!c) { failures++; console.log('  FAIL ' + msg); } };
const eq = (a, b, msg) => ok(JSON.stringify(a) === JSON.stringify(b), `${msg}: ${JSON.stringify(a)}, expected ${JSON.stringify(b)}`);
let seed = 5; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);

// A square 160 units wide with a cross in it; its lines are sw units wide.
const art = (sw, more = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><g fill="none" stroke="#000" stroke-width="${sw}"><path d="M20 20 H180 V180 H20 Z"/><path d="M100 60 V140 M60 100 H140"/>${more}</g></svg>`;
const sheet = (svg, look = (v) => v) => { const i = ink(svg, N, N), g = new Float32Array(N * N); for (let k = 0; k < g.length; k++) g[k] = look(250 - i[k] * 0.86, k % N / N, Math.floor(k / N) / N); return g; };
const mm = (sw) => sw * 130 / (160 + sw);
const LOOKS = { 'a file': (v) => v, 'a photo': (v, x, y) => v * (0.55 + 0.4 * x) * (0.8 + 0.2 * y) + (rnd() - 0.5) * 24, 'white on black': (v) => 255 - v };
for (const [look, f] of Object.entries(LOOKS)) for (const sw of [1.4, 2.4, 4.5]) {
  const name = `${look}, lines of ${mm(sw).toFixed(1)} mm`, d = X.read(sheet(art(sw), f), N, N);
  if (!d.ok) { ok(false, `${name}: ${d.reason}`); continue; }
  ok(Math.abs(d.line_mm - mm(sw)) < 0.35, `${name}: measured ${d.line_mm.toFixed(2)}`);
  eq(d.thin, mm(sw) < X.LINE - 0.4, name + ': thin');
  ok(Math.abs(d.size_mm[0] - 130) < 0.6 && Math.abs(d.size_mm[1] - 130) < 1.5, `${name}: ${d.size_mm.map(v => v.toFixed(1))} mm`);
  const as = X.shapes(d, false), wide = X.shapes(d, true);
  eq([as.shapes.length, as.shapes.reduce((k, s) => k + s.holes.length, 0), as.tight.length], [2, 1, 0], name + ': one square, one cross');
  eq([wide.shapes.length, wide.tight.length], [2, 0], name + ': the same when thicker');
  ok(wide.line_mm >= X.LINE - 0.01 || mm(sw) > X.LINE, `${name}: thicker lines are ${wide.line_mm}`);
  if (d.line_mm >= X.LINE) eq(JSON.stringify(wide.shapes).length, JSON.stringify(as.shapes).length, name + ': changed though thick enough');
  const b = T.outline.box(wide.shapes);
  ok(b[0] > 9.5 && b[1] > 9.5 && b[2] < 140.5 && b[3] < 140.5, `${name}: goes out of its place, ${b.map(v => v.toFixed(1))}`);
}
{
  // two lines 2 mm apart, at the bottom left
  const d = X.read(sheet(art(3, '<path d="M34 150 H70 M34 155.8 H70"/>')), N, N), r = X.shapes(d, false);
  eq(r.tight.length, 1, 'lines too close');
  if (r.tight[0]) ok(r.tight[0].x < 60 && r.tight[0].y < 60, `lines too close, at ${JSON.stringify(r.tight[0])}`);
  eq(X.shapes(X.read(sheet(art(3, '<path d="M34 150 H70 M34 161 H70"/>')), N, N), false).tight.length, 0, 'lines far enough');
}
{
  // a dot 1 mm from a line: apart as drawn, one thing when the lines are wider
  const d = X.read(sheet(art(1.6, '<path d="M60 150 H60.1" stroke-width="5" stroke-linecap="round"/><path d="M40 144.8 H80"/>')), N, N);
  eq([X.shapes(d, false).joined, X.shapes(d, true).joined], [false, true], 'lines that touch once they are wider');
  eq(X.shapes(X.read(sheet(art(1.6)), N, N), true).joined, false, 'lines that stay apart');
}
eq(X.read(new Float32Array(N * N).fill(240), N, N).reason, 'empty', 'an empty sheet');
eq(X.read(new Float32Array(N * N).map(() => 225 + rnd() * 20), N, N).ok ? 'read' : 'refused', 'refused', 'a sheet with only grain');
eq(X.read(new Float32Array(N * N).map((_, k) => (k % N > 80 && k % N < 620 && k > 80 * N && k < 620 * N ? 30 : 245)), N, N).reason, 'full', 'a dark picture');

// Captions.
const board = X.shapes(X.read(sheet(art(4.5)), N, N), false).shapes, words = 'il vaso è in basso al centro e un fiore si piega verso destra mentre gli altri due stanno dritti vicino alla finestra aperta sul mare di notte'.split(' ');
let made = 0, long = 0;
for (const lang of ['it', 'en']) for (const author of ['', 'Anna, 2026', 'Maria Antonietta De Bernardi, 2026']) for (const title of ['Vaso', 'Vaso con tre fiori', 'Ritratto della nonna che legge vicino alla finestra']) for (const k of [0, 6, 14, 26]) {
  const a = { shapes: board, title, author, guide: words.slice(0, k).join(' '), language: lang }, r = X.build(a), name = `${lang} "${title}" "${author}" ${k} words`;
  if (!r.ok) { long++; ok(r.reason === 'too_long' && r.lines > r.max, `${name}: ${r.reason} ${r.lines} of ${r.max}`); continue; }
  made++;
  eq(DOC.check(r.doc, r.reliefs).filter(p => p.code !== 'print_small').map(p => p.text), [], name);
  const cells = [title, author, a.guide].reduce((s, t) => s + DOC.translate(t, lang, 1).reduce((m, c) => m + (Array.isArray(c) ? c.length : 0), 0), 0);
  eq(DOC.renderPage(r.doc, 1).dots.length, cells, name + ': dots');
}
ok(made > 40 && long > 3, `${made} captions made, ${long} refused`);
eq([X.build({ shapes: board, title: ' ' }).reason, X.build({ shapes: [], title: 'x' }).reason], ['no_title', 'empty'], 'what is missing');
{
  const r = X.build({ shapes: board, title: 'Casa', author: 'Lea, 2026', guide: 'una croce in un quadrato', language: 'it' });
  const plan = DOC.platePlan(r.doc);
  plan.plates.forEach(p => checkSTL(DOC.toSTLPlate(r.doc, p, r.reliefs), { bed: plan.bed, maxZ: 150 }).problems.forEach(x => ok(false, 'STL: ' + x)));
  ok(Buffer.from(DOC.toSwellPDF(r.doc, r.reliefs)).toString('latin1').startsWith('%PDF'), 'PDF');
  ok(DOC.toBRF(r.doc).split('\r\n').filter(Boolean).length === 3, 'BRF: ' + DOC.toBRF(r.doc));
}
ok(!/fetch\(|XMLHttpRequest|sendBeacon|cloudEndpoint|sessionStorage|localStorage|pass\./.test(readFileSync(path.join(ROOT, 'ui/exhibit.jsx'), 'utf8') + readFileSync(path.join(ROOT, 'core/exhibit.js'), 'utf8')), 'the drawing could leave the page');
console.log(`${failures ? 'FAIL' : 'ok  '} ${n} checks: drawings read and measured, ${made} captions, ${long} too long`);
process.exit(failures ? 1 : 0);
