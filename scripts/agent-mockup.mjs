// Mockup of the agent in the main page (core/agent.js): after the first thing
// is made, the conversation goes on in the same box (assets/mockups/agent.svg,
// en/agent.svg with --en). Nothing here is written by hand: every answer, the
// labels and the braille on the display come from Tact's own engine, without a
// model, as on the page when no model answers.
//
//   node scripts/agent-mockup.mjs [--en] [output folder]
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { ROOT, loadCore } from '../tests/load-core.mjs';

const EN = process.argv.includes('--en'), args = process.argv.slice(2).filter(a => a !== '--en');
const OUT = args[0] || path.join(ROOT, 'assets/mockups', EN ? 'en' : ''), lang = EN ? 'en' : 'it';
mkdirSync(OUT, { recursive: true });
const L = (it, en) => (EN ? en : it);
const w = loadCore(['braille', 'print', 'lettering', 'outline', 'tactdoc', 'pictures', 'request', 'memory', 'labels', 'cards', 'art', 'story', 'sheet', 'agent']);
const { TACT } = w, A = TACT.agent, DOC = TACT.doc;

// ── The conversation, as the engine has it ───────────────────────────────────
async function build(req) { const r = TACT[req.kind].fromRequest(req); return { req, doc: r.doc, reliefs: await DOC.resolveReliefs(r.doc) }; }
const s = A.create(lang), talk = [];
let job = null;
async function first(text) { job = await build(TACT.request.read(text, lang)); talk.push(['you', text], ['tool', `${job.doc.module} · ${L('le regole di Tact', 'Tact\'s rules')}`], ['tact', A.made(s, job).say]); }
async function say(text) {
  const r = await A.turn(s, text, null);
  talk.push(['you', text]);
  const act = r.action, tool = [act.do, act.items && act.items.join(', '), act.format].filter(Boolean).join(' · ');
  if (r.effect && r.effect.submit) { await first(r.effect.submit); talk.splice(talk.length - 3, 1); return; }
  let out = r.say, effect = r.effect;
  if (effect && effect.make) { job = await build(effect.make); const m = A.made(s, job, { before: r.before, then: r.then }); out = m.say; effect = m.effect; }
  talk.push(['tool', tool + (effect && effect.save && !act.format ? ` → ${effect.save}` : '')], ['tact', out]);
}
await first(L('Etichette per la dispensa: zucchero, farina e caffè', 'Labels for the pantry: sugar, flour and coffee'));
const labels = job;
await say(L('Aggiungi il sale', 'Add salt'));
const labels2 = job;
await say(L('Salvale', 'Save them'));
await say(L('Per la stampante 3D', 'For the 3D printer'));
await say(L('Ora una scheda per gli spaghetti: spaghetti 200 grammi, aglio 2 spicchi, peperoncino 2 o 3, soffritto 1 minuto', 'Now a sheet for spaghetti: spaghetti 200 grams, garlic 2 cloves, chilli 2 or 3, frying 1 minute'));
const sheet = job;
await say(L('Mandala al display', 'Send it to my display'));
await say(L('Chiamami un taxi', 'Call me a taxi'));
const brf = DOC.toBRF(sheet.doc).split(/\r?\n/).filter(Boolean);
// North American ASCII braille to Unicode cells, for the display.
const ASCII = ' A1B\'K2L@CIF/MSP"E3H9O6R^DJG>NTQ,*5<-U8V.%[$+X!&;:4\\0Z7(_?W]#Y)=';
const cells = (t) => [...t.toUpperCase()].map(ch => String.fromCodePoint(0x2800 + Math.max(0, ASCII.indexOf(ch)))).join('');
const svgOf = async (made, i) => DOC.toSVG(made.doc, i, made.reliefs);
void labels;

// ── Drawing ──────────────────────────────────────────────────────────────────
const INK = '#0a0a0c', MUTED = 'rgba(10,10,12,0.6)', SOFT = 'rgba(10,10,12,0.42)', HAIR = 'rgba(10,10,12,0.16)', TINT = '#f1f0ea', PAPER = '#fafaf7', WARM = '#f4f2ec';
const SANS = "Geist, -apple-system, system-ui, sans-serif", MONO = "'Geist Mono', ui-monospace, monospace", SERIF = "'Instrument Serif', Georgia, serif";
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const text = (x, y, t, size, font = SANS, fill = INK, extra = '') => `<text x="${x}" y="${y}" font-family="${font}" font-size="${size}" fill="${fill}" ${extra}>${esc(t)}</text>`;
const caps = (x, y, t, fill = MUTED, size = 11) => text(x, y, t.toUpperCase(), size, MONO, fill, 'letter-spacing="2.4"');
const wrap = (t, n) => t.split(' ').reduce((ls, w) => { if ((ls[ls.length - 1] + ' ' + w).length > n) ls.push(w); else ls[ls.length - 1] += (ls[ls.length - 1] ? ' ' : '') + w; return ls; }, ['']);
const put = (svg, x, y, w, h) => svg.replace(/width="[\d.]+mm" height="[\d.]+mm"/, `x="${x}" y="${y}" width="${w}" height="${h}"`);

let y = 196, conv = '';
for (const [who, said] of talk) {
  if (who === 'tool') { conv += text(96, y + 2, said, 12.5, MONO, SOFT); y += 34; continue; }
  const ls = wrap(said, 66), h = ls.length * 22 + 36, x = who === 'you' ? 40 : 80, w = 640;
  conv += `<rect x="${x}" y="${y - 18}" width="${w}" height="${h}" rx="14" fill="${who === 'you' ? INK : PAPER}" stroke="${who === 'you' ? 'none' : HAIR}"/>` +
    caps(x + 18, y, who === 'you' ? L('Tu, a voce o per iscritto', 'You, by voice or typing') : 'Tact', who === 'you' ? 'rgba(250,250,247,0.6)' : MUTED, 9.5) +
    ls.map((l, i) => text(x + 18, y + 24 + i * 22, l, 15.5, SANS, who === 'you' ? PAPER : INK)).join('');
  y += h + 16;
}
const convEnd = y;

// The pieces, at the same scale.
const K = 3.4, RX = 800;
let px = RX, py = 156, pieces = caps(RX, 140, L('Le etichette dopo "aggiungi il sale", in scala', 'The labels after "add salt", to scale'));
for (let i = 0; i < labels2.doc.pages.length; i++) {
  const [lw, lh] = labels2.doc.pages[i].size_mm;
  if (px + lw * K > RX + 780) { px = RX; py += lh * K + 16; }
  pieces += put(await svgOf(labels2, i), px, py, lw * K, lh * K); px += lw * K + 16;
}
const dy = py + 26 * K + 70;
pieces += caps(RX, dy, L('La scheda sul display braille, 40 celle', 'The sheet on the braille display, 40 cells')) +
  `<rect x="${RX}" y="${dy + 16}" width="780" height="${brf.length * 34 + 40}" rx="12" fill="${WARM}" stroke="${HAIR}"/>` +
  brf.map((l, i) => text(RX + 24, dy + 52 + i * 34, cells(l), 24, "'Apple Braille', 'Segoe UI Symbol', sans-serif", INK)).join('') +
  text(RX, dy + brf.length * 34 + 84, L('Il file BRF vero della scheda, cella per cella.', 'The real BRF file of the sheet, cell by cell.'), 13.5, SANS, SOFT);

const notes = EN ? [
  'It is the main page itself: after the first thing is made, the conversation goes on in the same box, with the same microphone. No new buttons.',
  'Every turn ends in one action from a short list (add, swap, remove, title, card or paper, save, yes, no, read, how long, help, make, ask, cannot). A model chooses it; when none answers, Tact\'s own rules do. Then Tact does it and says what it measured on the pieces.',
  'One question at a time. Before a print longer than two hours it says the time and waits for a yes, and a model can never say yes for the person.',
  'Never a price or grams of plastic: who prints, and for how much, is not Tact\'s business. Only the time.',
  'A voice is answered aloud, a typed sentence in writing, read by the screen reader. Only the format chosen last is remembered, on this device.',
  'Every answer, the labels and the braille on the display were made by Tact\'s engine (core/agent.js) without a model, as on the page when no model answers.',
] : [
  'È la pagina principale stessa: dopo la prima cosa fatta, la conversazione continua nella stessa casella, con lo stesso microfono. Nessun bottone nuovo.',
  'Ogni turno finisce in una sola azione da una lista breve (aggiungi, scambia, togli, titolo, tessera o carta, salva, sì, no, rileggi, quanto ci vuole, aiuto, fai altro, chiedi, non so farlo). La sceglie un modello; quando nessuno risponde, le regole di Tact. Poi Tact la esegue e dice cosa ha misurato sui pezzi.',
  'Una domanda alla volta. Prima di una stampa di più di due ore dice il tempo e aspetta il sì, e un modello non può mai dire sì al posto della persona.',
  'Mai un prezzo né i grammi di plastica: chi stampa, e a quanto, non è affare di Tact. Solo il tempo.',
  'A una voce risponde a voce, a una frase scritta per iscritto, che legge lo screen reader. Ricorda solo il formato scelto l\'ultima volta, su questo dispositivo.',
  'Ogni risposta, le etichette e il braille sul display sono stati fatti dal motore di Tact (core/agent.js) senza modello, come sulla pagina quando nessun modello risponde.',
];
let ny = Math.max(convEnd, dy + brf.length * 34 + 110) + 30;
const noteSVG = caps(40, ny, L('Note', 'Notes')) + notes.map(n => wrap(n, 150).map((l, i) => text(40 + (i ? 14 : 0), (ny += 22) + 4, (i ? '' : '• ') + l, 15, SANS, MUTED)).join('') + ((ny += 6), '')).join('');
const W = 1640, H = ny + 50;
const body = caps(40, 54, L('L\'agente, nella pagina principale', 'The agent, in the main page')) + text(40, 104, L('L\'agente open source per le persone cieche', 'The open-source agent for blind people'), 44, SERIF) +
  text(40, 136, L('Chiesto a voce. Letto con le mani.', 'Asked by voice. Read by hand.'), 18, SERIF, MUTED, 'font-style="italic"') + conv + pieces + noteSVG;
writeFileSync(path.join(OUT, 'agent.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img"><title>${esc(L('Mockup: l\'agente open source per le persone cieche', 'Mockup: the open-source agent for blind people'))}</title><desc>${esc(L('Una conversazione dopo le prime etichette: aggiungere, salvare, una scheda nuova mandata al display, e una cosa che Tact non sa fare. Pezzi e risposte fatti dal motore vero.', 'A conversation after the first labels: adding, saving, a new sheet sent to the display, and something Tact cannot do. Pieces and answers made by the real engine.'))}</desc><style>@import url('https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&amp;family=Geist:wght@400;500;700&amp;family=Geist+Mono&amp;display=swap');</style><rect width="${W}" height="${H}" fill="${TINT}"/>${body}</svg>`);
console.log('ok', path.join(OUT, 'agent.svg'));
for (const [who, t] of talk) console.log(who.padEnd(5), t);
