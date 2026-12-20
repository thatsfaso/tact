// Stamps the pages with the version of each file they load from core/ and ui/,
// so a browser never runs a new page with an old script from its cache.
//
//   node scripts/stamp-core.mjs           write the versions
//   node scripts/stamp-core.mjs --check   fail if one is out of date (CI)
//
// The version is the start of the file's SHA-256: it changes when, and only
// when, the file does. Run it after any change in core/ or ui/.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), PAGES = ['index.html', 'art.html'];
const check = process.argv.includes('--check'), old = [];
for (const name of PAGES) {
  const page = path.join(ROOT, name), html = readFileSync(page, 'utf8');
  const out = html.replace(/((?:src|href)=")((?:core|ui)\/[\w-]+\.(?:jsx?|css))(\?v=\w+)?(")/g, (_, a, file, was, z) => {
    const v = '?v=' + createHash('sha256').update(readFileSync(path.join(ROOT, file))).digest('hex').slice(0, 8);
    if (v !== was) old.push(`${file} in ${name}`);
    return a + file + v + z;
  });
  if (!check && out !== html) writeFileSync(page, out);
}
if (check && old.length) { console.log(`FAIL out of date: ${old.join(', ')}\n     run: node scripts/stamp-core.mjs`); process.exit(1); }
console.log(check ? 'ok   the pages ask for the current version of every script and style' : old.length ? 'stamped ' + old.join(', ') : 'nothing to do');
