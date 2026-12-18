// Stamps index.html with the version of each core script, so a browser never
// runs a new page with an old script from its cache.
//
//   node scripts/stamp-core.mjs           write the versions
//   node scripts/stamp-core.mjs --check   fail if one is out of date (CI)
//
// The version is the start of the file's SHA-256: it changes when, and only
// when, the file does. Run it after any change in core/.
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const page = path.join(ROOT, 'index.html'), html = readFileSync(page, 'utf8'), old = [];
const out = html.replace(/(<script src=")(core\/[\w-]+\.js)(\?v=\w+)?(")/g, (_, a, file, was, z) => {
  const v = '?v=' + createHash('sha256').update(readFileSync(path.join(ROOT, file))).digest('hex').slice(0, 8);
  if (v !== was) old.push(file);
  return a + file + v + z;
});
if (process.argv.includes('--check')) {
  if (old.length) { console.log(`FAIL out of date in index.html: ${old.join(', ')}\n     run: node scripts/stamp-core.mjs`); process.exit(1); }
  console.log('ok   index.html asks for the current version of every core script');
} else {
  if (old.length) writeFileSync(page, out);
  console.log(old.length ? 'stamped ' + old.join(', ') : 'nothing to do');
}
