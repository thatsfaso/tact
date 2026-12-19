// Collectible cards (core/cards.js) through every output.
//
//   node tests/cards/check.mjs
//
// For every series in Italian and English, and one in contracted English:
//   - the facts: three a card in both languages, at most 7 lines of 9 cells,
//     no word split, every picture in the library, no name twice in a series;
//   - the card: 70 x 100 mm, picture, print and braille of the same name on the
//     front, the facts and the number on the back, the tactile checks pass on
//     both faces, every cell of the translation is printed;
//   - the back: on the plate it is turned around, so it reads the right way
//     when the card is turned over (checked on the mesh, dot by dot);
//   - STL: cards and plates stand up, on a 150 x 150 bed, all closed solids;
//   - swell-paper PDF: a sheet of fronts and a sheet of backs, four cards each,
//     each back behind its own front when the sheets are put back to back;
//   - BRF: the name and the facts of each card, an empty line between cards.
// And: cards written by a person, long names and words, facts that do not fit,
// the sentences of the text box, unknown topics refused with the series.

import { existsSync } from 'node:fs';
import path from 'node:path';
import { loadCore, ROOT } from '../load-core.mjs';
import { checkSTL } from '../stl.mjs';

const window = loadCore(['braille', 'print', 'lettering', 'tactdoc', 'pictures', 'request', 'memory', 'cards']);
const { TACT, TACT_LAYOUT: L } = window, SHAPE_PATHS = window.core.SHAPE_PATHS;
const { doc: DOC, cards: CARDS, memory: MEM, request: REQ } = TACT, C = CARDS.CARD;

let failures = 0;
const fail = (msg) => { failures++; if (failures <= 30) console.log('  FAIL ' + msg); };
const brailleAscii = " A1B'K2L@CIF/MSP\"E3H9O6R^DJG>NTQ,*5<-U8V.%[$+X!&;:4\\0Z7(_?W]#Y)=";
const ascii = (cells) => cells.map(c => { let b = 0; c.forEach(d => { b |= 1 << (d - 1); }); return brailleAscii[b]; }).join('');
const ink = (cells) => cells.reduce((n, c) => n + (Array.isArray(c) ? c.length : 0), 0);
const rows = (el) => el.cells.filter(c => c === 'BR').length + 1;
const roles = (els, role) => els.filter(e => e.role === role);
const HYPHEN = '[3,6]';

// A picture as a few raised blocks, without a browser to draw it.
function fakeReliefs(d) {
  const out = {};
  d.pages.forEach((p, pi) => p.elements.forEach((e, ei) => {
    if (e.type === 'shape') out[`${pi}:${ei}`] = [e.x_mm + 4, e.y_mm, e.x_mm + e.w_mm - 4, e.y_mm + 20, e.x_mm, e.y_mm + 22, e.x_mm + 30, e.y_mm + e.h_mm];
  }));
  return out;
}
// The tips of the braille dots of one standing card, from its STL: points at
// the dots' full height in front of the plate and behind it.
function tips(stl, frontY, backY) {
  const dv = new DataView(stl), n = dv.getUint32(80, true), front = new Set(), back = new Set();
  for (let t = 0; t < n; t++) for (let v = 0; v < 3; v++) {
    const o = 84 + t * 50 + 12 + v * 12, x = dv.getFloat32(o, true), y = dv.getFloat32(o + 4, true), z = dv.getFloat32(o + 8, true);
    if (Math.abs(y - frontY) < 1e-4) front.add(x.toFixed(2) + ',' + z.toFixed(2));
    if (Math.abs(y - backY) < 1e-4) back.add(x.toFixed(2) + ',' + z.toFixed(2));
  }
  return { front, back };
}
const asSet = (pts) => new Set(pts.map(p => p[0].toFixed(2) + ',' + p[1].toFixed(2)));
const sameSet = (a, b) => a.size === b.size && [...a].every(k => b.has(k));

// Circles of each page of a PDF: the centre of every dot, in mm.
function pdfDots(pdf) {
  return pdf.split('stream\n').filter((_, i) => i % 2 === 1).map(page =>
    [...page.matchAll(/^([\d.]+) ([\d.]+) m\n.* c\n.* c\n.* c\n.* c f$/gm)].map(m => [m[1] * 25.4 / 72 - 0.75, m[2] * 25.4 / 72]));
}

for (const [shape, f] of Object.entries(CARDS.FACTS)) {
  if (!SHAPE_PATHS[shape] || !existsSync(path.join(ROOT, 'shapes', SHAPE_PATHS[shape] + '.svg'))) fail(`${shape}: not in the library`);
  if (!MEM.WORDS[shape]) fail(`${shape}: no name`);
  if (f.it.length !== 3 || f.en.length !== 3) fail(`${shape}: not three facts in both languages`);
}

let decks = 0, cards = 0, plates = 0, sheets = 0;
for (const [lang, grade] of [['it', 1], ['en', 1], ['en', 2]]) {
  if (grade === 2) await TACT.loadGrade2();
  for (const s of grade === 2 ? CARDS.SERIES.slice(0, 1) : CARDS.SERIES) {
    const label = `${s.id} ${lang}${grade}`;
    const r = CARDS.build({ topic: s.name[lang === 'it' ? 0 : 1], language: lang, grade, count: 99 });
    if (!r.ok || r.series !== s.id || r.count !== s.shapes.length) { fail(`${label}: ${r.reason || r.series + ' ' + r.count}`); continue; }
    const d = r.doc, fake = fakeReliefs(d), plan = DOC.platePlan(d);
    decks++;
    if (new Set(d.pages.map(p => p.elements[1].text)).size !== d.pages.length) fail(`${label}: a name twice`);
    DOC.check(d).concat(DOC.check(d, fake)).forEach(p => fail(`${label} card ${p.page + 1}: ${p.text}`));

    d.pages.forEach((p, pi) => {
      cards++;
      const what = `${label} card ${pi + 1}`, [pic, print, name] = p.elements, facts = roles(p.back.elements, 'fact'), number = roles(p.back.elements, 'number');
      if (p.size_mm[0] !== 70 || p.size_mm[1] !== 100) fail(`${what}: ${p.size_mm}`);
      if (pic.type !== 'shape' || print.text !== name.text) fail(`${what}: front without picture, print and braille of one name`);
      if (facts.length !== 3 || facts.reduce((n, e) => n + rows(e), 0) > C.fact_lines) fail(`${what}: the facts take too many lines`);
      if (facts.some(e => JSON.stringify(e.cells).includes(HYPHEN))) fail(`${what}: a word of a fact is split`);
      if (number.length !== 1 || JSON.stringify(number[0].cells) !== JSON.stringify(DOC.translate(String(pi + 1), lang, grade))) fail(`${what}: number`);
      const tr = (t) => ink(DOC.translate(t, lang, grade));
      const split = JSON.stringify(name.cells || []).split(HYPHEN).length - 1;   // a name cut in two gains the two dots of the hyphen
      if (DOC.renderPage(d, pi).dots.length !== tr(name.text) + 2 * split) fail(`${what}: "${name.text}" is not all printed`);
      if (DOC.renderPage(d, pi, null, 'back').dots.length !== facts.reduce((n, e) => n + tr(e.text), tr(String(pi + 1)))) fail(`${what}: the back is not all printed`);
    });

    // One card, standing: the front faces y = 0, the back the other way.
    const one = DOC.toSTL(d, 0, fake), depth = C.thickness + TACT.mesh.ILL_ABOVE + L.DOT_TOTAL_H;
    checkSTL(one, { bed: [70, depth], maxZ: 100 }).problems.forEach(p => fail(`${label} one card: ${p}`));
    const seen = tips(one, TACT.mesh.ILL_ABOVE - L.DOT_TOTAL_H, depth);
    if (!sameSet(seen.back, asSet(DOC.renderPage(d, 0, null, 'back').dots.map(p => [70 - p[0], p[1]])))) fail(`${label}: the back does not read the right way round`);
    const front = asSet(DOC.renderPage(d, 0).dots);
    if (![...front].every(k => seen.front.has(k))) fail(`${label}: the front is not where it should be`);

    plan.plates.forEach((pl, k) => {
      plates++;
      if (!plan.standing || pl.length > 8) fail(`${label} plate ${k + 1}: ${pl.length} cards, standing: ${plan.standing}`);
      checkSTL(DOC.toSTLPlate(d, pl, fake), { bed: plan.bed, maxZ: 100 }).problems.forEach(p => fail(`${label} plate ${k + 1}: ${p}`));
    });
    if (plan.plates.flat().length !== d.pages.length) fail(`${label}: a card is on no plate`);

    const groups = DOC.swellSheets(d), pdf = Buffer.from(DOC.toSwellPDF(d, fake)).toString('latin1');
    sheets += 2 * groups.length;
    if (groups.some((g, i) => g.length !== Math.min(4, d.pages.length - 4 * i))) fail(`${label}: not four cards a sheet`);
    const xref = parseInt(/startxref\n(\d+)/.exec(pdf)[1], 10);
    if (!pdf.startsWith('xref', xref) || +/\/Count (\d+)/.exec(pdf)[1] !== 2 * groups.length) fail(`${label}: PDF table or sheet count`);
    if ((pdf.match(/\[3 2\] 0 d/g) || []).length !== 2 * d.pages.length) fail(`${label}: a cutting line is missing`);
    const drawn = pdfDots(pdf);
    groups.forEach((g, k) => g.forEach((pi, n) => {
      // where the front's corner is, and from it where its back must be
      const a = DOC.renderPage(d, pi).dots[0], b = DOC.renderPage(d, pi, null, 'back').dots[0];
      const before = (face) => g.slice(0, n).reduce((m, q) => m + DOC.renderPage(d, q, null, face).dots.length, 0);
      const f = drawn[2 * k][before('front')], bk = drawn[2 * k + 1][before('back')];
      const fx = f[0] - a[0], bx = bk[0] - b[0];
      if (Math.abs(fx + bx + 70 - 210) > 0.02 || Math.abs((f[1] - a[1]) - (bk[1] - b[1])) > 0.02) fail(`${label} card ${pi + 1}: the back is not behind the front`);
    }));

    const want = d.pages.map(p => [p.elements[2], ...roles(p.back.elements, 'fact')].map(e => ascii(DOC.translate(e.text, lang, grade))).join('\r\n') + '\r\n').join('\r\n');
    if (DOC.toBRF(d) !== want) fail(`${label}: BRF is not the names and the facts`);
  }
}
console.log(`${failures ? 'FAIL' : 'ok  '} ${decks} series, ${cards} cards, ${plates} STL plates, ${sheets} A4 sheets`);

// Cards written by a person.
let before = failures;
const own = CARDS.build({ language: 'it', title: 'di casa', cards: [
  { name: 'Argo', shape: 'dog_standing', facts: ['dorme sul divano', 'ama la palla'] },
  { name: 'bicicletta rossa', shape: 'bicycle', facts: ['è velocissima'] },
  { name: 'elettrodomestico', shape: null, facts: [] },
  { name: 'civetta', shape: 'owl', facts: ['vive nelle campagne vicino alle case', 'mangia insetti e piccoli topi di notte'] } ] });
const codes = DOC.check(own.doc).map(p => p.page + ' ' + p.face + ' ' + p.code);
if (JSON.stringify(codes) !== '["3 back overflow"]') fail('own cards: problems ' + JSON.stringify(codes));
if (rows(own.doc.pages[1].elements[2]) !== 2) fail('"bicicletta rossa" is not on two lines');
if (!JSON.stringify(own.doc.pages[2].elements[1].cells).includes(HYPHEN)) fail('"elettrodomestico" is not split with a hyphen');
if (!JSON.stringify(own.doc.pages[1].back.elements[0].cells).includes(HYPHEN)) fail('"velocissima" is not split with a hyphen');
own.doc.pages.forEach((_, i) => checkSTL(DOC.toSTL(own.doc, i, {}), { maxZ: 100 }).problems.forEach(p => fail(`own card ${i + 1}: ${p}`)));
if (CARDS.build({ cards: [{ name: ' ' }] }).ok) fail('a card with no name is not refused');
console.log(`${failures === before ? 'ok  ' : 'FAIL'} cards written by a person, long names, facts that do not fit`);

// Deliberate mistakes on the back must be caught, with the cut corner at the top left.
before = failures;
const bad = CARDS.build({ topic: 'bosco', language: 'it', count: 1 }).doc, back = bad.pages[0].back.elements;
const at = (x, y) => { back[0].x_mm = x; back[0].y_mm = y; return DOC.check(bad).map(p => p.code); };
if (!at(5.5, 89).includes('edge')) fail('braille under the cut corner of the back is not reported');
if (at(14, 89).includes('edge')) fail('braille away from the cut corner of the back is reported');
if (!at(8.8, 18).includes('braille_print')) fail('braille on the number is not reported');
console.log(`${failures === before ? 'ok  ' : 'FAIL'} mistakes on the back are caught`);

// From sentences.
before = failures;
const SENT = [['carte da collezione degli animali del bosco', 'it', 'forest', 7], ['collectible cards of farm animals', 'en', 'farm', 9],
  ['5 carte da collezione degli animali', 'it', 'animals', 5], ['figurine degli insetti', 'it', 'insects', 3],
  ['carte sugli strumenti musicali', 'it', 'music', 12], ['carte sullo sport', 'it', 'sport', 12], ['cards about school', 'en', 'school', 10], ['carte degli animali', 'it', 'animals', 12], ['carte da collezione della volpe e del gufo', 'it', 'custom', 2]];
for (const [q, lang, series, n] of SENT) {
  const r = CARDS.fromRequest(REQ.read(q, lang));
  if (!r.ok || r.series !== series || r.count !== n || r.doc.language !== lang) fail(`"${q}": ${r.ok ? r.series + ' ' + r.count : r.reason}`);
}
const none = CARDS.fromRequest(REQ.read('carte collezionabili sui pianeti', 'it'));
if (none.ok || none.reason !== 'unknown_topic' || !none.series.includes('insetti')) fail('an unknown topic is not refused with the series');
if (CARDS.fromRequest(REQ.read('carte da collezione', 'it')).reason !== 'no_topic') fail('cards with no topic are not refused');
console.log(`${failures === before ? 'ok  ' : 'FAIL'} sentences to cards: ${SENT.length}, unknown topics refused`);

if (failures) { console.log(`\n${failures} failure(s).`); process.exit(1); }
console.log('\nEvery collectible card prints, swells and embosses as designed.');
