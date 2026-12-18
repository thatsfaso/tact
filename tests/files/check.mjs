// The downloads (core/files.js): names, types and contents.
//
//   node tests/files/check.mjs
//
//   - one plate is saved as one .stl, several as a .zip with one .stl each;
//   - the zip is read back here from its own directory, every file has the
//     right bytes and checksum, and the system's `unzip -t` accepts it;
//   - the PDF and the BRF are the ones the document makes;
//   - file names are plain ASCII, whatever the title.

import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { loadCore } from '../load-core.mjs';

const { TACT } = loadCore(['braille', 'print', 'lettering', 'tactdoc', 'pictures', 'request', 'memory', 'labels', 'cards', 'files']);
const { files: F, doc: DOC } = TACT;
let failures = 0;
const fail = (msg) => { failures++; console.log('  FAIL ' + msg); };
const same = (a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)) === 0;

function crc(b) { let r = ~0; for (const x of b) { r ^= x; for (let k = 0; k < 8; k++) r = r & 1 ? (r >>> 1) ^ 0xEDB88320 : r >>> 1; } return ~r >>> 0; }
function unzip(z) {
  const b = Buffer.from(z), end = b.length - 22, out = [];
  if (b.readUInt32LE(end) !== 0x06054b50) return fail('zip: no end record') || out;
  let o = b.readUInt32LE(end + 16);
  for (let i = 0; i < b.readUInt16LE(end + 10); i++) {
    if (b.readUInt32LE(o) !== 0x02014b50) return fail('zip: directory entry ' + i) || out;
    const n = b.readUInt16LE(o + 28), size = b.readUInt32LE(o + 24), at = b.readUInt32LE(o + 42), name = b.toString('latin1', o + 46, o + 46 + n);
    const start = at + 30 + b.readUInt16LE(at + 26), bytes = b.subarray(start, start + size);
    if (b.readUInt32LE(at) !== 0x04034b50 || b.toString('latin1', at + 30, at + 30 + n) !== name) fail(`zip: ${name} is not where the directory says`);
    if (crc(bytes) !== b.readUInt32LE(o + 16)) fail(`zip: checksum of ${name}`);
    out.push({ name, bytes }); o += 46 + n;
  }
  return out;
}

const one = TACT.labels.build({ items: ['caffè', 'tè'], topic: 'città & caffè', language: 'it' }).doc;
const s = F.stl(one, {});
if (s.name !== 'etichette-citta-caffe.stl' || s.type !== 'model/stl' || !same(s.bytes, DOC.toSTLPlate(one, [0, 1], {}))) fail('one plate: ' + s.name);
if (!same(F.pdf(one, {}).bytes, DOC.toSwellPDF(one, {})) || F.pdf(one, {}).name !== 'etichette-citta-caffe.pdf') fail('PDF');
if (Buffer.from(F.brf(one).bytes).toString('latin1') !== DOC.toBRF(one) || F.brf(one).name !== 'etichette-citta-caffe.brf') fail('BRF');

const many = TACT.memory.build({ topic: 'frutta', language: 'it' }).doc, z = F.stl(many, {}), plates = DOC.platePlan(many).plates;
const got = unzip(z.bytes);
if (z.name !== 'memory-frutta.zip' || z.type !== 'application/zip') fail('several plates: ' + z.name);
if (got.length !== plates.length || got.some((f, i) => f.name !== `memory-frutta-${i + 1}.stl` || !same(f.bytes, DOC.toSTLPlate(many, plates[i], {})))) fail('the zip does not hold the plates');
const dir = mkdtempSync(path.join(tmpdir(), 'tact-'));
try {
  writeFileSync(path.join(dir, 'a.zip'), z.bytes);
  execFileSync('unzip', ['-t', path.join(dir, 'a.zip')], { stdio: 'pipe' });
} catch (e) { fail('unzip: ' + (e.stdout || e.message)); } finally { rmSync(dir, { recursive: true }); }

console.log(failures ? `\n${failures} failure(s).` : 'ok   one plate as .stl, several as .zip, PDF, BRF and names');
process.exit(failures ? 1 : 0);
