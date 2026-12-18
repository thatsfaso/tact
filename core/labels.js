// Labels: a word in raised capitals for the eyes and in braille for the
// fingers, on a strip with two slots for an elastic band, so it holds on a jar,
// a box or a bottle without glue and can be moved.
//
// The label is the one in assets/mockups/labels.svg: 26 mm high, as long as
// its word needs (at least 50 mm, at most a 150 mm bed), on a 2 mm plate, the
// top-right corner cut so it shows which way is up. The print sits above the
// braille, as on tactile signs, and both are centred between the slots, never
// closer than 4 mm to one. A text too long for one braille line wraps onto more lines and the
// label grows 10 mm a line.
//
// The words come from the sentence ("labels for salt, pepper and sugar").
// When only a topic is given ("etichette per le spezie") nothing is made: the
// interface asks for the words, and for a few common topics it can offer a
// starting list (suggest), which the person confirms or changes.
//
// Plain script, no build: needs window.TACT (braille, lettering, doc, mesh).
(function () {
  var T = window.TACT;

  var H = 26, INSET = 4, SLOT_W = 3, SLOT_H = 12, TEXT_X = INSET + SLOT_W + 4;   // 11 mm
  var MIN_W = 50, MAX_W = 150, RADIUS = 4, CUT = 7, THICK = 2.0;
  var CAP = 5.5, PRINT_FROM_TOP = 10.5, BRAILLE_Y = 5.8, LINE = 10, EDGE = 3;
  var DOT_SPAN = 2 * 0.8 + 2.5;                          // width of a full cell's dots
  var MAX_CELLS = Math.floor((MAX_W - 2 * TEXT_X + 6 - DOT_SPAN) / 6);   // 21 a line

  // Starting lists for a few topics, never printed without the person's yes.
  var SUGGEST = [
    { stems: ['spezi', 'spice', 'erb', 'herb'], it: ['sale', 'pepe', 'origano', 'basilico', 'rosmarino', 'peperoncino'], en: ['salt', 'pepper', 'oregano', 'basil', 'rosemary', 'chilli'] },
    { stems: ['cucin', 'dispens', 'kitchen', 'pantry', 'barattol', 'jar'], it: ['zucchero', 'sale', 'caffè', 'tè', 'farina', 'riso', 'pasta'], en: ['sugar', 'salt', 'coffee', 'tea', 'flour', 'rice', 'pasta'] },
    { stems: ['bagn', 'bathroom'], it: ['shampoo', 'balsamo', 'sapone', 'dentifricio', 'crema'], en: ['shampoo', 'conditioner', 'soap', 'toothpaste', 'cream'] }
  ];
  function suggest(topic, lang) {
    var words = T.request.plain(topic || '').split(/[^a-z]+/).filter(Boolean);
    for (var i = 0; i < SUGGEST.length; i++) {
      var s = SUGGEST[i];
      if (words.some(function (w) { return s.stems.some(function (st) { return w.indexOf(st) === 0; }); })) return s[lang].slice();
    }
    return [];
  }

  function cellsWidth(n) { return n ? (n - 1) * 6 + DOT_SPAN : 0; }

  function label(text, lang, grade, number) {
    var cells = T.doc.translate(text, lang, grade);
    var lines = T.mesh.layoutLines(cells, [MAX_CELLS], 0);
    var longest = Math.max.apply(null, lines.map(function (l) { return l.length; }));
    var h = H + LINE * (lines.length - 1);
    // accented capitals are taller: the print shrinks to stay 3 mm from the top edge
    var cap = T.lettering.fitCap(text, CAP, PRINT_FROM_TOP - EDGE - 0.1), printW = T.lettering.measure(text, cap);
    var maxText = MAX_W - 2 * TEXT_X;
    if (printW > maxText) { cap = cap * maxText / printW; printW = maxText; }
    var w = Math.min(MAX_W, Math.max(MIN_W, Math.ceil(2 * TEXT_X + Math.max(cellsWidth(longest), printW))));
    var widths = lines.map(function () { return MAX_CELLS; });
    // Centred on the dots that are really there: the first and the last letter
    // may leave half a cell empty.
    var x0 = Infinity, x1 = -Infinity;
    lines.forEach(function (l) {
      l.forEach(function (c, i) {
        if (Array.isArray(c)) c.forEach(function (d) { var x = i * 6 + (d > 3 ? 2.5 : 0); x0 = Math.min(x0, x); x1 = Math.max(x1, x); });
      });
    });
    var brailleX = x1 < x0 ? TEXT_X + 0.8 : (w - (x0 + x1)) / 2;
    return {
      number: number, size_mm: [w, h], corner_radius_mm: RADIUS, cut_corner_mm: CUT, thickness_mm: THICK,
      holes: [
        { type: 'slot', x_mm: INSET + SLOT_W / 2, y_mm: h / 2, w_mm: SLOT_W, h_mm: SLOT_H },
        { type: 'slot', x_mm: w - INSET - SLOT_W / 2, y_mm: h / 2, w_mm: SLOT_W, h_mm: SLOT_H }
      ],
      elements: [
        { type: 'print', text: text, x_mm: w / 2, y_mm: h - PRINT_FROM_TOP, cap_mm: cap, align: 'center' },
        { type: 'braille', role: 'label', text: text, x_mm: brailleX, y_mm: BRAILLE_Y + LINE * (lines.length - 1), line_widths: widths }
      ],
      visual_layer: []
    };
  }

  // opts: { items, topic, language, grade, source }
  // → { ok: true, doc } or { ok: false, reason: 'no_items', suggest: [...] }
  function build(opts) {
    var lang = opts.language === 'en' ? 'en' : 'it';
    var grade = lang === 'en' && opts.grade === 2 ? 2 : 1;
    var items = (opts.items || []).map(function (s) { return String(s).trim(); }).filter(Boolean);
    if (!items.length) return { ok: false, reason: 'no_items', suggest: suggest(opts.topic, lang) };
    var doc = {
      version: T.doc.VERSION, module: 'labels', language: lang, braille_grade: grade,
      title: (lang === 'it' ? 'etichette' : 'labels') + (opts.topic ? ' ' + opts.topic : ''),
      source: { kind: (opts.source && opts.source.kind) || 'idea', text: (opts.source && opts.source.text) || items.join(', ') },
      review: { status: 'pending' },
      print: { orientation: 'standing' },
      pages: items.map(function (t, i) { return label(t, lang, grade, i + 1); })
    };
    return { ok: true, doc: doc };
  }

  function fromRequest(req, opts) {
    opts = opts || {};
    return build({ items: req.items, topic: req.topic, language: req.language, grade: opts.grade,
      source: { kind: opts.sourceKind || 'idea', text: req.text } });
  }

  window.TACT.labels = { build: build, fromRequest: fromRequest, suggest: suggest,
    LABEL: { height: H, min: MIN_W, max: MAX_W, text_x: TEXT_X, cells: MAX_CELLS, thickness: THICK, slot: [SLOT_W, SLOT_H] } };
})();
