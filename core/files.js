// The files a person takes away from a game, a set of labels or cards: one
// download for the printer, one for swell paper, one for an embosser.
//
// A set that needs more than one print plate is saved as a single .zip with
// one STL per plate, so the browser never has to ask about several downloads.
// The zip is written here (stored, not compressed): no library needed.
//
// Plain script, no build: needs window.TACT.doc. zip() runs in Node too.
(function () {
  var T = window.TACT, TABLE = null;

  function crc32(bytes) {
    if (!TABLE) {
      TABLE = new Uint32Array(256);
      for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; TABLE[n] = c >>> 0; }
    }
    var r = 0xFFFFFFFF;
    for (var i = 0; i < bytes.length; i++) r = TABLE[(r ^ bytes[i]) & 255] ^ (r >>> 8);
    return (r ^ 0xFFFFFFFF) >>> 0;
  }
  // files: [{ name, bytes: Uint8Array }], names in plain ASCII → Uint8Array.
  function zip(files) {
    var enc = new TextEncoder(), size = 22;
    var list = files.map(function (f) { var n = enc.encode(f.name); size += 76 + 2 * n.length + f.bytes.length; return { name: n, bytes: f.bytes, crc: crc32(f.bytes) }; });
    var out = new Uint8Array(size), dv = new DataView(out.buffer), o = 0;
    var DATE = (1 << 5) | 1;                         // 1 January 1980: no clock in the file
    var common = function (f) {                      // the fields both headers share
      dv.setUint16(o, 20, true); dv.setUint16(o + 2, 0, true); dv.setUint16(o + 4, 0, true); dv.setUint16(o + 6, 0, true); dv.setUint16(o + 8, DATE, true);
      dv.setUint32(o + 10, f.crc, true); dv.setUint32(o + 14, f.bytes.length, true); dv.setUint32(o + 18, f.bytes.length, true);
      dv.setUint16(o + 22, f.name.length, true); dv.setUint16(o + 24, 0, true); o += 26;
    };
    list.forEach(function (f) {
      f.at = o; dv.setUint32(o, 0x04034b50, true); o += 4; common(f);
      out.set(f.name, o); o += f.name.length; out.set(f.bytes, o); o += f.bytes.length;
    });
    var dir = o;
    list.forEach(function (f) {
      dv.setUint32(o, 0x02014b50, true); dv.setUint16(o + 4, 20, true); o += 6; common(f);
      o += 10;                                       // comment, disk and attributes: all zero
      dv.setUint32(o, f.at, true); o += 4; out.set(f.name, o); o += f.name.length;
    });
    dv.setUint32(o, 0x06054b50, true); dv.setUint16(o + 8, list.length, true); dv.setUint16(o + 10, list.length, true);
    dv.setUint32(o + 12, o - dir, true); dv.setUint32(o + 16, dir, true);
    return out;
  }

  function slug(s) { return T.request.plain(s || '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'tact'; }
  // Each returns { name, bytes, type }.
  function stl(doc, reliefs) {
    var name = slug(doc.title), plates = T.doc.platePlan(doc).plates;
    var made = plates.map(function (p, i) {
      return { name: name + (plates.length > 1 ? '-' + (i + 1) : '') + '.stl', bytes: new Uint8Array(T.doc.toSTLPlate(doc, p, reliefs)) };
    });
    if (made.length === 1) return { name: made[0].name, bytes: made[0].bytes, type: 'model/stl' };
    return { name: name + '.zip', bytes: zip(made), type: 'application/zip' };
  }
  function pdf(doc, reliefs) { return { name: slug(doc.title) + '.pdf', bytes: T.doc.toSwellPDF(doc, reliefs), type: 'application/pdf' }; }
  function brf(doc) { return { name: slug(doc.title) + '.brf', bytes: new TextEncoder().encode(T.doc.toBRF(doc)), type: 'text/plain' }; }
  function save(file) {
    var url = URL.createObjectURL(new Blob([file.bytes], { type: file.type })), a = document.createElement('a');
    a.href = url; a.download = file.name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
  }

  window.TACT.files = { zip: zip, stl: stl, pdf: pdf, brf: brf, save: save, slug: slug };
})();
