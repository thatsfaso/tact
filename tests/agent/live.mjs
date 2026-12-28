// The conversation with the real models: asks the deployed service for the
// next action on sentences said after something was made, one at a time, and
// prints who answered and what. Costs model quota, so it is run by hand, never
// in CI. Run it more than once: one good run proves nothing.
//
//   node tests/agent/live.mjs [origin] [service]
import { loadCore } from '../load-core.mjs';

const origin = process.argv[2] || 'https://tactbraille.com', service = process.argv[3];
const w = loadCore(['braille', 'print', 'lettering', 'outline', 'tactdoc', 'pictures', 'request', 'memory', 'labels', 'cards', 'art', 'story', 'sheet', 'mind', 'agent']);
const { TACT } = w, A = TACT.agent;

// What is made, as the page would have it, and what was said last.
async function state(lang, first, pending) {
  const s = A.create(lang);
  if (first === STORY) {
    const doc = TACT.doc.fromStory([{ text: 'Un gatto aveva paura del buio, finché un gufo gli mostrò la luna.', illustrated: true, shape: 'cat_sitting', src: null }], { language: 'it', grade: 1, idea: 'un gatto che ha paura del buio', title: 'tact' });
    A.made(s, { req: { kind: 'story', language: 'it', idea: 'un gatto che ha paura del buio' }, doc, reliefs: {} });
    return s;
  }
  const req = TACT.request.read(first, lang), r = TACT[req.kind].fromRequest(req);
  A.made(s, { req, doc: r.doc, reliefs: {} });
  if (pending) s.pending = pending;
  return s;
}
const STORY = 'story';
const PANTRY = 'etichette per la dispensa: zucchero, farina, caffè', BREAD = 'una scheda per il pane: farina 500 grammi, acqua 350 ml, sale 10 grammi';
// [first sentence, language, pending, sentence, what must be true of the action]
const ASK = [
  [PANTRY, 'it', null, 'mettimi pure quella roba per lavarsi i denti', a => a.do === 'add' && a.items.length <= 2 && /dentifricio|spazzolino/i.test(a.items.join())],
  [PANTRY, 'it', null, 'no aspetta, il caffè non serve', a => a.do === 'remove' && /caff/.test(a.items.join())],
  [PANTRY, 'it', null, 'le vorrei sulla barretta braille', a => a.do === 'save' && a.format === 'brf'],
  [PANTRY, 'it', null, 'chiamale cucina della nonna', a => a.do === 'title' && /nonna/.test(a.text)],
  [PANTRY, 'it', null, 'prenotami un tavolo al ristorante', a => a.do === 'cant'],
  [PANTRY, 'it', null, 'adesso un memory con gli animali del bosco', a => a.do === 'make' && /bosco/.test(a.text)],
  [PANTRY, 'it', { do: 'save', format: 'stl', sure: true }, 'quanto ci mette?', a => a.do === 'time'],
  [PANTRY, 'it', null, 'metti il miele al posto dello zucchero', a => a.do === 'add' && /miele/.test(a.items.join()) && /zucchero/.test((a.instead || []).join())],
  [BREAD, 'it', null, 'mettici anche lievito 7 grammi', a => a.do === 'add' && /lievito 7 g/.test(a.items.join())],
  [BREAD, 'it', null, 'la vorrei piccola, in plastica', a => (a.do === 'on' && a.on === 'card') || (a.do === 'save' && a.format === 'stl')],
  ['a memory game with farm animals', 'en', null, 'swap the pig for a giraffe', a => a.do === 'add' && /giraffe/.test(a.items.join()) && /pig/.test((a.instead || []).join())],
  ['a memory game with farm animals', 'en', null, 'what did you make?', a => a.do === 'read'],
  [STORY, 'it', null, 'aggiungi anche un drago', a => (a.do === 'add' && /drago/.test(a.items.join())) || (a.do === 'make' && /drago/.test(a.text))],
  [STORY, 'it', null, 'la vorrei sulla barretta braille', a => a.do === 'save' && a.format === 'brf'],
];
let bad = 0, modelBad = 0;
for (const [first, lang, pending, text, right] of ASK) {
  const s = await state(lang, first, pending), t0 = Date.now();
  let line = '', ok = false;
  try {
    const r = await fetch((service || TACT.cloudEndpoint) + '/understand', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin },
      body: JSON.stringify({ text, lang, turn: A.summary(s), pictures: [] }), signal: AbortSignal.timeout(30000) });
    const d = await r.json(), ms = Date.now() - t0, a = d.answer && A.check(d.answer);
    // what Tact does in the end: the model's action, unless the person's own words say otherwise
    const done = await A.turn(s, text, () => d.answer);
    ok = r.ok && right(done.action);
    if (r.ok && !(a && right(a))) modelBad++;
    line = r.ok ? `${d.provider} ${ms} ms  ${JSON.stringify(d.answer)}${done.by === 'rules' ? `\n       the rules: ${JSON.stringify(done.action)}` : ''}` : `HTTP ${r.status} ${JSON.stringify(d).slice(0, 300)}`;
  } catch (e) { line = String(e.message); }
  if (!ok) bad++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}\n       ${line}`);
  await new Promise(r => setTimeout(r, 3500));   // inside the service's 20 a minute
}
console.log(`\nthe model alone: ${ASK.length - modelBad} of ${ASK.length}; with the rules: ${ASK.length - bad} of ${ASK.length}`);
process.exit(bad ? 1 : 0);
