// Mockup of "Tact Art", a page of its own for tactile pictures and exhibition
// pieces, and of the one line that leads there from the first page
// (assets/mockups/art-page.svg). The board in it is made by core/art.js.
//
//   node scripts/art-page-mockup.mjs [output folder]
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { TACT as T } from '../tools/make.mjs';
import { ROOT } from '../tests/load-core.mjs';

const OUT = process.argv[2] || path.join(ROOT, 'assets/mockups'), A = T.art, DOC = T.doc;
mkdirSync(OUT, { recursive: true });
const INK = '#0a0a0c', PAPER = '#fafaf7', MUTED = 'rgba(10,10,12,0.6)', SOFT = 'rgba(10,10,12,0.42)', HAIR = 'rgba(10,10,12,0.16)';
const SANS = "Geist, -apple-system, system-ui, sans-serif", MONO = "'Geist Mono', ui-monospace, monospace", SERIF = "'Instrument Serif', Georgia, serif";
const text = (x, y, s, size, font = SANS, fill = INK, extra = '') => `<text x="${x}" y="${y}" font-family="${font}" font-size="${size}" fill="${fill}" ${extra}>${s}</text>`;
const mid = 'text-anchor="middle"', caps = (x, y, s, extra = '', fill = MUTED, size = 11) => text(x, y, s.toUpperCase(), size, MONO, fill, `letter-spacing="2.4" ${extra}`);
const link = (x, y, s, w, size = 15, extra = '') => text(x, y, s, size, SANS, INK, extra) + `<line x1="${extra ? x - w / 2 : x}" x2="${extra ? x + w / 2 : x + w}" y1="${y + 5}" y2="${y + 5}" stroke="${INK}"/>`;

await A.load(['boat_sailboat', 'wave', 'moon', 'star', 'house_simple', 'tree_simple', 'sun', 'fox', 'cloud']);
async function board(things, title) {
  const s = A.create({ things, language: 'en', title }).scene, d = A.doc(s), r = await DOC.resolveReliefs(d);
  DOC.check(d, r).forEach(p => console.log('  ' + title + ': ' + p.text));
  return { svg: DOC.toSVG(d, 0, r), said: A.describe(s) };
}
const sea = await board([{ picture: 'boat_sailboat', on: 'wave' }, { picture: 'wave', row: true }, { picture: 'moon', place: 'top left', size: 'medium' }, { picture: 'star', place: 'top right', size: 'small' }], 'night sea');
const put = (b, x, y, w) => b.svg.replace(/width="[\d.]+mm" height="[\d.]+mm"/, `x="${x}" y="${y}" width="${w}" height="${w}"`);

const dots = (x, y) => [[0, 0, 1], [1, 0, 0], [0, 1, 1], [1, 1, 1], [0, 2, 0], [1, 2, 1]].map(([c, r, on]) => `<circle cx="${x + c * 11}" cy="${y + r * 11}" r="4" fill="${on ? INK : 'none'}" stroke="${on ? 'none' : HAIR}"/>`).join('');
const header = (art) => dots(34, 30) + text(62, 49, 'Tact', 26, SERIF) + (art ? text(104, 49, 'Art', 26, SERIF, INK, 'font-style="italic"') : caps(116, 46, 'prototype', '', MUTED, 10)) +
  `<rect x="906" y="24" width="160" height="36" rx="18" fill="none" stroke="${HAIR}"/><rect x="909" y="27" width="78" height="30" rx="15" fill="${INK}"/>` + caps(948, 46, 'english', mid, PAPER, 9.5) + caps(1026, 46, 'italiano', mid, INK, 9.5) +
  (art ? link(736, 47, 'Stories, games, labels', 140, 14) : '');
const mic = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${INK}"/><g transform="translate(${x - r * 0.36},${y - r * 0.36}) scale(${r * 0.03})" fill="none" stroke="${PAPER}" stroke-width="1.6" stroke-linecap="round"><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></g>`;
const box = (x, y, w, hint, button) => `<rect x="${x}" y="${y}" width="${w}" height="54" rx="27" fill="rgba(255,255,255,0.6)" stroke="${HAIR}"/>` + text(x + 24, y + 33, hint, 15, SANS, SOFT) +
  `<rect x="${x + w - 100}" y="${y + 7}" width="93" height="40" rx="20" fill="${INK}"/>` + text(x + w - 53.5, y + 32, button, 14, SANS, PAPER, mid);
const frame = (x, y, w, h, body, k = 1) => `<g transform="translate(${x},${y}) scale(${k})"><rect width="${w}" height="${h}" rx="14" fill="${PAPER}" stroke="${HAIR}"/>${body}</g>`;

// 1. The first page, as it is today, with one more line.
const home = header(false) + caps(550, 150, 'Stories you can read with your fingers', mid) + text(550, 222, 'Tell me a story…', 70, SERIF, INK, mid) +
  text(550, 262, 'Speak your idea. We’ll write it, translate it to braille,', 16, SANS, MUTED, mid) + text(550, 286, 'and prepare a tactile page you can print at home.', 16, SANS, MUTED, mid) +
  mic(550, 370, 46) + caps(550, 446, 'tap to speak', mid) + box(290, 476, 520, 'a fox in the snow', 'Create') +
  text(492, 588, 'Feeling artsy?', 17, SANS, MUTED, mid) + link(556, 588, 'Try Tact Art', 91, 17);

// 2. Tact Art.
const art = header(true) + put(sea, 44, 108, 470) +
  caps(574, 142, 'Pictures you can touch') + text(572, 204, 'Say it. Feel it.', 58, SERIF) + text(572, 262, 'Change it.', 58, SERIF) +
  text(574, 304, 'Tell me what is in your picture. I raise it, and tell you', 16, SANS, MUTED) + text(574, 328, 'in words what is where. You change it until it is yours.', 16, SANS, MUTED) +
  mic(608, 392, 34) + caps(660, 396, 'tap to speak') + box(574, 448, 480, 'a boat on the sea, with the moon', 'Create') +
  `<line x1="574" x2="1054" y1="542" y2="542" stroke="${HAIR}"/>` + text(574, 574, 'Already have a drawing?', 16) + link(760, 574, 'Make it an exhibition piece', 192, 16);

// 3. On a phone.
const phone = dots(24, 26) + text(50, 45, 'Tact', 25, SERIF) + text(91, 45, 'Art', 25, SERIF, INK, 'font-style="italic"') +
  `<rect x="262" y="20" width="90" height="36" rx="18" fill="none" stroke="${HAIR}"/><rect x="265" y="23" width="42" height="30" rx="15" fill="${INK}"/>` + caps(287, 42, 'en', mid, PAPER, 10) + caps(330, 42, 'it', mid, INK, 10) +
  caps(22, 102, 'Pictures you can touch', '', MUTED, 10) + text(21, 150, 'Say it. Feel it.', 44, SERIF) + text(21, 194, 'Change it.', 44, SERIF) +
  ['Tell me what is in your picture. I raise it,', 'and tell you in words what is where.', 'You change it until it is yours.'].map((l, i) => text(22, 228 + i * 23, l, 15.5, SANS, MUTED)).join('') +
  mic(187, 348, 42) + caps(187, 420, 'tap to speak', mid, MUTED, 10) + box(18, 444, 339, 'a boat and the moon', 'Create') + put(sea, 18, 528, 339) +
  `<line x1="22" x2="353" y1="902" y2="902" stroke="${HAIR}"/>` + text(22, 934, 'Already have a drawing?', 16) + link(22, 964, 'Make it an exhibition piece', 192, 16);

const W = 1640, H = 1490, K = 1;
const notes = ['The first page stays “speak or write and it works”: one line of text more, no button.', '“A picture with a boat and the moon”, said on the first page, still works and opens here.', 'Two ways in: say a picture, or bring a drawing. Exhibition pieces live here only.', 'After “Create” comes the screen that is already online: the board, what is on it, what to change.', 'Same colours, letters and voice as Tact. The words before the picture, for those who listen to the page.'];
const body = text(40, 62, 'Tact Art, a page of its own', 40, SERIF) +
  caps(40, 112, 'the first page') + frame(40, 128, 1100, 636, home) + caps(40, 812, 'tact art') + frame(40, 828, 1100, 620, art) +
  caps(1200, 112, 'on a phone') + frame(1200, 128, 375, 990, phone) + notes.map((n, i) => { const words = n.split(' '); const ls = ['']; words.forEach(w => { if ((ls[ls.length - 1] + ' ' + w).length > 50) ls.push(w); else ls[ls.length - 1] += (ls[ls.length - 1] ? ' ' : '') + w; }); return { ls }; })
    .reduce((acc, { ls }) => { ls.forEach((l, i) => { acc.s += text(1200 + (i ? 14 : 0), acc.y, (i ? '' : '• ') + l, 15, SANS, MUTED); acc.y += 21; }); acc.y += 8; return acc; }, { s: '', y: 1164 }).s;
writeFileSync(path.join(OUT, 'art-page.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W * K} ${H}" width="${W}" height="${H}" role="img"><title>Mockup: Tact Art, a page of its own</title><desc>The first page with one line that says "Feeling artsy? Try Tact Art", and the Tact Art page on a computer and on a phone.</desc><style>@import url('https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&amp;family=Geist:wght@400;500;700&amp;family=Geist+Mono&amp;display=swap');</style><rect width="${W}" height="${H}" fill="#f1f0ea"/>${body}</svg>`);
console.log('ok', OUT, '\n  ' + sea.said);
