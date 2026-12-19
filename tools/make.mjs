// Tact without the page: the same core (core/*.js), in Node. Used by the
// command line (tools/tact.mjs) and by the models that use Tact as a tool
// (tools/mcp.mjs), so both make exactly what the site makes.
//
// Each make* returns { doc, reliefs, notes }: the tactile document, its
// pictures and what did not go as asked. Nothing is corrected in silence.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { loadCore, ROOT } from '../tests/load-core.mjs';
import { draw, ink, png } from './raster.mjs';

const w = loadCore(['braille', 'print', 'lettering', 'outline', 'tactdoc', 'pictures', 'pages', 'request', 'memory', 'labels', 'cards', 'sheet', 'art', 'story', 'mind', 'files']);
export const { TACT, core } = w;
const { SHAPE_PATHS } = core, WORDS = TACT.memory.WORDS, FACTS = TACT.cards.FACTS, DOC = TACT.doc;

// The page draws pictures with a canvas; here tools/raster.mjs does.
TACT.reliefFromSvg = (svg, done, z) => {
  const step = TACT.outline.STEP, pw = Math.floor(z.w / step + 1e-6), ph = Math.floor(z.h / step + 1e-6);
  done({ shapes: TACT.outline.trace(ink(svg, pw, ph), pw, ph, { x: z.x + (z.w - pw * step) / 2, y: z.y + (z.h - ph * step) / 2, step }) });
};

class Refused extends Error {}          // the request cannot be met as it is; the message says what to change
const refuse = (msg) => { throw new Refused(msg); };
export { Refused };
const lang2 = (l) => (l === 'it' || l === 'en' ? l : refuse('language must be "it" or "en"'));
const CATALOGUE = JSON.parse(readFileSync(path.join(ROOT, 'shapes/index.json'), 'utf8')).shapes;
const INFO = Object.fromEntries(CATALOGUE.map(s => [s.name, s]));

async function braille(lang, grade) {
  if (grade === 2 && lang === 'en') await TACT.loadGrade2();
  TACT.setBrailleMode(lang, grade === 2 && lang === 'en' ? 2 : 1);
  return grade === 2 && lang === 'en' ? 2 : 1;
}
async function finish(doc, notes) {
  const reliefs = await DOC.resolveReliefs(doc);
  const lost = DOC.withoutBraille(doc);
  if (lost.length) notes.push(`no braille for ${lost.join(' ')}: left blank. Write it in words.`);
  DOC.check(doc, reliefs).forEach(p => notes.push(`piece ${p.page + 1}: ${p.text}`));
  return { doc, reliefs, notes };
}

// ── Looking for pictures ─────────────────────────────────────────────────────
// query: words in Italian or English; none gives the whole library.
export function findPictures(query = '') {
  const want = TACT.request.plain(query).split(/[^a-z]+/).filter(x => x.length > 1);
  const rows = Object.keys(SHAPE_PATHS).map(id => {
    const it = WORDS[id] ? WORDS[id][0] : core.shapeLabel(id, 'it'), en = WORDS[id] ? WORDS[id][1] : core.shapeLabel(id, 'en');
    const info = INFO[id] || { category: '', tags: [], description: '' };
    const words = [it, en, id, info.category, ...info.tags, ...((core.SHAPE_KEYWORDS.it || {})[id] || []), ...((core.SHAPE_KEYWORDS.en || {})[id] || [])].map(x => TACT.request.plain(x));
    const score = want.reduce((n, q) => n + Math.max(0, ...words.map(x => (x === q ? 3 : x.split(/[^a-z]+/).includes(q) ? 2 : q.length > 3 && x.startsWith(q.slice(0, -1)) ? 1 : 0))), 0);
    return { picture: id, it, en, category: info.category, shows: info.description.replace(/^Filled tactile silhouette of (an? )?/, '').replace(/\. Holes.*$/, ''), has_facts: !!FACTS[id], score };
  });
  return (want.length ? rows.filter(r => r.score).sort((a, b) => b.score - a.score) : rows).map(({ score, ...r }) => r);
}
function picture(id) {
  if (SHAPE_PATHS[id]) return id;
  const near = findPictures(String(id || '').replace(/_/g, ' ')).slice(0, 5).map(r => r.picture);
  return refuse(`there is no picture "${id}" in the library.` + (near.length ? ` Close: ${near.join(', ')}.` : ' Use find_pictures, or leave it out.'));
}

// ── The four things Tact makes ───────────────────────────────────────────────
export async function makeStory({ text, language, grade, picture: pic, title }) {
  const lang = lang2(language), t = String(text || '').replace(/\s+/g, ' ').trim(), notes = [];
  if (t.length < 8) refuse('text is empty: write the story, the tool does not write it for you');
  await braille(lang, grade);
  if (pic) picture(pic);
  const pages = core.buildPages(t, lang, title || '');
  if (pic) pages.forEach(p => { if (p.illustration) p.illustration.elements[0].shape = pic; });
  const fit = core.measureFit(t), words = t.split(' ').length;
  if (fit.pages !== 2 || fit.minFill < 0.84) {
    const aim = core.wordTargetFrom(t);
    notes.push(`${words} words fill ${fit.pages} card(s)${fit.pages === 1 ? '' : `, the emptiest ${Math.round(fit.minFill * 100)}% full`}. Two full cards need about ${aim} words.`);
  }
  return finish(core.storyDoc(pages, lang, { title: title || (lang === 'it' ? 'storia' : 'story'), idea: title }), notes);
}
export async function makeLabels({ items, language, grade, title }) {
  const lang = lang2(language), g = await braille(lang, grade);
  const r = TACT.labels.build({ items, topic: title || '', language: lang, grade: g });
  if (!r.ok) refuse('items is empty: give the words, one per label');
  return finish(r.doc, []);
}
export async function makeMemory({ title, cards, language, grade }) {
  const lang = lang2(language), g = await braille(lang, grade), li = lang === 'it' ? 0 : 1, notes = [];
  const list = (cards || []).map(c => ({ shape: picture(c.picture), name: String(c.name || (WORDS[c.picture] || [])[li] || core.shapeLabel(c.picture, lang)) }));
  if (list.length < 2) refuse('a memory game needs at least 2 pairs, better 3 or more: give one entry per pair');
  if (new Set(list.map(c => c.shape)).size !== list.length) refuse('each picture can be used for one pair only');
  list.forEach(c => { if (!TACT.cards.fitName(c.name, lang, g)) refuse(`"${c.name}" is too long: at most two braille lines of 10 cells`); });
  const r = TACT.memory.build({ topic: title || '', cards: list, pairs: list.length, language: lang, grade: g });
  if (!r.ok) refuse('memory: ' + r.reason);
  return finish(r.doc, notes);
}
export async function makeCards({ title, cards, language, grade }) {
  const lang = lang2(language), g = await braille(lang, grade), li = lang === 'it' ? 0 : 1, notes = [];
  if (!(cards || []).length) refuse('cards is empty');
  const list = cards.map(c => {
    const shape = c.picture ? picture(c.picture) : null, name = String(c.name || (WORDS[shape] || [])[li] || '').trim();
    if (!name) refuse('every card needs a name');
    if (!TACT.cards.fitName(name, lang, g)) refuse(`"${name}" is too long: at most two braille lines of 10 cells`);
    const given = (c.facts || []).map(f => String(f).trim()).filter(Boolean), facts = given.length ? given : (FACTS[shape] || {})[lang] || [];
    const fit = TACT.cards.fitFacts(facts, lang, g);
    facts.filter(f => !fit.includes(f)).forEach(f => notes.push(`"${name}": left out the fact "${f}", it does not fit (7 lines of 9 cells in all, no word over 9 cells)`));
    if (!fit.length) notes.push(`"${name}": the back has no facts`);
    if (!shape) notes.push(`"${name}": no picture on the front`);
    return { name, shape, facts: fit };
  });
  const r = TACT.cards.build({ topic: title || '', title: title || '', cards: list, language: lang, grade: g });
  if (!r.ok) refuse('cards: ' + r.reason);
  return finish(r.doc, notes);
}

// text: one line for each thing to find. on: 'paper' or 'card' (plastic).
export async function makeSheet({ text, title, on, language, grade }) {
  const lang = lang2(language), g = await braille(lang, grade), t = String(text || '');
  if (t.includes('??')) refuse('some lines still have "??": choose the right words there, then make it again');
  const r = TACT.sheet.build({ text: t, title, on, language: lang, grade: g });
  if (!r.ok) refuse(r.reason === 'empty' ? 'text is empty' : `too tall for a card: ${r.lines} lines of braille, at most ${r.max}. Shorten it, or use paper.`);
  return finish(r.doc, []);
}

// A tactile picture. things: [{ picture, place, size, on, row }]. The answer
// keeps the board (scene), so changeArt can go on from it.
async function art(scene, said, extra, grade) {
  const made = await finish(TACT.art.doc(scene, grade), extra), l = TACT.art.line(scene, grade);
  if (l.cells > l.max) refuse(`title and author take ${l.cells} braille cells, at most ${l.max}`);
  return { ...made, scene, said, board: scene.things.map(t => ({ thing: t.id, picture: t.picture, place: TACT.art.placeOf(t), size_mm: Math.round(t.size), row: t.row })) };
}
export async function makeArt({ things, title, author, language, grade }) {
  const lang = lang2(language), g = await braille(lang, grade);
  if (!(things || []).length) refuse('things is empty: say what is in the picture');
  things.forEach(t => { picture(t.picture); if (t.on) picture(t.on); });
  await TACT.art.load(things.map(t => t.picture));
  const r = TACT.art.create({ things, title, author, language: lang });
  return art(r.scene, r.said, [], g);
}
export async function changeArt(made, steps) {
  if (!made.scene) refuse('this is not a tactile picture');
  await TACT.art.load(steps.filter(s => s.picture).map(s => picture(s.picture)));
  const r = TACT.art.change(made.scene, steps.map(({ thing, ...s }) => ({ ...s, id: thing })));
  if (r.refused) refuse(r.said + (r.offer ? ' Steps that fit: ' + JSON.stringify(r.offer.map(({ id, ...s }) => ({ ...s, thing: id }))) : ''));
  return art(r.scene, r.said, [], made.doc.braille_grade);
}

// ── Looking at it, weighing it, saving it ────────────────────────────────────
function volume(stl) {
  const dv = new DataView(stl), n = dv.getUint32(80, true); let v = 0;
  for (let t = 0; t < n; t++) { const f = (k) => dv.getFloat32(84 + t * 50 + 12 + k * 4, true); v += f(0) * (f(4) * f(8) - f(5) * f(7)) - f(1) * (f(3) * f(8) - f(5) * f(6)) + f(2) * (f(3) * f(7) - f(4) * f(6)); }
  return v / 6000;                       // cm³
}
// What each way of making it takes. The 3D time is a rough guide: PrusaSlicer,
// with the profile in print-profiles/ (PETG, 40 mm/s), gave 5.7 to 6.4 minutes
// a gram for a story page and a card, up to 9 for small pieces. A fast
// printer can be three times quicker.
export function cost({ doc, reliefs }) {
  // A sheet for paper is never plastic: no grams and no hours to count.
  if (doc.on === 'paper') return { pieces: doc.pages.length, plates: 0, grams: 0, hours_3d: 0, swell_sheets: DOC.swellSheets(doc).length, braille_lines: DOC.toBRF(doc).split('\r\n').length - 1 };
  const grams = doc.pages.reduce((g, _, i) => g + volume(DOC.toSTL(doc, i, reliefs)) * 1.27, 0);
  const brf = DOC.toBRF(doc), lines = brf.split('\r\n').length - 1;
  return { pieces: doc.pages.length, plates: DOC.platePlan(doc).plates.length, grams: Math.round(grams), hours_3d: Math.round(grams * 6.3 / 6) / 10,
    swell_sheets: DOC.swellSheets(doc).length * (doc.pages.some(p => p.back) ? 2 : 1), braille_lines: lines };
}
export function summary(made) {
  const { doc, notes } = made, c = cost(made);
  return { title: doc.title, kind: doc.module, language: doc.language, braille_grade: doc.braille_grade,
    pieces: doc.pages.map((p, i) => ({ piece: i + 1, size_mm: p.size_mm, text: [...p.elements, ...(p.back ? p.back.elements : [])].filter(e => e.type === 'braille' && e.text).map(e => e.text), picture: (p.elements.find(e => e.type === 'shape') || {}).shape || null })),
    ...(made.said ? { said: made.said, board: made.board } : {}), cost: c, notes };
}
export function preview({ doc, reliefs }, piece = 1, face = 'front') {
  const p = doc.pages[piece - 1];
  if (!p) refuse(`there are ${doc.pages.length} pieces`);
  if (face === 'back' && !p.back) refuse('this piece is smooth on the back');
  const s = Math.min(8, 900 / Math.max(...p.size_mm)), [W, H] = p.size_mm.map(v => Math.round(v * s));
  return png(draw(DOC.toSVG(doc, piece - 1, reliefs, { face }), W, H));
}
const FORMATS = { stl: 1, pdf: 1, brf: 1 };
// Writes into `dir` only: names come from the title, in plain ASCII.
export function save({ doc, reliefs }, formats, dir) {
  const F = TACT.files, list = formats && formats.length ? formats : Object.keys(FORMATS).filter(f => f !== 'stl' || doc.on !== 'paper');
  list.forEach(f => { if (!FORMATS[f]) refuse(`format "${f}": use stl, pdf or brf`); });
  if (doc.on === 'paper' && list.includes('stl')) refuse('this sheet is for paper: use pdf or brf, or make a card');
  mkdirSync(dir, { recursive: true });
  return list.map(f => { const file = F[f](doc, reliefs), to = path.join(dir, file.name); writeFileSync(to, file.bytes); return to; });
}
