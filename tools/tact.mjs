#!/usr/bin/env node
// Tact from the command line. Needs only Node 22.
//
//   node tools/tact.mjs labels "sale, pepe, limoni" --title cucina
//   node tools/tact.mjs memory frutta            cards "animali del bosco" --lang it
//   node tools/tact.mjs story storia.txt --title "il riccio" --picture hedgehog
//   node tools/tact.mjs pictures sport
//   node tools/tact.mjs mcp [folder]             the same tools for a model
//
// Options: --lang it|en  --grade 1|2  --out folder  --formats stl,pdf,brf  --preview
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import * as M from './make.mjs';

const argv = process.argv.slice(2), opt = {}, rest = [];
for (let i = 0; i < argv.length; i++) { if (argv[i] === '--preview') opt.preview = true; else if (argv[i].startsWith('--')) opt[argv[i].slice(2)] = argv[++i]; else rest.push(argv[i]); }
const [what, ...words] = rest, arg = words.join(' '), language = opt.lang || 'it', grade = Number(opt.grade || 1), out = path.resolve(opt.out || 'tact-files');
const usage = () => { console.log(readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(1, 11).map(l => l.replace(/^\/\/ ?/, '')).join('\n')); process.exit(what ? 1 : 0); };

// A theme Tact knows ("frutta"), as the page's own rules find it.
function theme(kind) {
  const T = M.TACT, s = kind === 'memory' ? T.memory.findTheme(arg) : T.cards.findSeries(arg);
  if (!s) throw new M.Refused(`no pictures for "${arg}". Themes: ${(kind === 'memory' ? T.memory.THEMES : T.cards.SERIES).map(x => x.name[language === 'it' ? 0 : 1]).join(', ')}`);
  const li = language === 'it' ? 0 : 1;
  return { title: opt.title || s.name[li], language, grade, cards: s.shapes.slice(0, Number(opt.count || (kind === 'memory' ? 8 : 12))).map(p => ({ picture: p, name: T.memory.WORDS[p][li] })) };
}
try {
  if (what === 'mcp') { const { serve } = await import('./mcp.mjs'); await serve(path.resolve(arg || opt.out || 'tact-files')); process.exit(0); }
  if (what === 'pictures') { M.findPictures(arg).forEach(p => console.log(`${p.picture.padEnd(18)} ${p.it.padEnd(16)} ${p.en.padEnd(16)} ${p.shows}`)); process.exit(0); }
  if (!arg) usage();
  const made = what === 'labels' ? await M.makeLabels({ items: arg.split(/[,;\n]+/).map(s => s.trim()).filter(Boolean), language, grade, title: opt.title })
    : what === 'memory' ? await M.makeMemory(theme('memory')) : what === 'cards' ? await M.makeCards(theme('cards'))
    : what === 'story' ? await M.makeStory({ text: existsSync(arg) ? readFileSync(arg, 'utf8') : arg, language, grade, title: opt.title, picture: opt.picture }) : usage();
  const s = M.summary(made), c = s.cost;
  console.log(`${s.title}: ${c.pieces} piece(s), ${c.plates} plate(s), about ${c.grams} g and ${c.hours_3d} h on a slow 3D printer, or ${c.swell_sheets} swell-paper sheet(s)`);
  s.notes.forEach(n => console.log('  note: ' + n));
  M.save(made, opt.formats && opt.formats.split(','), out).forEach(f => console.log('  ' + path.relative('.', f)));
  if (opt.preview) { mkdirSync(out, { recursive: true }); made.doc.pages.forEach((p, i) => (p.back ? ['front', 'back'] : ['front']).forEach(face => writeFileSync(path.join(out, `${M.TACT.files.slug(s.title)}-${i + 1}${face === 'back' ? '-back' : ''}.png`), M.preview(made, i + 1, face)))); }
} catch (e) { if (!(e instanceof M.Refused)) throw e; console.error(e.message); process.exit(1); }
