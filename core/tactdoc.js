// Tact document: one format for every tactile thing Tact makes.
//
// A story, a memory game, a set of cards or a sheet of labels is described the
// same way: pages of a given size in millimetres, and on each page braille,
// raised pictures and, when the piece is shared with sighted players, print.
// The exporters below turn that one description into a 3D print (STL), a
// swell-paper sheet (PDF) or an embosser file (BRF), so a new module only has
// to fill in the document and gets all three.
//
// The format is described in docs/tactile-document.md. Coordinates are in mm,
// origin at the bottom left of the page, y up, as in docs/page-format-spec.md.
// The braille geometry (dot size, dot, cell and line spacing) is Tact's own,
// from docs/stl-geometry-spec.md, and is the same for every document.
//
// Plain script, no build: needs window.TACT (braille, mesh) and
// window.TACT_LAYOUT from index.html. Runs in Node too, for the tests.
(function () {
  var T = window.TACT, L = window.TACT_LAYOUT, M = window.TACT.mesh;
  var VERSION = 1;

  // ── Braille ────────────────────────────────────────────────────────────────
  // Uncontracted Italian or English is Tact's translator; contracted English
  // (grade 2) is liblouis, which must have been loaded (TACT.loadGrade2()).
  function translate(text, language, grade) {
    if (grade === 2 && language === 'en') return T.grade2Cells(text);
    return T.grade1Cells(text, language);
  }
  function elementCells(doc, el) {
    return el.cells || translate(el.text || '', doc.language, doc.braille_grade);
  }

  // ── From a story, as the app builds it ─────────────────────────────────────
  // pages: [{ text, illustrated, shape, src }], in reading order. illustrated is
  // what the app decided (pageIsIllustrated); shape and src name the picture.
  function fromStory(pages, opts) {
    opts = opts || {};
    var doc = {
      version: VERSION,
      module: 'story',
      language: opts.language === 'it' ? 'it' : 'en',
      braille_grade: opts.grade === 2 ? 2 : 1,
      title: opts.title || '',
      source: { kind: opts.sourceKind || 'idea', text: opts.idea || '' },
      review: { status: 'pending' },
      pages: []
    };
    pages.forEach(function (p, i) {
      var n = i + 1, widths = p.illustrated ? L.LINE_WIDTHS : L.LINE_WIDTHS_FULL;
      var elements = [{
        type: 'braille', role: 'body', text: p.text,
        paragraph: n === 1 ? 'start' : 'continue',
        x_mm: L.TZ_X, y_mm: L.LINE_Y0,
        line_widths: widths.slice(), indent_cells: n === 1 ? L.PARA_INDENT : 0
      }];
      // The page number, right-aligned on the last line, as in a braille book.
      var place = M.pageNumberPlacement(n, widths);
      elements.push({
        type: 'braille', role: 'page_number',
        cells: place.map(function (q) { return q.dots; }),
        x_mm: L.TZ_X + place[0].cell * L.CELL_W, y_mm: L.LINE_Y0 - place[0].line * L.LINE_H,
        line_widths: [place.length]
      });
      if (p.illustrated && p.shape) {
        elements.push({
          type: 'shape', shape: p.shape, src: p.src || null,
          x_mm: L.ILL_X, y_mm: L.ILL_Y, w_mm: L.ILL_W, h_mm: L.ILL_H, height_mm: M.ILL_ABOVE
        });
      }
      doc.pages.push({
        number: n, size_mm: [L.PAGE_W, L.PAGE_H], corner_radius_mm: L.CORNER_R,
        elements: elements, visual_layer: []
      });
    });
    return doc;
  }

  // ── Pictures ───────────────────────────────────────────────────────────────
  // A shape is drawn from its SVG by the same code the app prints with
  // (reliefFromSvg), which needs a browser canvas. It returns blocks in the
  // app's picture zone; they are moved and scaled into the element's box.
  // Result: { "page:element": [x0,y0,x1,y1, ...] in page mm }.
  function reliefKey(pi, ei) { return pi + ':' + ei; }
  function fitBlocks(blocks, el) {
    var sx = el.w_mm / L.ILL_W, sy = el.h_mm / L.ILL_H, out = [];
    for (var i = 0; i < blocks.length; i += 4) {
      out.push(el.x_mm + (blocks[i] - L.ILL_X) * sx, el.y_mm + (blocks[i + 1] - L.ILL_Y) * sy,
               el.x_mm + (blocks[i + 2] - L.ILL_X) * sx, el.y_mm + (blocks[i + 3] - L.ILL_Y) * sy);
    }
    return out;
  }
  function resolveReliefs(doc) {
    var jobs = [], reliefs = {};
    doc.pages.forEach(function (page, pi) {
      page.elements.forEach(function (el, ei) {
        if (el.type !== 'shape' || !el.src) return;
        jobs.push(fetch(el.src)
          .then(function (r) { return r.ok ? r.text() : Promise.reject(new Error(el.src)); })
          .then(function (svg) {
            return new Promise(function (done) {
              T.reliefFromSvg(svg, function (r) { reliefs[reliefKey(pi, ei)] = fitBlocks(r.blocks, el); done(); });
            });
          })
          .catch(function () { reliefs[reliefKey(pi, ei)] = []; }));
      });
    });
    return Promise.all(jobs).then(function () { return reliefs; });
  }

  // ── Layout: a page becomes dots and raised blocks ──────────────────────────
  // The one place where a document turns into geometry, shared by every
  // exporter, so STL and PDF can never disagree. overflow lists the braille
  // elements whose text did not fit their lines.
  function renderPage(doc, pi, reliefs) {
    var page = doc.pages[pi], dots = [], blocks = [], overflow = [];
    page.elements.forEach(function (el, ei) {
      if (el.type === 'braille') {
        var widths = el.line_widths, lines = M.layoutLines(elementCells(doc, el), widths, el.indent_cells || 0);
        if (lines.length > widths.length) overflow.push({ element: ei, lines: lines.length, fits: widths.length });
        lines.slice(0, widths.length).forEach(function (line, li) {
          var cy = el.y_mm - li * L.LINE_H;
          line.forEach(function (cell, ci) {
            if (!cell || !cell.length) return;
            var cx = el.x_mm + ci * L.CELL_W;
            cell.forEach(function (d) { var o = L.DOFF[d]; if (o) dots.push([cx + o[0], cy + o[1]]); });
          });
        });
      } else if (el.type === 'shape' || el.type === 'relief_blocks') {
        var b = el.type === 'shape' ? ((reliefs && reliefs[reliefKey(pi, ei)]) || []) : (el.blocks || []);
        var h = el.height_mm || M.ILL_ABOVE;
        for (var i = 0; i < b.length; i += 4) blocks.push([b[i], b[i + 1], b[i + 2], b[i + 3], h]);
      }
    });
    return {
      w: page.size_mm[0], h: page.size_mm[1],
      r: page.corner_radius_mm == null ? L.CORNER_R : page.corner_radius_mm,
      dots: dots, blocks: blocks, overflow: overflow
    };
  }

  // ── STL: one plate per page ────────────────────────────────────────────────
  function toSTL(doc, pi, reliefs) {
    var g = renderPage(doc, pi, reliefs), tris = [], base = L.BASE_H;
    M.roundedSlab(tris, 0, 0, g.w, g.h, 0, base, g.r, 8);
    g.dots.forEach(function (d) { M.dot(tris, d[0], d[1]); });
    g.blocks.forEach(function (b) { M.box(tris, b[0], b[1], base, b[2], b[3], base + b[4]); });
    var buf = new ArrayBuffer(84 + tris.length * 50), dv = new DataView(buf);
    var head = 'TACT braille page - thatsfaso/tact';
    for (var i = 0; i < 80; i++) dv.setUint8(i, head.charCodeAt(i) || 0);
    dv.setUint32(80, tris.length, true);
    var off = 84;
    tris.forEach(function (t) {
      for (var k = 0; k < 12; k++) { dv.setFloat32(off, t[k], true); off += 4; }
      dv.setUint16(off, 0, true); off += 2;
    });
    return buf;
  }

  // ── BRF: the braille text for an embosser or Duxbury ───────────────────────
  // Body text only, 40-cell lines; each paragraph opens in cell 3 and runs over
  // to cell 1. A story is one paragraph spread over its pages, so it is joined
  // before translating: capitals and numbers that span a page break come out
  // as they would in one text.
  var BRAILLE_ASCII = " A1B'K2L@CIF/MSP\"E3H9O6R^DJG>NTQ,*5<-U8V.%[$+X!&;:4\\0Z7(_?W]#Y)=";
  function cellAscii(cell) {
    if (cell === 'BR') return '\n';
    if (!Array.isArray(cell)) return ' ';
    var bits = 0;
    cell.forEach(function (d) { bits |= 1 << (d - 1); });
    return BRAILLE_ASCII[bits] || ' ';
  }
  // One paragraph of cells as BRF lines: 40 cells, opening in cell 3.
  function brfParagraph(cells) {
    var lines = M.layoutLines(cells, [40], L.PARA_INDENT);
    return lines.map(function (line) { return line.map(cellAscii).join('').replace(/\s+$/, ''); }).join('\r\n') + '\r\n';
  }
  function toBRF(doc) {
    var paragraphs = [];
    doc.pages.forEach(function (page) {
      page.elements.forEach(function (el) {
        if (el.type !== 'braille' || el.role !== 'body') return;
        if (el.paragraph === 'continue' && paragraphs.length) paragraphs[paragraphs.length - 1] += ' ' + el.text;
        else paragraphs.push(el.text || '');
      });
    });
    return paragraphs.map(function (text) {
      return brfParagraph(translate(text, doc.language, doc.braille_grade));
    }).join('');
  }

  // ── Swell-paper PDF: one A4 sheet per page ─────────────────────────────────
  // On swell (microcapsule) paper, black swells in the fuser and white stays
  // flat. Braille is drawn as black dots of 1.5 mm at the same spacing as the
  // print, pictures as the same raised blocks, filled. The page outline (a
  // cutting guide) and the sighted reader's footer are in light grey, which
  // swells far less than black; how much depends on the paper and the fuser,
  // so check a first sheet before a batch.
  var MM = 72 / 25.4, A4 = [210, 297], SWELL_DOT_R = 0.75, TOP_MM = 20;
  function f(n) { return (n * MM).toFixed(2); }
  function pdfCircle(ops, cx, cy, r) {
    var k = 0.5523 * r;
    ops.push(f(cx + r) + ' ' + f(cy) + ' m',
      f(cx + r) + ' ' + f(cy + k) + ' ' + f(cx + k) + ' ' + f(cy + r) + ' ' + f(cx) + ' ' + f(cy + r) + ' c',
      f(cx - k) + ' ' + f(cy + r) + ' ' + f(cx - r) + ' ' + f(cy + k) + ' ' + f(cx - r) + ' ' + f(cy) + ' c',
      f(cx - r) + ' ' + f(cy - k) + ' ' + f(cx - k) + ' ' + f(cy - r) + ' ' + f(cx) + ' ' + f(cy - r) + ' c',
      f(cx + k) + ' ' + f(cy - r) + ' ' + f(cx + r) + ' ' + f(cy - k) + ' ' + f(cx + r) + ' ' + f(cy) + ' c f');
  }
  function pdfRoundedRect(ops, x0, y0, x1, y1, r) {
    var k = 0.5523 * r;
    ops.push(f(x0 + r) + ' ' + f(y0) + ' m', f(x1 - r) + ' ' + f(y0) + ' l',
      f(x1 - r + k) + ' ' + f(y0) + ' ' + f(x1) + ' ' + f(y0 + r - k) + ' ' + f(x1) + ' ' + f(y0 + r) + ' c',
      f(x1) + ' ' + f(y1 - r) + ' l',
      f(x1) + ' ' + f(y1 - r + k) + ' ' + f(x1 - r + k) + ' ' + f(y1) + ' ' + f(x1 - r) + ' ' + f(y1) + ' c',
      f(x0 + r) + ' ' + f(y1) + ' l',
      f(x0 + r - k) + ' ' + f(y1) + ' ' + f(x0) + ' ' + f(y1 - r + k) + ' ' + f(x0) + ' ' + f(y1 - r) + ' c',
      f(x0) + ' ' + f(y0 + r) + ' l',
      f(x0) + ' ' + f(y0 + r - k) + ' ' + f(x0 + r - k) + ' ' + f(y0) + ' ' + f(x0 + r) + ' ' + f(y0) + ' c S');
  }
  function pdfText(s) {
    return '(' + String(s).replace(/[^\x20-\x7e]/g, '?').replace(/([\\()])/g, '\\$1') + ')';
  }
  function swellPageOps(doc, pi, reliefs) {
    var g = renderPage(doc, pi, reliefs);
    var ox = (A4[0] - g.w) / 2, oy = A4[1] - TOP_MM - g.h, ops = [];
    ops.push('0.8 G 0.3 w');
    pdfRoundedRect(ops, ox, oy, ox + g.w, oy + g.h, g.r);
    ops.push('0 g');
    g.blocks.forEach(function (b) {
      ops.push(f(ox + b[0]) + ' ' + f(oy + b[1]) + ' ' + f(b[2] - b[0]) + ' ' + f(b[3] - b[1]) + ' re f');
    });
    g.dots.forEach(function (d) { pdfCircle(ops, ox + d[0], oy + d[1], SWELL_DOT_R); });
    var label = 'Tact  ' + (doc.title ? doc.title + '  ' : '') + doc.pages[pi].number + ' / ' + doc.pages.length;
    ops.push('0.6 g BT /F1 9 Tf ' + f(ox) + ' ' + f(12) + ' Td ' + pdfText(label) + ' Tj ET');
    return ops.join('\n');
  }
  function toSwellPDF(doc, reliefs) {
    var enc = new TextEncoder(), parts = [], offsets = [], size = 0;
    var add = function (s) { var b = enc.encode(s); parts.push(b); size += b.length; };
    var obj = function (n, body, stream) {
      offsets[n] = size;
      add(n + ' 0 obj\n' + body);
      if (stream != null) add('\nstream\n' + stream + '\nendstream');
      add('\nendobj\n');
    };
    var np = doc.pages.length, kids = [];
    for (var i = 0; i < np; i++) kids.push((4 + 2 * i) + ' 0 R');
    add('%PDF-1.4\n%âãÏÓ\n');
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, '<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + np + ' >>');
    obj(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    for (var p = 0; p < np; p++) {
      var content = swellPageOps(doc, p, reliefs);
      obj(4 + 2 * p, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + f(A4[0]) + ' ' + f(A4[1]) +
        '] /Resources << /Font << /F1 3 0 R >> >> /Contents ' + (5 + 2 * p) + ' 0 R >>');
      obj(5 + 2 * p, '<< /Length ' + enc.encode(content).length + ' >>', content);
    }
    var count = 4 + 2 * np, xref = size;
    var table = 'xref\n0 ' + count + '\n0000000000 65535 f \n';
    for (var n = 1; n < count; n++) table += String(offsets[n]).padStart(10, '0') + ' 00000 n \n';
    add(table + 'trailer\n<< /Size ' + count + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n');
    var out = new Uint8Array(size), o = 0;
    parts.forEach(function (b) { out.set(b, o); o += b.length; });
    return out;
  }

  window.TACT.doc = {
    VERSION: VERSION, fromStory: fromStory, resolveReliefs: resolveReliefs, renderPage: renderPage,
    toSTL: toSTL, toBRF: toBRF, brfParagraph: brfParagraph, toSwellPDF: toSwellPDF, translate: translate
  };
})();
