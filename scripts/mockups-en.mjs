// The mockups of everything Tact makes, in English, one sheet each
// (assets/mockups/en/): memory, labels, cards, art, exhibit. Same order on
// every sheet: what a person says, the pieces at real size, why they are made
// that way, how they print.
//
// Nothing is drawn by hand. The pieces are documents made by the core, the
// words Tact says come from core/art.js, plates and swell-paper sheets are the
// ones Tact plans. Run it again and the sheets follow the code.
//
//   node scripts/mockups-en.mjs [output folder]
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import * as M from '../tools/make.mjs';
import { loadCore, ROOT } from '../tests/load-core.mjs';
import { ink } from '../tools/raster.mjs';

const OUT = process.argv[2] || path.join(ROOT, 'assets/mockups/en'), T = M.TACT, DOC = T.doc, A = T.art, X = loadCore(['braille', 'print', 'lettering', 'outline', 'tactdoc', 'exhibit']).TACT.exhibit;
mkdirSync(OUT, { recursive: true });
const INK = '#0a0a0c', PAPER = '#fafaf7', CARD = '#f4f2ec', MUTED = 'rgba(10,10,12,0.62)', HAIR = 'rgba(10,10,12,0.2)', LINE = 'rgba(10,10,12,0.35)';
const SANS = "Geist, -apple-system, system-ui, sans-serif", MONO = "'Geist Mono', ui-monospace, monospace", SERIF = "'Instrument Serif', Georgia, serif";
const W = 290, L = 18, esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const text = (x, y, s, size, font = SANS, fill = INK, extra = '') => `<text x="${x}" y="${y}" font-family="${font}" font-size="${size}" fill="${fill}" ${extra}>${esc(s)}</text>`;
const label = (x, y, s, extra = '') => text(x, y, s.toUpperCase(), 2.7, MONO, MUTED, `letter-spacing="0.45" ${extra}`);
const wrap = (s, max) => s.split(' ').reduce((l, w) => { if ((l[l.length - 1] + ' ' + w).trim().length > max) l.push(w); else l[l.length - 1] = (l[l.length - 1] + ' ' + w).trim(); return l; }, ['']);
const para = (x, y, s, max, size = 3.5, fill = INK) => wrap(s, max).map((l, i) => text(x, y + i * size * 1.42, l, size, SANS, fill)).join('');
const head = (t, sub) => text(L - 0.5, 21, t, 13, SERIF, INK, 'letter-spacing="-0.15"') + text(L, 29.5, sub, 4, SANS, MUTED);
function bubble(x, y, w, who, lines, dark) {
  const h = 9.5 + lines.length * 5.2;
  return { h, svg: `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4.5" fill="${dark ? INK : '#ebeae4'}"/>` + text(x + 5, y + 6, who.toUpperCase(), 2.5, MONO, dark ? 'rgba(250,250,247,0.7)' : MUTED, 'letter-spacing="0.4"') +
    lines.map((l, i) => text(x + 5, y + 11.6 + i * 5.2, l, 3.8, SANS, dark ? PAPER : INK)).join('') };
}
function dim(x1, y1, x2, y2, t, off) {
  const v = x1 === x2, a = v ? [x1 + off, y1, x2 + off, y2] : [x1, y1 + off, x2, y2 + off], mx = (a[0] + a[2]) / 2, my = (a[1] + a[3]) / 2, s = Math.sign(off);
  const tick = (x, y) => v ? `<path d="M${x - 1} ${y}H${x + 1}"/>` : `<path d="M${x} ${y - 1}V${y + 1}"/>`;
  return `<g stroke="${MUTED}" stroke-width="0.22" fill="none"><path d="M${a[0]} ${a[1]}L${a[2]} ${a[3]}"/>${tick(a[0], a[1])}${tick(a[2], a[3])}<path stroke-dasharray="0.7 0.7" d="M${x1} ${y1}L${a[0]} ${a[1]}M${x2} ${y2}L${a[2]} ${a[3]}"/></g>` +
    (v ? text(a[0] + 2 * s, my + 1, t, 2.8, MONO, MUTED, s > 0 ? '' : 'text-anchor="end"') : text(mx, a[1] + (s > 0 ? 4.2 : -1.8), t, 2.8, MONO, MUTED, 'text-anchor="middle"'));
}
const size = (svg, x, y, w, h) => svg.replace(/width="[\d.]+mm" height="[\d.]+mm"/, `x="${x}" y="${y}" width="${w}" height="${h}"`);
function piece(made, i, x, y, k = 1, face) {
  const [w, h] = made.doc.pages[i].size_mm;
  return size(DOC.toSVG(made.doc, i, made.reliefs, { face, paper: CARD, background: PAPER }), x, y, w * k, h * k);
}
const rules = (x, y, list, max = 58, gap = 3) => list.reduce((a, s) => { const n = wrap(s, max).length; a.svg += `<circle cx="${x + 0.8}" cy="${a.y - 1.2}" r="0.75" fill="${INK}"/>` + para(x + 4.5, a.y, s, max); a.y += n * 4.97 + gap; return a; }, { svg: '', y }).svg;

// How it prints: the plate seen from above, the A4 sheet, the braille file.
function prints(y, made, note3d) {
  const { doc, reliefs } = made, plan = DOC.platePlan(doc), bed = plan.bed, k = 0.33, sheets = DOC.swellSheets(doc), x = [L, L + 97, L + 182];
  let s = `<path d="M${L} ${y}H${W - L}" stroke="${HAIR}" stroke-width="0.3"/>` + label(L, y + 8, 'How it prints');
  y += 15;
  s += `<rect x="${x[0]}" y="${y}" width="${bed[0] * k}" height="${bed[1] * k}" rx="1.5" fill="#fff" stroke="${LINE}" stroke-width="0.3"/>`;
  plan.plates[0].forEach(pi => {
    const p = doc.pages[pi], t = p.thickness_mm || 2, [px, py] = plan.place[pi], w = p.size_mm[0], front = 1, back = p.back ? 1 : 0;
    s += `<rect x="${x[0] + px * k}" y="${y + (bed[1] - py - t - front - back) * k}" width="${w * k}" height="${Math.max(0.9, (t + front + back) * k)}" fill="${INK}"/>`;
  });
  const n = plan.plates[0].length;
  s += text(x[0] + bed[0] * k + 5, y + 4, '3D printer', 4.2, SERIF) + para(x[0] + bed[0] * k + 5, y + 10, note3d || `${n} ${n === 1 ? 'piece' : 'pieces'} on a plate, seen from above. They print standing up: the dots come out rounder.`, 20, 3.1, MUTED);
  const kk = 0.167 * 1, a4 = [210 * kk * 1.0, 297 * kk], group = sheets[0];
  s += `<rect x="${x[1]}" y="${y}" width="${a4[0]}" height="${a4[1]}" fill="#fff" stroke="${LINE}" stroke-width="0.3"/>`;
  // rows as the sheet has them, left to right
  const gap = 10, area = [180, 252], rows = [[]]; let rx = 0;
  group.forEach(pi => { const w = doc.pages[pi].size_mm[0]; if (rx && rx + w > area[0]) { rows.push([]); rx = 0; } rows[rows.length - 1].push(pi); rx += w + gap; });
  const hs = rows.map(r => Math.max(...r.map(pi => doc.pages[pi].size_mm[1]))), tall = hs.reduce((a, b) => a + b, 0) + gap * (rows.length - 1); let yy = (297 - tall) / 2;
  rows.forEach((r, ri) => {
    const wide = r.reduce((a, pi) => a + doc.pages[pi].size_mm[0], 0) + gap * (r.length - 1); let xx = (210 - wide) / 2;
    r.forEach(pi => { const [w, h] = doc.pages[pi].size_mm; s += size(DOC.toSVG(doc, pi, reliefs, { paper: '#ffffff', background: '#ffffff' }).replace(/stroke-width="0.3"/g, 'stroke-width="1" stroke-dasharray="4 3"'), x[1] + xx * kk, y + yy * kk, w * kk, h * kk); xx += w + gap; });
    yy += hs[ri] + gap;
  });
  const faces = doc.pages.some(p => p.back);
  s += text(x[1] + a4[0] + 5, y + 4, 'Swell paper', 4.2, SERIF) + para(x[1] + a4[0] + 5, y + 10, `${group.length === 1 && sheets.length > 1 ? 'One piece on each A4 sheet' : group.length + ' on an A4 sheet'}${faces ? ', the backs on a second one' : ''}, with a dashed line to cut along. Ready in minutes.`, 20, 3.1, MUTED);
  const brf = DOC.toBRF(doc).split('\r\n').filter(Boolean).slice(0, 6);
  s += `<rect x="${x[2]}" y="${y}" width="40" height="${a4[1]}" rx="1.5" fill="#fff" stroke="${LINE}" stroke-width="0.3"/>` + brf.map((l, i) => text(x[2] + 4, y + 8 + i * 6.6, l.slice(0, 18), 3.1, MONO, INK)).join('');
  s += text(x[2] + 45, y + 4, 'Embosser', 4.2, SERIF) + para(x[2] + 45, y + 10, 'The words as a braille file (.brf), also for a braille display.', 16, 3.1, MUTED);
  return { svg: s, end: y + 50 };
}
const save = (name, title, desc, h, body) => writeFileSync(path.join(OUT, name + '.svg'), `<svg xmlns="http://www.w3.org/2000/svg" width="${W}mm" height="${h}mm" viewBox="0 0 ${W} ${h}" role="img"><title>${esc(title)}</title><desc>${esc(desc)}</desc><style>@import url('https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&amp;family=Geist:wght@400;500;700&amp;family=Geist+Mono&amp;display=swap');</style><rect width="${W}" height="${h}" fill="${PAPER}"/>${body}${text(W - L, h - 8, 'tactbraille.com', 3, MONO, MUTED, 'text-anchor="end"')}</svg>`);
const clean = (made, name) => made.notes.forEach(n => console.log(`  ${name}: ${n}`));

// ── Memory ───────────────────────────────────────────────────────────────────
{
  const m = await M.makeMemory({ title: 'forest', language: 'en', cards: ['fox', 'owl', 'hedgehog'].map(p => ({ picture: p })) }); clean(m, 'memory');
  const say = bubble(L, 36, 92, 'You say', ['“A memory game with forest animals.”'], true), y = 66, x = [L + 8, L + 92, L + 176];
  let b = head('Memory game', 'Pairs of cards, the same under the fingers and to the eye.') + say.svg;
  b += label(x[0], y - 3.5, 'Front, real size') + piece(m, 0, x[0], y) + label(x[1], y - 3.5, 'Another pair') + piece(m, 2, x[1], y) + label(x[2], y - 3.5, 'Back');
  const blank = { doc: { ...m.doc, pages: [{ ...m.doc.pages[0], elements: [] }] }, reliefs: {} };
  b += `<g transform="translate(${2 * x[2] + 70},0) scale(-1,1)">${piece(blank, 0, x[2], y)}</g>` + text(x[2] + 35, y + 36, 'smooth', 4, SANS, MUTED, 'text-anchor="middle"');
  b += dim(x[0], y + 70, x[0] + 70, y + 70, '70 mm', 5) + dim(x[0], y, x[0], y + 70, '70', -5);
  b += rules(L, y + 90, ['The cut corner is always at the top right. A shuffled card is the right way up in a second.', 'The braille is always in the same place, at the bottom left: the finger finds it without searching.', 'The picture is filled, not an outline, and stays 3 mm from the braille.'], 62);
  b += rules(L + 132, y + 90, ['The word is there twice: in braille, and in raised capitals for those who play by sight. One colour is enough, the shadow draws the letters.', 'The back is smooth. Face down, all the cards feel the same, and nobody can tell them apart.'], 62);
  const p = prints(y + 133, m); b += p.svg;
  save('memory', 'Tact: memory game', 'Two 70 by 70 mm memory cards, a fox and an owl, with picture, raised word and braille, the smooth back, and how they print.', p.end + 22, b);
}
// ── Labels ───────────────────────────────────────────────────────────────────
{
  const m = await M.makeLabels({ items: ['salt', 'rosemary', 'oven 350 °F'], language: 'en', title: 'kitchen' }); clean(m, 'labels');
  const say = bubble(L, 36, 110, 'You say', ['“Labels for salt, rosemary and oven 350 °F.”'], true), y = 68, w = m.doc.pages.map(p => p.size_mm[0]), xs = [L + 8, L + 8 + w[0] + 14];
  let b = head('Labels', 'A word to read with the fingers or the eyes, held on by an elastic band.') + say.svg + label(xs[0], y - 3.5, 'Real size');
  b += piece(m, 0, xs[0], y) + piece(m, 1, xs[1], y) + dim(xs[0], y + 26, xs[0] + w[0], y + 26, w[0] + ' mm', 5) + dim(xs[1], y + 26, xs[1] + w[1], y + 26, w[1] + ' mm', 5) + dim(xs[0], y, xs[0], y + 26, '26', -5);
  b += piece(m, 2, xs[0], y + 44) + dim(xs[0], y + 70, xs[0] + w[2], y + 70, w[2] + ' mm', 5);
  // on a jar
  const jx = 214, jy = y - 14, jw = 56;
  b += `<g fill="none" stroke="${LINE}" stroke-width="0.45"><rect x="${jx}" y="${jy + 13}" width="${jw}" height="72" rx="8"/><rect x="${jx + 7}" y="${jy}" width="${jw - 14}" height="13" rx="2.5"/></g>`;
  const k = 0.92, lw = w[0] * k, lx = jx + (jw - lw) / 2, ly = jy + 38;
  b += `<g stroke="${INK}" stroke-width="1.6" stroke-opacity="0.75"><path d="M${jx - 0.6} ${ly + 12}H${lx + 5.2}M${lx + lw - 5.2} ${ly + 12}H${jx + jw + 0.6}"/></g>` + piece(m, 0, lx, ly, k) +
    `<g stroke="${INK}" stroke-width="1.6" stroke-opacity="0.75"><path d="M${jx - 0.6} ${ly + 12}H${lx + 4.6}M${lx + lw - 4.6} ${ly + 12}H${jx + jw + 0.6}"/></g>` + text(jx + jw / 2, jy + 93, 'on a jar', 3.6, SANS, MUTED, 'text-anchor="middle"');
  b += rules(L, y + 92, ['Print above, braille below, as on the signs in public places.', 'Two slots for an elastic band: no glue. The label moves to another jar, or to the next jar of the same thing.', 'The cut corner is at the top right, so it goes on the right way up.'], 62);
  b += rules(L + 132, y + 92, ['As long as the word needs, from 50 to 150 mm. Longer texts go on more lines.', 'Amounts and signs are written too: 350 °F, 70%, 1.5 kg.', 'No picture: one word is faster to read.'], 62);
  const p = prints(y + 130, m); b += p.svg;
  save('labels', 'Tact: labels', 'Three labels, 26 mm high, with raised letters, braille and two slots for an elastic band, one of them on a jar, and how they print.', p.end + 22, b);
}
// ── Collectible cards ────────────────────────────────────────────────────────
{
  const m = await M.makeCards({ title: 'forest animals', language: 'en', cards: ['fox', 'owl', 'deer', 'hedgehog'].map(p => ({ picture: p, name: T.memory.WORDS[p][1] })) }); clean(m, 'cards');
  const say = bubble(L, 36, 100, 'You say', ['“Collectible cards of forest animals.”'], true), y = 66, x = [L + 8, L + 98, L + 184];
  let b = head('Collectible cards', 'The animal in front, what it does on the back, a number to collect them all.') + say.svg;
  b += label(x[0], y - 3.5, 'Front, real size') + piece(m, 0, x[0], y) + label(x[1], y - 3.5, 'Back, real size') + piece(m, 0, x[1], y, 1, 'back');
  b += dim(x[0], y + 100, x[0] + 70, y + 100, '70 mm', 5) + dim(x[0], y, x[0], y + 100, '100', -5);
  const facts = m.doc.pages[0].back.elements.filter(e => e.role === 'fact').map(e => e.text);
  b += label(x[2], y - 3.5, 'What the back says') + facts.map((f, i) => text(x[2], y + 8 + i * 9.5, f, 7.4, SERIF)).join('') + para(x[2], y + 8 + facts.length * 9.5 + 4, 'Up to three short facts in braille. The number is at the bottom, in print and in braille.', 40, 3.5, MUTED);
  b += label(x[2], y + 60, 'The same series') + [1, 2, 3].map((i, n) => piece(m, i, x[2] + n * 24.3, y + 64, 0.31)).join('');
  b += rules(L, y + 120, ['The picture is as large as the card allows, 54 by 56 mm: there is room for more than one finger.', 'The name is there twice, in raised capitals and in braille.'], 62);
  b += rules(L + 132, y + 120, ['Both sides are raised, so the card prints standing up. From behind, the cut corner is on the left.', 'Every card of a series has the same layout: after the first one, the hand knows where to look.'], 62);
  const p = prints(y + 148, m); b += p.svg;
  save('cards', 'Tact: collectible cards', 'A collectible card with a fox, 70 by 100 mm, front and back, and how it prints.', p.end + 22, b);
}
// ── Tactile art ──────────────────────────────────────────────────────────────
{
  await A.load(['fox', 'boat_small', 'wave', 'moon', 'star']);
  const one = A.create({ language: 'en', title: 'fox at sea', author: 'Anna', things: A.things('a fox on a boat', 'en').map(t => ({ ...t, ...(/boat/.test(t.picture) ? { picture: 'boat_small' } : {}), ...(t.on ? { on: 'boat_small' } : {}) })) });
  const two = A.change(one.scene, [{ do: 'add', picture: 'wave', row: true }, { do: 'add', picture: 'moon' }, { do: 'add', picture: 'star', some: true }]);
  const three = A.change(two.scene, [{ do: 'size', id: two.scene.things.find(t => t.picture === 'moon').id, by: 'much_bigger' }]);
  if (two.refused || three.refused) console.log('  art: ' + two.said + ' / ' + three.said);
  const k = 0.53, w = 150 * k, gap = (W - 2 * L - 3 * w) / 2, xs = [0, 1, 2].map(i => L + i * (w + gap));
  const said = [['“A fox on a boat.”', ''], ['“At sea, under a sky with', 'the moon and the stars.”'], ['“The moon much larger.”', '']];
  const told = [one.said, two.said, three.said];
  let b = head('Tactile art', 'A picture made by speaking. Tact says what is on it and where. It is finished when the person says so.');
  let low = 0; const boards = [];
  for (const [i, s] of [one.scene, two.scene, three.scene].entries()) { const d = A.doc(s), r = await DOC.resolveReliefs(d); DOC.check(d, r).forEach(p => console.log('  art: ' + p.text)); boards.push({ doc: d, reliefs: r }); }
  boards.forEach((d, i) => {
    b += label(xs[i], 40, ['First', 'Then', 'Then'][i]); const q = bubble(xs[i], 43, w, 'You say', said[i], true); b += q.svg + piece(d, 0, xs[i], 43 + q.h + 4, k);
    const r = bubble(xs[i], 43 + q.h + 8 + w, w, 'Tact says', wrap(told[i], 37), false); b += r.svg; low = Math.max(low, 43 + q.h + 8 + w + r.h);
  });
  b += rules(L, low + 12, ['The sea is at the bottom, the sky at the top, and who is on a boat is in the boat.', 'Only what is named changes. The rest does not move, so a hand that knows the board is not lost.', 'Things stay 4 mm apart: the finger feels where one ends. Six of them at most.'], 62);
  b += rules(L + 132, low + 12, ['When something new needs room, Tact lays the picture out again, and says so.', 'What Tact says is measured on the board, so it can be trusted by someone who cannot see it.', 'Title and name are in braille, at the bottom left.'], 62);
  const p = prints(low + 56, boards[2], 'One board, 150 by 150 mm, seen from above. It prints standing up, like a page of a story.'); b += p.svg;
  save('art', 'Tact: tactile art made by speaking', 'Three versions of one raised picture, a fox on a boat, then at sea under the moon and the stars, changed by voice.', p.end + 22, b);
  console.log('  art says:\n    ' + told.join('\n    '));
}
// ── Exhibition ───────────────────────────────────────────────────────────────
{
  // A line drawing: the same fox, drawn with a thin pen.
  const o = A.outline('fox'), pt = (r) => 'M' + r.map(p => `${(100 + p[0] * 150).toFixed(2)} ${(88 - p[1] * 150).toFixed(2)}`).join('L') + 'Z';
  const drawing = (sw) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><g fill="none" stroke="#000" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${o.shapes.map(s => `<path d="${pt(s.outer)}"/>`).join('')}<path d="M16 146 H184"/><path d="M30 146 L26 132 M36 146 L38 130 M168 146 L164 131 M174 146 L178 133"/><circle cx="141" cy="80" r="1.2" fill="#000"/></g></svg>`;
  const N = 1000, i = ink(drawing(1.5), N, N), d = X.read(new Float32Array(N * N).map((_, k) => 248 - i[k] * 0.85), N, N), wide = X.shapes(d, true);
  const r = X.build({ shapes: wide.shapes, title: 'Fox in the grass', author: 'Anna, 2026', guide: 'the fox stands on the ground and looks to the right. its tail is on the left.', language: 'en' });
  DOC.check(r.doc, r.reliefs).forEach(p => console.log('  exhibit: ' + p.text)); if (wide.joined) console.log('  exhibit: lines joined'); if (wide.tight.length) console.log('  exhibit: lines too close', wide.tight);
  const m = { doc: r.doc, reliefs: r.reliefs }, k = 0.78, y = 70, x = [L, L + 66, L + 66 + 150 * k + 12], cap = r.doc.pages[1].size_mm[1];
  let b = head('For an exhibition', 'A drawing to touch, with its caption. The drawing never leaves the computer it is on.');
  const say = bubble(L, 36, 150, 'You bring', ['A line drawing: a file, a scan, or a photo of the sheet.'], true); b += say.svg;
  b += label(x[0], y - 3.5, 'The drawing') + `<g transform="rotate(-2 ${x[0] + 26} ${y + 34})"><rect x="${x[0] + 1}" y="${y + 2}" width="50" height="66" fill="#fff" stroke="${LINE}" stroke-width="0.3"/>` + drawing(1.5).replace('<svg ', `<svg x="${x[0] + 2}" y="${y + 10}" width="48" height="48" `) + '</g>';
  b += label(x[1], y - 3.5, 'The relief') + piece(m, 0, x[1], y, k) + label(x[2], y - 3.5, 'The caption') + piece(m, 1, x[2], y, (W - L - x[2]) / 150);
  b += para(x[2], y + cap * (W - L - x[2]) / 150 + 9, 'Title and author, in raised letters and in braille. Then one sentence that says where things are: it helps the fingers, it does not explain the work.', 34, 3.5, MUTED);
  b += rules(L, y + 150 * k + 13, ['Tact measures the lines. Under 2 mm fingers hardly feel them, and closer than 3 mm two lines feel like one.', 'It says so, and makes them thicker only if the person asks.'], 62);
  b += rules(L + 132, y + 150 * k + 13, ['No braille on the drawing: the hand that explores it meets only the drawing.', 'No file is made without the author’s yes to a raised copy and to showing it.'], 62);
  const p = prints(y + 150 * k + 45, m, 'Both pieces on one plate, seen from above. They print standing up.'); b += p.svg;
  save('exhibit', 'Tact: a drawing for an exhibition', 'A pen drawing of a fox, its relief on a 150 by 150 mm board, and the caption in raised letters and braille.', p.end + 22, b);
}
writeFileSync(path.join(OUT, 'index.html'), `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Tact, everything it makes</title><meta name="viewport" content="width=device-width, initial-scale=1">
<link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Geist:wght@400;500;700&family=Geist+Mono&display=swap" rel="stylesheet">
<style>body{margin:0;background:#fafaf7}section{max-width:1200px;margin:0 auto 48px}section svg{width:100%;height:auto;display:block}</style>
</head><body>
${['memory', 'labels', 'cards', 'art', 'exhibit', 'library', 'video-link', 'lesson', 'agent'].map(n => `<section id="${n}"></section>`).join('')}
<script>
for (const s of document.querySelectorAll('section')) fetch(s.id + '.svg').then(r => r.text()).then(t => { s.innerHTML = t; });
</script>
</body></html>
`);
console.log('ok', OUT);
