// From a video to braille (tools/video.mjs) and the sheet it ends in
// (core/sheet.js), without a model: a stand-in for the Antigravity command line
// gives fixed, invented answers and keeps what it was asked.
//
//   node tests/video/check.mjs
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { ROOT } from '../load-core.mjs';
import { checkSTL } from '../stl.mjs';
import * as M from '../../tools/make.mjs';
import * as V from '../../tools/video.mjs';

let failures = 0, n = 0;
const ok = (t, what) => { n++; if (!t) { failures++; console.log('FAIL ' + what); } };
const refused = async (f, re, what) => { try { await f(); ok(false, what + ' was accepted'); } catch (e) { ok(e instanceof M.Refused && re.test(e.message), `${what}: ${e.message}`); } };
const DOC = M.TACT.doc;
delete process.env.GEMINI_API_KEY; delete process.env.TACT_GEMINI_KEY;   // never the real Gemini here

// ── The sheet ────────────────────────────────────────────────────────────────
const card = await M.makeSheet({ on: 'card', language: 'it', title: 'pane', text: 'pane\nfarina 500 g\nacqua 350 ml\n\nforno 220 °C 25 minuti' });
const cp = card.doc.pages[0];
ok(cp.elements.length === 4 && cp.size_mm[0] < 130 && !card.notes.length && !checkSTL(DOC.toSTL(card.doc, 0, {}), { bed: [150, 3], maxZ: 150 }).problems.length, 'card: size, notes or mesh');
const twelve = Array.from({ length: 12 }, (_, i) => 'riga ' + 'abcdefghijkl'[i]).join('\n');
const tall = await M.makeSheet({ on: 'card', language: 'it', title: 'x', text: 'titolo\n' + twelve });
ok(tall.doc.pages[0].size_mm[1] === 146 && !tall.notes.length, 'card: 13 lines must fit');
await refused(() => M.makeSheet({ on: 'card', language: 'it', title: 'x', text: 'titolo\n' + twelve + '\naltra' }), /14 lines of braille, at most 13/, 'a card too tall');
await refused(() => M.makeSheet({ on: 'paper', language: 'it', title: 'x', text: 'sale ?? 10 g / 12 g' }), /"\?\?"/, 'an undecided line');
await refused(() => M.makeSheet({ on: 'paper', language: 'it', title: 'x', text: ' \n ' }), /empty/, 'an empty sheet');
const longText = 'titolo\n\npassi\n' + Array.from({ length: 16 }, (_, i) => `${i + 1} copri l'impasto con un panno pulito e lascialo riposare al caldo per due ore intere`).join('\n') + '\n\nalla fine\n' + 'parola '.repeat(140).trim();
const paper = await M.makeSheet({ on: 'paper', language: 'it', title: 'lungo', text: longText });
ok(paper.doc.pages.length > 3 && !paper.notes.length && paper.doc.pages.every((_, i) => !DOC.renderPage(paper.doc, i, {}).overflow.length), 'paper: ' + paper.notes.join());
const words = (d) => d.pages.flatMap(p => p.elements.filter(e => e.text).map(e => e.text)).join(' ');
ok(words(paper.doc) === longText.split(/\s+/).join(' '), 'paper: words lost or moved');
paper.doc.pages.forEach((p, i) => { const e = p.elements.filter(x => x.text).at(-1); if (e.text === 'alla fine' || e.text === 'passi') ok(false, `paper: page ${i + 1} ends with a heading`); });
const brf = DOC.toBRF(paper.doc).split('\r\n');
ok(brf[0] === 'TITOLO' && brf[1] === '' && brf[2] === 'PASSI' && /^#A COPRI/.test(brf[3]) && /^  \S/.test(brf[4]) && brf.every(l => l.length <= 40), 'BRF: spaces, hanging lines or width');
const cost = M.cost(paper);
ok(cost.grams === 0 && cost.swell_sheets === paper.doc.pages.length, 'paper: cost');
await refused(() => M.save(paper, ['stl'], '/nowhere'), /for paper/, 'a paper sheet in plastic');

// ── Amounts and code ─────────────────────────────────────────────────────────
const eq = (a, b) => JSON.stringify(V.amount(a)) === JSON.stringify(V.amount(b));
for (const [a, b] of [['1,5 kg', '1.5 chili'], ['2 ore', '2 h'], ['500 grammi', '500g'], ['½ cucchiaino', '1/2 tsp'], ['220 °C', '220 gradi'], ['1.200 g', '1200 g'], ['25 minuti', '25 min'], ['2 cucchiai', '2 tbsp']]) ok(eq(a, b), `"${a}" and "${b}" are the same amount`);
for (const [a, b] of [['180 °C', '200 °C'], ['7 g', '7 kg'], ['1 cucchiaio', '1 cucchiaino'], ['350 ml', '35 ml']]) ok(!eq(a, b), `"${a}" and "${b}" are not the same amount`);
ok(V.sameCode('a:\n    b\n\n', 'a:  \r\n    b') && !V.sameCode('a:\n    b', 'a:\n  b'), 'code: indentation counts, blank ends do not');
ok(V.titleLine('Garlic Chili Oil Spaghetti') === 'garlic chili oil spaghetti' && V.titleLine('Teorema di Pitagora') === 'teorema di Pitagora' && V.titleLine('How To Use NASA Data') === 'how to use NASA data' && V.titleLine('Pane') === 'pane', 'titles in title case');
const taken = new Set();
ok(V.codeName('../../.zshrc', taken) === 'code.txt' && V.codeName('src/media.py', taken) === 'media.py' && V.codeName('media.py', taken) === 'media-2.py' && V.codeName('run.command', taken) === 'run.txt' && V.codeName('', taken) === 'code-2.txt', 'code names: ' + [...taken]);
const odd = V.tidy({ kind: 'rm', title: 'a\u0007b'.repeat(99), things: [null, 'x', { name: '' }, { name: 'sale', amount: 10, at: 'now' }], steps: 'no', code: [{ text: 'x\u001b[31m' }], missing: [1, {}, 'a.'] });
ok(odd.kind === 'talk' && odd.title.length <= 60 && !/\u0007/.test(odd.title) && odd.things.length === 1 && odd.things[0].amount === '10' && !odd.things[0].at && !odd.steps.length && odd.code[0].text === 'x[31m' && odd.missing.length === 2, 'tidy: ' + JSON.stringify(odd).slice(0, 300));

// ── The whole way, with the stand-in ─────────────────────────────────────────
const dir = mkdtempSync(path.join(tmpdir(), 'tact-video-test-')), fake = path.join(dir, 'agy'), film = path.join(dir, 'il mio (video).mp4');
writeFileSync(film, 'not really a video');
writeFileSync(fake, `#!${process.execPath}
const fs = require('fs'), a = process.argv, d = ${JSON.stringify(dir)}, p = a[a.indexOf('-p') + 1], second = p.includes('Questions:');
fs.appendFileSync(d + '/asked.jsonl', JSON.stringify({ settings: a[a.indexOf('--settings') + 1], p, cwd: process.cwd(), files: fs.readdirSync('.') }) + '\\n');
process.stdout.write(JSON.parse(fs.readFileSync(d + '/answers.json', 'utf8'))[second ? 1 : 0]);
`);
chmodSync(fake, 0o755); process.env.TACT_AGY = fake;
const asked = () => readFileSync(path.join(dir, 'asked.jsonl'), 'utf8').trim().split('\n').map(l => JSON.parse(l));
const go = async (first, second, language = 'it') => {
  rmSync(path.join(dir, 'asked.jsonl'), { force: true });
  writeFileSync(path.join(dir, 'answers.json'), JSON.stringify([first, second].map(x => (typeof x === 'string' ? x : 'Here it is:\n```json\n' + JSON.stringify(x) + '\n```'))));
  const r = await V.fromVideo(film, { language, out: path.join(dir, 'out') }), text = (f) => readFileSync(path.join(r.dir, f), 'utf8');
  return { ...r, text };
};
const recipe = {
  kind: 'hands', title: 'Torta di prova', goal: 'Una torta.', makes: 'per 6 persone',
  things: [{ name: 'Melanzane lunghe', short: 'melanzane', amount: '3, 1,2 kg', amount_source: 'both', at: '00:10' }, { name: 'Farina', short: 'farina', amount: '500 g', amount_source: 'shown', at: '00:12' }, { name: 'Sale', short: 'sale', amount: '10 g', amount_source: 'shown', at: '00:14' }, { name: 'Teglia', short: 'teglia', amount: '' }],
  steps: [{ do: 'Impasta tutto', numbers: [], done_when: 'non si attacca alle dita', by: 'touch', at: '00:20' }, { do: 'Copri', numbers: [{ what: 'riposo', value: '2 ore' }], at: '00:30' }, { do: 'Monta la teglia', numbers: [{ what: 'strati', value: '4' }], at: '00:40' }, { do: 'Inforna', numbers: [{ what: 'cottura', value: '25 min' }, { what: 'forno', value: '180 °C', also: '200 °C' }], done_when: 'è dorata', by: 'sight', at: '00:50' }],
  code: [], points: [], look_only: [{ said: 'questo colore', seen: 'un rettangolo dorato', at: '00:50' }], missing: ['La misura della teglia.'],
};
const look = { answers: [{ n: 1, screen: '1,2 kg', voice: '3' }, { n: 2, screen: '500 grammi', voice: '' }, { n: 3, screen: '12 g', voice: 'un pizzico' }, { n: 4, screen: '', voice: '2 h' }, { n: 5, screen: '', voice: '' }, { n: 6, screen: '25 minuti', voice: '' }, { n: 7, screen: '200 °C', voice: '180 gradi' }], others: [{ what: 'olio', value: '40 ml', at: '00:41' }, { what: 'farina', value: '500 g' }] };
try {
  const r = await go(recipe, look), sheet = r.text('foglio.txt'), control = r.text('controllo.txt');
  ok(sheet.startsWith('torta di prova\nper 6 persone\n\nti serve\nmelanzane lunghe 3, 1,2 kg\nfarina 500 g\nsale ?? 10 g / 12 g\nteglia\n\npassi\n1 impasta tutto. fatto quando: non si attacca alle dita\n2 copri, 2 ore\n3 monta la teglia, strati 4\n4 inforna, 25 min, ?? 180 °C / 200 °C. fatto quando: è dorata (si riconosce solo guardando)\n\nil video non dice\nla misura della teglia\n'), 'the sheet:\n' + sheet);
  ok(r.text('scheda.txt') === 'torta di prova\nmelanzane 3, 1,2 kg\nfarina 500 g\nsale ?? 10 g / 12 g\nriposo 2 ore\nforno ?? 180 °C / 200 °C 25 min\n', 'the card:\n' + r.text('scheda.txt'));
  ok(r.facts.agreed === 4 && /Sale: 10 g oppure 12 g \(minuto 00:14\)/.test(control) && /strati: 4 \(minuto 00:40\)/.test(control) && /olio: 40 ml/.test(control) && !/farina: 500 g \(/i.test(control.split('Scritto sullo schermo')[0]) && /Numeri confermati dalle due letture: 4/.test(control), 'the check text:\n' + control);
  const [a, b] = asked(), s = JSON.parse(a.settings).permissions;
  ok(a.files.join() === 'video.mp4' && s.allow.length === 1 && s.allow[0].startsWith('read_file(') && ['command(*)', 'write_file(*)', 'read_url(*)', 'mcp(*)'].every(x => s.deny.includes(x)) && !a.p.includes('il mio'), 'the model can do more than watch one file');
  const questionsOnly = b.p.slice(b.p.indexOf('Questions:'), b.p.indexOf('Answer with'));
  ok(/the amount of "Farina"/.test(questionsOnly) && !/500|180|200|1,2/.test(questionsOnly), 'the second look was told the first answers:\n' + questionsOnly);
  ok(!existsSync(a.cwd), 'the copy of the video was left behind');
  await refused(() => M.makeSheet({ text: sheet, on: 'paper', language: 'it', title: 'x' }), /"\?\?"/, 'the sheet with doubts');
  const fixed = await M.makeSheet({ text: sheet.replace('?? 10 g / 12 g', '10 g').replace('?? 180 °C / 200 °C', '200 °C'), on: 'paper', language: 'it', title: 'x' });
  ok(!fixed.notes.length, 'the corrected sheet: ' + fixed.notes);

  // Many ingredients: two cards, amounts and times.
  const big = { ...recipe, title: 'Tanta roba', things: Array.from({ length: 11 }, (_, i) => ({ name: 'cosa ' + 'abcdefghijk'[i], short: 'cosa ' + 'abcdefghijk'[i], amount: 100 + i + ' g' })) };
  const two = await go(big, { answers: [] });
  ok(two.choices.map(c => path.basename(c.file)).join() === 'foglio.txt,scheda-1.txt,scheda-2.txt' && two.choices.every(c => c.cost && !c.problem) && /^tanta roba\nriposo 2 ore\n/.test(two.text('scheda-2.txt')), 'two cards: ' + JSON.stringify(two.choices));

  // Code: identical, then different.
  const py = 'def f(x):\n    return x + 1', prog = { kind: 'screen', title: 'Prima funzione', goal: 'Una funzione.', things: [], steps: [{ do: 'Scrivi la funzione', numbers: [] }], code: [{ file: 'f.py', text: py }], missing: [] };
  const same = await go(prog, { answers: [], code: [{ file: 'f.py', text: py + '\n' }] });
  ok(same.text('f.py') === py + '\n' && !(statSync(path.join(same.dir, 'f.py')).mode & 0o111) && same.choices.length === 1 && /f\.py: le due letture sono identiche/.test(same.text('controllo.txt')) && !/return/.test(same.text('foglio.txt')), 'code: identical');
  rmSync(same.dir, { recursive: true });
  const diff = await go(prog, { answers: [], code: [{ file: 'f.py', text: 'def f(x):\n    return x + 2' }] });
  ok(/f\.py: le due letture sono DIVERSE/.test(diff.text('controllo.txt')) && /x \+ 2/.test(diff.text('seconda-lettura-f.py')), 'code: different');
  // One file changed into two examples, as a lesson does: asked by number, compared by number.
  const ex2 = 'def g():\n    print("ciao")', pair = { ...prog, code: [{ file: 'f.py', text: py, at: '01:00' }, { file: 'f.py', text: ex2, at: '04:10' }] };
  const both = await go(pair, { answers: [], code: [{ n: 2, text: ex2 }, { n: 1, text: py }] });
  ok(/1\. f\.py \(around 01:00\); 2\. f\.py \(around 04:10\)/.test(asked()[1].p) && /f\.py: le due letture sono identiche/.test(both.text('controllo.txt')) && /f-2\.py: le due letture sono identiche/.test(both.text('controllo.txt')), 'code: one file, two examples\n' + both.text('controllo.txt'));
  const byName = await go(pair, { answers: [], code: [{ file: 'f.py', text: ex2 }] });
  ok(!/identiche/.test(byName.text('controllo.txt')), 'code: a name used twice is not matched by name');

  // No second look: the first is kept, and says what it is.
  const quota = 'error: Individual quota reached. Resets in 52h44m22s. RESOURCE_EXHAUSTED (code 429)';
  const once = await go(recipe, quota);
  ok(asked().length === 2 && /^Video: .*\n.*\n\nATTENZIONE: il video è stato letto una volta sola \(la quota settimanale di Gemini è finita\)/.test(once.text('controllo.txt')) && /Farina: 500 g/.test(once.text('controllo.txt')) && !/Numeri confermati/.test(once.text('controllo.txt')), 'one look only:\n' + once.text('controllo.txt'));
  await refused(() => go(quota, quota), /allowance is used up; it renews in 52h44m\./, 'no allowance');
  ok(asked().length === 1, 'asked again without an allowance');
  await refused(() => go('I cannot watch it.', ''), /no usable answer: I cannot watch it/, 'an answer that is not JSON');
  ok(asked().length === 2, 'an unusable answer is asked for once more');
  const en = await go({ ...recipe, title: 'Test cake' }, look, 'en');
  ok(readdirSync(en.dir).sort().join() === 'card.txt,check.txt,sheet.txt' && /you need/.test(en.text('sheet.txt')) && /Write in English/.test(asked()[0].p), 'English');

  await refused(() => V.fromVideo('https://example.com/video.mp4', { out: dir }), /only YouTube links/, 'a link that is not YouTube');
await refused(() => V.fromVideo('https://youtu.be/x', { out: dir }), /only YouTube links/, 'a YouTube link without a video');
ok(V.youtubeId('https://www.youtube.com/watch?v=Rl7T_N3_L7A&t=3') === 'Rl7T_N3_L7A' && V.youtubeId('https://youtu.be/Rl7T_N3_L7A') === 'Rl7T_N3_L7A' && V.youtubeId('https://youtube.com/shorts/Rl7T_N3_L7A') === 'Rl7T_N3_L7A', 'YouTube links of every shape give the video');
ok(V.youtubeId('https://youtube.com.evil.example/watch?v=Rl7T_N3_L7A') === null && V.youtubeId('https://www.youtube.com/watch?v=--help') === null, 'other sites and odd ids are refused');

  // A link with a key goes to Gemini as it is: nothing is fetched.
  const realFetch = globalThis.fetch, sent = [];
  let replies = [];
  globalThis.fetch = async (url, o) => { sent.push({ url, o, body: JSON.parse(o.body) }); const [status, d] = replies.shift(); return new Response(JSON.stringify(d), { status }); };
  const said = (x) => ({ candidates: [{ content: { parts: [{ text: 'thinking', thought: true }, { text: JSON.stringify(x) }] } }] });
  try {
    ok(!V.byKey('https://youtu.be/Rl7T_N3_L7A'), 'a key that is not there');
    process.env.TACT_GEMINI_KEY = 'test-key';
    ok(V.byKey('https://youtu.be/Rl7T_N3_L7A') && !V.byKey(film) && !V.byKey('https://example.com/a.mp4'), 'what goes by key');
    replies = [[200, said(recipe)], [200, said(look)]];
    const steps = [];
    const r = await V.fromVideo('https://youtu.be/Rl7T_N3_L7A?si=abc&list=PLx', { out: path.join(dir, 'key'), say: (x) => steps.push(x) });
    const parts = sent.map(x => x.body.contents[0].parts);
    ok(sent.length === 2 && sent.every(x => !x.url.includes('test-key') && x.o.headers['x-goog-api-key'] === 'test-key') && parts.every(p => p[0].file_data.file_uri === 'https://www.youtube.com/watch?v=Rl7T_N3_L7A' && /^Watch the video you are given/.test(p[1].text)) && /Questions:/.test(parts[1][1].text), 'the key in a header, the plain link, the two looks');
    ok(steps.join() === 'watch,recheck' && /Farina: 500 g/.test(readFileSync(path.join(r.dir, 'controllo.txt'), 'utf8')), 'nothing fetched, the same texts: ' + steps);
    replies = [[429, { error: { message: 'Resource has been exhausted' } }], [429, {}]];
    await refused(() => V.fromVideo('https://youtu.be/Rl7T_N3_L7A', { out: dir }), /allowance of this key is used up/, 'a key without allowance');
    replies = [[402, { error: { code: 402, message: 'Your prepayment credits are depleted.', status: 'RESOURCE_EXHAUSTED' } }]];
    await refused(() => V.fromVideo('https://youtu.be/Rl7T_N3_L7A', { out: dir }), /no credit left/, 'a key without credit');
    replies = [[403, { error: { code: 403, message: 'The caller does not have permission', status: 'PERMISSION_DENIED' } }]];
    await refused(() => V.fromVideo('https://youtu.be/Rl7T_N3_L7A', { out: dir }), /only public YouTube videos/, 'a private video');
    replies = [[400, { error: { code: 400, message: 'API key not valid. Please pass a valid API key.', status: 'INVALID_ARGUMENT', details: [{ reason: 'API_KEY_INVALID' }] } }]];
    await refused(() => V.fromVideo('https://youtu.be/Rl7T_N3_L7A', { out: dir }), /key was not accepted/, 'a wrong key');
  } finally { globalThis.fetch = realFetch; delete process.env.TACT_GEMINI_KEY; }
  await refused(() => V.fromVideo(fake, { out: dir }), /is not a video/, 'a file that is not a video');
  await refused(() => V.fromVideo(path.join(dir, 'no.mp4'), { out: dir }), /there is no file/, 'a missing file');

  // A large video goes in parts, cut in order, with the times of the whole.
  const box = (type, body) => { const h = Buffer.alloc(8); h.writeUInt32BE(8 + body.length, 0); h.write(type, 4, 'latin1'); return Buffer.concat([h, body]); };
  const mvhd = Buffer.alloc(100); mvhd.writeUInt32BE(600, 12); mvhd.writeUInt32BE(810 * 600, 16);
  const long = path.join(dir, 'lungo.mp4'), cutLog = path.join(dir, 'cuts.txt'), cut = path.join(dir, 'ffmpeg');
  writeFileSync(long, Buffer.concat([box('ftyp', Buffer.from('isom0000')), box('mdat', Buffer.alloc(3 << 20)), box('moov', box('mvhd', mvhd))]));
  ok(V.mp4Seconds(long) === 810 && V.mp4Seconds(fake) === null && V.mp4Seconds(path.join(dir, 'no.mp4')) === null, 'the seconds of an mp4');
  ok(JSON.stringify(V.cuts(60 << 20, 810, 20)) === '[{"from":0,"len":203},{"from":203,"len":203},{"from":406,"len":203},{"from":609,"len":201}]' && !V.cuts(10 << 20, 600, 20).length && !V.cuts(60 << 20, null, 20).length, 'where a video is cut');
  writeFileSync(cut, `#!${process.execPath}\nconst a = process.argv.slice(2); require('fs').appendFileSync(${JSON.stringify(cutLog)}, a.join(' ') + '\\n'); if (process.env.CUT_FAILS) process.exit(1); require('fs').writeFileSync(a[a.length - 1], 'part');\n`);
  chmodSync(cut, 0o755);
  Object.assign(process.env, { TACT_FFMPEG: cut, TACT_VIDEO_PART_MB: '1' });
  try {
    rmSync(path.join(dir, 'asked.jsonl'), { force: true });
    writeFileSync(path.join(dir, 'answers.json'), JSON.stringify([recipe, look].map(x => JSON.stringify(x))));
    const steps = [];
    await V.fromVideo(long, { out: path.join(dir, 'big'), say: (x) => steps.push(x) });
    const a = asked(), cutArgs = readFileSync(cutLog, 'utf8').trim().split('\n');
    ok(steps.join() === 'cut,watch,recheck' && cutArgs.length === 5 && cutArgs[1].includes('-ss 162 -t 162') && cutArgs[4].includes('-ss 648 -t 162'), 'cut in five: ' + steps + ' ' + cutArgs[1]);
    ok(a.length === 2 && a.every(x => x.files.sort().join() === 'video-part-1.mp4,video-part-2.mp4,video-part-3.mp4,video-part-4.mp4,video-part-5.mp4' && /^Watch the video cut into 5 files, to watch one after the other: \S+video-part-1\.mp4 \(it starts at 0:00\), .*video-part-5\.mp4 \(it starts at 10:48\)\. Every "at" is a time in the whole video/.test(x.p)), 'the model sees the parts in order, never the whole: ' + a[0].files);
    process.env.CUT_FAILS = '1';
    await refused(() => V.fromVideo(long, { out: dir }), /could not be cut/, 'a video that cannot be cut');
  } finally { for (const k of ['TACT_FFMPEG', 'TACT_VIDEO_PART_MB', 'CUT_FAILS']) delete process.env[k]; }

  // From the terminal.
  const tact = (...a) => spawnSync(process.execPath, [path.join(ROOT, 'tools/tact.mjs'), ...a], { encoding: 'utf8', env: process.env });
  writeFileSync(path.join(dir, 'answers.json'), JSON.stringify([recipe, look].map(x => JSON.stringify(x))));
  const t = tact('video', film, '--out', path.join(dir, 'cli'));
  ok(t.status === 0 && /mandato a Google/.test(t.stdout) && /DA DECIDERE/.test(t.stdout) && /sheet ".*foglio\.txt"/.test(t.stdout) && /scheda\.txt" --card/.test(t.stdout), 'tact video: ' + t.stdout + t.stderr);
  const f = path.join(dir, 'cli/torta-di-prova/foglio.txt');
  ok(tact('sheet', f).status === 1, 'tact sheet with doubts');
  writeFileSync(f, readFileSync(f, 'utf8').replace(/\?\? [^/\n]*\/ /g, ''));
  const m = tact('sheet', f);
  ok(m.status === 0 && readdirSync(path.dirname(f)).filter(x => /^torta-di-prova-foglio\.(pdf|brf)$/.test(x)).length === 2 && !/ h on a slow/.test(m.stdout), 'tact sheet: ' + m.stdout + m.stderr);
} finally { rmSync(dir, { recursive: true, force: true }); }

console.log(failures ? `\n${failures} failure(s) in ${n}.` : `ok   ${n} checks: sheets on card and paper, amounts, the two looks at a video, what is refused`);
process.exit(failures ? 1 : 0);
