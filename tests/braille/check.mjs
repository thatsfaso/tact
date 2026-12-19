// Braille regression test: Tact's own translator, as it ships in core/braille.js,
// against what liblouis makes of the same texts (expected.json, written by
// make-expected.py). Every cell of every text must match.
//
//   node tests/braille/check.mjs
//
// Grade 1 (Italian and English) is Tact's code. Grade 2 is liblouis itself,
// compiled for the browser; checking it here covers the build in
// vendor/liblouis and the code around it (folding punctuation, reading cells).

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { loadCore } from '../load-core.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
// The translator is core/braille.js, the file the page loads.
const TACT = loadCore(['braille']).TACT;

const cases = JSON.parse(readFileSync(path.join(HERE, 'cases.json'), 'utf8'));
const expected = JSON.parse(readFileSync(path.join(HERE, 'expected.json'), 'utf8'));

const unicode = (cells) => cells
  .map((c) => (c === 'BR' ? '\n' : String.fromCharCode(0x2800 + c.reduce((b, d) => b | (1 << (d - 1)), 0))))
  .join('');

let failures = 0;
function compare(label, texts, want, translate) {
  let same = 0, cells = 0;
  texts.forEach((text, i) => {
    const got = unicode(translate(text));
    cells += want[i].length;
    if (got === want[i]) { same++; return; }
    failures++;
    let at = 0;
    while (at < got.length && got[at] === want[i][at]) at++;
    console.log(`FAIL ${label} #${i}: "${text.slice(0, 60)}${text.length > 60 ? '...' : ''}"`);
    console.log(`  first difference at cell ${at}`);
    console.log(`  tact     ${got.slice(Math.max(0, at - 8), at + 12)}`);
    console.log(`  liblouis ${want[i].slice(Math.max(0, at - 8), at + 12)}`);
  });
  console.log(`${same === texts.length ? 'ok  ' : 'FAIL'} ${label}: ${same}/${texts.length} texts identical, ${cells} cells`);
}

compare('Grade 1 English', cases.en, expected.en_g1, (t) => TACT.grade1Cells(t, 'en'));
compare('Grade 1 Italian', cases.it, expected.it_g1, (t) => TACT.grade1Cells(t, 'it'));

// The braille the page measures and prints must be the same translation.
TACT.setBrailleMode('it', 1);
const asyncIt = await Promise.all(cases.it.map((t) => TACT.translateBraille(t, 'it')));
if (asyncIt.some((cells, i) => unicode(cells) !== expected.it_g1[i])) {
  failures++;
  console.log('FAIL translateBraille (Italian, the path the page prints with) does not match liblouis');
}

// Italian signs where the published code and liblouis differ, or only the code
// speaks: Codice Braille Italiano, Biblioteca Italiana per i Ciechi, Monza.
// Each text and its cells are an example, or the sign itself, of that numbered
// entry, copied from the dots as printed there.
const BOOK = [
  [7, '&', '12346'], [22, '«a»', '236 1 356'], [29, '§1', '346 3456 1'], [30, 'e/o', '15 34 135'],
  [31, '€ 2,5', '46 15 _ 3456 12 2 15'], [139, '2×3', '3456 12 236 3456 14'], [140, '8/2', '3456 125 256 3456 12'],
  [145, '~', '5 2356'], [152, '≤', '126 2356'], [153, '≥', '345 2356'], [137, '±', '235 36'],
  [154, '¾', '3456 25 145'], [160, '5³', '3456 15 3456 14 16'], [163, '%', '3456 356'], [164, '‰', '3456 356 356'],
  [255, '2°', '3456 12 345'], [308, '€3,25', '46 15 3456 14 2 12 15'],
];
const dots = (cells) => cells.map((c) => c.join('') || '_').join(' ');
let book = 0;
for (const [entry, text, want] of BOOK) {
  const got = dots(TACT.grade1Cells(text, 'it'));
  if (got === want) { book++; continue; }
  failures++;
  console.log(`FAIL Italian code, entry ${entry}: "${text}" gives ${got}, the code says ${want}`);
}
console.log(`${book === BOOK.length ? 'ok  ' : 'FAIL'} Italian code: ${book}/${BOOK.length} entries as published`);

// What has no braille is a blank cell, and is reported; nothing else is.
const list = (text, lang) => [...TACT.withoutBraille(text, lang)].join('');
const clean = [...cases.it.map((t) => list(t, 'it')), ...cases.en.map((t) => list(t, 'en'))].join('');
if (list('ciao ☺ 70% ♥️ ☺', 'it') !== '☺♥' || clean) {
  failures++;
  console.log(`FAIL characters without braille: "${list('ciao ☺ 70% ♥️ ☺', 'it')}", "${clean}"`);
}

await TACT.loadGrade2();
if (TACT.grade2Cells('hi ☺').some((c, i) => i > 1 && c.length)) { failures++; console.log('FAIL Grade 2 spells out a character it does not know'); }
TACT.setBrailleMode('en', 2);
compare('Grade 2 English', cases.en, expected.en_g2, (t) => TACT.grade2Cells(t));

console.log(failures ? `\n${failures} failure(s) against liblouis ${expected.liblouis}` : `\nAll braille matches liblouis ${expected.liblouis}.`);
process.exit(failures ? 1 : 0);
