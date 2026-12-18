// What the person asked for (core/request.js), on real sentences.
//
//   node tests/request/check.mjs
//
// - A table of sentences in Italian and English, with what each must give:
//   the module, the topic, the words for labels, the count, what is missing.
//   Ambiguous ones included ("una barca di carta" is a story, not cards).
// - Every story idea Tact has been tested with (tests/pictures/cases.json, the
//   paper's evaluation) and every idea button of the page must stay a story:
//   the main screen must not change for people who want a story.
// - The examples that turn in the text box (index.html) give the module they
//   show.

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { loadCore, ROOT } from '../load-core.mjs';

const { read } = loadCore(['request']).TACT.request;
let failures = 0;
const fail = (msg) => { failures++; console.log('  FAIL ' + msg); };

// [sentence, interface language, expected fields]
const CASES = [
  // memory
  ['un memory di frutta', 'it', { kind: 'memory', confidence: 'sure', topic: 'frutta', language: 'it' }],
  ['memory del mare', 'it', { kind: 'memory', topic: 'mare' }],
  ['un memory con gli animali della fattoria', 'it', { kind: 'memory', topic: 'animali della fattoria' }],
  ['un memory con 6 coppie di animali della fattoria', 'it', { kind: 'memory', topic: 'animali della fattoria', count: { n: 6, unit: 'pairs' } }],
  ['il gioco della memoria con i dinosauri', 'it', { kind: 'memory', topic: 'dinosauri' }],
  ['gioco delle coppie sugli insetti', 'it', { kind: 'memory', topic: 'insetti' }],
  ['fammi un memory', 'it', { kind: 'memory', topic: 'fammi', missing: [] }],
  ['un memory', 'it', { kind: 'memory', topic: '', missing: ['topic'] }],
  ['Un Memory Della Frutta!', 'it', { kind: 'memory', topic: 'Frutta' }],
  ['sea memory game', 'en', { kind: 'memory', topic: 'sea', language: 'en' }],
  ['a memory of fruit', 'en', { kind: 'memory', topic: 'fruit' }],
  ['a memory game with farm animals', 'en', { kind: 'memory', topic: 'farm animals' }],
  ['a matching game with 12 cards about space', 'en', { kind: 'memory', topic: 'space', count: { n: 12, unit: 'cards' } }],
  ['memory game with eight pairs of fruit', 'en', { kind: 'memory', topic: 'fruit', count: { n: 8, unit: 'pairs' } }],
  // labels
  ['etichette per le spezie: sale, pepe, origano', 'it', { kind: 'labels', topic: 'spezie', items: ['sale', 'pepe', 'origano'], missing: [] }],
  ['etichette per sale, pepe e zucchero', 'it', { kind: 'labels', topic: '', items: ['sale', 'pepe', 'zucchero'] }],
  ['etichette da cucina', 'it', { kind: 'labels', topic: 'cucina', items: [], missing: ['items'] }],
  ['etichette per i libri', 'it', { kind: 'labels', topic: 'libri', missing: ['items'] }],
  ["un'etichetta per lo zucchero", 'it', { kind: 'labels', items: ['zucchero'], missing: [] }],
  ['una targhetta con scritto Lucia', 'it', { kind: 'labels', items: ['Lucia'] }],
  ['5 etichette per i barattoli: caffè, tè, zucchero, sale, farina', 'it', { kind: 'labels', topic: 'barattoli', items: ['caffè', 'tè', 'zucchero', 'sale', 'farina'], count: { n: 5, unit: 'labels' } }],
  ['etichette', 'it', { kind: 'labels', missing: ['items'] }],
  ['labels for spices', 'en', { kind: 'labels', topic: 'spices', missing: ['items'] }],
  ['labels for salt, pepper and sugar', 'en', { kind: 'labels', items: ['salt', 'pepper', 'sugar'] }],
  ['labels for my spices: salt, pepper, oregano', 'en', { kind: 'labels', topic: 'spices', items: ['salt', 'pepper', 'oregano'] }],
  ['a label for the coffee', 'en', { kind: 'labels', items: ['coffee'] }],
  ['labels for the kitchen: sugar, coffee, tea', 'en', { kind: 'labels', topic: 'kitchen', items: ['sugar', 'coffee', 'tea'] }],
  // collectible cards
  ['carte da collezione degli animali del bosco', 'it', { kind: 'cards', confidence: 'sure', topic: 'animali del bosco' }],
  ['carte collezionabili sui pianeti', 'it', { kind: 'cards', confidence: 'sure', topic: 'pianeti' }],
  ['figurine dei dinosauri', 'it', { kind: 'cards', confidence: 'sure', topic: 'dinosauri' }],
  ['carte degli animali', 'it', { kind: 'cards', confidence: 'guess', topic: 'animali' }],
  ['12 carte dei dinosauri', 'it', { kind: 'cards', topic: 'dinosauri', count: { n: 12, unit: 'cards' } }],
  ['collectible cards of forest animals', 'en', { kind: 'cards', confidence: 'sure', topic: 'forest animals' }],
  ['trading cards about the planets', 'en', { kind: 'cards', confidence: 'sure', topic: 'planets' }],
  ['forest animal cards', 'en', { kind: 'cards', confidence: 'guess', topic: 'forest animal' }],
  ['dinosaur cards.', 'en', { kind: 'cards', topic: 'dinosaur' }],
  ['cards of the planets', 'en', { kind: 'cards', topic: 'planets' }],
  // the first module word wins
  ['etichette per le carte da collezione', 'it', { kind: 'labels', topic: 'carte da collezione' }],
  // stories, also with module words in them
  ['un gatto sulla luna', 'it', { kind: 'story', confidence: 'default' }],
  ['una barca di carta', 'it', { kind: 'story' }],
  ['un castello di carte', 'it', { kind: 'story' }],
  ['una carta magica', 'it', { kind: 'story' }],
  ['una storia su un memory', 'it', { kind: 'story', confidence: 'sure' }],
  ['racconta di un orso che colleziona etichette', 'it', { kind: 'story', confidence: 'sure' }],
  ['a paper boat', 'en', { kind: 'story' }],
  ['the cards the wizard lost', 'en', { kind: 'story' }],
  ['a birthday card for grandma', 'en', { kind: 'story' }],
  ['a story with cards', 'en', { kind: 'story', confidence: 'sure' }],
  ['tell me a story about labels', 'en', { kind: 'story', confidence: 'sure' }],
  ['a fox who forgot her memory', 'en', { kind: 'story' }],
  ['', 'it', { kind: 'story', missing: ['idea'] }],
];

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
let ok = 0;
for (const [text, lang, want] of CASES) {
  const got = read(text, lang);
  const bad = Object.keys(want).filter(k => !same(got[k], want[k]));
  if (bad.length) fail(`"${text}": ${bad.map(k => `${k} ${JSON.stringify(got[k])}, expected ${JSON.stringify(want[k])}`).join('; ')}`);
  else ok++;
}
console.log(`${ok === CASES.length ? 'ok  ' : 'FAIL'} sentences: ${ok}/${CASES.length}`);

// Story ideas must stay stories.
const cases = JSON.parse(readFileSync(path.join(ROOT, 'tests/pictures/cases.json'), 'utf8'));
const html = readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const hints = [...html.matchAll(/hints:\s*\[([^\]]*)\]/g)].flatMap(m => JSON.parse('[' + m[1] + ']'));
const ideas = [...cases.ideas.map(r => [r[0], r[1]]), ...cases.stories.map(r => [r[0], r[1]]), ...hints.map(h => ['', h])];
let stories = 0;
for (const [lang, idea] of ideas) {
  const got = read(idea, lang || 'en');
  if (got.kind === 'story') stories++;
  else fail(`story idea "${idea}" read as ${got.kind}`);
}
console.log(`${stories === ideas.length ? 'ok  ' : 'FAIL'} story ideas stay stories: ${stories}/${ideas.length}`);

// The examples in the text box show each module, in this order.
const ORDER = ['story', 'memory', 'labels', 'story', 'cards', 'story', 'labels', 'memory'];
const examples = [...html.matchAll(/examples:\s*\[([^\]]*)\]/g)].map(m => JSON.parse('[' + m[1].replace(/,\s*$/, '') + ']'));
if (examples.length !== 2) fail(`expected the examples in two languages, found ${examples.length}`);
let ex = 0, exTotal = 0;
examples.forEach((list, li) => list.forEach((s, i) => {
  exTotal++;
  const got = read(s, li ? 'it' : 'en');
  if (got.kind !== ORDER[i]) fail(`example "${s}" read as ${got.kind}, shows ${ORDER[i]}`);
  else if (got.kind !== 'story' && got.missing.length && got.kind !== 'labels') fail(`example "${s}" misses ${got.missing}`);
  else ex++;
}));
console.log(`${ex === exTotal ? 'ok  ' : 'FAIL'} text box examples: ${ex}/${exTotal}`);

if (failures) { console.log(`\n${failures} failure(s).`); process.exit(1); }
console.log('\nEvery sentence is read as the module it asks for.');
