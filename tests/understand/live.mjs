// The same, with the real models: asks the deployed service a few sentences,
// one at a time, and prints who answered and what. Costs model quota, so it is
// run by hand, never in CI.
//
//   node tests/understand/live.mjs [origin] [service]      (the service must allow the origin)
//   node tests/understand/live.mjs http://localhost:8080 http://localhost:8788      (a Worker on this computer)
import { loadCore } from '../load-core.mjs';

const origin = process.argv[2] || 'https://tactbraille.com', service = process.argv[3];
const w = loadCore(['braille', 'print', 'lettering', 'outline', 'tactdoc', 'pictures', 'request', 'memory', 'labels', 'cards', 'story', 'mind']);
const { TACT } = w, pictures = Object.keys(w.core.SHAPE_PATHS);
// [sentence, language, kind, what must be true of the answer]
const ASK = [
  ['creami delle etichette riguardo il sale, il pepe e i limoni', 'it', 'labels', a => a.labels.join() === 'sale,pepe,limoni'],
  ['Ehm creami delle etichette da cucina | del sale pepe | e limoni', 'it', 'labels', a => a.labels.join() === 'sale,pepe,limoni'],
  ['fammi delle carte stile frutta', 'it', 'cards', a => a.cards.length >= 5 && a.cards.some(c => c.picture === 'apple')],
  ['un coso per giocare a trovare le coppie con le cose che volano', 'it', 'memory', a => a.cards.length >= 4 && a.cards.some(c => /bird|kite|airplane|butterfly/.test(c.picture))],
  ['etichette per la cucina', 'it', 'labels', a => a.proposed && a.labels.length >= 3],
  ['creami una storia rigaurdo un gatto sulal luna', 'it', 'story', () => true],
  ['un orso che colleziona etichette', 'it', 'story', () => true],
  ['asdf lkj qwe', 'it', 'unclear', () => true],
  ['un memory dei calciatori', 'it', 'memory', a => a.cards.length >= 4 && a.cards.every(c => /^(ball|goal|jersey|whistle|trophy|medal|sneaker|person_\w+)$/.test(c.picture))],
  ['some cards to learn farm animals', 'en', 'cards', a => a.language === 'en' && a.cards.length >= 5 && !a.cards.some(c => c.facts.some(f => /(^| )(ha|fa|è|il|la|di|dà|un|una)( |$)/.test(f)))],
];
let bad = 0;
for (const [text, lang, kind, right] of ASK) {
  const t0 = Date.now();
  let line = '', ok = false;
  try {
    const r = await fetch((service || TACT.cloudEndpoint) + '/understand', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin }, body: JSON.stringify({ text, lang, pictures }), signal: AbortSignal.timeout(30000) });
    const d = await r.json(), a = d.answer;
    ok = r.ok && a.kind === kind && right(a);
    line = r.ok ? `${d.provider} ${Date.now() - t0} ms  ${a.kind} "${a.title}" ${(a.labels || (a.cards || []).map(c => c.name + (c.facts ? ' (' + c.facts.join('; ') + ')' : ''))).join(', ')}` : `HTTP ${r.status} ${JSON.stringify(d).slice(0, 300)}`;
  } catch (e) { line = String(e.message); }
  if (!ok) bad++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}\n       ${line}`);
  await new Promise(r => setTimeout(r, 3500));   // inside the service's 20 a minute
}
console.log(bad ? `\n${bad} of ${ASK.length} not as expected` : '\nEvery sentence understood.');
process.exit(bad ? 1 : 0);
