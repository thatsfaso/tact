// Labels (core/labels.js) through every output.
//
//   node tests/labels/check.mjs
//
// For a set of words in Italian and English (short, long, with accents,
// capitals, numbers, several words, a text that needs two braille lines, and
// contracted English):
//   - the label: 26 mm high (10 mm more for each extra braille line), 50 to
//     150 mm long, print and braille centred, two slots for an elastic band, one at each end, the tactile
//     checks pass (braille 3 mm from print, everything 3 mm inside the edge and
//     2 mm from a slot, slots 3 mm inside the edge and off the cut corner);
//   - the braille is the translation of the words, all of it printed;
//   - STL: one label and every plate, the labels standing up, are closed solids
//     on a 150 x 150 bed;
//   - swell-paper PDF: well formed, labels packed on A4, a dashed cutting line
//     around each label and each slot, one dot drawn per braille dot;
//   - BRF: one line per label (or more for a long text), the words in braille ASCII.
// And: the sentences give the labels they ask for; a topic alone gives no
// labels but, for spices, kitchen and bathroom, a list to offer; a sign the
// raised letters cannot draw is reported.

import { loadCore } from '../load-core.mjs';
import { checkSTL } from '../stl.mjs';

const { TACT } = loadCore(['braille', 'print', 'lettering', 'tactdoc', 'pictures', 'request', 'labels']);
const { doc: DOC, labels: LAB, request: REQ } = TACT;
const S = LAB.LABEL;

let failures = 0;
const fail = (msg) => { failures++; if (failures <= 30) console.log('  FAIL ' + msg); };
const brailleAscii = " A1B'K2L@CIF/MSP\"E3H9O6R^DJG>NTQ,*5<-U8V.%[$+X!&;:4\\0Z7(_?W]#Y)=";
const ascii = (cells) => cells.map(c => { let b = 0; c.forEach(d => { b |= 1 << (d - 1); }); return brailleAscii[b]; }).join('');

const SETS = [
  ['it', 1, ['sale', 'pepe', 'origano', 'peperoncino', 'noce moscata', 'caffè', 'tè', 'Lucia', 'vitamina C 500',
    'farina di grano tenero tipo zero integrale biologica macinata a pietra', 'sì',
    'cacao 70%', 'forno 180 °C', 'olio & aceto', 'CD/DVD', 'farina 1,5 kg', 'D3+K2', 'caffè (decaffeinato)', 'ore 8:30', 'L’uva', '5 €']],
  ['en', 1, ['salt', 'pepper', 'oregano', 'Grandma\'s jam', 'coffee 2024', 'rice', 'the yellow box with the old letters and photographs']],
  ['en', 2, ['salt', 'the sugar', 'chilli flakes', 'Grandma\'s jam']],
];

let labels = 0, plates = 0, sheets = 0;
for (const [lang, grade, items] of SETS) {
  const label = `${lang} grade ${grade}`;
  if (grade === 2) await TACT.loadGrade2();
  const r = LAB.build({ items, language: lang, grade, topic: 'test' });
  if (!r.ok) { fail(`${label}: ${r.reason}`); continue; }
  const d = r.doc;
  if (d.pages.length !== items.length) fail(`${label}: ${d.pages.length} labels for ${items.length} words`);
  // a very long text has small raised capitals, and only then is it reported
  const found = DOC.check(d), small = found.filter(p => p.code === 'print_small').map(p => p.page);
  found.filter(p => p.code !== 'print_small').forEach(p => fail(`${label} "${items[p.page]}": ${p.text}`));
  items.forEach((t, i) => { if (small.includes(i) !== (t.length > 45)) fail(`${label} "${t}": small print ${small.includes(i) ? '' : 'not '}reported`); });

  d.pages.forEach((p, i) => {
    labels++;
    const [w, h] = p.size_mm, el = p.elements[1];
    const cells = DOC.translate(items[i], lang, grade);
    const lines = TACT.mesh.layoutLines(cells, [S.cells], 0);
    if (h !== S.height + 10 * (lines.length - 1)) fail(`${label} "${items[i]}": ${h} mm high for ${lines.length} lines`);
    if (w < S.min || w > S.max) fail(`${label} "${items[i]}": ${w} mm long`);
    if (p.holes.length !== 2 || p.holes[0].x_mm > 10 || p.holes[1].x_mm < w - 10) fail(`${label} "${items[i]}": slots not at both ends`);
    const g = DOC.renderPage(d, i), ink = cells.reduce((n, c) => n + (Array.isArray(c) ? c.length : 0), 0);
    if (g.dots.length !== ink) fail(`${label} "${items[i]}": ${g.dots.length} dots printed for ${ink}`);
    if (g.dots.some(dt => dt[0] < S.text_x - 0.01)) fail(`${label} "${items[i]}": braille starts left of ${S.text_x} mm`);
    const xs = g.dots.map(dt => dt[0]), box = g.strokes[0].box;
    if (Math.abs((Math.min(...xs) + Math.max(...xs)) / 2 - w / 2) > 0.01) fail(`${label} "${items[i]}": the braille is not centred`);
    if (Math.abs((box[0] + box[2]) / 2 - w / 2) > 0.5) fail(`${label} "${items[i]}": the print is not centred (${box[0].toFixed(1)}..${box[2].toFixed(1)} of ${w})`);
    if (el.text !== items[i] || p.elements[0].text !== items[i]) fail(`${label} "${items[i]}": print or braille is not the word`);
    const one = checkSTL(DOC.toSTL(d, i), { bed: [w, S.thickness + 0.85], maxZ: h });
    one.problems.forEach(pr => fail(`${label} "${items[i]}" STL: ${pr}`));
  });

  const plan = DOC.platePlan(d);
  plan.plates.forEach((pl, k) => {
    plates++;
    if (!plan.standing || pl.length > 8) fail(`${label} plate ${k + 1}: ${pl.length} labels, standing: ${plan.standing}`);
    checkSTL(DOC.toSTLPlate(d, pl), { bed: plan.bed, maxZ: Math.max(...pl.map(i => d.pages[i].size_mm[1])) }).problems.forEach(pr => fail(`${label} plate ${k + 1}: ${pr}`));
  });
  if (plan.plates.flat().length !== d.pages.length) fail(`${label}: plates hold ${plan.plates.flat().length} of ${d.pages.length} labels`);

  const sh = DOC.swellSheets(d);
  sheets += sh.length;
  const pdf = Buffer.from(DOC.toSwellPDF(d)).toString('latin1');
  const xref = parseInt(/startxref\n(\d+)/.exec(pdf)[1], 10);
  if (!pdf.startsWith('xref', xref) || +/\/Count (\d+)/.exec(pdf)[1] !== sh.length) fail(`${label}: PDF table or sheet count`);
  const dashed = (pdf.match(/\[3 2\] 0 d/g) || []).length, dots = (pdf.match(/ c f/g) || []).length;
  const want = d.pages.reduce((n, _, pi) => n + DOC.renderPage(d, pi).dots.length, 0);
  if (dashed !== 2 * d.pages.length) fail(`${label}: ${dashed} dashed groups for ${d.pages.length} labels (outline and slots)`);
  if (dots !== want) fail(`${label}: ${dots} dots in the PDF, ${want} on the labels`);
  const packedOk = sh.every(group => group.every(pi => {
    const s = d.pages[pi].size_mm; return s[0] <= 180 && s[1] <= 252;
  }));
  if (!packedOk) fail(`${label}: a label does not fit an A4 sheet`);

  const brf = DOC.toBRF(d).split('\r\n').filter(Boolean);
  const wantBrf = items.flatMap(t => TACT.mesh.layoutLines(DOC.translate(t, lang, grade), [40], 0).map(l => ascii(l.filter(c => Array.isArray(c))).replace(/\s+$/, '')));
  const got = brf.join('|'), exp = wantBrf.join('|');
  if (got.replace(/ /g, '') !== exp.replace(/ /g, '')) fail(`${label}: BRF is not the words`);
}
console.log(`${failures ? 'FAIL' : 'ok  '} ${labels} labels, ${plates} STL plates, ${sheets} A4 sheets`);

// From sentences.
const before = failures;
const SENT = [
  ['etichette per le spezie: sale, pepe, origano', 'it', ['sale', 'pepe', 'origano']],
  ['labels for salt, pepper and sugar', 'en', ['salt', 'pepper', 'sugar']],
  ["un'etichetta per lo zucchero", 'it', ['zucchero']],
];
for (const [s, lang, words] of SENT) {
  const r = LAB.fromRequest(REQ.read(s, lang));
  if (!r.ok || JSON.stringify(r.doc.pages.map(p => p.elements[1].text)) !== JSON.stringify(words) || r.doc.language !== lang) fail(`"${s}" does not give ${words}`);
}
const spices = LAB.fromRequest(REQ.read('etichette per le spezie', 'it'));
if (spices.ok || spices.reason !== 'no_items' || !spices.suggest.includes('origano')) fail('a topic alone does not ask, with spices to offer');
const kitchen = LAB.fromRequest(REQ.read('labels for the kitchen', 'en'));
if (kitchen.ok || !kitchen.suggest.includes('flour')) fail('kitchen labels have nothing to offer');
const books = LAB.fromRequest(REQ.read('etichette per i libri', 'it'));
if (books.ok || books.suggest.length) fail('books: should ask, with nothing to offer');
const at = LAB.build({ items: ['sale @ pepe'], language: 'it' });
if (!DOC.check(at.doc).some(p => p.code === 'print_char')) fail('"@" in print is not reported');
// Every raised letter and sign: inside the box the checks use, with room
// between its strokes for a 0.4 mm nozzle to leave them apart.
const LET = TACT.lettering, CAP = 5.5;
for (const ch of 'ABCDEFGHIJKLMNOPQRSTUVWXYZÀÈÉÌÒÙ0123456789-\'.%°/&+=€,:()!?"’‘“”–º') {
  if (!LET.supported(ch)) { fail(`no raised ${ch}`); continue; }
  const l = LET.layout(ch, 0, 0, CAP, 'left'), pts = l.lines.flat(), r = l.width / 2;
  const box = [Math.min(...pts.map(p => p[0])) - r, Math.min(...pts.map(p => p[1])) - r, Math.max(...pts.map(p => p[0])) + r, Math.max(...pts.map(p => p[1])) + r];
  if (box.some((v, i) => (i < 2 ? l.box[i] - v : v - l.box[i]) > 0.06)) fail(`raised ${ch} goes out of its box`);
}
const apart = (a, b) => {
  let m = Infinity;
  const walk = (l) => l.flatMap((p, i) => i ? Array.from({ length: 40 }, (_, k) => [l[i - 1][0] + (p[0] - l[i - 1][0]) * k / 40, l[i - 1][1] + (p[1] - l[i - 1][1]) * k / 40]) : [p]);
  for (const p of walk(a)) for (const q of walk(b)) m = Math.min(m, Math.hypot(p[0] - q[0], p[1] - q[1]));
  return m;
};
for (const ch of '%=!?:"') {
  const l = LET.layout(ch, 0, 0, CAP, 'left');
  l.lines.forEach((a, i) => l.lines.slice(i + 1).forEach(b => { const g = apart(a, b) - l.width; if (g < 0.5) fail(`raised ${ch}: strokes ${g.toFixed(2)} mm apart`); }));
}
console.log(`${failures === before ? 'ok  ' : 'FAIL'} sentences to labels, topics that ask, signs without a raised letter`);

if (failures) { console.log(`\n${failures} failure(s).`); process.exit(1); }
console.log('\nEvery label prints, swells and embosses as designed.');
