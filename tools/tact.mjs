#!/usr/bin/env node
// Tact from the command line. Needs only Node 22.
//
//   node tools/tact.mjs labels "sale, pepe, limoni" --title cucina
//   node tools/tact.mjs memory frutta            cards "animali del bosco" --lang it
//   node tools/tact.mjs story storia.txt --title "il riccio" --picture hedgehog
//   node tools/tact.mjs art "una barca sul mare con la luna" --title mare
//   node tools/tact.mjs sheet recipe.txt         braille for paper; --card for a plastic card
//   node tools/tact.mjs video recipe.mp4         plain texts to check, then "sheet"
//   node tools/tact.mjs pictures sport
//   node tools/tact.mjs mcp [folder]             the same tools for a model
//
// Options: --lang it|en  --grade 1|2  --out folder  --formats stl,pdf,brf  --preview
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import * as M from './make.mjs';

const argv = process.argv.slice(2), opt = {}, rest = [];
for (let i = 0; i < argv.length; i++) { if (argv[i] === '--preview' || argv[i] === '--card') opt[argv[i].slice(2)] = true; else if (argv[i].startsWith('--')) opt[argv[i].slice(2)] = argv[++i]; else rest.push(argv[i]); }
const [what, ...words] = rest, arg = words.join(' '), language = opt.lang || 'it', grade = Number(opt.grade || 1);
let out = path.resolve(opt.out || 'tact-files');
const usage = () => { console.log(readFileSync(new URL(import.meta.url), 'utf8').split('\n').slice(1, 14).map(l => l.replace(/^\/\/ ?/, '')).join('\n')); process.exit(what ? 1 : 0); };

// A theme Tact knows ("frutta"), as the page's own rules find it.
function theme(kind) {
  const T = M.TACT, s = kind === 'memory' ? T.memory.findTheme(arg) : T.cards.findSeries(arg);
  if (!s) throw new M.Refused(`no pictures for "${arg}". Themes: ${(kind === 'memory' ? T.memory.THEMES : T.cards.SERIES).map(x => x.name[language === 'it' ? 0 : 1]).join(', ')}`);
  const li = language === 'it' ? 0 : 1;
  return { title: opt.title || s.name[li], language, grade, cards: s.shapes.slice(0, Number(opt.count || (kind === 'memory' ? 8 : 12))).map(p => ({ picture: p, name: T.memory.WORDS[p][li] })) };
}
// A text file, one thing a line. Its folder is where the files go.
function sheet() {
  if (!existsSync(arg)) throw new M.Refused(`there is no file "${arg}"`);
  const text = readFileSync(arg, 'utf8'), first = text.split('\n').find(l => l.trim()) || '', on = opt.card ? 'card' : 'paper';
  if (!opt.out) out = path.dirname(path.resolve(arg));
  return M.makeSheet({ text, on, language, grade, title: opt.title || `${first.trim()} ${on === 'card' ? (language === 'it' ? 'scheda' : 'card') : (language === 'it' ? 'foglio' : 'sheet')}` });
}
async function video() {
  const V = await import('./video.mjs'), it = language === 'it';
  console.log(V.byKey(arg)
    ? (it ? 'Il link viene mandato a Google, con la tua chiave Gemini, e il video viene guardato due volte. Non si scarica niente.' : 'The link is sent to Google, with your Gemini key, and the video is watched twice. Nothing is downloaded.')
    : (it ? 'Il video viene mandato a Google, con il tuo accesso, per essere guardato due volte. Ci vuole qualche minuto.' : 'The video is sent to Google, with your own login, to be watched twice. It takes a few minutes.'));
  const r = await V.fromVideo(arg, { language, out, say: (s) => console.log(s === 'fetch' ? (it ? 'Scarico il video (poi viene cancellato)...' : 'Fetching the video (it is deleted afterwards)...') : s === 'cut' ? (it ? 'Il video è grande: lo taglio in parti, senza toccarne la qualità...' : 'The video is large: cutting it into parts, without touching its quality...') : s === 'watch' ? (it ? 'Prima lettura...' : 'First look...') : (it ? 'Seconda lettura...' : 'Second look...')) });
  const here = (f) => { const r = path.relative('.', f); return r.startsWith('..') ? f : r; };
  console.log('\n' + readFileSync(r.files[0], 'utf8'));
  console.log((it ? 'Testi da leggere e correggere in ' : 'Texts to read and correct in ') + here(r.dir) + ':');
  r.files.forEach(f => console.log('  ' + path.basename(f)));
  console.log(it ? '\nQuando vanno bene:' : '\nWhen they are right:');
  r.choices.forEach(c => {
    console.log(`  node tools/tact.mjs sheet "${here(c.file)}"${c.on === 'card' ? ' --card' : ''}${it ? '' : ' --lang en'}`);
    console.log('     ' + (c.problem || (c.on === 'card' ? (it ? `scheda di plastica: circa ${c.cost.hours_3d} ore su una stampante lenta, ${c.cost.grams} g` : `plastic card: about ${c.cost.hours_3d} h on a slow printer, ${c.cost.grams} g`)
      : (it ? `${c.cost.braille_lines} righe di braille: secondi con una stampante braille, o ${c.cost.swell_sheets} fogli di carta a microcapsule` : `${c.cost.braille_lines} lines of braille: seconds on an embosser, or ${c.cost.swell_sheets} swell-paper sheets`))));
  });
}
try {
  if (what === 'mcp') { const { serve } = await import('./mcp.mjs'); await serve(path.resolve(arg || opt.out || 'tact-files')); process.exit(0); }
  if (what === 'pictures') { M.findPictures(arg).forEach(p => console.log(`${p.picture.padEnd(18)} ${p.it.padEnd(16)} ${p.en.padEnd(16)} ${p.shows}`)); process.exit(0); }
  if (!arg) usage();
  if (what === 'video') { await video(); process.exit(0); }
  const made = what === 'labels' ? await M.makeLabels({ items: arg.split(/[,;\n]+/).map(s => s.trim()).filter(Boolean), language, grade, title: opt.title })
    : what === 'memory' ? await M.makeMemory(theme('memory')) : what === 'cards' ? await M.makeCards(theme('cards')) : what === 'art' ? await M.makeArt({ things: M.TACT.art.things(arg, language), title: opt.title || '', author: opt.author, language, grade })
    : what === 'sheet' ? await sheet() : what === 'story' ? await M.makeStory({ text: existsSync(arg) ? readFileSync(arg, 'utf8') : arg, language, grade, title: opt.title, picture: opt.picture }) : usage();
  const s = M.summary(made), c = s.cost;
  console.log(c.plates ? `${s.title}: ${c.pieces} piece(s), ${c.plates} plate(s), about ${c.grams} g and ${c.hours_3d} h on a slow 3D printer, or ${c.swell_sheets} swell-paper sheet(s)`
    : `${s.title}: ${c.braille_lines} lines of braille for an embosser or a braille display, or ${c.swell_sheets} swell-paper sheet(s)`);
  if (s.said) console.log('  ' + s.said);
  s.notes.forEach(n => console.log('  note: ' + n));
  M.save(made, opt.formats && opt.formats.split(','), out).forEach(f => console.log('  ' + path.relative('.', f)));
  if (opt.preview) { mkdirSync(out, { recursive: true }); made.doc.pages.forEach((p, i) => (p.back ? ['front', 'back'] : ['front']).forEach(face => writeFileSync(path.join(out, `${M.TACT.files.slug(s.title)}-${i + 1}${face === 'back' ? '-back' : ''}.png`), M.preview(made, i + 1, face)))); }
} catch (e) { if (!(e instanceof M.Refused)) throw e; console.error(e.message); process.exit(1); }
