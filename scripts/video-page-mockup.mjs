// Mockup of a YouTube link on the first page of the site: what the person
// sees, from the pasted link to the files (assets/mockups/video-link.svg).
// The texts are those of a real trial (a public recipe video, read by the
// Gemini API on 2026-12-25); the card is made by core/sheet.js.
//
//   node scripts/video-page-mockup.mjs [--en] [output folder]
//
// In English the screens are the same; the recipe texts are those Tact wrote
// when the same video was read in English.
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import * as M from '../tools/make.mjs';
import { ROOT } from '../tests/load-core.mjs';

const EN = process.argv.includes('--en'), args = process.argv.slice(2).filter(a => a !== '--en'), L = (it, en) => (EN ? en : it);
const OUT = args[0] || path.join(ROOT, 'assets/mockups', EN ? 'en' : ''), DOC = M.TACT.doc;
mkdirSync(OUT, { recursive: true });
const INK = '#0a0a0c', PAPER = '#fafaf7', MUTED = 'rgba(10,10,12,0.6)', SOFT = 'rgba(10,10,12,0.42)', HAIR = 'rgba(10,10,12,0.16)', TINT = '#f1f0ea';
const SANS = "Geist, -apple-system, system-ui, sans-serif", MONO = "'Geist Mono', ui-monospace, monospace", SERIF = "'Instrument Serif', Georgia, serif";
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const text = (x, y, s, size, font = SANS, fill = INK, extra = '') => `<text x="${x}" y="${y}" font-family="${font}" font-size="${size}" fill="${fill}" ${extra}>${esc(s)}</text>`;
const mid = 'text-anchor="middle"', caps = (x, y, s, extra = '', fill = MUTED, size = 11) => text(x, y, s.toUpperCase(), size, MONO, fill, `letter-spacing="2.4" ${extra}`);
const lines = (x, y, ls, size = 15, fill = INK, gap = 22, font = SANS) => ls.map((l, i) => text(x, y + i * gap, l, size, font, fill)).join('');
const pill = (x, y, w, s, dark) => `<rect x="${x}" y="${y}" width="${w}" height="38" rx="19" fill="${dark ? INK : 'none'}" stroke="${dark ? 'none' : INK}"/>` + text(x + w / 2, y + 24, s, 14, SANS, dark ? PAPER : INK, mid);
const frame = (x, y, w, h, body) => `<g transform="translate(${x},${y})"><rect width="${w}" height="${h}" rx="14" fill="${PAPER}" stroke="${HAIR}"/>${body}</g>`;
const dots = (x, y) => [[0, 0, 1], [1, 0, 0], [0, 1, 1], [1, 1, 1], [0, 2, 0], [1, 2, 1]].map(([c, r, on]) => `<circle cx="${x + c * 11}" cy="${y + r * 11}" r="4" fill="${on ? INK : 'none'}" stroke="${on ? 'none' : HAIR}"/>`).join('');
const header = (w) => dots(34, 30) + text(62, 49, 'Tact', 26, SERIF) + caps(116, 46, 'prototype', '', MUTED, 10) +
  `<rect x="${w - 194}" y="24" width="160" height="36" rx="18" fill="none" stroke="${HAIR}"/><rect x="${EN ? w - 191 : w - 112}" y="27" width="75" height="30" rx="15" fill="${INK}"/>` + caps(w - 155, 46, 'english', mid, EN ? PAPER : INK, 9.5) + caps(w - 74.5, 46, 'italiano', mid, EN ? INK : PAPER, 9.5);
const mic = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK}"/><g transform="translate(${x - r * 0.36},${y - r * 0.36}) scale(${r * 0.03})" fill="none" stroke="${PAPER}" stroke-width="1.6" stroke-linecap="round"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></g>`;
const box = (x, y, w, s, filled) => `<rect x="${x}" y="${y}" width="${w}" height="54" rx="27" fill="rgba(255,255,255,0.6)" stroke="${filled ? INK : HAIR}"/>` + text(x + 24, y + 33, s, 15, SANS, filled ? INK : SOFT) +
  `<rect x="${x + w - 100}" y="${y + 7}" width="93" height="40" rx="20" fill="${INK}"/>` + text(x + w - 53.5, y + 32, L('Crea', 'Create'), 14, SANS, PAPER, mid);
const tick = (x, y) => `<path d="M${x} ${y}l5 5l10 -11" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
const wait = (x, y) => `<circle cx="${x + 8}" cy="${y}" r="8" fill="none" stroke="${HAIR}" stroke-width="2.5"/><path d="M${x + 8} ${y - 8}a8 8 0 0 1 8 8" fill="none" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>`;

const cut = (t, n = 46) => (t.length > n ? t.slice(0, n - 1).replace(/\s+\S*$/, '') + ' …' : t);
// The same video read in English on 2026-12-25 (through the command line).
const EN_TEXTS = {
  title: 'Garlic chili oil spaghetti', firstLook: 'First look: 8 things to have, 13 steps',
  doubt: 'Before al dente: 3 minutes?', doubtWhy: 'Only the first look saw it, at 2:15.', keep: 'Yes, 3 minutes', at: '2:15',
  onlyShown: 'chili peppers 2 or 3  ·  garlic cloves 2  ·  spaghetti 200 g',
  need: ['chili peppers 2 or 3', 'garlic cloves 2', 'parsley', 'spaghetti 200 g', 'olive oil, water, salt, parmesan'],
  steps: ['remove the stems and finely chop the chili peppers', 'crush the garlic cloves with the flat of a knife and finely chop them', 'finely chop the parsley', 'pour extra virgin olive oil into a frying pan', 'add the chopped garlic and chili peppers to the pan', 'cook the garlic and chili gently over very low heat while stirring', 'fill a pot with water, add salt, cover with a lid, and bring to a boil', 'add the spaghetti to the boiling water and stir'].map(x => cut(x)).concat('…  5 more steps'),
  missing: ['exact amount of extra virgin olive oil', 'exact amounts of boiling water and salt', 'amount of parsley and exact cooking time'],
  card: 'garlic chili oil spaghetti\nchili 2 or 3\ngarlic 2\nspaghetti 200 g\nbefore al dente 3 minutes', sheets: 4, lines: 56,
  source: 'Real texts: the same public video, read in English by Gemini through the command line on 25 December 2026. Long steps are cut here with “…”.',
};

// What the trial wrote, in each language. Italian: read by the Gemini API on
// 2026-12-25; English: the same video read in English (see EN_FROM below).
const D = EN ? EN_TEXTS : {
  title: 'Spaghetti aglio e olio', firstLook: 'Prima lettura: 7 cose da avere, 13 passi',
  doubt: 'Soffritto: 1 minuto?', doubtWhy: 'L’ha visto solo la prima lettura, al minuto 1:48.', keep: 'Sì, 1 minuto', at: '1:48',
  onlyShown: 'peperoncini 2 o 3  ·  aglio 2 spicchi  ·  spaghetti 200 g',
  need: ['peperoncini 2 o 3', 'spicchi d’aglio 2', 'prezzemolo', 'spaghetti 200 g', 'sale, olio d’oliva, parmigiano'],
  steps: ['trita i peperoncini', 'schiaccia e trita finemente l’aglio', 'trita il prezzemolo', 'immergi gli spaghetti nell’acqua bollente', 'aggiungi il sale nell’acqua di cottura', 'versa l’olio d’oliva in una padella', 'metti l’aglio e i peperoncini tritati nella padella', 'soffriggi aglio e peperoncino senza farli bruciare', '…  altri 5 passi'],
  missing: ['quanto olio d’oliva', 'quanta acqua di cottura', 'quanto sale'],
  card: 'spaghetti aglio e olio\npeperoncini 2 o 3\naglio 2\nspaghetti 200 g\nsoffritto 1 min', sheets: 3, lines: 48,
  source: 'Testi veri: la ricetta di un video pubblico, letta da Gemini con la chiave API il 25 dicembre 2026. “Il video non dice” viene dalla prima prova, con l’altro modello.',
};
const card = await M.makeSheet({ on: 'card', language: EN ? 'en' : 'it', title: D.title + L(' scheda', ' card'), text: D.card });
const sheetLines = D.sheets;                           // as tools/tact.mjs said in the trial
const cost = M.cost(card), cardSVG = DOC.toSVG(card.doc, 0, await DOC.resolveReliefs(card.doc)), [cw, ch] = card.doc.pages[0].size_mm, lines5 = card.doc.pages[0].elements.filter(e => e.type === 'braille').reduce((n, e) => n + (e.line_widths || [1]).length, 0);
const put = (svg, x, y, w) => svg.replace(/width="[\d.]+mm" height="[\d.]+mm"/, `x="${x}" y="${y}" width="${w}" height="${w * ch / cw}"`);
const num = (v) => (EN ? v.toFixed(1) : v.toFixed(1).replace('.', ','));

const W = 760, LINK = 'https://www.youtube.com/watch?v=OGAoWuc03N0';

// 1. The first page, as it is, with a link in the box.
const home = header(W) + caps(W / 2, 140, L('Storie da leggere con le dita', 'Stories you can read with your fingers'), mid) + text(W / 2, 204, L('Raccontami una storia…', 'Tell me a story…'), 56, SERIF, INK, mid) +
  text(W / 2, 242, L('Dimmi la tua idea. La scriviamo, la traduciamo in braille', 'Speak your idea. We’ll write it, translate it to braille,'), 15, SANS, MUTED, mid) + text(W / 2, 264, L('e prepariamo una pagina tattile da stampare a casa.', 'and prepare a tactile page you can print at home.'), 15, SANS, MUTED, mid) +
  mic(W / 2, 334, 40) + caps(W / 2, 400, L('tocca e parla', 'tap to speak'), mid) + box(90, 424, 580, LINK, true) +
  text(W / 2, 512, L('Nessun pulsante nuovo: Tact riconosce da solo il link di un video YouTube.', 'No new button: Tact knows a YouTube link by itself.'), 13.5, SANS, SOFT, mid);

// 2. While Gemini watches.
const watching = header(W) + caps(80, 140, L('Un video da YouTube', 'A video from YouTube')) + text(80, 196, L('Guardo il video…', 'Watching the video…'), 48, SERIF) +
  lines(80, 236, L(['Il video resta su YouTube: Tact non lo scarica.', 'Lo guarda due volte, per controllare i numeri. Meno di un minuto.'], ['The video stays on YouTube: Tact does not download it.', 'It watches it twice, to check the numbers. Under a minute.']), 15, MUTED) +
  tick(82, 318) + text(112, 326, D.firstLook, 16) +
  wait(80, 362) + text(112, 368, L('Seconda lettura: ricontrollo i numeri…', 'Second look: checking the numbers again…'), 16) +
  `<rect x="80" y="410" width="600" height="86" rx="12" fill="${TINT}"/>` +
  lines(100, 440, L(['Il link viene mandato a Google, che guarda il video. Usa solo', 'video pubblici, e non video di bambini o di persone che non sono d’accordo.'], ['The link is sent to Google, which watches the video. Use only public', 'videos, never videos of children or of people who have not agreed.']), 14, MUTED, 21) +
  text(80, 532, L('Il lettore di schermo sente ogni passo: “prima lettura”, “seconda lettura”.', 'The screen reader hears each step: “first look”, “second look”.'), 13.5, SANS, SOFT);

// 3. What came out, and the one question.
const result = header(W) + caps(60, 128, L('Prima di stampare, leggi', 'Read before printing')) + text(60, 176, D.title, 40, SERIF) +
  `<rect x="60" y="202" width="640" height="150" rx="12" fill="none" stroke="${INK}" stroke-width="1.5"/>` + caps(82, 230, L('Un dubbio da sciogliere, 1 di 1', 'One doubt to settle, 1 of 1'), '', INK, 10) +
  text(82, 260, D.doubt, 20) + text(82, 284, D.doubtWhy, 14.5, SANS, MUTED) +
  pill(82, 300, 150, D.keep, true) + pill(244, 300, 120, L('Lo tolgo', 'Leave it out'), false) + text(386, 324, L('Apri il video al minuto ', 'Open the video at ') + D.at, 14.5, SANS, INK, 'text-decoration="underline"') +
  `<rect x="60" y="370" width="640" height="104" rx="12" fill="${TINT}"/>` + caps(82, 396, L('Si vede soltanto, non è detto a voce', 'Only shown, never said'), '', MUTED, 10) +
  text(82, 422, D.onlyShown, 15) +
  text(82, 452, L('Per controllarli bisogna guardare il video: se serve, chiedi a qualcuno che vede.', 'To check them you have to see the video: if needed, ask someone who sees.'), 14, SANS, MUTED) +
  caps(60, 510, L('Ti serve', 'You need')) + lines(60, 536, D.need, 15) +
  caps(360, 510, L('Passi', 'Steps')) + lines(360, 536, D.steps.map((x, i) => (i < D.steps.length - 1 ? `${i + 1}  ${x}` : x)), 14.5, INK, 21) +
  caps(60, 690, L('Il video non dice', 'The video does not say')) + lines(60, 716, D.missing, 15, MUTED);

// 4. The files.
const files = header(W) + caps(60, 128, L('Pronto', 'Ready')) + text(60, 176, L('Cosa vuoi stampare?', 'What do you want to print?'), 40, SERIF) +
  `<rect x="60" y="206" width="300" height="300" rx="12" fill="none" stroke="${HAIR}"/>` + text(84, 244, L('Il foglio', 'The sheet'), 22, SERIF) +
  lines(84, 274, L([`La ricetta intera, ${D.lines} righe di braille.`, 'Per una stampante braille (BRF)', `o ${sheetLines} fogli di carta a microcapsule (PDF).`], [`The whole recipe, ${D.lines} lines of braille.`, 'For a braille embosser (BRF)', `or ${sheetLines} sheets of swell paper (PDF).`]), 14, MUTED, 21) +
  lines(84, 362, [L('ti serve', 'you need'), D.need[0], D.need[1], '…', L('passi …', 'steps …')], 12.5, SOFT, 17, MONO) + pill(84, 452, 120, L('Scarica', 'Download'), true) +
  `<rect x="380" y="206" width="320" height="300" rx="12" fill="none" stroke="${INK}" stroke-width="1.5"/>` + text(404, 244, L('La scheda in plastica', 'The plastic card'), 22, SERIF) +
  lines(404, 274, L(['Solo i numeri, da tenere vicino ai fornelli.', `Circa ${num(cost.hours_3d)} ore su una stampante lenta, ${cost.grams} g.`], ['Only the numbers, to keep by the stove.', `About ${num(cost.hours_3d)} hours on a slow printer, ${cost.grams} g.`]), 14, MUTED, 21) +
  put(cardSVG, 404 + (272 - 272 * Math.min(1, 126 / (272 * ch / cw))) / 2, 312, 272 * Math.min(1, 126 / (272 * ch / cw))) + pill(404, 452, 120, L('Scarica', 'Download'), true) +
  lines(60, 548, L(['La scheda qui sopra è quella vera: Tact l’ha fatta con i numeri del video,', `${lines5} righe di braille, spessa 2 mm, con l’angolo tagliato per capire il verso.`], ['The card above is the real one: Tact made it with the numbers of the video,', `${lines5} lines of braille, 2 mm thick, the corner cut to tell which way is up.`]), 13.5, SOFT, 20);

const notes = EN ? [
  'No new button: a link in the box, like a sentence.',
  'The person turns nothing on: no account, key or program. A Gemini key would belong to the site, on the worker, out of sight.',
  'Doubts one at a time, with the exact point of the video. While one is open, nothing is printed.',
  'Said aloud: a blind person checks it alone. Only written on screen: Tact says to show it to someone.',
  'When it fails: “Tact reads only public videos”, “the video is too long”, “no more videos today, try tomorrow”.',
  D.source,
] : [
  'Nessun pulsante in più: un link nella casella, come una frase.',
  'Chi lo usa non attiva niente: niente account, chiave o programmi. La chiave Gemini sarebbe del sito, sul worker, e non si vede.',
  'I dubbi uno alla volta, con il punto esatto del video. Finché ce n’è uno, non si stampa.',
  'Detto a voce: una persona cieca lo controlla da sola. Solo scritto sullo schermo: Tact dice di farlo vedere a qualcuno.',
  'Quando non va: “Tact legge solo video pubblici”, “il video è troppo lungo”, “per oggi i video sono finiti, riprova domani”.',
  D.source,
];
const wrap = (s, n) => s.split(' ').reduce((ls, w) => { if ((ls[ls.length - 1] + ' ' + w).length > n) ls.push(w); else ls[ls.length - 1] += (ls[ls.length - 1] ? ' ' : '') + w; return ls; }, ['']);
let ny = 1428; const noteSVG = notes.map(n => wrap(n, 84).map((l, i) => text(840 + (i ? 14 : 0), (ny += 22) - 22, (i ? '' : '• ') + l, 15, SANS, MUTED)).join('') + ((ny += 6), '')).join('');

const CW = 1640, CH = Math.max(1600, ny + 30);
const body = text(40, 62, L('Un link di YouTube, sul sito', 'A YouTube link, on the site'), 40, SERIF) +
  caps(40, 112, L('1. Incolli il link', '1. Paste the link')) + frame(40, 128, W, 560, home) + caps(840, 112, L('2. Gemini guarda il video', '2. Gemini watches the video')) + frame(840, 128, W, 560, watching) +
  caps(40, 736, L('3. Leggi e sciogli i dubbi', '3. Read, and settle the doubts')) + frame(40, 752, W, 790, result) + caps(840, 736, L('4. Scegli e scarichi', '4. Choose and download')) + frame(840, 752, W, 600, files) + caps(840, 1398, L('Note', 'Notes')) + noteSVG;
writeFileSync(path.join(OUT, 'video-link.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CW} ${CH}" width="${CW}" height="${CH}" role="img"><title>${esc(L('Mockup: un link di YouTube sul sito', 'Mockup: a YouTube link on the site'))}</title><desc>${esc(L('Quattro schermate: il link incollato nella prima pagina, Gemini che guarda il video, il testo da leggere con un dubbio da sciogliere, la scelta tra foglio e scheda in plastica.', 'Four screens: the link pasted on the first page, Gemini watching the video, the text to read with one doubt to settle, the choice between sheet and plastic card.'))}</desc><style>@import url('https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&amp;family=Geist:wght@400;500;700&amp;family=Geist+Mono&amp;display=swap');</style><rect width="${CW}" height="${CH}" fill="${TINT}"/>${body}</svg>`);
console.log('ok', path.join(OUT, 'video-link.svg'), card.notes.join(' '), cost, sheetLines);
