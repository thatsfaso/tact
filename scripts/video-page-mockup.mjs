// Mockup of a YouTube link on the first page of the site: what the person
// sees, from the pasted link to the files (assets/mockups/video-link.svg).
// The texts are those of a real trial (a public recipe video, read by the
// Gemini API on 2026-12-25); the card is made by core/sheet.js.
//
//   node scripts/video-page-mockup.mjs [output folder]
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import * as M from '../tools/make.mjs';
import { ROOT } from '../tests/load-core.mjs';

const OUT = process.argv[2] || path.join(ROOT, 'assets/mockups'), DOC = M.TACT.doc;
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
  `<rect x="${w - 194}" y="24" width="160" height="36" rx="18" fill="none" stroke="${HAIR}"/><rect x="${w - 112}" y="27" width="75" height="30" rx="15" fill="${INK}"/>` + caps(w - 155, 46, 'english', mid, INK, 9.5) + caps(w - 74.5, 46, 'italiano', mid, PAPER, 9.5);
const mic = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK}"/><g transform="translate(${x - r * 0.36},${y - r * 0.36}) scale(${r * 0.03})" fill="none" stroke="${PAPER}" stroke-width="1.6" stroke-linecap="round"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></g>`;
const box = (x, y, w, s, filled) => `<rect x="${x}" y="${y}" width="${w}" height="54" rx="27" fill="rgba(255,255,255,0.6)" stroke="${filled ? INK : HAIR}"/>` + text(x + 24, y + 33, s, 15, SANS, filled ? INK : SOFT) +
  `<rect x="${x + w - 100}" y="${y + 7}" width="93" height="40" rx="20" fill="${INK}"/>` + text(x + w - 53.5, y + 32, 'Crea', 14, SANS, PAPER, mid);
const tick = (x, y) => `<path d="M${x} ${y}l5 5l10 -11" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;
const wait = (x, y) => `<circle cx="${x + 8}" cy="${y}" r="8" fill="none" stroke="${HAIR}" stroke-width="2.5"/><path d="M${x + 8} ${y - 8}a8 8 0 0 1 8 8" fill="none" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>`;

// The real card, after the one doubt is answered.
const scheda = 'spaghetti aglio e olio\npeperoncini 2 o 3\naglio 2\nspaghetti 200 g\nsoffritto 1 min';
const card = await M.makeSheet({ on: 'card', language: 'it', title: 'spaghetti aglio e olio scheda', text: scheda });
const cost = M.cost(card), cardSVG = DOC.toSVG(card.doc, 0, await DOC.resolveReliefs(card.doc)), [cw, ch] = card.doc.pages[0].size_mm;
const put = (svg, x, y, w) => svg.replace(/width="[\d.]+mm" height="[\d.]+mm"/, `x="${x}" y="${y}" width="${w}" height="${w * ch / cw}"`);

const W = 760, LINK = 'https://www.youtube.com/watch?v=OGAoWuc03N0';

// 1. The first page, as it is, with a link in the box.
const home = header(W) + caps(W / 2, 140, 'Storie da leggere con le dita', mid) + text(W / 2, 204, 'Raccontami una storia…', 56, SERIF, INK, mid) +
  text(W / 2, 242, 'Dimmi la tua idea. La scriviamo, la traduciamo in braille', 15, SANS, MUTED, mid) + text(W / 2, 264, 'e prepariamo una pagina tattile da stampare a casa.', 15, SANS, MUTED, mid) +
  mic(W / 2, 334, 40) + caps(W / 2, 400, 'tocca e parla', mid) + box(90, 424, 580, LINK, true) +
  text(W / 2, 512, 'Nessun pulsante nuovo: Tact riconosce da solo il link di un video YouTube.', 13.5, SANS, SOFT, mid);

// 2. While Gemini watches.
const watching = header(W) + caps(80, 140, 'Un video da YouTube') + text(80, 196, 'Guardo il video…', 48, SERIF) +
  lines(80, 236, ['Il video resta su YouTube: Tact non lo scarica.', 'Lo guarda due volte, per controllare i numeri. Meno di un minuto.'], 15, MUTED) +
  tick(82, 318) + text(112, 326, 'Prima lettura: 7 cose da avere, 13 passi', 16) +
  wait(80, 362) + text(112, 368, 'Seconda lettura: ricontrollo i numeri…', 16) +
  `<rect x="80" y="410" width="600" height="86" rx="12" fill="${TINT}"/>` +
  lines(100, 440, ['Il link viene mandato a Google, che guarda il video. Usa solo', 'video pubblici, e non video di bambini o di persone che non sono d’accordo.'], 14, MUTED, 21) +
  text(80, 532, 'Il lettore di schermo sente ogni passo: “prima lettura”, “seconda lettura”.', 13.5, SANS, SOFT);

// 3. What came out, and the one question.
const steps = ['trita i peperoncini', 'schiaccia e trita finemente l’aglio', 'trita il prezzemolo', 'immergi gli spaghetti nell’acqua bollente', 'aggiungi il sale nell’acqua di cottura', 'versa l’olio d’oliva in una padella', 'metti l’aglio e i peperoncini tritati nella padella', 'soffriggi aglio e peperoncino senza farli bruciare', '…  altri 5 passi'];
const result = header(W) + caps(60, 128, 'Prima di stampare, leggi') + text(60, 176, 'Spaghetti aglio e olio', 40, SERIF) +
  // the question
  `<rect x="60" y="202" width="640" height="150" rx="12" fill="none" stroke="${INK}" stroke-width="1.5"/>` + caps(82, 230, 'Un dubbio da sciogliere, 1 di 1', '', INK, 10) +
  text(82, 260, 'Soffritto: 1 minuto?', 20) + text(82, 284, 'L’ha visto solo la prima lettura, al minuto 1:48.', 14.5, SANS, MUTED) +
  pill(82, 300, 150, 'Sì, 1 minuto', true) + pill(244, 300, 120, 'Lo tolgo', false) + text(386, 324, 'Apri il video al minuto 1:48', 14.5, SANS, INK, 'text-decoration="underline"') +
  // what is only on screen
  `<rect x="60" y="370" width="640" height="104" rx="12" fill="${TINT}"/>` + caps(82, 396, 'Si vede soltanto, non è detto a voce', '', MUTED, 10) +
  text(82, 422, 'peperoncini 2 o 3  ·  aglio 2 spicchi  ·  spaghetti 200 g', 15) +
  text(82, 452, 'Per controllarli bisogna guardare il video: se serve, chiedi a qualcuno che vede.', 14, SANS, MUTED) +
  // the sheet
  caps(60, 510, 'Ti serve') + lines(60, 536, ['peperoncini 2 o 3', 'spicchi d’aglio 2', 'prezzemolo', 'spaghetti 200 g', 'sale, olio d’oliva, parmigiano'], 15) +
  caps(360, 510, 'Passi') + lines(360, 536, steps.map((s, i) => (i < 8 ? `${i + 1}  ${s}` : s)), 14.5, INK, 21) +
  caps(60, 690, 'Il video non dice') + lines(60, 716, ['quanto olio d’oliva', 'quanta acqua di cottura', 'quanto sale'], 15, MUTED);

// 4. The files.
const files = header(W) + caps(60, 128, 'Pronto') + text(60, 176, 'Cosa vuoi stampare?', 40, SERIF) +
  `<rect x="60" y="206" width="300" height="300" rx="12" fill="none" stroke="${HAIR}"/>` + text(84, 244, 'Il foglio', 22, SERIF) +
  lines(84, 274, ['La ricetta intera, 48 righe di braille.', 'Per una stampante braille (BRF)', 'o 3 fogli di carta a microcapsule (PDF).'], 14, MUTED, 21) +
  lines(84, 362, ['ti serve', 'peperoncini 2 o 3', 'spicchi d’aglio 2', '…', 'passi …'], 12.5, SOFT, 17, MONO) + pill(84, 452, 120, 'Scarica', true) +
  `<rect x="380" y="206" width="320" height="300" rx="12" fill="none" stroke="${INK}" stroke-width="1.5"/>` + text(404, 244, 'La scheda in plastica', 22, SERIF) +
  lines(404, 274, ['Solo i numeri, da tenere vicino ai fornelli.', `Circa ${cost.hours_3d.toFixed(1).replace('.', ',')} ore su una stampante lenta, ${cost.grams} g.`], 14, MUTED, 21) +
  put(cardSVG, 404 + (272 - 272 * Math.min(1, 150 / (272 * ch / cw))) / 2, 312, 272 * Math.min(1, 150 / (272 * ch / cw))) + pill(404, 452, 120, 'Scarica', true) +
  lines(60, 548, ['La scheda qui sopra è quella vera: Tact l’ha fatta con i numeri del video,', '5 righe di braille, spessa 2 mm, con l’angolo tagliato per capire il verso.'], 13.5, SOFT, 20);

const notes = [
  'Nessun pulsante in più: un link nella casella, come una frase.',
  'Chi lo usa non attiva niente: niente account, chiave o programmi. La chiave Gemini è del sito, sul worker, e non si vede.',
  'I dubbi uno alla volta, con il punto esatto del video. Finché ce n’è uno, non si stampa.',
  'Detto a voce: una persona cieca lo controlla da sola. Solo scritto sullo schermo: Tact dice di farlo vedere a qualcuno.',
  'Quando non va: “Tact legge solo video pubblici”, “il video è troppo lungo”, “per oggi i video sono finiti, riprova domani”.',
  'Testi veri: la ricetta di un video pubblico, letta da Gemini con la chiave API il 25 dicembre 2026. “Il video non dice” viene dalla prima prova, con l’altro modello.',
];
const wrap = (s, n) => s.split(' ').reduce((ls, w) => { if ((ls[ls.length - 1] + ' ' + w).length > n) ls.push(w); else ls[ls.length - 1] += (ls[ls.length - 1] ? ' ' : '') + w; return ls; }, ['']);
let ny = 1428; const noteSVG = notes.map(n => wrap(n, 84).map((l, i) => text(840 + (i ? 14 : 0), (ny += 22) - 22, (i ? '' : '• ') + l, 15, SANS, MUTED)).join('') + ((ny += 6), '')).join('');

const CW = 1640, CH = 1720;
const body = text(40, 62, 'Un link di YouTube, sul sito', 40, SERIF) +
  caps(40, 112, '1. Incolli il link') + frame(40, 128, W, 560, home) + caps(840, 112, '2. Gemini guarda il video') + frame(840, 128, W, 560, watching) +
  caps(40, 736, '3. Leggi e sciogli i dubbi') + frame(40, 752, W, 790, result) + caps(840, 736, '4. Scegli e scarichi') + frame(840, 752, W, 600, files) + caps(840, 1398, 'Note') + noteSVG;
writeFileSync(path.join(OUT, 'video-link.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CW} ${CH}" width="${CW}" height="${CH}" role="img"><title>Mockup: un link di YouTube sul sito</title><desc>Quattro schermate: il link incollato nella prima pagina, Gemini che guarda il video, il testo da leggere con un dubbio da sciogliere, la scelta tra foglio e scheda in plastica.</desc><style>@import url('https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&amp;family=Geist:wght@400;500;700&amp;family=Geist+Mono&amp;display=swap');</style><rect width="${CW}" height="${CH}" fill="${TINT}"/>${body}</svg>`);
console.log('ok', path.join(OUT, 'video-link.svg'), card.notes.join(' '), cost);
