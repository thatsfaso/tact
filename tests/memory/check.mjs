// Memory game (core/memory.js) through every output.
//
//   node tests/memory/check.mjs
//
// For every theme, in Italian and English, with the default number of pairs
// and with every picture of the theme:
//   - the game: each word on exactly two cards, two cards per pair, the words
//     of a theme all different, every picture in the library;
//   - the card: the tactile checks pass (braille 3 mm from picture and print,
//     everything 3 mm inside the edge and off the cut corner, nothing runs
//     over); the braille is the translation of the word, and a word longer
//     than a line is split with a braille hyphen;
//   - STL: each plate is a valid binary STL, its cards inside a 150 x 150 bed,
//     nothing higher than the plate, dots and picture;
//   - swell-paper PDF: well formed, six cards to an A4 sheet, one dashed
//     cutting line and one braille dot drawn per card dot;
//   - BRF: one line per card, the whole word in braille ASCII.
// And: the sentences of the text box give a game; a topic with no theme is
// refused with the list of themes.

import { existsSync } from 'node:fs';
import path from 'node:path';
import { loadCore, ROOT } from '../load-core.mjs';

const window = loadCore(['braille', 'print', 'lettering', 'tactdoc', 'pictures', 'request', 'memory']);
const { TACT, TACT_LAYOUT: L } = window;
const { doc: DOC, memory: MEM } = TACT;
const SHAPE_PATHS = window.core.SHAPE_PATHS;

let failures = 0;
const fail = (msg) => { failures++; if (failures <= 30) console.log('  FAIL ' + msg); };
const HYPHEN = '[3,6]';

function checkSTL(buf, bed, maxZ, label) {
  const dv = new DataView(buf), n = dv.getUint32(80, true);
  if (buf.byteLength !== 84 + n * 50) return fail(`${label}: STL size ${buf.byteLength} for ${n} triangles`);
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity, top = -Infinity, low = Infinity;
  for (let t = 0; t < n; t++) for (let v = 0; v < 3; v++) {
    const o = 84 + t * 50 + 12 + v * 12, x = dv.getFloat32(o, true), y = dv.getFloat32(o + 4, true), z = dv.getFloat32(o + 8, true);
    if (!Number.isFinite(x + y + z)) return fail(`${label}: a vertex is not a number`);
    minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    top = Math.max(top, z); low = Math.min(low, z);
  }
  if (minX < 0 || minY < 0 || maxX > bed[0] || maxY > bed[1]) fail(`${label}: plate runs off the ${bed} bed (${minX.toFixed(1)}..${maxX.toFixed(1)}, ${minY.toFixed(1)}..${maxY.toFixed(1)})`);
  if (low < -1e-4 || top > maxZ + 1e-3) fail(`${label}: height ${low.toFixed(2)}..${top.toFixed(2)} mm`);
  return n;
}

function checkPDF(bytes, sheets, label) {
  const s = Buffer.from(bytes).toString('latin1');
  if (!s.startsWith('%PDF-1.4') || !s.trimEnd().endsWith('%%EOF')) return fail(`${label}: not a PDF`);
  const xref = parseInt(/startxref\n(\d+)/.exec(s)[1], 10);
  if (!s.startsWith('xref', xref)) return fail(`${label}: startxref does not point at the table`);
  const rows = s.slice(xref).split('\n').slice(2).filter(r => / 00000 n $/.test(r));
  rows.forEach((r, i) => { const off = parseInt(r, 10); if (!s.startsWith(`${i + 1} 0 obj`, off)) fail(`${label}: object ${i + 1} not at its offset`); });
  const count = +/\/Count (\d+)/.exec(s)[1];
  if (count !== sheets) fail(`${label}: ${count} sheets, expected ${sheets}`);
  return s;
}

const brailleAscii = " A1B'K2L@CIF/MSP\"E3H9O6R^DJG>NTQ,*5<-U8V.%[$+X!&;:4\\0Z7(_?W]#Y)=";
const ascii = (cells) => cells.map(c => { let b = 0; c.forEach(d => { b |= 1 << (d - 1); }); return brailleAscii[b]; }).join('');

let games = 0, cards = 0, plates = 0, sheets = 0;
for (const th of MEM.THEMES) {
  for (const shape of th.shapes) {
    if (!SHAPE_PATHS[shape] || !existsSync(path.join(ROOT, 'shapes', SHAPE_PATHS[shape] + '.svg'))) fail(`${th.id}: picture ${shape} is not in the library`);
    if (!MEM.WORDS[shape]) fail(`${th.id}: ${shape} has no word`);
  }
  for (const lang of ['it', 'en']) {
    const li = lang === 'it' ? 0 : 1;
    const words = th.shapes.map(s => MEM.WORDS[s][li]);
    if (new Set(words).size !== words.length) fail(`${th.id} ${lang}: two pictures with the same word`);
    for (const pairs of [undefined, 99]) {
      const label = `${th.id} ${lang} ${pairs ? 'all' : 'default'}`;
      const r = MEM.build({ topic: th.stems[0], language: lang, pairs });
      if (!r.ok) { fail(`${label}: ${r.reason}`); continue; }
      const d = r.doc;
      games++;
      if (r.theme !== th.id) fail(`${label}: chose theme ${r.theme}`);
      const want = Math.min(pairs || 8, th.shapes.length);
      if (r.pairs !== want || d.pages.length !== 2 * want) fail(`${label}: ${r.pairs} pairs, ${d.pages.length} cards`);
      const seen = {};
      d.pages.forEach(p => { const w = p.elements[2].text; seen[w] = (seen[w] || 0) + 1; });
      Object.entries(seen).forEach(([w, k]) => { if (k !== 2) fail(`${label}: "${w}" on ${k} cards`); });

      // the card
      DOC.check(d).forEach(pr => fail(`${label} card ${pr.page + 1} (${d.pages[pr.page].elements[2].text}): ${pr.text}`));
      d.pages.forEach((p, pi) => {
        cards++;
        const el = p.elements[2], cells = DOC.translate(el.text, d.language, d.braille_grade);
        if (cells.length <= MEM.CARD.cells) { if (el.cells) fail(`${label}: "${el.text}" fits a line but is split`); }
        else {
          const shown = JSON.stringify(el.cells || []);
          const joined = JSON.stringify(cells.slice(0, MEM.CARD.cells - 1).concat([[3, 6]], cells.slice(MEM.CARD.cells - 1)));
          if (shown !== joined || !shown.includes(HYPHEN)) fail(`${label}: "${el.text}" is not split with a hyphen`);
        }
        const g = DOC.renderPage(d, pi);
        const ink = (el.cells || cells).reduce((n, c) => n + (Array.isArray(c) ? c.length : 0), 0);
        if (g.dots.length !== ink) fail(`${label}: "${el.text}" prints ${g.dots.length} dots for ${ink}`);
        if (p.elements[1].text !== el.text || p.elements[0].type !== 'shape') fail(`${label}: card ${pi + 1} does not carry picture, print and braille`);
      });

      // STL plates
      const plan = DOC.platePlan(d);
      if (plan.cols !== 2 || plan.rows !== 2) fail(`${label}: ${plan.cols} x ${plan.rows} cards a plate`);
      const fake = {};   // a picture as raised blocks, without a browser
      d.pages.forEach((p, pi) => { const e = p.elements[0]; fake[pi + ':0'] = [e.x_mm + 4, e.y_mm + 4, e.x_mm + e.w_mm - 4, e.y_mm + e.h_mm - 4]; });
      plan.plates.forEach((pl, k) => {
        plates++;
        checkSTL(DOC.toSTLPlate(d, pl, fake), plan.bed, MEM.CARD.thickness + L.ILL_ABOVE, `${label} plate ${k + 1}`);
      });
      if (pairs) checkSTL(DOC.toSTL(d, 0, fake), [70, 70], MEM.CARD.thickness + L.ILL_ABOVE, `${label} one card`);

      // swell paper
      const sh = DOC.swellSheets(d);
      sheets += sh.length;
      if (sh.some((g, i) => g.length !== Math.min(6, d.pages.length - 6 * i))) fail(`${label}: not six cards a sheet`);
      const pdf = checkPDF(DOC.toSwellPDF(d), sh.length, label);
      if (pdf) {
        const dashed = (pdf.match(/\[3 2\] 0 d/g) || []).length, dots = (pdf.match(/ c f/g) || []).length;
        const want = d.pages.reduce((n, _, pi) => n + DOC.renderPage(d, pi).dots.length, 0);
        if (dashed !== d.pages.length) fail(`${label}: ${dashed} cutting lines for ${d.pages.length} cards`);
        if (dots !== want) fail(`${label}: ${dots} dots in the PDF, ${want} on the cards`);
      }

      // BRF
      const brf = DOC.toBRF(d).split('\r\n').filter(Boolean);
      if (brf.length !== d.pages.length) fail(`${label}: BRF has ${brf.length} lines for ${d.pages.length} cards`);
      brf.forEach((line, i) => {
        const w = d.pages[i].elements[2].text;
        if (line !== ascii(DOC.translate(w, d.language, d.braille_grade))) fail(`${label}: BRF line ${i + 1} is not "${w}"`);
      });
    }
  }
}
console.log(`${failures ? 'FAIL' : 'ok  '} ${games} games, ${cards} cards, ${plates} STL plates, ${sheets} A4 sheets`);

// From sentences.
const read = TACT.request.read;
const SENT = [['un memory di frutta', 'it', 'fruit', 8], ['memory del mare', 'it', 'sea', 8], ['a memory of fruit', 'en', 'fruit', 8],
  ['sea memory game', 'en', 'sea', 8], ['un memory con 4 coppie di animali della fattoria', 'it', 'farm', 4],
  ['a matching game with 12 cards about space', 'en', 'sky', 6], ['memory degli animali del bosco', 'it', 'forest', 8]];
let sent = 0;
for (const [s, lang, theme, pairs] of SENT) {
  const r = MEM.fromRequest(read(s, lang));
  if (!r.ok || r.theme !== theme || r.pairs !== pairs || r.doc.language !== lang) fail(`"${s}": ${r.ok ? r.theme + ' ' + r.pairs + ' ' + r.doc.language : r.reason}`);
  else sent++;
}
const none = MEM.fromRequest(read('un memory dei calciatori', 'it'));
if (none.ok || none.reason !== 'unknown_topic' || !none.themes.includes('frutta')) fail('an unknown topic is not refused with the themes');
const empty = MEM.fromRequest(read('un memory', 'it'));
if (empty.ok || empty.reason !== 'no_topic') fail('a game with no topic is not refused');
console.log(`${sent === SENT.length ? 'ok  ' : 'FAIL'} sentences to games: ${sent}/${SENT.length}, unknown topics refused`);

if (failures) { console.log(`\n${failures} failure(s).`); process.exit(1); }
console.log('\nEvery memory game prints, swells and embosses as designed.');
