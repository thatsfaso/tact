// Checks the interface against docs/design-rules.md, as far as a program can:
// colours, fonts, text sizes, outside hosts, motion, and which files changed.
// The rest (keyboard, screen reader, how it looks) is checked by a person.
//
//   node tests/design/check.mjs                 the pages and ui/
//   node tests/design/check.mjs --changed       also: only interface files changed since HEAD
//   node tests/design/check.mjs page.html ...   other files

import { readdirSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { ROOT } from '../load-core.mjs';

const args = process.argv.slice(2);
const changed = args.includes('--changed');
const files = args.filter(a => !a.startsWith('--'));
if (!files.length) files.push('index.html', 'art.html', 'about.html', ...readdirSync(path.join(ROOT, 'ui')).map(f => 'ui/' + f));

const HEX = new Set(['#0a0a0c', '#1a1a1e', '#fafaf7', '#f4f2ec', '#fdfcf7', '#f3efe5', '#2a2a2e', '#08080a', '#fff', '#ffffff', '#000', '#000000']);
const RGB = new Set(['10,10,12', '250,250,247', '255,255,255', '0,0,0']);
const FONTS = new Set(['geist', 'instrument serif', 'geist mono', 'cormorant garamond', 'georgia', 'serif', 'jetbrains mono', 'sf mono',
  'ui-monospace', 'monospace', '-apple-system', 'blinkmacsystemfont', 'sf pro display', 'system-ui', 'sans-serif', 'inherit']);
const HOSTS = new Set(['fonts.googleapis.com', 'fonts.gstatic.com', 'cdn.tailwindcss.com', 'unpkg.com', 'tactbraille.com', 'github.com',
  'www.w3.org', 'schema.org', 'opensource.org', 'www.unimi.it']);
const ANIMATIONS = new Set(['drift', 'mic-pulse', 'wave', 'rise', 'rise-slow', 'float-soft', 'idea-in', 'idea-out']);
const TAILWIND_HUES = /\b(?:text|bg|border|ring|from|to|via|fill|stroke|outline|shadow|accent|caret|decoration)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b/g;
const MIN_PX = 9;        // what the page has today; new text: 13 px (docs/design-rules.md)
const SMALL_PX = 13;
// files an interface change may touch
const UI_FILES = [/^index\.html$/, /^art\.html$/, /^about\.html$/, /^ui\//, /^assets\//, /^shapes\//];

const problems = [];
let lineOf = () => 0;
const note = (file, at, what) => {
  const line = at == null ? 0 : lineOf(at);
  problems.push(`${file}${line ? ':' + line : ''}  ${what}`);
};

const smallCounts = {};
for (const file of files) {
  const text = readFileSync(path.join(ROOT, file), 'utf8');
  // inline data: URIs (noise texture, silent sound) are not interface colours
  // (same length, so positions still give line numbers)
  const blank = (m) => m.replace(/[^\n]/g, ' ');
  const body = text.replace(/data:[^"')\s]+/g, blank);
  // comments are not read by anyone using the page
  const prose = body.replace(/<!--[\s\S]*?-->|\/\*[\s\S]*?\*\/|(^|[\s;{}(])\/\/.*$/gm, blank)
    .replace('— {t.or} —', '  {t.or}  ');   // the "or" divider under the microphone: to decide with the author
  lineOf = (at) => text.slice(0, at).split('\n').length;

  for (const m of body.matchAll(/#[0-9a-fA-F]{3,8}\b/g)) {
    const v = m[0].toLowerCase();
    if (v.length !== 4 && v.length !== 7) continue;   // not a colour (e.g. #root, ids)
    if (!/^#[0-9a-f]+$/.test(v)) continue;
    if (/^#\d+$/.test(v) && !HEX.has(v)) { const before = body[m.index - 1]; if (before === '&') continue; }
    if (!HEX.has(v)) note(file, m.index, `colour ${m[0]} is not in the palette`);
  }
  for (const m of body.matchAll(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/g)) {
    const key = `${m[1]},${m[2]},${m[3]}`;
    if (!RGB.has(key)) note(file, m.index, `colour ${m[0]}) is not ink, paper, white or black`);
  }
  for (const m of body.matchAll(TAILWIND_HUES)) note(file, m.index, `Tailwind colour class ${m[0]}`);
  for (const m of body.matchAll(/font-family\s*:\s*([^;}"]+)|fontFamily\s*:\s*['"]([^'"]+)['"]/g)) {
    for (const f of (m[1] || m[2]).split(',')) {
      const name = f.trim().replace(/^["']|["']$/g, '').toLowerCase();
      if (name && !name.startsWith('var(') && !FONTS.has(name)) note(file, m.index, `font "${f.trim()}" is not Geist, Instrument Serif or Geist Mono`);
    }
  }
  for (const m of body.matchAll(/text-\[(\d+(?:\.\d+)?)px\]|fontSize\s*:\s*['"]?(\d+(?:\.\d+)?)|font-size\s*:\s*(\d+(?:\.\d+)?)px/g)) {
    const px = Number(m[1] || m[2] || m[3]);
    if (px < MIN_PX) note(file, m.index, `text at ${px}px (${m[0]}) is smaller than ${MIN_PX}px`);
    if (px < SMALL_PX) smallCounts[file] = (smallCounts[file] || 0) + 1;
  }
  for (const m of body.matchAll(/(?:src|href)\s*=\s*["']https?:\/\/([^/"']+)/g)) {
    if (!HOSTS.has(m[1])) note(file, m.index, `request to a new host: ${m[1]}`);
  }
  for (const m of body.matchAll(/@keyframes\s+([\w-]+)/g)) {
    if (!ANIMATIONS.has(m[1])) note(file, m.index, `new animation "${m[1]}": add it to the reduced-motion rule and to docs/design-rules.md`);
  }
  if (/@keyframes/.test(body) && !/prefers-reduced-motion/.test(body)) note(file, null, 'animations without a prefers-reduced-motion rule');
  for (const m of body.matchAll(/<img\b(?![^>]*\balt=)[^>]*>/g)) note(file, m.index, `image without alt: ${m[0].slice(0, 60)}`);
  for (const m of prose.matchAll(/—/g)) note(file, m.index, 'em dash in the text');
}

if (changed) {
  const out = execFileSync('git', ['status', '--porcelain', '--untracked-files=all'], { cwd: ROOT, encoding: 'utf8' });
  const touched = out.split('\n').filter(Boolean).map(l => l.slice(3).replace(/^"|"$/g, ''))
    .filter(f => !f.startsWith('paper/') && !f.startsWith('print-tests/') && !f.startsWith('.agents/'));
  for (const f of touched) if (!UI_FILES.some(r => r.test(f))) problems.push(`${f}  changed, but an interface change may only touch the pages, ui/, assets/ and shapes/`);
}

const small = Object.entries(smallCounts).map(([f, n]) => `${f} ${n}`).join(', ');
if (problems.length) {
  console.log(`Design rules: ${problems.length} problem(s)\n` + problems.map(p => '  ' + p).join('\n'));
  process.exit(1);
}
console.log(`Design rules: ${files.join(', ')} follow the palette, the three fonts, the hosts and the motion rules.` +
  (small ? `\nText under ${SMALL_PX}px (small labels, not to grow): ${small}.` : ''));
