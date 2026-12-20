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
// - The ideas that turn in the text box (ui/copy.js) give the module they
//   show, with a theme there are pictures for.

import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { loadCore, ROOT } from '../load-core.mjs';

const { TACT } = loadCore(['braille', 'print', 'lettering', 'outline', 'tactdoc', 'pictures', 'request', 'memory', 'cards']), { read } = TACT.request;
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
  ['fammi un memory', 'it', { kind: 'memory', topic: '', missing: ['topic'] }],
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
  ['etichette per cacao 70%, latte 1/2 litro, farina 00', 'it', { kind: 'labels', items: ['cacao 70%', 'latte 1/2 litro', 'farina 00'] }],
  ['etichette: sale/pepe, caffè + zucchero', 'it', { kind: 'labels', items: ['sale', 'pepe', 'caffè', 'zucchero'] }],
  ['labels for R&B, C++, rock', 'en', { kind: 'labels', items: ['R&B', 'C++', 'rock'] }],
  ['etichette per farina 1,5 kg, zucchero 0,5 kg e sale', 'it', { kind: 'labels', items: ['farina 1,5 kg', 'zucchero 0,5 kg', 'sale'] }],
  ['etichette per forno 180 °C, ore 8:30, CD/DVD', 'it', { kind: 'labels', items: ['forno 180 °C', 'ore 8:30', 'CD/DVD'] }],
  ['etichette: vitamina D3+K2, 5 €', 'it', { kind: 'labels', items: ['vitamina D3+K2', '5 €'] }],
  ['labels for 1.5 lb flour, 1,000 pieces, buttons', 'en', { kind: 'labels', items: ['1.5 lb flour', '1,000 pieces', 'buttons'] }],
  ['etichette 1,2,3', 'it', { kind: 'labels', items: ['1', '2', '3'] }],
  ['etichette sale/pepe/olio', 'it', { kind: 'labels', items: ['sale', 'pepe', 'olio'] }],
  ['etichette', 'it', { kind: 'labels', missing: ['items'] }],
  ['labels for spices', 'en', { kind: 'labels', topic: 'spices', missing: ['items'] }],
  ['labels for salt, pepper and sugar', 'en', { kind: 'labels', items: ['salt', 'pepper', 'sugar'] }],
  ['labels for my spices: salt, pepper, oregano', 'en', { kind: 'labels', topic: 'spices', items: ['salt', 'pepper', 'oregano'] }],
  ['a label for the coffee', 'en', { kind: 'labels', items: ['coffee'] }],
  ['labels for the kitchen: sugar, coffee, tea', 'en', { kind: 'labels', topic: 'kitchen', items: ['sugar', 'coffee', 'tea'] }],
  // labels as people say them: asking words, pauses ("|"), no commas
  ['Ehm, creami delle etichette da cucina per il sale, pepe e limoni', 'it', { kind: 'labels', topic: 'cucina', items: ['sale', 'pepe', 'limoni'], unsure: false }],
  ['Creami delle etichette da cucina | del sale pepe | e limoni', 'it', { kind: 'labels', topic: 'cucina', items: ['sale', 'pepe', 'limoni'], text: 'Creami delle etichette da cucina del sale pepe e limoni' }],
  ['scrivimi delle etichette per sale e pepe', 'it', { kind: 'labels', items: ['sale', 'pepe'] }],
  ['mi servono etichette per il sale il pepe e i limoni', 'it', { items: ['sale', 'pepe', 'limoni'], unsure: false }],
  ['etichette per sale grosso pepe nero noce moscata e farina', 'it', { items: ['sale grosso', 'pepe nero', 'noce moscata', 'farina'], unsure: false }],
  ['etichette per i bottoni | le foto della nonna | chiavi di casa', 'it', { items: ['bottoni', 'foto della nonna', 'chiavi di casa'] }],
  ['etichette per paprika dolce sale pepe', 'it', { items: ['paprika dolce sale pepe'], unsure: true }],
  ['mi servirebbero tre etichette una per il sale una per il pepe e una per lo zucchero', 'it', { items: ['sale', 'pepe', 'zucchero'] }],
  ['vorrei che mi facessi delle etichette per il sale', 'it', { topic: '', items: ['sale'], unsure: false }],
  ['etichette per i barattoli di sale e pepe', 'it', { topic: 'barattoli', items: ['sale', 'pepe'] }],
  ['vorrei delle etichette per i libri di scuola', 'it', { topic: 'libri di scuola', items: [], missing: ['items'] }],
  ['etichette per Marco', 'it', { items: ['Marco'], unsure: true }],
  ['etichette con scritto Marco e Lucia', 'it', { items: ['Marco', 'Lucia'], unsure: false }],
  ['etichette per pasta di semola, riso rosso, farina tipo 0', 'it', { items: ['pasta di semola', 'riso rosso', 'farina tipo 0'], unsure: false }],
  ['mi fai delle etichette', 'it', { kind: 'labels', items: [], missing: ['items'] }],
  ['um can you make me some labels for my kitchen with salt pepper and olive oil', 'en', { kind: 'labels', topic: 'kitchen', items: ['salt', 'pepper', 'olive oil'] }],
  ['I need labels for the salt the pepper and the tea', 'en', { items: ['salt', 'pepper', 'tea'] }],
  ['write me some labels for coffee and tea', 'en', { kind: 'labels', items: ['coffee', 'tea'] }],
  ['mi crei delle etichette per la cucina tipo sale zucchero e caffè', 'it', { topic: 'cucina', items: ['sale', 'zucchero', 'caffè'] }],
  ['ho bisogno di etichettare il sale e il pepe', 'it', { kind: 'labels', items: ['sale', 'pepe'], unsure: false }],
  ['vorrei etichettare i barattoli della cucina', 'it', { kind: 'labels', items: [], missing: ['items'] }],
  ['etichette per i vasetti | quella del sale | e quella del pepe', 'it', { topic: 'vasetti', items: ['sale', 'pepe'] }],
  ['delle etichette in braille per il sale e il pepe', 'it', { items: ['sale', 'pepe'], unsure: false }],
  ['delle etichette tattili per la cucina con scritto sale e pepe', 'it', { topic: 'cucina', items: ['sale', 'pepe'], unsure: false }],
  ['braille labels for sugar and flour', 'en', { topic: '', items: ['sugar', 'flour'] }],
  ['label the salt and the pepper', 'en', { kind: 'labels', items: ['salt', 'pepper'] }],
  // games and cards as people say them
  ['vorrei giocare a memory con la frutta', 'it', { kind: 'memory', topic: 'frutta' }],
  ['facciamo un memory del bosco con sei coppie', 'it', { kind: 'memory', topic: 'bosco', count: { n: 6, unit: 'pairs' } }],
  ['I want to play memory with animals', 'en', { kind: 'memory', topic: 'animals' }],
  ['vorrei delle carte da gioco con gli insetti', 'it', { kind: 'cards', topic: 'insetti' }],
  ['ehm creami un memory con gli animali | della fattoria', 'it', { kind: 'memory', topic: 'animali della fattoria' }],
  ['vorrei delle carte da collezione sugli insetti', 'it', { kind: 'cards', topic: 'insetti' }],
  ['please make a memory game about the sea', 'en', { kind: 'memory', topic: 'sea' }],
  // nothing asked yet
  ['creami delle', 'it', { kind: 'story', missing: ['idea'] }],
  ['ehm, allora...', 'it', { kind: 'story', missing: ['idea'] }],
  ['I want', 'en', { kind: 'story', missing: ['idea'] }],
  // collectible cards
  ['carte da collezione degli animali del bosco', 'it', { kind: 'cards', confidence: 'sure', topic: 'animali del bosco' }],
  ['carte collezionabili sui pianeti', 'it', { kind: 'cards', confidence: 'sure', topic: 'pianeti' }],
  ['figurine dei dinosauri', 'it', { kind: 'cards', confidence: 'sure', topic: 'dinosauri' }],
  ['carte degli animali', 'it', { kind: 'cards', confidence: 'guess', topic: 'animali' }],
  ['carte sullo sport', 'it', { kind: 'cards', topic: 'sport' }],
  ['un memory sugli strumenti musicali', 'it', { kind: 'memory', topic: 'strumenti musicali' }],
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
  ['una bambina che gioca a memory con il nonno', 'it', { kind: 'story' }],
  ['il sale e il pepe che diventano amici', 'it', { kind: 'story' }],
  ['un orso che colleziona etichette', 'it', { kind: 'story' }],
  ['allora vorrei una storia su un memory', 'it', { kind: 'story', confidence: 'sure' }],
  ['write about a fox who plays the memory game', 'en', { kind: 'story' }],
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
const html = readFileSync(path.join(ROOT, 'ui/copy.js'), 'utf8');
const hints = [...html.matchAll(/hints:\s*\[([^\]]*)\]/g)].flatMap(m => JSON.parse('[' + m[1] + ']'));
const ideas = [...cases.ideas.map(r => [r[0], r[1]]), ...cases.stories.map(r => [r[0], r[1]]), ...hints.map(h => ['', h])];
let stories = 0;
for (const [lang, idea] of ideas) {
  const got = read(idea, lang || 'en');
  if (got.kind === 'story') stories++;
  else fail(`story idea "${idea}" read as ${got.kind}`);
}
console.log(`${stories === ideas.length ? 'ok  ' : 'FAIL'} story ideas stay stories: ${stories}/${ideas.length}`);

// The ideas that turn in the text box, grouped by the module they show: each is
// read as that module, and games and cards name a theme there is.
const groups = [...html.matchAll(/examples:\s*(\{[^}]*\})/g)].map(m => vm.runInNewContext('(' + m[1] + ')'));
if (groups.length !== 2) fail(`expected the examples in two languages, found ${groups.length}`);
let ex = 0, exTotal = 0;
groups.forEach((g, li) => Object.entries(g).forEach(([kind, list]) => {
  if (list.length < 6) fail(`only ${list.length} ${kind} examples`);
  for (const s of list) {
    exTotal++;
    const lang = li ? 'it' : 'en', got = read(s, lang), made = kind === 'memory' || kind === 'cards' ? TACT[kind].fromRequest(got) : null;
    if (got.kind !== kind) fail(`example "${s}" read as ${got.kind}, shows ${kind}`);
    else if (got.language !== lang) fail(`example "${s}" read in ${got.language}`);
    else if (made && !made.ok) fail(`example "${s}": ${made.reason}`);
    else ex++;
  }
}));
console.log(`${ex === exTotal ? 'ok  ' : 'FAIL'} text box examples: ${ex}/${exTotal}`);

for (const [typed, want] of [['sale, pepe;olio\nfarina 1,5 kg\n\n', 'sale|pepe|olio|farina 1,5 kg'], ['1,2,3', '1|2|3'], ['latte 0,5\nore 8:30', 'latte 0,5|ore 8:30']]) {
  const got = TACT.request.list(typed).join('|');
  if (got !== want) fail(`typed list ${JSON.stringify(typed)} read as ${got}`);
}

if (failures) { console.log(`\n${failures} failure(s).`); process.exit(1); }
console.log('\nEvery sentence is read as the module it asks for.');
