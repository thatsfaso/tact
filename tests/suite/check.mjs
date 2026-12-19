// Tact core test: stories go through the whole core (core/*.js) and must come
// out exactly as recorded in golden.json, and the common document format must
// hold.
//
//   node tests/suite/check.mjs
//
// For the 60 stories of the paper's evaluation (tests/pictures/cases.json, with
// the page splits the live app made), each in the braille mode it was made in:
//   - pages: paginateStory splits the story as the app did, and pageIsIllustrated
//     gives each card the same profile;
//   - STL: every page, built from the common document (core/tactdoc.js), has the
//     recorded SHA-256, without a picture and with a test picture, and is made
//     of closed solids with their faces turned out (tests/stl.mjs), and the file
//     the app downloads (TACT.generateSTL) is the same one;
//   - BRF: the document's BRF and the app's storyToBRF both have the recorded hash;
//   - swell-paper PDF: well formed (offsets, A4 pages), one black dot per braille
//     dot and one filled block per raised block, nothing outside the card;
//   - no page's braille runs past its last line;
//   - a document survives JSON.
//
// The stories are shared out among four threads, so the check takes less time.

import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { loadCore, ROOT } from '../load-core.mjs';
import { checkSTL } from '../stl.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const window = loadCore(['braille', 'print', 'tactdoc', 'pictures', 'pages']);
const { TACT, TACT_LAYOUT: L, core } = window;
const DOC = TACT.doc;

const { stories } = JSON.parse(readFileSync(path.join(ROOT, 'tests/pictures/cases.json'), 'utf8'));
const golden = JSON.parse(readFileSync(path.join(HERE, 'golden.json'), 'utf8')).stories;   // same order as stories

// A made-up picture: a few raised blocks in the picture zone, so pictures are
// covered without a browser to draw SVGs. golden.json was made with the same.
const FAKE_BLOCKS = [
  L.ILL_X, L.ILL_Y, L.ILL_X + 10, L.ILL_Y + 4,
  L.ILL_X + 12.4, L.ILL_Y + 20, L.ILL_X + L.ILL_W, L.ILL_Y + L.ILL_H,
  L.ILL_X + 5, L.ILL_Y + 8.8, L.ILL_X + 6.2, L.ILL_Y + 30,
];
const sha = (b) => createHash('sha256').update(typeof b === 'string' ? b : new Uint8Array(b)).digest('hex').slice(0, 16);

const THREADS = 4;
let failures = 0;
const said = [];
const fail = (msg) => { failures++; if (failures <= 20) said.push('FAIL ' + msg); };

// A story page: 150 x 150 mm on a 2 mm plate, the picture 1 mm above it,
// standing on its bottom edge.
function checkMesh(label, stl) {
  const { problems } = checkSTL(stl, { bed: [L.PAGE_W, 3], maxZ: L.PAGE_H });
  if (problems.length) fail(`${label}: ${problems.join('; ')}`);
  else n.closed++;
}

function checkPDF(label, doc, reliefs) {
  const bytes = DOC.toSwellPDF(doc, reliefs);
  const text = new TextDecoder('latin1').decode(bytes);   // one character per byte
  if (!text.startsWith('%PDF-1.4') || !text.trimEnd().endsWith('%%EOF')) { fail(`${label}: PDF header or trailer`); return 0; }
  const startxref = Number(/startxref\n(\d+)/.exec(text)[1]);
  if (!text.startsWith('xref', startxref)) { fail(`${label}: startxref does not point at the xref table`); return 0; }
  text.slice(startxref).split('\n').filter((r) => / 00000 n $/.test(r)).forEach((row, i) => {
    if (!text.startsWith(`${i + 1} 0 obj`, Number(row.slice(0, 10)))) fail(`${label}: xref entry ${i + 1} is wrong`);
  });
  const pages = (text.match(/\/Type \/Page /g) || []).length;
  if (pages !== doc.pages.length) fail(`${label}: ${pages} PDF pages for ${doc.pages.length} cards`);
  if (!text.includes('/MediaBox [0 0 595.28 841.89]')) fail(`${label}: page is not A4`);
  let dots = 0, blocks = 0;
  doc.pages.forEach((_, i) => { const g = DOC.renderPage(doc, i, reliefs); dots += g.dots.length; blocks += g.blocks.length; });
  const drawnDots = (text.match(/ c f(?=\n|$)/gm) || []).length;
  const drawnBlocks = (text.match(/ re f(?=\n|$)/gm) || []).length;
  if (drawnDots !== dots) fail(`${label}: ${drawnDots} dots drawn, layout has ${dots}`);
  if (drawnBlocks !== blocks) fail(`${label}: ${drawnBlocks} blocks drawn, layout has ${blocks}`);
  // Everything sits on the card: x 30..180 mm, y 127..277 mm on the sheet.
  const MM = 72 / 25.4, x0 = 30 * MM - 0.01, x1 = 180 * MM + 0.01, y0 = 127 * MM - 0.01, y1 = 277 * MM + 0.01;
  for (const m of text.matchAll(/^([\d.]+) ([\d.]+) m$/gm)) {
    const x = Number(m[1]), y = Number(m[2]);
    if (x < x0 || x > x1 || y < y0 || y > y1) { fail(`${label}: a mark outside the card at ${x},${y} pt`); break; }
  }
  return bytes.length;
}

const n = { stories: 0, split: 0, pages: 0, stl: 0, stlPicture: 0, pictures: 0, app: 0, closed: 0, brf: 0, pdf: 0, pdfBytes: 0, overflow: 0 };
if (isMainThread) {
  await Promise.all(Array.from({ length: THREADS }, (_, part) => new Promise((resolve) => {
    let reported = false;
    const w = new Worker(new URL(import.meta.url), { workerData: part });
    w.on('message', (r) => {
      reported = true;
      for (const k of Object.keys(n)) n[k] += r.n[k];
      failures += r.failures; said.push(...r.said);
    });
    w.on('error', (e) => fail(`part ${part + 1} stopped: ${e.stack || e}`));
    w.on('exit', () => { if (!reported) fail(`part ${part + 1} ended without a result`); resolve(); });
  })));
  // Every story must have been through one of the threads.
  if (n.stories !== stories.length) fail(`${n.stories} stories checked, there are ${stories.length}`);
} else for (const [lang, grade] of [['it', 1], ['en', 1], ['en', 2]]) {
  if (grade === 2) await TACT.loadGrade2();
  TACT.setBrailleMode(lang, grade);
  for (const [i, [storyLang, idea, , story, split]] of stories.entries()) {
    if (i % THREADS !== workerData) continue;
    const want = golden[i];
    if (storyLang !== lang || want.mode !== lang + grade) continue;
    const label = `${lang}${grade} "${idea}"`;
    n.stories++;

    // Pagination, as the app does it.
    const texts = core.paginateStory(story);
    const flags = texts.map((t, i) => core.pageIsIllustrated(i + 1, texts.length, t));
    if (JSON.stringify(texts.map((t, i) => [t, flags[i]])) === JSON.stringify(split)) n.split++;
    else fail(`${label}: pages differ from the app's split`);

    // The common document, with the test picture on every illustrated page.
    const pages = split.map(([text, illustrated]) => ({ text, illustrated, shape: illustrated ? 'test' : null }));
    const doc = DOC.fromStory(pages, { language: lang, grade, idea });
    const reliefs = {};
    doc.pages.forEach((page, pi) => page.elements.forEach((el, ei) => {
      if (el.type === 'shape') reliefs[`${pi}:${ei}`] = FAKE_BLOCKS.slice();
    }));
    doc.pages.forEach((page, pi) => {
      n.pages++;
      if (DOC.renderPage(doc, pi, reliefs).overflow.length) { n.overflow++; fail(`${label} page ${pi + 1}: braille runs past the last line`); }
      const plain = DOC.toSTL(doc, pi, {});
      checkMesh(`${label} page ${pi + 1}`, plain);
      if (sha(plain) === want.pages[pi].stl) n.stl++;
      else fail(`${label} page ${pi + 1}: STL differs from the recorded one`);
      // What the download button makes, which does not go through the document.
      const cells = core.textToBrailleCells(split[pi][0]);
      if (sha(TACT.generateSTL(cells, pi + 1, 'tact', split[pi][1] ? FAKE_BLOCKS : [], !split[pi][1])) === sha(split[pi][1] ? DOC.toSTL(doc, pi, reliefs) : plain)) n.app++;
      else fail(`${label} page ${pi + 1}: the app's file differs from the document's`);
      if (split[pi][1]) {
        n.pictures++;
        const withPicture = DOC.toSTL(doc, pi, reliefs);
        checkMesh(`${label} page ${pi + 1} with a picture`, withPicture);
        if (sha(withPicture) === want.pages[pi].stl_picture) n.stlPicture++;
        else fail(`${label} page ${pi + 1}: STL with a picture differs from the recorded one`);
      }
    });
    const brfDoc = DOC.toBRF(doc), brfApp = core.storyToBRF(split.map(([t]) => t).join(' '));
    if (sha(brfDoc) === want.brf && sha(brfApp) === want.brf) n.brf++;
    else fail(`${label}: BRF differs from the app's`);
    n.pdfBytes += checkPDF(label, doc, reliefs);
    n.pdf++;
  }
}

if (isMainThread) {
const sample = DOC.fromStory([{ text: 'A cat sat by the sea.', illustrated: true, shape: 'cat', src: 'shapes/x.svg' }], { language: 'en' });
if (JSON.stringify(JSON.parse(JSON.stringify(sample))) !== JSON.stringify(sample)) fail('a document does not survive JSON');

said.slice(0, 20).forEach((line) => console.log(line));
const mark = (ok) => (ok ? 'ok  ' : 'FAIL');
console.log(`${mark(n.split === n.stories)} pages: ${n.split}/${n.stories} stories split exactly as the app split them`);
console.log(`${mark(n.stl === n.pages && n.stlPicture === n.pictures)} STL: ${n.stl}/${n.pages} pages as recorded, and ${n.stlPicture} with a picture`);
console.log(`${mark(n.app === n.pages)} app: ${n.app}/${n.pages} downloads identical to the document's`);
console.log(`${mark(n.closed === n.pages + n.pictures)} mesh: ${n.closed} files made of closed solids, faces turned out`);
console.log(`${mark(n.brf === n.stories)} BRF: ${n.brf}/${n.stories} stories identical to the app's`);
console.log(`${mark(n.pdf === n.stories)} PDF: ${n.pdf} swell-paper files, ${(n.pdfBytes / Math.max(1, n.pdf) / 1024).toFixed(0)} KB on average`);
console.log(`${mark(!n.overflow)} no page runs past its last line`);
console.log(failures ? `\n${failures} failure(s)` : '\nThe core prints every story exactly as recorded.');
process.exit(failures ? 1 : 0);
} else parentPort.postMessage({ n, failures, said });
