// The whole picture library on one sheet, drawn from the real files:
// assets/mockups/library.svg (Italian) and assets/mockups/en/library.svg.
//
//   node scripts/library-sheet.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { ROOT } from '../tests/load-core.mjs';
import { TACT, core } from '../tools/make.mjs';
const { SHAPE_PATHS } = core;
const ORDER = ['animals', 'people', 'nature', 'buildings', 'vehicles', 'food', 'objects', 'school', 'music', 'sport'];
const TITLES = { it: { h: 'Le figure di Tact', animals: 'Animali', people: 'Persone, personaggi e corpo', nature: 'Natura', buildings: 'Edifici e luoghi', vehicles: 'Mezzi', food: 'Cibo', objects: 'Oggetti', school: 'Scuola', music: 'Musica', sport: 'Sport' },
  en: { h: 'The pictures of Tact', animals: 'Animals', people: 'People, characters and body', nature: 'Nature', buildings: 'Buildings and places', vehicles: 'Vehicles', food: 'Food', objects: 'Objects', school: 'School', music: 'Music', sport: 'Sport' } };
const COLS = 15, CELL = 100, PIC = 74, LEFT = 60, W = LEFT * 2 + COLS * CELL, esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
for (const lang of ['it', 'en']) {
  const t = TITLES[lang], ids = Object.keys(SHAPE_PATHS); let y = 150, b = '';
  for (const cat of ORDER) {
    const list = ids.filter(id => SHAPE_PATHS[id].startsWith(cat + '/'));
    b += `<text x="${LEFT}" y="${y}" font-size="26" font-weight="600">${t[cat]} <tspan fill="#777" font-weight="400">${list.length}</tspan></text>`; y += 20;
    list.forEach((id, i) => {
      const x = LEFT + (i % COLS) * CELL, top = y + Math.floor(i / COLS) * (CELL + 14), svg = readFileSync(`${ROOT}/shapes/${SHAPE_PATHS[id]}.svg`, 'utf8').replace(/<!--[\s\S]*?-->|<\/?svg[^>]*>/g, '').replace(/#ffffff/g, '#fafaf7').trim();
      const name = TACT.art.name({ picture: id }, lang);
      b += `<g transform="translate(${x + 8} ${top + 8}) scale(${PIC / 200})">${svg}</g><text x="${x + 8 + PIC / 2}" y="${top + 98}" font-size="${name.length > 15 ? 9.5 : 12}" fill="#444" text-anchor="middle">${esc(name)}</text>`;
    });
    y += Math.ceil(list.length / COLS) * (CELL + 14) + 44;
  }
  writeFileSync(`${ROOT}/assets/mockups/${lang === 'it' ? '' : 'en/'}library.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${y}" font-family="Helvetica, Arial, sans-serif"><rect width="${W}" height="${y}" fill="#fafaf7"/><text x="${LEFT}" y="84" font-size="48" font-family="Georgia, serif">${t.h} <tspan fill="#777">${ids.length}</tspan></text>${b}</svg>\n`);
}
