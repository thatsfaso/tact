// Picture choice test: the shape picker, as it ships in core/pictures.js, on the
// reader's idea alone and on whole stories, plus two checks on the word
// tables: no word belongs to two shapes, and every shape named has a drawing.
//
//   node tests/pictures/check.mjs

import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { loadCore, ROOT } from '../load-core.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const { SHAPE_PATHS, SHAPE_KEYWORDS, pickShapeFromText } = loadCore(['pictures']).core;

let failures = 0;
const fail = (msg) => { failures++; console.log('FAIL ' + msg); };

// Every word points to one shape, and every shape has a drawing on disk.
for (const lang of ['it', 'en']) {
  const owner = {};
  for (const [shape, words] of Object.entries(SHAPE_KEYWORDS[lang])) {
    if (!SHAPE_PATHS[shape]) fail(`${lang}: ${shape} has no entry in SHAPE_PATHS`);
    else if (!existsSync(path.join(ROOT, 'shapes', SHAPE_PATHS[shape] + '.svg'))) fail(`${lang}: shapes/${SHAPE_PATHS[shape]}.svg is missing`);
    for (const w of words) {
      if (owner[w]) fail(`${lang}: "${w}" belongs to both ${owner[w]} and ${shape}`);
      owner[w] = shape;
    }
  }
  console.log(`ok   ${lang}: ${Object.keys(owner).length} words, ${Object.keys(SHAPE_KEYWORDS[lang]).length} shapes`);
}

const cases = JSON.parse(readFileSync(path.join(HERE, 'cases.json'), 'utf8'));
const matches = (shape, want) => shape === want || shape.startsWith(want + '_');

function run(label, list, pick) {
  let ok = 0;
  for (const c of list) {
    const got = pick(c);
    if (matches(got, c.expected)) ok++;
    else fail(`${label}: "${c.idea}" (${c.lang}) gave ${got}, expected ${c.expected}`);
  }
  console.log(`${ok === list.length ? 'ok  ' : 'FAIL'} ${label}: ${ok}/${list.length}`);
}

run('ideas', cases.ideas.map(([lang, idea, expected]) => ({ lang, idea, expected })),
  (c) => pickShapeFromText(c.idea, c.lang, c.idea, c.idea));

// Stories: every illustrated page, chosen as buildPages does: from the page's
// own text, falling back to the story's main subject when the page names none.
const stories = cases.stories.map(([lang, idea, expected, story, pages]) => ({ lang, idea, expected, story, pages }));
let pageOk = 0, pageTotal = 0;
run('stories, page 1', stories, (c) => {
  const main = pickShapeFromText(c.story, c.lang, c.idea, c.story);
  const shapes = c.pages.filter(([, illustrated]) => illustrated).map(([text]) => {
    const s = pickShapeFromText(text, c.lang, c.idea, c.story);
    return s === 'star' ? main : s;
  });
  pageTotal += shapes.length;
  pageOk += shapes.filter((s) => matches(s, c.expected)).length;
  return shapes[0];
});
if (pageOk !== pageTotal) fail(`stories: ${pageTotal - pageOk} illustrated page(s) with the wrong picture`);
console.log(`${pageOk === pageTotal ? 'ok  ' : 'FAIL'} stories, every illustrated page: ${pageOk}/${pageTotal}`);

console.log(failures ? `\n${failures} failure(s)` : '\nAll picture checks pass.');
process.exit(failures ? 1 : 0);
