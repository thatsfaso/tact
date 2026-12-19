// The tools outside the page (tools/): same results as the site, no browser.
//
//   node tests/tools/check.mjs
//
//   - the drawing engine: known shapes have the area and the box they must
//     have, every library picture is drawn and traced, unknown SVG is refused;
//   - each tool makes closed solids and passes the tactile checks;
//   - what does not fit is said, what does not exist is refused;
//   - the MCP server answers as the protocol asks, and writes only where told.
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { inflateSync } from 'node:zlib';
import { ROOT } from '../load-core.mjs';
import { checkSTL } from '../stl.mjs';
import { bounds, ink } from '../../tools/raster.mjs';
import * as M from '../../tools/make.mjs';

let failures = 0, n = 0;
const ok = (c, msg) => { n++; if (!c) { failures++; console.log('  FAIL ' + msg); } };
const refused = async (f, has, msg) => { try { await f(); ok(false, msg + ': accepted'); } catch (e) { ok(e instanceof M.Refused && has.test(e.message), `${msg}: ${e.message}`); } };

// Drawing: areas in square units, as ink over a 200 x 200 sample.
const svg = (b) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">${b}</svg>`;
const area = (b) => { const s = svg(b), [x0, y0, x1, y1] = bounds(s), w = Math.round(x1 - x0), h = Math.round(y1 - y0); return ink(s, w, h).reduce((a, v) => a + v / 255, 0) * (x1 - x0) * (y1 - y0) / (w * h); };
const near = (b, want, tol, msg) => ok(Math.abs(area(b) - want) <= tol * want, `${msg}: area ${area(b).toFixed(0)}, must be ${want.toFixed(0)}`);
near('<circle cx="100" cy="100" r="50" fill="#000000"/>', Math.PI * 2500, 0.01, 'circle');
near('<circle cx="100" cy="100" r="50" fill="#000000"/><circle cx="100" cy="100" r="20" fill="#ffffff"/>', Math.PI * 2100, 0.01, 'white hole');
near('<path d="M 40,100 L 160,100" fill="none" stroke="#000000" stroke-width="20" stroke-linecap="round"/>', 2400 + Math.PI * 100, 0.01, 'round stroke');
near('<path d="M 50,50 H 150 V 150 H 50 Z" fill="#000000"/>', 10000, 0.01, 'square path');
near('<path d="M 20,100 A 80,80 0 0 1 180,100 Z" fill="#000000"/>', Math.PI * 3200, 0.01, 'half disc from an arc');
near('<g transform="rotate(45 100 100)"><rect x="60" y="60" width="80" height="80" fill="#000000"/></g>', 6400, 0.015, 'turned square');
for (const bad of ['<text>a</text>', '<path d="M 0,0 S 1,1 2,2" fill="#000000"/>', '<rect width="9" height="9" fill="url(#a)"/>']) { try { bounds(svg(bad)); ok(false, 'drawn without knowing it: ' + bad); } catch { n++; } }

// Every picture of the library, on a card and on its back, two files in all.
const all = Object.keys(M.core.SHAPE_PATHS);
for (let i = 0; i < all.length; i += 20) {
  const r = await M.makeCards({ title: 'tutte', language: 'it', cards: all.slice(i, i + 20).map(p => ({ name: 'figura', picture: p, facts: ['si tocca'] })) });
  ok(!r.notes.length, r.notes[0]);
  r.doc.pages.forEach((_, k) => { if (!(r.reliefs[k + ':0'] || []).length) ok(false, all[i + k] + ' has no relief'); });
  if (!i) M.TACT.doc.platePlan(r.doc).plates.forEach(p => ok(!checkSTL(M.TACT.doc.toSTLPlate(r.doc, p, r.reliefs), { bed: [150, 150], maxZ: 110 }).problems.length, 'cards: the mesh is not right'));
}

// The other things.
const full = JSON.parse(readFileSync(path.join(ROOT, 'tests/pictures/cases.json'), 'utf8')).stories[0];
const story = await M.makeStory({ text: full[3], language: 'it', title: 'la balena', picture: 'whale' });
ok(story.doc.pages.length === full[4].length && story.doc.pages[0].elements.some(e => e.shape === 'whale'), 'story: pages or picture');
ok(!checkSTL(M.TACT.doc.toSTL(story.doc, 0, story.reliefs), { bed: [150, 3], maxZ: 150 }).problems.length, 'story: the mesh is not right');
const short = await M.makeStory({ text: 'Il gatto dorme al sole.', language: 'it', title: 'gatto' });
ok(/Two full cards need about \d+ words/.test(short.notes.join()), 'a short story is not reported');
const g2 = await M.makeStory({ text: 'The people with the boat knew that.', language: 'en', title: 'boat', grade: 2 }), g1 = await M.makeStory({ text: 'The people with the boat knew that.', language: 'en', title: 'boat' });
ok(M.TACT.doc.renderPage(g2.doc, 0, {}).dots.length < M.TACT.doc.renderPage(g1.doc, 0, {}).dots.length, 'contracted braille is not shorter');
const long = await M.makeCards({ title: 'x', language: 'it', cards: [{ name: 'mela', picture: 'apple', facts: ['è straordinariamente buona', 'è dolce'] }] });
ok(/left out the fact "è straordinariamente buona"/.test(long.notes.join()) && long.doc.pages[0].back.elements.some(e => e.text === 'è dolce'), 'a fact that does not fit is not reported');
ok(/no braille for ☺/.test((await M.makeLabels({ items: ['cacao ☺'], language: 'it', title: 'x' })).notes.join()) && !/no braille/.test((await M.makeLabels({ items: ["l'olio (d'oliva), 1", 'perché?', 'cacao 70%'], language: 'it', title: 'x' })).notes.join()), 'a sign without braille is not reported');
await refused(() => M.makeCards({ title: 'x', language: 'it', cards: [{ name: 'computer', picture: 'laptop' }] }), /no picture "laptop"/, 'a picture that does not exist');
await refused(() => M.makeMemory({ title: 'x', language: 'it', cards: [{ picture: 'apple' }, { picture: 'apple' }] }), /one pair only/, 'the same picture twice');
await refused(() => M.makeLabels({ items: [], language: 'it', title: 'x' }), /empty/, 'labels without words');
ok(M.findPictures('mele')[0].picture === 'apple' && M.findPictures('whales')[0].picture === 'whale' && !M.findPictures('tasse condominiali').length, 'find_pictures');
const c = M.cost(await M.makeCards({ title: 'gufo', language: 'it', cards: [{ name: 'gufo', picture: 'owl' }] }));
ok(Math.abs(c.grams - 19.7) < 2 && c.hours_3d > 1.6 && c.hours_3d < 2.7, `one card: ${c.grams} g, ${c.hours_3d} h (the slicer says 19.7 g and 2.1 h)`);
const shot = M.preview(story, 1), at = shot.indexOf('IDAT'), px = inflateSync(shot.subarray(at + 4, at + 4 + shot.readUInt32BE(at - 4)));
ok(shot.readUInt32BE(16) === 900 && px.length === (900 * 3 + 1) * 900 && px.includes(10), 'preview');

// The server, as a model's program talks to it.
const dir = mkdtempSync(path.join(tmpdir(), 'tact-tools-'));
try {
  const p = spawn(process.execPath, [path.join(ROOT, 'tools/tact.mjs'), 'mcp', path.join(dir, 'out')]), got = new Map(); let buf = '', err = '';
  p.stderr.on('data', d => { err += d; });
  p.stdout.on('data', d => { buf += d; let i; while ((i = buf.indexOf('\n')) >= 0) { const m = JSON.parse(buf.slice(0, i)); buf = buf.slice(i + 1); got.get(m.id)?.(m); } });
  let id = 0;
  const ask = (method, params) => new Promise((done, no) => { const k = ++id, t = setTimeout(() => no(new Error(method + ': no answer. ' + err)), 20000); got.set(k, m => { clearTimeout(t); done(m); }); p.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: k, method, params }) + '\n'); });
  const use = async (name, args) => (await ask('tools/call', { name, arguments: args })).result;
  const hi = await ask('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '1' } });
  ok(hi.result.serverInfo.name === 'tact' && hi.result.capabilities.tools && /after the person says yes/.test(hi.result.instructions), 'initialize');
  p.stdin.write('{"jsonrpc":"2.0","method":"notifications/initialized"}\n');
  const list = (await ask('tools/list')).result.tools;
  ok(list.length === 10 && list.every(t => t.description && t.inputSchema.type === 'object'), 'tools/list');
  const made = await use('make_labels', { items: ['sale', 'pepe'], language: 'it', title: '../../cucina' }), m = JSON.parse(made.content[0].text);
  ok(m.id === 'labels-1' && m.pieces.length === 2 && m.cost.grams > 0, 'make_labels');
  ok((await use('preview', { id: m.id, piece: 2 })).content[0].mimeType === 'image/png', 'preview over MCP');
  const saved = JSON.parse((await use('save', { id: m.id, formats: ['stl', 'brf'] })).content[0].text).saved;
  ok(saved.length === 2 && saved.every(f => path.dirname(f) === path.join(dir, 'out')) && readdirSync(dir).join() === 'out', 'files outside the folder: ' + saved);
  ok((await use('make_labels', { items: 'sale', language: 'it', title: 'x' })).isError && (await use('save', { id: 'labels-9', formats: ['stl'] })).isError && (await use('make_labels', { items: ['a'], language: 'fr', title: 'x' })).isError && (await use('print', {})).isError, 'a wrong call is accepted');
  ok((await ask('nothing/here')).error.code === -32601, 'unknown method');
  p.stdin.end(); await new Promise(r => p.on('close', r));
} finally { rmSync(dir, { recursive: true, force: true }); }

console.log(failures ? `\n${failures} failure(s) in ${n}.` : `ok   ${n} checks: drawing, ${all.length} pictures, the four things Tact makes, the tools for a model`);
process.exit(failures ? 1 : 0);
