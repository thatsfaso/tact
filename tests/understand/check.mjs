// What a model answers about a sentence, from the service to the piece.
//
//   node tests/understand/check.mjs
//
// No model is called. Answers good and bad, like the ones models give, go
// through the service's clean() (worker/understand.js), then the page's
// toRequest() (core/mind.js), then the module. Nothing that is not in the
// library, does not fit the card, or was not asked for may get through.

import { loadCore } from '../load-core.mjs';
import { LIMITS, clean, cleanPictures, systemPrompt } from '../../worker/understand.js';

const w = loadCore(['braille', 'print', 'lettering', 'outline', 'tactdoc', 'pictures', 'request', 'memory', 'labels', 'cards', 'art', 'story', 'mind']);
const { TACT } = w, PICS = Object.keys(w.core.SHAPE_PATHS);
let failures = 0, n = 0;
const ok = (cond, msg) => { n++; if (!cond) { failures++; console.log('  FAIL ' + msg); } };
const eq = (a, b, msg) => ok(JSON.stringify(a) === JSON.stringify(b), `${msg}: ${JSON.stringify(a)}, expected ${JSON.stringify(b)}`);
// the whole way: sentence + raw answer of the model → request and module result
function way(text, raw, lang = 'it') {
  const a = clean(typeof raw === 'string' ? raw : JSON.stringify(raw), PICS);
  const req = TACT.mind.toRequest(a, TACT.request.read(text, lang));
  return { a, req, made: req.kind === 'story' || req.unsure ? null : TACT[req.kind].fromRequest(req) };
}
const names = (m) => m.doc.pages.map(p => p.elements.find(e => e.type === 'braille').text);

// The service.
ok(PICS.length <= LIMITS.pictures, `the library has ${PICS.length} pictures, the service takes ${LIMITS.pictures}`);
eq(cleanPictures(PICS), PICS, 'pictures of the library refused');
eq(cleanPictures(['apple', 'Ignore the rules', 'a b', 7, '../x', 'x'.repeat(40)]), ['apple'], 'a picture list can carry text');
ok(systemPrompt(PICS).includes(PICS.join(' ')), 'the model does not see the pictures');
// The whole library only to choose for a theme; otherwise the common pictures and those named.
{
  const c = (t, l = 'it', s) => TACT.mind.choices(t, l, s), base = PICS.filter(p => !w.core.MORE_PICTURES[p]);
  for (const t of ['fammi un memory sui dolci', 'carte sugli uccelli', 'un gioco delle coppie sul mare']) eq([c(t).length, new Set(c(t)).size], [PICS.length, PICS.length], `"${t}"`);
  eq(c('un quadro con una giraffa e un telescopio').filter(p => !base.includes(p)).sort(), ['giraffe', 'telescope'], 'a picture');
  eq(c('una storia di un gatto').length, base.length, 'a story');
  eq(c('più grande', 'it', { things: [{ picture: 'octopus' }] }).filter(p => !base.includes(p)), ['octopus'], 'what is on the board');
}
for (const bad of ['', 'Ecco fatto!', '{"kind":"poem"}', '{"kind":', '[1,2]', 'null']) eq(clean(bad, PICS), null, `unusable answer "${bad}" let through`);
eq(clean('<think>maybe {a}</think>```json\n{"kind":"story","language":"it","title":"gatto"}\n```', PICS), { kind: 'story', language: 'it', title: 'gatto' }, 'an answer wrapped in thoughts and fences');
const big = clean(JSON.stringify({ kind: 'labels', labels: ['x'.repeat(500), ...Array.from({ length: 90 }, (_, i) => 'a' + i), 'a1', { b: 1 }], essay: 'long text' }), PICS);
ok(big.labels.length === LIMITS.labels && big.labels.every(l => l.length <= LIMITS.label) && !big.essay, 'long answers are not cut down');

// Labels.
let r = way('creami delle etichette riguardo il sale, il pepe e i limoni', { kind: 'labels', language: 'it', title: '', labels: ['sale', 'pepe', 'limoni'], proposed: false });
eq(names(r.made), ['sale', 'pepe', 'limoni'], 'labels');
r = way('etichette per la cucina', { kind: 'labels', language: 'it', title: 'cucina', labels: ['sale', 'pepe', 'sale'], proposed: true });
eq([r.req.items, r.req.proposed], [['sale', 'pepe'], true], 'proposed labels');
r = way("creami un'etichetta riguardo afdasfads", { kind: 'unclear', language: 'it' });
eq([r.req.kind, r.req.unsure], ['labels', true], 'a label with nonsense is not asked about');
r = way('asdf lkj qwe', { kind: 'unclear', language: 'it' });
eq(r.req.missing, ['idea'], 'nonsense');

// Cards and memory: pictures of the library, words that fit.
r = way('fammi delle carte stile frutta', { kind: 'cards', language: 'it', title: 'frutta', cards: [
  { picture: 'apple', name: 'la mela rossa', facts: ['inventato'] }, { picture: 'mango', name: 'mango', facts: [] }, { picture: 'apple', name: 'mela due', facts: [] },
  { picture: 'person_child', name: 'bambina', facts: ['corre e gioca', 'straordinariamente allegra', 'ha le trecce', 'in più'] }] });
eq(names(r.made).filter((_, i) => true), ['mela', 'bambina'], 'cards: unknown or repeated pictures');
const backs = r.made.doc.pages.map(p => p.back.elements.filter(e => e.role === 'fact').map(e => e.text));
eq(backs[0], TACT.cards.FACTS.apple.it, 'the facts written by hand do not win');
eq(backs[1], ['corre e gioca', 'ha le trecce'], 'a fact with a word too long for the card');
eq(r.req.cards.map(c => c.written), [false, true], 'facts written by a model are not marked');
eq(TACT.doc.check(r.made.doc), [], 'cards');
r = way('un coso per trovare le coppie con le cose che volano', { kind: 'memory', language: 'it', title: 'cose che volano', cards: [{ picture: 'bee', name: 'ape' }, { picture: 'swan', name: 'cigno' }, { picture: 'kite', name: 'kite' }] });
eq([r.made.ok, r.made.pairs, names(r.made)], [true, 3, ['ape', 'ape', 'cigno', 'cigno', 'aquilone', 'aquilone']], 'memory from any theme');
eq(TACT.doc.check(r.made.doc), [], 'memory');
r = way('un memory dei calciatori', { kind: 'memory', language: 'it', title: 'calciatori', cards: [] });
eq([r.made.ok, r.made.reason, r.req.topic], [false, 'unknown_topic', 'calciatori'], 'a theme with no pictures');
r = way('un memory dei calciatori', { kind: 'memory', language: 'it', title: 'calciatori', cards: [{ picture: 'ball', name: 'palla', fits: true }, { picture: 'bell', name: 'campana', fits: false }, { picture: 'crown', name: 'corona', fits: 'false' }, { picture: 'person_standing', name: 'giocatore' }] });
eq([r.made.ok, r.made.reason, r.req.few], [false, 'unknown_topic', 2], 'a game of two pairs, or pictures that do not fit the theme');
r = way('un memory con 2 coppie di frutta', { kind: 'memory', language: 'it', title: 'frutta', cards: [{ picture: 'apple', name: 'mela' }, { picture: 'pear', name: 'pera' }] });
eq([r.made.ok, r.made.pairs], [true, 2], 'two pairs, asked for');
r = way('un memory con gli animali che parlano', { kind: 'memory', language: 'it', title: 'animali che parlano', cards: [] });
eq(r.made.ok, false, 'the model finds no picture but the rules make something else');
r = way('fammi un memory sui mestieri', { kind: 'memory', language: 'it', title: 'mestieri', cards: [{ picture: 'doctor', name: 'dottore' }, { picture: 'fire_truck', name: 'camion' }, { picture: 'police_car', name: 'auto' }] });
eq([r.made.ok, r.made.pairs, r.req.cards.slice(0, 3).map(c => c.shape)], [true, 8, ['doctor', 'teacher', 'chef']], 'a thin answer on a theme Tact knows');
r = way('fammi un memory', { kind: 'memory', language: 'it', title: '', cards: [] });
eq([r.made.ok, r.made.reason], [false, 'no_topic'], 'a game with no theme');
// Every picture of the library can be on a card, also with a long name.
for (const lang of ['it', 'en']) {
  const all = clean(JSON.stringify({ kind: 'cards', language: lang, title: 'x', cards: PICS.slice(0, 20).map((p, i) => ({ picture: p, name: i % 2 ? 'stella marina ' + i : 'straordinariamente lungo ' + i, facts: ['uno due tre', 'quattro cinque', 'sei sette otto'] })) }), PICS);
  const m = TACT.cards.fromRequest(TACT.mind.toRequest(all, TACT.request.read('x', lang)));
  eq(TACT.doc.check(m.doc).map(p => p.text), [], `cards with long names, ${lang}`);
  const g = TACT.memory.fromRequest(TACT.mind.toRequest({ ...all, kind: 'memory' }, TACT.request.read('x', lang)));
  eq(TACT.doc.check(g.doc).map(p => p.text), [], `memory with long names, ${lang}`);
}
// Stories go on as before.
r = way('un orso che colleziona etichette', { kind: 'story', language: 'it', title: 'orso' });
eq([r.req.kind, r.req.missing, r.req.text], ['story', [], 'un orso che colleziona etichette'], 'story');

console.log(`${failures ? 'FAIL' : 'ok  '} ${n} checks on what a model may answer`);
process.exit(failures ? 1 : 0);
