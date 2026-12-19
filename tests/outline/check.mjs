// Outlines (core/outline.js): from a drawing to a raised solid.
//
//   node tests/outline/check.mjs
//
// Made-up drawings with a known area: a disc, a ring with a disc inside, a
// star, shapes touching at a corner, a comb, specks, noise. Each must come out
// with the right area and number of holes, within 0.05 mm of the true edge, and
// as closed solids with their faces turned out.

import { loadCore } from '../load-core.mjs';
import { checkSTL } from '../stl.mjs';

const { TACT } = loadCore(['braille', 'print', 'lettering', 'outline', 'tactdoc']);
const O = TACT.outline, M = TACT.mesh;
let failures = 0, n = 0;
const fail = (msg) => { failures++; console.log('  FAIL ' + msg); };

// dist(x, y): mm to the edge, positive in the ink. Anti-aliased like a canvas.
function draw(wmm, hmm, dist) {
  const w = Math.round(wmm * 10), h = Math.round(hmm * 10), ink = new Uint8Array(w * h);
  for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) ink[r * w + c] = 255 * Math.max(0, Math.min(1, dist((c + 0.5) / 10, (h - r - 0.5) / 10) * 10 + 0.5));
  return O.trace(ink, w, h, { x: 0, y: 0, step: 0.1, level: 128 });
}
function solid(shapes) {
  const tris = []; shapes.forEach(s => O.prism(tris, s, 0, 1));
  const buf = new ArrayBuffer(84 + tris.length * 50), dv = new DataView(buf); dv.setUint32(80, tris.length, true);
  tris.forEach((t, i) => t.forEach((v, k) => dv.setFloat32(84 + i * 50 + k * 4, v, true)));
  return checkSTL(buf, { maxZ: 1 });
}
function scene(name, wmm, hmm, dist, want) {
  n++;
  const s = draw(wmm, hmm, dist), r = solid(s), points = s.reduce((k, x) => k + x.outer.length + x.holes.flat().length, 0);
  if (s.length) r.problems.forEach(p => fail(`${name}: ${p}`));
  if (want.area && Math.abs(r.volume - want.area) > 0.006 * want.area) fail(`${name}: area ${r.volume.toFixed(2)} mm², expected ${want.area.toFixed(2)}`);
  if (want.parts != null && s.length !== want.parts) fail(`${name}: ${s.length} parts, expected ${want.parts}`);
  if (want.holes != null && s.flatMap(x => x.holes).length !== want.holes) fail(`${name}: ${s.flatMap(x => x.holes).length} holes, expected ${want.holes}`);
  if (want.points && points > want.points) fail(`${name}: ${points} points`);
  for (const x of s) for (const p of [x.outer, ...x.holes].flat()) if (want.exact !== false && Math.abs(dist(p[0], p[1])) > 0.05) { fail(`${name}: a point ${Math.abs(dist(p[0], p[1])).toFixed(3)} mm off the edge`); break; }
}
const disc = (cx, cy, r) => (x, y) => r - Math.hypot(x - cx, y - cy);
const rect = (x0, y0, x1, y1) => (x, y) => Math.min(x - x0, x1 - x, y - y0, y1 - y);
const or = (...f) => (x, y) => Math.max(...f.map(g => g(x, y))), minus = (a, b) => (x, y) => Math.min(a(x, y), -b(x, y));

scene('disc', 24, 24, disc(12, 12, 10), { area: Math.PI * 100, parts: 1, holes: 0, points: 120 });
scene('eye: a ring with a pupil', 24, 24, or(minus(disc(12, 12, 10), disc(12, 12, 5)), disc(12, 12, 2)), { area: Math.PI * 79, parts: 2, holes: 1 });
scene('two eyes', 40, 24, or(minus(minus(disc(20, 12, 11), disc(15, 14, 2)), disc(25, 14, 2))), { area: Math.PI * 113, parts: 1, holes: 2 });
scene('touching the edge of the zone', 20, 20, rect(0, 0, 20, 20), { area: 400, parts: 1, exact: false });
scene('squares meeting at a corner', 20, 20, or(rect(2, 2, 10, 10), rect(10, 10, 18, 18)), { area: 128, exact: false });
scene('comb', 40, 20, (x, y) => Math.max(rect(2, 2, 38, 6)(x, y), Math.min(rect(2, 2, 38, 18)(x, y), 1 - Math.abs(((x - 2) % 4) - 1))), { parts: 1, exact: false });
scene('specks are left out', 20, 20, or(disc(10, 10, 5), disc(2, 2, 0.2), disc(18, 2, 0.25)), { area: Math.PI * 25, parts: 1 });
scene('pinholes are closed', 20, 20, minus(disc(10, 10, 8), disc(10, 10, 0.3)), { area: Math.PI * 64, parts: 1, holes: 0 });
scene('nothing', 10, 10, () => -5, { parts: 0 });
for (let seed = 1; seed <= 12; seed++) {       // blobs at random, many holes and near touches
  let k = seed * 7919; const rnd = () => (k = (k * 16807) % 2147483647) / 2147483647;
  const blobs = Array.from({ length: 9 }, () => disc(3 + 24 * rnd(), 3 + 24 * rnd(), 1 + 4 * rnd())), cuts = Array.from({ length: 6 }, () => disc(3 + 24 * rnd(), 3 + 24 * rnd(), 0.5 + 2 * rnd()));
  scene(`blobs ${seed}`, 30, 30, cuts.reduce((a, c) => minus(a, c), or(...blobs)), { exact: false });
}

// Holes in rows, as on a calculator or a racket: same height, same corners, so
// the cuts that join them must not run along each other.
for (const side of [4, 8, 12, 24]) for (const [cols, rows] of [[2, 2], [3, 3], [5, 2], [1, 4]]) for (const turn of [0, Math.PI / side]) {
  n++;
  const ring = (cx, cy, r) => Array.from({ length: side }, (_, i) => [cx + r * Math.cos(turn - i * 2 * Math.PI / side), cy + r * Math.sin(turn - i * 2 * Math.PI / side)]);
  const holes = []; for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) holes.push(ring(6 + 6 * x, 6 + 6 * y, 2));
  const W = 6 * cols + 6, H = 6 * rows + 6, shape = { outer: [[0, 0], [W, 0], [W, H], [0, H]], holes }, r = solid([shape]);
  const want = W * H - holes.reduce((a, h) => a - M.area2(h), 0);
  r.problems.forEach(p => fail(`${cols} x ${rows} holes of ${side} sides: ${p}`));
  if (Math.abs(r.volume - want) > 1e-3 * want) fail(`${cols} x ${rows} holes of ${side} sides: area ${r.volume.toFixed(2)}, expected ${want.toFixed(2)}`);
}

// In a document: the same outline in the print, the sheet and the preview.
const doc = { version: 1, module: 'cards', language: 'it', braille_grade: 1, title: 'prova', pages: [{ number: 1, size_mm: [70, 70], corner_radius_mm: 4, cut_corner_mm: 7, thickness_mm: 2,
  elements: [{ type: 'shape', shape: 'x', x_mm: 20, y_mm: 25, w_mm: 24, h_mm: 24 }], visual_layer: [] }] };
const shapes = draw(24, 24, minus(disc(12, 12, 10), disc(12, 12, 4))).map(s => ({ outer: s.outer.map(p => [p[0] + 20, p[1] + 25]), holes: s.holes.map(h => h.map(p => [p[0] + 20, p[1] + 25])) })), rel = { '0:0': shapes };
n++;
checkSTL(TACT.doc.toSTL(doc, 0, rel, { orientation: 'standing' }), { bed: [70, 3], maxZ: 70 }).problems.forEach(p => fail('card: ' + p));
if (TACT.doc.check(doc, rel).length) fail('card: ' + TACT.doc.check(doc, rel)[0].text);
shapes[0].outer.forEach(p => { p[1] += 22; });
if (!TACT.doc.check(doc, rel).some(p => p.code === 'edge')) fail('card: a picture too close to the edge is not reported');
if (!/ fill-rule="evenodd"/.test(TACT.doc.toSVG(doc, 0, rel))) fail('card: no outline in the preview');
if (!/\nf\*\n/.test(Buffer.from(TACT.doc.toSwellPDF(doc, rel)).toString('latin1'))) fail('card: no outline in the PDF');

console.log(`${failures ? 'FAIL' : 'ok  '} ${n} drawings: right area, right holes, on the edge, closed solids`);
process.exit(failures ? 1 : 0);
