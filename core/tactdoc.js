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

  // A hole through the plate. Only one kind so far: a slot for an elastic band.
  function holePts(h) { return M.slotPts(h.x_mm, h.y_mm, h.w_mm, h.h_mm, 8); }
  function outlinePts(g, inset) {
    var C = inset || 0, r = Math.max(g.r - C, 0.5);
    return g.cut ? M.cardOutlinePts(C, C, g.w - C, g.h - C, r, Math.max(g.cut - C * 0.4142, 0), 8)
                 : M.roundedRectPts(C, C, g.w - C, g.h - C, r, 8);
  }

  // ── Layout: a page becomes dots and raised blocks ──────────────────────────
  // The one place where a document turns into geometry, shared by every
  // exporter, so STL and PDF can never disagree. overflow lists the braille
  // elements whose text did not fit their lines.
  function renderPage(doc, pi, reliefs) {
    var page = doc.pages[pi], dots = [], blocks = [], strokes = [], overflow = [];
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
      } else if (el.type === 'print') {
        var lay = T.lettering.layout(el.text, el.x_mm, el.y_mm, el.cap_mm, el.align || 'left');
        strokes.push({ lines: lay.lines, width: lay.width, box: lay.box, height: el.height_mm || T.lettering.HEIGHT_MM, element: ei });
      }
    });
    return {
      w: page.size_mm[0], h: page.size_mm[1],
      r: page.corner_radius_mm == null ? L.CORNER_R : page.corner_radius_mm,
      cut: page.cut_corner_mm || 0,
      base: page.thickness_mm || L.BASE_H,
      holes: (page.holes || []).map(holePts),
      dots: dots, blocks: blocks, strokes: strokes, overflow: overflow
    };
  }

  // ── STL: one plate per page, or several cards on one plate ─────────────────
  function pageTris(doc, pi, reliefs) {
    var g = renderPage(doc, pi, reliefs), tris = [], base = g.base;
    if (g.holes.length) M.slabWithHoles(tris, outlinePts(g), outlinePts(g, M.CHAMFER), g.holes, 0, base);
    else if (g.cut) M.cardSlab(tris, 0, 0, g.w, g.h, 0, base, g.r, g.cut, 8);
    else M.roundedSlab(tris, 0, 0, g.w, g.h, 0, base, g.r, 8);
    g.dots.forEach(function (d) { M.dot(tris, d[0], d[1], base); });
    g.blocks.forEach(function (b) { M.box(tris, b[0], b[1], base, b[2], b[3], base + b[4]); });
    g.strokes.forEach(function (st) { T.lettering.strokesMesh(tris, st.lines, st.width, base, base + st.height); });
    return tris;
  }
  function stlBytes(tris, head) {
    var buf = new ArrayBuffer(84 + tris.length * 50), dv = new DataView(buf);
    for (var i = 0; i < 80; i++) dv.setUint8(i, head.charCodeAt(i) || 0);
    dv.setUint32(80, tris.length, true);
    var off = 84;
    tris.forEach(function (t) {
      for (var k = 0; k < 12; k++) { dv.setFloat32(off, t[k], true); off += 4; }
      dv.setUint16(off, 0, true); off += 2;
    });
    return buf;
  }
  function toSTL(doc, pi, reliefs) {
    return stlBytes(pageTris(doc, pi, reliefs), 'TACT braille page - thatsfaso/tact');
  }
  // How cards share a print bed: a grid of whole cards with a gap between
  // them. Returns [[page indices of plate 1], [plate 2], ...] and the grid.
  // The default bed is 150 x 150 mm, the smallest Tact asks for.
  // Pages of different sizes (labels): rows left to right, top to bottom, a
  // new group when the area is full. Offsets of each page's top left corner
  // from the area's top left, x right and y down; each group is centred.
  function shelfPack(doc, areaW, areaH, gap) {
    var groups = [], cur = null, x = 0, y = 0, rowH = 0;
    var open = function () { cur = { pages: [], place: {}, w: 0, h: 0 }; groups.push(cur); x = 0; y = 0; rowH = 0; };
    open();
    doc.pages.forEach(function (p, pi) {
      var w = p.size_mm[0], h = p.size_mm[1];
      if (x > 0 && x + w > areaW) { x = 0; y += rowH + gap; rowH = 0; }
      if (y + h > areaH && cur.pages.length) open();
      cur.pages.push(pi); cur.place[pi] = [x, y];
      cur.w = Math.max(cur.w, x + w); cur.h = Math.max(cur.h, y + h);
      x += w + gap; rowH = Math.max(rowH, h);
    });
    return groups;
  }
  function uniform(doc) {
    var s = doc.pages[0].size_mm;
    return doc.pages.every(function (p) { return p.size_mm[0] === s[0] && p.size_mm[1] === s[1]; });
  }
  function platePlan(doc, opts) {
    opts = opts || {};
    var bed = opts.bed_mm || [150, 150], gap = opts.gap_mm == null ? 10 : opts.gap_mm;
    if (!uniform(doc)) {
      var groups = shelfPack(doc, bed[0], bed[1], gap), place = {};
      groups.forEach(function (g) {
        var ox = (bed[0] - g.w) / 2, oy = (bed[1] - g.h) / 2;
        g.pages.forEach(function (pi) {   // to bed coordinates, y up, bottom left of the page
          place[pi] = [ox + g.place[pi][0], bed[1] - oy - g.place[pi][1] - doc.pages[pi].size_mm[1]];
        });
      });
      return { plates: groups.map(function (g) { return g.pages; }), gap: gap, bed: bed, place: place };
    }
    var size = doc.pages[0].size_mm;
    var cols = Math.max(1, Math.floor((bed[0] + gap) / (size[0] + gap)));
    var rows = Math.max(1, Math.floor((bed[1] + gap) / (size[1] + gap)));
    var per = cols * rows, plates = [];
    for (var i = 0; i < doc.pages.length; i += per) {
      var group = [];
      for (var k = i; k < Math.min(i + per, doc.pages.length); k++) group.push(k);
      plates.push(group);
    }
    return { plates: plates, cols: cols, rows: rows, gap: gap, bed: bed };
  }
  // One STL with the given pages laid flat side by side, the first at the top
  // left, centred on the bed.
  function toSTLPlate(doc, pages, reliefs, opts) {
    var plan = platePlan(doc, opts), size = doc.pages[pages[0]].size_mm, out = [];
    var gw = plan.cols * size[0] + (plan.cols - 1) * plan.gap, gh = plan.rows * size[1] + (plan.rows - 1) * plan.gap;
    var x0 = (plan.bed[0] - gw) / 2, y0 = (plan.bed[1] - gh) / 2;
    pages.forEach(function (pi, k) {
      var c = k % plan.cols, r = Math.floor(k / plan.cols);
      var dx = x0 + c * (size[0] + plan.gap), dy = y0 + gh - (r + 1) * size[1] - r * plan.gap;
      if (plan.place) { dx = plan.place[pi][0]; dy = plan.place[pi][1]; }
      pageTris(doc, pi, reliefs).forEach(function (t) {
        out.push([t[0], t[1], t[2], t[3] + dx, t[4] + dy, t[5], t[6] + dx, t[7] + dy, t[8], t[9] + dx, t[10] + dy, t[11]]);
      });
    });
    return stlBytes(out, 'TACT plate - thatsfaso/tact');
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
    if (doc.module !== 'story') return toBRFLines(doc);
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

  // Games, cards and labels: every braille element that carries words (not a
  // card number) on its own line, from the left margin, page after page.
  function toBRFLines(doc) {
    var out = '';
    doc.pages.forEach(function (page) {
      page.elements.forEach(function (el) {
        if (el.type !== 'braille' || el.role === 'page_number' || el.role === 'number') return;
        // the whole word from its text, not the hyphenated cells of a card
        var cells = el.text ? translate(el.text, doc.language, doc.braille_grade) : el.cells;
        M.layoutLines(cells, [40], 0).forEach(function (line) {
          out += line.map(cellAscii).join('').replace(/\s+$/, '') + '\r\n';
        });
      });
    });
    return out;
  }

  // ── Tactile checks ─────────────────────────────────────────────────────────
  // What a program can check before anything is printed. Distances in mm:
  // braille stays 3 mm from a picture and from print (docs/page-format-spec.md),
  // everything raised stays 3 mm inside the edge and off the cut corner, and
  // print keeps 1 mm from a picture. Without reliefs a picture counts as its
  // whole box, which is stricter than the drawing. Returns a list of problems.
  var CLEAR_BRAILLE = 3, EDGE = 3, CLEAR_PRINT = 1, CLEAR_HOLE = 2;
  function gapBetween(a, b) {   // boxes [x0,y0,x1,y1]: distance between them, 0 if they touch
    var dx = Math.max(0, Math.max(a[0], b[0]) - Math.min(a[2], b[2]));
    var dy = Math.max(0, Math.max(a[1], b[1]) - Math.min(a[3], b[3]));
    return Math.sqrt(dx * dx + dy * dy);
  }
  function checkPage(doc, pi, reliefs) {
    var page = doc.pages[pi], g = renderPage(doc, pi, reliefs), problems = [], r = L.DOT_R;
    var say = function (code, text) { problems.push({ page: pi, code: code, text: text }); };
    g.overflow.forEach(function (o) { say('overflow', 'braille needs ' + o.lines + ' lines, has ' + o.fits); });
    var inside = function (x0, y0, x1, y1) {
      if (x0 < EDGE || y0 < EDGE || x1 > g.w - EDGE || y1 > g.h - EDGE) return false;
      // distance from the cut corner's line x + y = w + h - cut
      return !g.cut || ((g.w + g.h - g.cut) - (x1 + y1)) / Math.SQRT2 >= EDGE;
    };
    var brailleBoxes = [];
    page.elements.forEach(function (el, ei) {
      if (el.type !== 'braille') return;
      var mine = renderPage({ language: doc.language, braille_grade: doc.braille_grade,
        pages: [{ size_mm: page.size_mm, elements: [el] }] }, 0).dots;
      if (!mine.length) return;
      var b = [Infinity, Infinity, -Infinity, -Infinity];
      mine.forEach(function (d) { b[0] = Math.min(b[0], d[0] - r); b[1] = Math.min(b[1], d[1] - r); b[2] = Math.max(b[2], d[0] + r); b[3] = Math.max(b[3], d[1] + r); });
      brailleBoxes.push(b);
      if (!inside(b[0], b[1], b[2], b[3])) say('edge', 'braille element ' + ei + ' is closer than ' + EDGE + ' mm to the edge');
    });
    var pictures = [];
    page.elements.forEach(function (el, ei) {
      if (el.type !== 'shape') return;
      var bl = reliefs && reliefs[reliefKey(pi, ei)], box;
      if (bl && bl.length) {
        box = [Infinity, Infinity, -Infinity, -Infinity];
        for (var i = 0; i < bl.length; i += 4) { box[0] = Math.min(box[0], bl[i]); box[1] = Math.min(box[1], bl[i + 1]); box[2] = Math.max(box[2], bl[i + 2]); box[3] = Math.max(box[3], bl[i + 3]); }
      } else box = [el.x_mm, el.y_mm, el.x_mm + el.w_mm, el.y_mm + el.h_mm];
      pictures.push(box);
      if (!inside(box[0], box[1], box[2], box[3])) say('edge', 'picture is closer than ' + EDGE + ' mm to the edge');
    });
    var holeBoxes = g.holes.map(function (h) {
      var b = [Infinity, Infinity, -Infinity, -Infinity];
      h.forEach(function (p) { b[0] = Math.min(b[0], p[0]); b[1] = Math.min(b[1], p[1]); b[2] = Math.max(b[2], p[0]); b[3] = Math.max(b[3], p[1]); });
      // the hole's own outline, not its box: a round end sits farther from a cut corner
      if (h.some(function (p) { return !inside(p[0], p[1], p[0], p[1]); })) say('hole_edge', 'a hole is closer than ' + EDGE + ' mm to the edge');
      return b;
    });
    var nearHole = function (b, what) {
      holeBoxes.forEach(function (h) { if (gapBetween(b, h) < CLEAR_HOLE) say('hole', what + ' is closer than ' + CLEAR_HOLE + ' mm to a hole'); });
    };
    page.elements.forEach(function (el) {
      if (el.type !== 'print') return;
      var bad = T.lettering.upper(el.text).split('').filter(function (ch) { return !T.lettering.supported(ch); });
      if (bad.length) say('print_char', 'no raised letter for ' + bad.join(' '));
    });
    g.strokes.forEach(function (st) {
      nearHole(st.box, 'print');
      if (!inside(st.box[0], st.box[1], st.box[2], st.box[3])) say('edge', 'print is closer than ' + EDGE + ' mm to the edge');
      pictures.forEach(function (p) { if (gapBetween(st.box, p) < CLEAR_PRINT) say('print_picture', 'print is closer than ' + CLEAR_PRINT + ' mm to the picture'); });
    });
    brailleBoxes.forEach(function (b) { nearHole(b, 'braille'); });
    pictures.forEach(function (b) { nearHole(b, 'picture'); });
    brailleBoxes.forEach(function (b) {
      pictures.forEach(function (p) { if (gapBetween(b, p) < CLEAR_BRAILLE) say('braille_picture', 'braille is closer than ' + CLEAR_BRAILLE + ' mm to the picture'); });
      g.strokes.forEach(function (st) { if (gapBetween(b, st.box) < CLEAR_BRAILLE) say('braille_print', 'braille is closer than ' + CLEAR_BRAILLE + ' mm to the print'); });
    });
    return problems;
  }
  function check(doc, reliefs) {
    var all = [];
    doc.pages.forEach(function (_, pi) { all = all.concat(checkPage(doc, pi, reliefs)); });
    return all;
  }

  // ── Preview: a page as SVG, from the same geometry as the print ────────────
  // Top view in mm, y flipped for the screen. Raised parts in ink, the plate
  // in warm paper. For the interface; no fonts, no outside files.
  function toSVG(doc, pi, reliefs, opts) {
    opts = opts || {};
    var g = renderPage(doc, pi, reliefs), H = g.h, ink = opts.ink || '#0a0a0c', paper = opts.paper || '#f4f2ec';
    var y = function (v) { return (H - v).toFixed(2); }, x = function (v) { return v.toFixed(2); };
    var outline = g.cut ? M.cardOutlinePts(0, 0, g.w, g.h, g.r, g.cut, 6) : null;
    var parts = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + g.w + ' ' + g.h + '" width="' + g.w + 'mm" height="' + g.h + 'mm">'];
    if (opts.title) parts.push('<title>' + String(opts.title).replace(/[<&]/g, '') + '</title>');
    parts.push(outline
      ? '<path d="M' + outline.map(function (p) { return x(p[0]) + ',' + y(p[1]); }).join('L') + 'Z" fill="' + paper + '" stroke="' + ink + '" stroke-opacity="0.35" stroke-width="0.3"/>'
      : '<rect x="0" y="0" width="' + g.w + '" height="' + g.h + '" rx="' + g.r + '" fill="' + paper + '" stroke="' + ink + '" stroke-opacity="0.35" stroke-width="0.3"/>');
    g.holes.forEach(function (h) {
      parts.push('<path d="M' + h.map(function (p) { return x(p[0]) + ',' + y(p[1]); }).join('L') + 'Z" fill="' + (opts.background || '#fafaf7') + '" stroke="' + ink + '" stroke-opacity="0.35" stroke-width="0.3"/>');
    });
    g.blocks.forEach(function (b) {
      parts.push('<rect x="' + x(b[0]) + '" y="' + y(b[3]) + '" width="' + x(b[2] - b[0]) + '" height="' + x(b[3] - b[1]) + '" fill="' + ink + '"/>');
    });
    g.strokes.forEach(function (st) {
      parts.push('<path d="' + st.lines.map(function (pl) { return 'M' + pl.map(function (p) { return x(p[0]) + ',' + y(p[1]); }).join('L'); }).join('') +
        '" fill="none" stroke="' + ink + '" stroke-opacity="0.88" stroke-width="' + st.width.toFixed(2) + '" stroke-linecap="round" stroke-linejoin="round"/>');
    });
    g.dots.forEach(function (d) { parts.push('<circle cx="' + x(d[0]) + '" cy="' + y(d[1]) + '" r="' + L.DOT_R + '" fill="' + ink + '"/>'); });
    parts.push('</svg>');
    return parts.join('');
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
  function pdfPolygon(ops, pts, ox, oy, close) {
    pts.forEach(function (p, i) { ops.push(f(ox + p[0]) + ' ' + f(oy + p[1]) + (i ? ' l' : ' m')); });
    ops.push(close ? 'h S' : 'S');
  }
  // How many pages share an A4 sheet: as many whole pages as fit inside 15 mm
  // margins with 10 mm between them (one story page, six memory cards).
  var SHEET_MARGIN = 15, SHEET_GAP = 10;
  function sheetGrid(size) {
    var cols = Math.max(1, Math.floor((A4[0] - 2 * SHEET_MARGIN + SHEET_GAP) / (size[0] + SHEET_GAP)));
    var rows = Math.max(1, Math.floor((A4[1] - TOP_MM - 25 + SHEET_GAP) / (size[1] + SHEET_GAP)));
    return { cols: cols, rows: rows };
  }
  var SHEET_AREA = [A4[0] - 2 * SHEET_MARGIN, A4[1] - TOP_MM - 25];
  function swellSheetOps(doc, pages, sheet, sheets, reliefs) {
    var size = doc.pages[pages[0]].size_mm, grid = sheetGrid(size), ops = [];
    var gw = grid.cols * size[0] + (grid.cols - 1) * SHEET_GAP;
    var left = (A4[0] - gw) / 2, top = A4[1] - TOP_MM, packed = null;
    if (!uniform(doc)) {
      packed = shelfPack(doc, SHEET_AREA[0], SHEET_AREA[1], SHEET_GAP).filter(function (g) { return g.pages[0] === pages[0]; })[0];
      left = (A4[0] - packed.w) / 2;
    }
    pages.forEach(function (pi, k) {
      var g = renderPage(doc, pi, reliefs), c = k % grid.cols, r = Math.floor(k / grid.cols);
      var ox = left + c * (g.w + SHEET_GAP), oy = top - (r + 1) * g.h - r * SHEET_GAP;
      if (packed) { ox = left + packed.place[pi][0]; oy = top - packed.place[pi][1] - g.h; }
      // the cutting line, light grey: a story page as before, cards dashed
      ops.push('0.8 G 0.3 w');
      if (g.cut) { ops.push('[3 2] 0 d'); pdfPolygon(ops, M.cardOutlinePts(0, 0, g.w, g.h, g.r, g.cut, 6), ox, oy, true); ops.push('[] 0 d'); }
      else pdfRoundedRect(ops, ox, oy, ox + g.w, oy + g.h, g.r);
      if (g.holes.length) { ops.push('[3 2] 0 d'); g.holes.forEach(function (h) { pdfPolygon(ops, h, ox, oy, true); }); ops.push('[] 0 d'); }
      ops.push('0 g');
      g.blocks.forEach(function (b) {
        ops.push(f(ox + b[0]) + ' ' + f(oy + b[1]) + ' ' + f(b[2] - b[0]) + ' ' + f(b[3] - b[1]) + ' re f');
      });
      g.dots.forEach(function (d) { pdfCircle(ops, ox + d[0], oy + d[1], SWELL_DOT_R); });
      if (g.strokes.length) {
        g.strokes.forEach(function (st) {
          ops.push('0 G 1 J 1 j ' + f(st.width) + ' w');
          st.lines.forEach(function (pl) { pdfPolygon(ops, pl, ox, oy, false); });
        });
      }
    });
    var label = pages.length === 1
      ? 'Tact  ' + (doc.title ? doc.title + '  ' : '') + doc.pages[pages[0]].number + ' / ' + doc.pages.length
      : 'Tact  ' + (doc.title ? doc.title + '  ' : '') + (sheet + 1) + ' / ' + sheets;
    ops.push('0.6 g BT /F1 9 Tf ' + f(left) + ' ' + f(12) + ' Td ' + pdfText(label) + ' Tj ET');
    return ops.join('\n');
  }
  function swellSheets(doc) {
    if (!uniform(doc)) return shelfPack(doc, SHEET_AREA[0], SHEET_AREA[1], SHEET_GAP).map(function (g) { return g.pages; });
    var grid = sheetGrid(doc.pages[0].size_mm), per = grid.cols * grid.rows, out = [];
    for (var i = 0; i < doc.pages.length; i += per) {
      var group = [];
      for (var k = i; k < Math.min(i + per, doc.pages.length); k++) group.push(k);
      out.push(group);
    }
    return out;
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
    var sheets = swellSheets(doc), np = sheets.length, kids = [];
    for (var i = 0; i < np; i++) kids.push((4 + 2 * i) + ' 0 R');
    add('%PDF-1.4\n%âãÏÓ\n');
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, '<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + np + ' >>');
    obj(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    for (var p = 0; p < np; p++) {
      var content = swellSheetOps(doc, sheets[p], p, np, reliefs);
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
    toSTL: toSTL, toSTLPlate: toSTLPlate, platePlan: platePlan, toBRF: toBRF, brfParagraph: brfParagraph,
    toSwellPDF: toSwellPDF, swellSheets: swellSheets, toSVG: toSVG, check: check, checkPage: checkPage, translate: translate
  };
})();
