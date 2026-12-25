// Mockup of what comes next: the open-source agent for blind people, asked by
// voice and read by hand (assets/mockups/agent.svg, en/agent.svg with --en).
// The conversation is an example; the labels, the card and the line on the
// braille display are real, made by tools/make.mjs as the agent would.
//
//   node scripts/agent-mockup.mjs [--en] [output folder]
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import * as M from '../tools/make.mjs';
import { ROOT } from '../tests/load-core.mjs';

const EN = process.argv.includes('--en'), args = process.argv.slice(2).filter(a => a !== '--en');
const OUT = args[0] || path.join(ROOT, 'assets/mockups', EN ? 'en' : ''), lang = EN ? 'en' : 'it', DOC = M.TACT.doc;
mkdirSync(OUT, { recursive: true });
const L = (it, en) => (EN ? en : it);

// ── The real pieces ──────────────────────────────────────────────────────────
const items = L(['zucchero', 'farina', 'caffè'], ['sugar', 'flour', 'coffee']);
const labels = await M.makeLabels({ items, language: lang, title: L('dispensa', 'pantry') });
const cardText = L('spaghetti aglio e olio\npeperoncini 2 o 3\naglio 2\nspaghetti 200 g\nsoffritto 1 min', 'spaghetti aglio e olio\nchillies 2 or 3\ngarlic 2 cloves\nspaghetti 200 g\nfrying 1 min');
const card = await M.makeSheet({ on: 'card', language: lang, title: L('spaghetti scheda', 'spaghetti card'), text: cardText });
const lc = M.cost(labels), cc = M.cost(card), sizes = labels.doc.pages.map(p => p.size_mm[0]);
const brf = DOC.toBRF(card.doc).split(/\r?\n/).filter(Boolean);
// North American ASCII braille to Unicode cells, for the display.
const ASCII = ' A1B\'K2L@CIF/MSP"E3H9O6R^DJG>NTQ,*5<-U8V.%[$+X!&;:4\\0Z7(_?W]#Y)=';
const cells = (s) => [...s.toUpperCase()].map(ch => String.fromCodePoint(0x2800 + Math.max(0, ASCII.indexOf(ch)))).join('');
const svgOf = async (made, i) => DOC.toSVG(made.doc, i, await DOC.resolveReliefs(made.doc));
const num = (v) => (EN ? String(v) : String(v).replace('.', ','));

// ── Drawing ──────────────────────────────────────────────────────────────────
const INK = '#0a0a0c', MUTED = 'rgba(10,10,12,0.6)', SOFT = 'rgba(10,10,12,0.42)', HAIR = 'rgba(10,10,12,0.16)', TINT = '#f1f0ea', PAPER = '#fafaf7', WARM = '#f4f2ec';
const SANS = "Geist, -apple-system, system-ui, sans-serif", MONO = "'Geist Mono', ui-monospace, monospace", SERIF = "'Instrument Serif', Georgia, serif";
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const text = (x, y, t, size, font = SANS, fill = INK, extra = '') => `<text x="${x}" y="${y}" font-family="${font}" font-size="${size}" fill="${fill}" ${extra}>${esc(t)}</text>`;
const caps = (x, y, t, fill = MUTED, size = 11) => text(x, y, t.toUpperCase(), size, MONO, fill, 'letter-spacing="2.4"');
const wrap = (t, n) => t.split(' ').reduce((ls, w) => { if ((ls[ls.length - 1] + ' ' + w).length > n) ls.push(w); else ls[ls.length - 1] += (ls[ls.length - 1] ? ' ' : '') + w; return ls; }, ['']);
const put = (svg, x, y, w, h) => svg.replace(/width="[\d.]+mm" height="[\d.]+mm"/, `x="${x}" y="${y}" width="${w}" height="${h}"`);

// The conversation: who speaks, what, and the tools under it.
const talk = [
  ['you', L('Sto sistemando la dispensa. Mi fai le etichette per zucchero, farina e caffè?', 'I am sorting the pantry. Can you make labels for sugar, flour and coffee?')],
  ['tool', `make_labels · ${L('3 etichette', '3 labels')}, ${sizes.join(', ')} × 26 mm · ${num(lc.hours_3d)} h · ${lc.grams} g`],
  ['tact', L(`Tre etichette alte 26 millimetri, con le asole per l'elastico. Per stamparle serve circa un'ora e ${lc.grams} grammi di plastica. Le salvo per la stampante?`, `Three labels, 26 millimetres tall, with slots for an elastic band. They take about an hour and ${lc.grams} grams of plastic. Shall I save them for the printer?`)],
  ['you', L('Sì.', 'Yes.')],
  ['tool', 'save · stl'],
  ['tact', L('Fatto: sono nella cartella Tact, sulla scrivania.', 'Done: they are in the Tact folder, on the desktop.')],
  ['you', L('Adesso il video che ho copiato: voglio la scheda con le dosi.', 'Now the video I copied: I want the card with the amounts.')],
  ['tool', `video · ${L('due letture · 3 numeri confermati · 1 da decidere', 'two looks · 3 numbers confirmed · 1 to decide')}`],
  ['tact', L('È la pasta aglio, olio e peperoncino. Spaghetti 200 grammi, peperoncini 2 o 3, aglio 2 spicchi: sono scritti sullo schermo, non detti a voce. Il soffritto di un minuto l\'ho visto una volta sola. Lo tengo?', 'It is pasta with garlic, oil and chilli. Spaghetti 200 grams, chillies 2 or 3, garlic 2 cloves: they are written on the screen, not said. I saw the one-minute frying only once. Shall I keep it?')],
  ['you', L('Sì, tienilo. Mandala al display.', 'Yes, keep it. Send it to my display.')],
  ['tool', `make_sheet · ${L('scheda', 'card')}, ${brf.length} ${L('righe', 'lines')} · save · brf`],
  ['tact', L(`È sul display: ${brf.length} righe. Se la vuoi anche in plastica, sono circa ${num(Math.round(cc.hours_3d))} ore.`, `It is on your display: ${brf.length} lines. If you also want it in plastic, it takes about ${Math.round(cc.hours_3d)} hours.`)],
];
let y = 196, conv = '';
for (const [who, said] of talk) {
  if (who === 'tool') { conv += text(96, y + 2, said, 12.5, MONO, SOFT); y += 34; continue; }
  const ls = wrap(said, 66), h = ls.length * 22 + 36, x = who === 'you' ? 40 : 80, w = 640;
  conv += `<rect x="${x}" y="${y - 18}" width="${w}" height="${h}" rx="14" fill="${who === 'you' ? INK : PAPER}" stroke="${who === 'you' ? 'none' : HAIR}"/>` +
    caps(x + 18, y, who === 'you' ? L('Tu, a voce', 'You, by voice') : L('Tact, a voce', 'Tact, by voice'), who === 'you' ? 'rgba(250,250,247,0.6)' : MUTED, 9.5) +
    ls.map((l, i) => text(x + 18, y + 24 + i * 22, l, 15.5, SANS, who === 'you' ? PAPER : INK)).join('');
  y += h + 16;
}
const convEnd = y;

// The pieces, at the same scale.
const K = 3.4, RX = 800;
let px = RX, pieces = caps(RX, 140, L('Le etichette, in scala', 'The labels, to scale'));
for (let i = 0; i < labels.doc.pages.length; i++) { const [w, h] = labels.doc.pages[i].size_mm; pieces += put(await svgOf(labels, i), px, 156, w * K, h * K); px += w * K + 16; }
const [cw, ch] = card.doc.pages[0].size_mm;
pieces += caps(RX, 286, L('La scheda, in scala', 'The card, to scale')) + put(await svgOf(card, 0), RX, 302, cw * K, ch * K);
const dy = 302 + ch * K + 60;
pieces += caps(RX, dy, L('Sul display braille, 40 celle', 'On the braille display, 40 cells')) +
  `<rect x="${RX}" y="${dy + 16}" width="780" height="${brf.length * 34 + 40}" rx="12" fill="${WARM}" stroke="${HAIR}"/>` +
  brf.map((l, i) => text(RX + 24, dy + 52 + i * 34, cells(l), 24, "'Apple Braille', 'Segoe UI Symbol', sans-serif", INK)).join('') +
  text(RX, dy + brf.length * 34 + 84, L('Il file BRF vero della scheda, cella per cella.', 'The real BRF file of the card, cell by cell.'), 13.5, SANS, SOFT);

const notes = EN ? [
  'Asked by voice, read by hand: it answers aloud and sends the braille where it is needed, a 3D printer, an embosser, a braille display.',
  'One conversation for everything Tact makes: stories, games, labels, cards, pictures, videos.',
  'It asks before saving or printing, and says the time and the plastic. What does not fit, it says.',
  'It does not invent: a number it is unsure of becomes a question.',
  'Open source, with the model the person chooses, on their own computer. The Tact tools exist already (tools/, MCP); new would be the rest: voice in and out, the display, one conversation.',
  'The labels, the card and the braille on the display are real pieces made by Tact; the conversation is an example.',
] : [
  'Chiesto a voce, letto con le mani: risponde a voce e manda il braille dove serve, a una stampante 3D, a una goffratrice, a un display braille.',
  'Un\'unica conversazione per tutto ciò che Tact fa: storie, giochi, etichette, carte, quadri, video.',
  'Prima di salvare o stampare chiede, e dice tempo e plastica. Quello che non ci sta, lo dice.',
  'Non inventa: un numero di cui non è sicuro diventa una domanda.',
  'Open source, con il modello che la persona sceglie, sul suo computer. Gli strumenti di Tact ci sono già (tools/, MCP); nuovo sarebbe il resto: la voce in entrata e in uscita, il display, la conversazione unica.',
  'Le etichette, la scheda e il braille sul display sono pezzi veri fatti da Tact; la conversazione è un esempio.',
];
let ny = Math.max(convEnd, dy + brf.length * 34 + 110) + 30;
const noteSVG = caps(40, ny, L('Note', 'Notes')) + notes.map(n => wrap(n, 150).map((l, i) => text(40 + (i ? 14 : 0), (ny += 22) + 4, (i ? '' : '• ') + l, 15, SANS, MUTED)).join('') + ((ny += 6), '')).join('');
const W = 1640, H = ny + 50;
const body = caps(40, 54, L('Il prossimo obiettivo', 'Next')) + text(40, 104, L('L\'agente open source per le persone cieche', 'The open-source agent for blind people'), 44, SERIF) +
  text(40, 136, L('Chiesto a voce. Letto con le mani.', 'Asked by voice. Read by hand.'), 18, SERIF, MUTED, 'font-style="italic"') + conv + pieces + noteSVG;
writeFileSync(path.join(OUT, 'agent.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img"><title>${esc(L('Mockup: l\'agente open source per le persone cieche', 'Mockup: the open-source agent for blind people'))}</title><desc>${esc(L('Una conversazione a voce: etichette per la dispensa e una scheda da un video, con i pezzi veri e la scheda su un display braille.', 'A spoken conversation: pantry labels and a card from a video, with the real pieces and the card on a braille display.'))}</desc><style>@import url('https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&amp;family=Geist:wght@400;500;700&amp;family=Geist+Mono&amp;display=swap');</style><rect width="${W}" height="${H}" fill="${TINT}"/>${body}</svg>`);
console.log('ok', path.join(OUT, 'agent.svg'), lc, cc, brf);
