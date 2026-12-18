// Listening (core/listen.js) against the habits of real browsers, played by a
// made-up speech recognizer: no microphone is used.
//
//   node tests/listen/check.mjs
//
// Each scene says what the recognizer does and what Tact must understand. The
// sentence must come back once, whole, with its words apart.

import { loadCore } from '../load-core.mjs';

const { TACT } = loadCore(['request', 'listen']);
let failures = 0, scenes = 0;
const fail = (msg) => { failures++; console.log('  FAIL ' + msg); };

// A recognizer that plays a script: one list of steps per time it is opened.
// steps: [ms, 'result', [[words, final], ...]] | [ms, 'end'] | [ms, 'error', name];
// onStop: the steps that follow the person's tap on stop.
function fakeSR(turns, log) {
  let turn = 0;
  return class {
    start() { log.starts++; this.mine = turns[turn++] || { steps: [[30, 'error', 'no-speech'], [5, 'end']] }; if (this.mine.throws) throw new Error('no gesture'); this.play(this.mine.steps || []); }
    stop() { clearTimeout(this.t); this.play(this.mine.onStop || [[5, 'end']]); }
    abort() { clearTimeout(this.t); log.aborts++; }
    play(steps) {
      const [s, ...rest] = steps; if (!s) return;
      this.t = setTimeout(() => {
        if (s[1] === 'result') this.onresult && this.onresult({ resultIndex: 0, results: s[2].map(([transcript, isFinal]) => Object.assign([{ transcript }], { isFinal })) });
        if (s[1] === 'error') this.onerror && this.onerror({ error: s[2] });
        if (s[1] === 'end') this.onend && this.onend();
        this.play(rest);
      }, s[0]);
    }
  };
}
async function scene(name, turns, stopAfter, want) {
  scenes++;
  const log = { starts: 0, aborts: 0, ends: 0 };
  const r = await new Promise((ok) => {
    const ear = TACT.listen.start({ lang: 'it-IT', Recognition: fakeSR(turns, log), onEnd: (x) => { log.ends++; ok(x); } });
    if (stopAfter != null) setTimeout(() => { ear.stop(); ear.stop(); }, stopAfter);
    setTimeout(() => ok({ text: '(nothing came back)' }), 5000);
  });
  await new Promise(ok => setTimeout(ok, 400));            // a late event must not answer twice
  if (log.ends !== 1) fail(`${name}: answered ${log.ends} times`);
  for (const k of Object.keys(want)) {
    const got = k === 'starts' ? log.starts : k === 'items' ? TACT.request.read(r.spoken, 'it').items : r[k];
    if (JSON.stringify(got) !== JSON.stringify(want[k])) fail(`${name}: ${k} is ${JSON.stringify(got)}, expected ${JSON.stringify(want[k])}`);
  }
}

await Promise.all([
  scene('Chrome: pieces with a space, last words after stop',
    [{ steps: [[20, 'result', [['creami delle', false]]], [20, 'result', [['creami delle etichette', true], [' per il sale', false]]]],
      onStop: [[60, 'result', [['creami delle etichette', true], [' per il sale e il pepe', true]]], [10, 'end']] }], 80,
    { text: 'creami delle etichette per il sale e il pepe', reason: 'stopped', starts: 1, items: ['sale', 'pepe'] }),
  scene('Safari: no spaces, a capital at each pause (the sentence that came out wrong)',
    [{ steps: [[20, 'result', [['Ehm creami delle etichette da cucina', true], ['Del sale pepe', true], ['E limoni', false]]]], onStop: [[10, 'end']] }], 60,
    { text: 'creami delle etichette da cucina del sale pepe e limoni', items: ['sale', 'pepe', 'limoni'] }),
  scene('Safari: says it has ended, then gives the last words',
    [{ steps: [[20, 'result', [['Un memory', false]]]], onStop: [[10, 'end'], [100, 'result', [['Un memory di frutta', true]]]] }], 60,
    { text: 'Un memory di frutta' }),
  scene('Safari: never ends after stop',
    [{ steps: [[20, 'result', [['Un gatto sulla luna', false]]]], onStop: [] }], 60, { text: 'Un gatto sulla luna', reason: 'stopped' }),
  scene('Android: every piece repeats all that was said',
    [{ steps: [[20, 'result', [['etichette', true], ['etichette per', true], ['etichette per il tè', true]]]] }], 60, { text: 'etichette per il tè', items: ['tè'] }),
  scene('the browser closes the microphone during a pause: the sentence goes on',
    [{ steps: [[20, 'result', [['Ehm creami delle', true]]], [10, 'end']] },
      { steps: [[40, 'result', [['Etichette per zucchero', true]]], [10, 'end']] },
      { steps: [[40, 'result', [['Farina', true]]]] }], 220,
    { text: 'creami delle etichette per zucchero farina', starts: 3, items: ['zucchero', 'farina'] }),
  scene('a long silence ends it without a tap',
    [{ steps: [[20, 'result', [['carte degli animali', true]]], [10, 'end']] }, { steps: [[60, 'error', 'no-speech'], [5, 'end']] }], null,
    { text: 'carte degli animali', reason: 'silence' }),
  scene('opening again is refused: what was said is kept',
    [{ steps: [[20, 'result', [['un robot', true]]], [10, 'end']] }, { throws: true }], null, { text: 'un robot', reason: 'silence' }),
  scene('microphone blocked: one answer, not two', [{ steps: [[10, 'error', 'not-allowed'], [5, 'end']] }], null, { text: '', reason: 'blocked' }),
  scene('no network', [{ steps: [[10, 'error', 'network'], [5, 'end']] }], null, { text: '', reason: 'failed', starts: 1 }),
  scene('stop without a word', [{ steps: [], onStop: [[10, 'end']] }], 40, { text: '', reason: 'stopped' }),
]);

// Joining pieces.
const J = (...p) => TACT.listen.join(p).text;
const same = (got, want) => { scenes++; if (got !== want) fail(`join: "${got}", expected "${want}"`); };
same(J('uhm', 'a fox', 'I know'), 'a fox I know');
same(J('Mmm, un drago,', 'ehm…', 'Che ha paura'), 'un drago, che ha paura');
same(J('C\'era una volta.', 'Un gatto'), 'C\'era una volta. Un gatto');
same(J('un hamster', 'e mamma'), 'un hamster e mamma');
same(J(), '');

console.log(`${failures ? 'FAIL' : 'ok  '} ${scenes} scenes: browsers that split, repeat, close early or answer late`);
process.exit(failures ? 1 : 0);
