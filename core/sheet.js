// A sheet: lines of braille to look things up in, without a picture. Two kinds:
//
//   card   a plastic card for the few lines that are touched many times (the
//          amounts of a recipe): as wide as its longest line and as tall as its
//          text, up to 13 lines, 2 mm thick, the top-right corner cut;
//   paper  A4 pages for everything else, for an embosser or swell paper. A whole
//          recipe in plastic takes over five hours, on an embosser seconds.
//
// A block is one line of the text it comes from: a title, an ingredient, a
// step. When it runs over, the next lines start two cells in, so a finger going
// down the left edge meets only the beginnings. An empty line leaves a space
// (on paper only: on a card it would cost time and say nothing).
//
// Plain script, no build: needs window.TACT (braille, print, doc).
(function () {
  var T = window.TACT, LINE = 10, CELL = 6, SIDE = 10, DOTS_W = 4.1, HANG = 2;
  var CARD = { max_w: 150, max_h: 150, cells: 22, lines: 13, min_w: 60, radius: 6, cut: 7, thickness: 2 };
  var PAPER = { w: 180, h: 250, cells: 27, lines: 23, radius: 4 };

  // layoutLines breaks a line when it is full, even at the end of a word, so a
  // line of n cells needs room for n + 1.
  function widths(cells, n) { var out = [cells + 1]; while (out.length < n) out.push(cells + 1 - HANG); return out; }
  function linesOf(text, cells, lang, grade) { return T.mesh.layoutLines(T.doc.translate(text, lang, grade), widths(cells, 2), 0); }
  function element(b, y, cells, count) {
    var el = { type: 'braille', role: 'body', text: b.text, x_mm: SIDE, y_mm: y, line_widths: widths(cells, count), hang_cells: HANG };
    if (b.space) el.space_before = true;
    return el;
  }
  // "a\n\nb" → [{ text: 'a' }, { text: 'b', space: true }]
  function blocksOf(text) {
    var out = [], space = false;
    String(text || '').split(/\r?\n/).forEach(function (l) {
      l = l.replace(/\s+/g, ' ').trim();
      if (!l) { space = out.length > 0; return; }
      out.push(space ? { text: l, space: true } : { text: l }); space = false;
    });
    return out;
  }

  function card(blocks, lang, grade) {
    var longest = Math.max.apply(null, blocks.map(function (b) { return linesOf(b.text, 1000, lang, grade)[0].length; }));
    var cells = Math.min(CARD.cells, longest), y = 0, placed = [];
    var widest = 0;                                          // after wrapping, what is really there
    blocks.forEach(function (b) {
      var ls = linesOf(b.text, cells, lang, grade);
      ls.forEach(function (l, i) { var n = l.length; while (n && !l[n - 1].length) n--; widest = Math.max(widest, n + (i ? HANG : 0)); });
      placed.push([b, y, ls.length]); y += ls.length;
    });
    if (y > CARD.lines) return { ok: false, reason: 'too_tall', lines: y, max: CARD.lines };
    var w = Math.min(CARD.max_w, Math.max(CARD.min_w, Math.ceil(2 * SIDE + (widest - 1) * CELL + DOTS_W))), h = 2 * SIDE + y * LINE - 4;
    return { ok: true, lines: y, pages: [{
      number: 1, size_mm: [w, h], corner_radius_mm: CARD.radius, cut_corner_mm: CARD.cut, thickness_mm: CARD.thickness,
      elements: placed.map(function (p) { return element(p[0], h - 15 - p[1] * LINE, cells, p[2]); }), visual_layer: []
    }] };
  }

  // A block longer than a page is cut between words, so each part fits.
  function shorten(b, max, lang, grade) {
    var out = [], part = '';
    if (linesOf(b.text, PAPER.cells, lang, grade).length <= max) return [b];
    b.text.split(' ').forEach(function (w) {
      var next = part ? part + ' ' + w : w;
      if (part && linesOf(next, PAPER.cells, lang, grade).length > max) { out.push({ text: part }); part = w; } else part = next;
    });
    out.push({ text: part });
    if (b.space) out[0].space = true;
    return out;
  }
  function paper(blocks, lang, grade) {
    var max = PAPER.lines - 1, pages = [], page = null, y = 0, total = 0;      // the last line is for the page number
    var list = blocks.reduce(function (all, b) { return all.concat(shorten(b, max - 3, lang, grade)); }, []);   // leaves room for its heading
    var size = function (b) { return linesOf(b.text, PAPER.cells, lang, grade).length; };
    var open = function () {
      page = { number: pages.length + 1, size_mm: [PAPER.w, PAPER.h], corner_radius_mm: PAPER.radius, elements: [], visual_layer: [] };
      pages.push(page); y = 0;
    };
    list.forEach(function (b, i) {
      var n = size(b), gap = b.space && y ? 1 : 0, next = list[i + 1];
      // A heading (what comes after an empty line) never ends a page alone.
      var keep = b.space && next && !next.space ? size(next) : 0;
      if (!page || y + gap + n + (n + keep <= max ? keep : 0) > max) { open(); gap = 0; }
      y += gap;
      page.elements.push(element(b, PAPER.h - 15 - y * LINE, PAPER.cells, n));
      y += n; total += n;
    });
    if (pages.length > 1) pages.forEach(function (p) {
      var cells = T.doc.translate(String(p.number), lang, 1);
      p.elements.push({ type: 'braille', role: 'page_number', cells: cells, x_mm: SIDE + (PAPER.cells - cells.length) * CELL, y_mm: PAPER.h - 15 - (PAPER.lines - 1) * LINE, line_widths: [cells.length + 1] });
    });
    return { ok: true, lines: total, pages: pages };
  }

  // opts: { text (one block a line) or blocks, title, on: 'card' | 'paper', language, grade, source }
  // → { ok: true, doc, lines } or { ok: false, reason: 'empty' | 'too_tall', ... }
  function build(opts) {
    var lang = opts.language === 'en' ? 'en' : 'it', grade = lang === 'en' && opts.grade === 2 ? 2 : 1, on = opts.on === 'card' ? 'card' : 'paper';
    var blocks = opts.blocks || blocksOf(opts.text);
    if (!blocks.length) return { ok: false, reason: 'empty' };
    var r = on === 'card' ? card(blocks, lang, grade) : paper(blocks, lang, grade);
    if (!r.ok) return r;
    return { ok: true, lines: r.lines, doc: {
      version: T.doc.VERSION, module: 'sheet', on: on, language: lang, braille_grade: grade,
      title: opts.title || blocks[0].text,
      source: { kind: (opts.source && opts.source.kind) || 'text', text: (opts.source && opts.source.text) || '' },
      review: { status: 'pending' }, print: { orientation: 'standing' }, pages: r.pages
    } };
  }
  // req: what core/request.js read in the sentence ({ topic, lines, on, language }).
  // The title is the first line, an empty line after it.
  function fromRequest(req, opts) {
    opts = opts || {};
    var lines = (req.lines || []).map(function (l) { return String(l).trim(); }).filter(Boolean);
    if (!lines.length) return { ok: false, reason: 'no_lines' };
    var title = String(req.topic || '').trim();
    return build({ text: (title ? [title, ''] : []).concat(lines).join('\n'), title: title || lines[0], on: req.on, language: req.language, grade: opts.grade,
      source: { kind: opts.sourceKind || 'idea', text: req.text || '' } });
  }
  window.TACT.sheet = { build: build, fromRequest: fromRequest, blocksOf: blocksOf, CARD: CARD, PAPER: PAPER, HANG: HANG };
})();
