// Exhibition pieces: a line drawing in relief, and its caption.
//
// Two pieces, as in assets/mockups/exhibit.svg. The drawing is raised on a
// 150 x 150 mm board with no braille on it, so a hand that explores it meets
// only the drawing. The caption is a second piece: title and author in raised
// capitals and in braille, then a sentence that says where things are.
//
// The drawing is read here, in the page: it is not sent anywhere. Nothing in
// it is changed in silence. Lines too thin to feel and lines too close to tell
// apart are measured and said; thicker lines are offered, the person decides.
//
//   read(gray, w, h)   luminance 0..255, first row on top → a drawing in mm
//   shapes(drawing, thick)                     → outlines for the board
//   caption({ title, author, guide, language, grade }) → a page, or why not
//   build({ shapes, title, author, guide, ... })        → { ok, doc, reliefs }
//
// Plain script, no build: needs window.TACT (doc, outline, lettering, mesh).
// Runs in Node (tests/exhibit).
(function () {
  var T = window.TACT;
  var W = 150, IN = 10, ART = W - 2 * IN, THICK = 2, RADIUS = 4, CUT = 10;
  var LINE = 2.5, GAP = 3;                   // mm: a line to feel, a space to tell two lines apart
  var CELLS = 22, TEXT_X = 8, PRINT_W = 124, MAX_H = 150;

  // ── Reading a drawing ──────────────────────────────────────────────────────
  function percentile(list, p) { var s = Array.prototype.slice.call(list).sort(function (a, b) { return a - b; }); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : 0; }
  // Squared distance, in pixels, from every pixel to the nearest one where
  // on(i) is true (Felzenszwalb and Huttenlocher: rows, then columns).
  function distance(on, w, h) {
    var INF = 1e12, d = new Float64Array(w * h), n = Math.max(w, h), f = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
    for (var i = 0; i < d.length; i++) d[i] = on(i) ? 0 : INF;
    var pass = function (start, step, len) {
      var k = 0, q; v[0] = 0; z[0] = -INF; z[1] = INF;
      for (q = 0; q < len; q++) f[q] = d[start + q * step];
      for (q = 1; q < len; q++) {
        var s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
        while (s <= z[k]) { k--; s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
        k++; v[k] = q; z[k] = s; z[k + 1] = INF;
      }
      k = 0;
      for (q = 0; q < len; q++) { while (z[k + 1] < q) k++; d[start + q * step] = (q - v[k]) * (q - v[k]) + f[v[k]]; }
    };
    for (var y = 0; y < h; y++) pass(y * w, 1, w);
    for (var x = 0; x < w; x++) pass(x, w, h);
    return d;
  }
  // Paper is never evenly lit in a photo: each part is compared with the paper
  // around it, then one threshold splits ink from paper (Otsu).
  function inkOf(gray, w, h) {
    var sample = []; for (var i = 0; i < gray.length; i += Math.max(1, Math.floor(gray.length / 20000))) sample.push(gray[i]);
    // white on black: dark at the edge of the sheet and dark for the most part
    // (a drawn frame makes only the edge dark, a dark shape only the middle)
    var edge = []; for (i = 0; i < w; i += 3) edge.push(gray[i], gray[(h - 1) * w + i]); for (i = 0; i < h; i += 3) edge.push(gray[i * w], gray[i * w + w - 1]);
    var dark = percentile(sample, 0.5) < 100 && (percentile(edge, 0.5) < 100 || percentile(sample, 0.75) < 100), g = dark ? gray.map(function (v) { return 255 - v; }) : gray;
    if (dark) sample = sample.map(function (v) { return 255 - v; });
    var white = percentile(sample, 0.95) || 255, N = 16, tiles = new Float32Array(N * N);
    for (var ty = 0; ty < N; ty++) for (var tx = 0; tx < N; tx++) {
      var part = [];
      for (var y = Math.floor(ty * h / N); y < (ty + 1) * h / N; y += Math.max(1, Math.floor(h / N / 14))) for (var x = Math.floor(tx * w / N); x < (tx + 1) * w / N; x += Math.max(1, Math.floor(w / N / 14))) part.push(g[y * w + x]);
      tiles[ty * N + tx] = Math.max(0.45 * white, percentile(part, 0.9));
    }
    // the paper between the middles of the tiles, along x once for every column
    var along = function (n) { var at = new Int32Array(n), part = new Float32Array(n); for (var i = 0; i < n; i++) { var f = Math.max(0, Math.min(N - 1, i / n * N - 0.5)); at[i] = Math.min(N - 2, Math.floor(f)); part[i] = f - at[i]; } return { at: at, part: part }; };
    var cx = along(w), cy = along(h), flat = new Float32Array(w * h), soft = new Float32Array(w * h), hist = new Float64Array(256), n = w * h;
    for (y = 0; y < h; y++) {
      var r0 = cy.at[y] * N, b = cy.part[y];
      for (x = 0; x < w; x++) {
        var t = r0 + cx.at[x], a = cx.part[x], p = (tiles[t] * (1 - a) + tiles[t + 1] * a) * (1 - b) + (tiles[t + N] * (1 - a) + tiles[t + N + 1] * a) * b;
        var v = g[y * w + x] / p * 255; if (v > 255) v = 255;
        flat[y * w + x] = v;
      }
    }
    // the grain of a photo, taken off by the mean of the pixels around
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      var sum3 = 0, n3 = 0;
      for (var dy = y ? -1 : 0; dy <= (y < h - 1 ? 1 : 0); dy++) for (var dx = x ? -1 : 0; dx <= (x < w - 1 ? 1 : 0); dx++) { sum3 += flat[(y + dy) * w + x + dx]; n3++; }
      v = sum3 / n3; soft[y * w + x] = v; hist[v | 0]++;
    }
    var sum = 0, sumB = 0, nB = 0, best = -1, cut = 128;
    for (i = 0; i < 256; i++) sum += i * hist[i];
    for (i = 0; i < 256; i++) {
      nB += hist[i]; if (!nB || nB === n) continue;
      sumB += i * hist[i];
      var m = sumB / nB - (sum - sumB) / (n - nB), between = nB * (n - nB) * m * m;
      if (between > best) { best = between; cut = i; }
    }
    cut = Math.max(80, Math.min(215, cut + 0.5));
    var ink = new Uint8ClampedArray(n), all = 0;
    for (i = 0; i < n; i++) { ink[i] = 128 + (cut - soft[i]) * 3; if (ink[i] >= 128) all++; }
    return { ink: ink, share: all / n };
  }
  // Groups of touching pixels: done(list, length) for each, the list is reused.
  function groups(on, w, h, done) {
    var n = w * h, seen = new Uint8Array(n), part = new Int32Array(n);
    for (var s = 0; s < n; s++) {
      if (seen[s] || !on[s]) continue;
      var at = 0, end = 1; part[0] = s; seen[s] = 1;
      while (at < end) {
        var i = part[at++], x = i % w, j;
        if (x && on[j = i - 1] && !seen[j]) { seen[j] = 1; part[end++] = j; }
        if (x < w - 1 && on[j = i + 1] && !seen[j]) { seen[j] = 1; part[end++] = j; }
        if (i >= w && on[j = i - w] && !seen[j]) { seen[j] = 1; part[end++] = j; }
        if (i < n - w && on[j = i + w] && !seen[j]) { seen[j] = 1; part[end++] = j; }
      }
      done(part, end);
    }
  }
  function mask(n, test) { var m = new Uint8Array(n); for (var i = 0; i < n; i++) m[i] = test(i) ? 1 : 0; return m; }
  // Spots of ink smaller than a fingertip can notice are dust, not drawing.
  function clean(ink, w, h, least) {
    var dropped = 0;
    groups(mask(w * h, function (i) { return ink[i] >= 128; }), w, h, function (part, n) {
      if (n >= least) return;
      dropped++;
      for (var i = 0; i < n; i++) ink[part[i]] = 0;
    });
    return dropped;
  }
  // → { ok: true, ink, w, h, step, size_mm, line_mm, share, dust } or { ok: false, reason }
  // reasons: 'empty' (no drawing found), 'full' (a photo, or large dark areas)
  function read(gray, w, h) {
    var r = inkOf(gray, w, h), ink = r.ink, dust = clean(ink, w, h, Math.max(6, Math.round(w * h * 4e-6)));
    var x0 = w, y0 = h, x1 = -1, y1 = -1, n = 0;
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) if (ink[y * w + x] >= 128) { n++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 - x0 < 12 && y1 - y0 < 12) return { ok: false, reason: 'empty' };
    var cw = x1 - x0 + 1, ch = y1 - y0 + 1, crop = new Uint8ClampedArray(cw * ch);
    for (y = 0; y < ch; y++) for (x = 0; x < cw; x++) crop[y * cw + x] = ink[(y + y0) * w + x + x0];
    var share = n / (cw * ch), step = ART / Math.max(cw, ch);
    if (share > 0.4) return { ok: false, reason: 'full' };
    var inner = distance(function (i) { return crop[i] < 128; }, cw, ch), ridge = [];
    for (y = 1; y < ch - 1; y++) for (x = 1; x < cw - 1; x++) {
      var i = y * cw + x, d = inner[i];
      if (d < 1) continue;
      if (d >= inner[i - 1] && d >= inner[i + 1] && d >= inner[i - cw] && d >= inner[i + cw] && d >= inner[i - cw - 1] && d >= inner[i + cw + 1] && d >= inner[i - cw + 1] && d >= inner[i + cw - 1]) ridge.push(Math.sqrt(d));
    }
    var line = ridge.length ? (2 * percentile(ridge, 0.5) - 0.5) * step : step;
    return { ok: true, ink: crop, w: cw, h: ch, step: step, size_mm: [cw * step, ch * step], line_mm: line, share: share, dust: dust, thin: line < LINE - 0.4 };
  }
  // The mean of 2r + 1 values along one direction (step 1: rows, step w: columns).
  function even(v, len, lines, step, r) {
    var out = new Float32Array(v.length), next = step === 1 ? len : 1;
    for (var l = 0; l < lines; l++) {
      var at = l * next, sum = 0, n = 0;
      for (var i = -r; i < len; i++) {
        if (i + r < len) { sum += v[at + (i + r) * step]; n++; }
        if (i - r - 1 >= 0) { sum -= v[at + (i - r - 1) * step]; n--; }
        if (i >= 0) out[at + i * step] = sum / n;
      }
    }
    return out;
  }
  function framed(d, m) {
    var w = d.w + 2 * m, h = d.h + 2 * m, ink = new Uint8ClampedArray(w * h);
    for (var y = 0; y < d.h; y++) ink.set(d.ink.subarray(y * d.w, (y + 1) * d.w), (y + m) * w + m);
    return { ink: ink, w: w, h: h, step: d.step };
  }
  // The ink with its lines made wider by `more` mm. A margin is added for them.
  function widen(d, more) {
    var r = more / 2 / d.step, f = framed(d, Math.ceil(r) + 2), w = f.w, h = f.h, src = f.ink;
    var far = distance(function (i) { return src[i] >= 128; }, w, h), out = new Uint8ClampedArray(w * h);
    for (var i = 0; i < out.length; i++) far[i] = Math.sqrt(far[i]);
    far = even(even(far, w, h, 1, 3), h, w, w, 3);       // the steps of the pixels would be felt as a file
    for (i = 0; i < out.length; i++) out[i] = 128 + (r + 0.5 - far[i]) * 90;
    return { ink: out, w: w, h: h, step: ART / Math.max(w, h) };
  }
  // Where two lines are nearer than GAP: [{ x, y }] in mm from the bottom left of the board.
  function tight(d) {
    var R = GAP / 2 / d.step, pad = Math.ceil(R) + 3;
    d = framed(d, pad);                          // around the drawing there is room
    var w = d.w, h = d.h;
    var toInk = distance(function (i) { return d.ink[i] >= 128; }, w, h), open = distance(function (i) { return toInk[i] >= R * R; }, w, h);
    var list = [], mm2 = d.step * d.step;
    groups(mask(w * h, function (i) { return d.ink[i] < 128 && open[i] > (R + 1) * (R + 1); }), w, h, function (part, n) {
      if (n * mm2 <= 5) return;                 // the corner where two lines meet always has a little of it
      var sx = 0, sy = 0;
      for (var i = 0; i < n; i++) { sx += part[i] % w; sy += Math.floor(part[i] / w); }
      list.push({ x: sx / n * d.step + (W - w * d.step) / 2, y: (h - sy / n) * d.step + (W - h * d.step) / 2, area: n * mm2 });
    });
    return list.sort(function (a, b) { return b.area - a.area; });
  }
  // Fewer separate lines, or fewer closed shapes, than before.
  function changed(a, b) {
    var count = function (d) {
      var n = [0, 0], f = framed(d, 2), w = f.w, size = w * f.h;
      groups(mask(size, function (i) { return f.ink[i] >= 128; }), w, f.h, function () { n[0]++; });
      groups(mask(size, function (i) { return f.ink[i] < 128; }), w, f.h, function (part, k) { if (k * f.step * f.step > 0.5) n[1]++; });
      return n;
    }, x = count(a), y = count(b);
    return y[0] < x[0] || y[1] < x[1];
  }
  // thick: the lines as wide as a finger needs (LINE), when they are thinner.
  // → { shapes, line_mm, tight: [...], joined }   joined: wider, some lines now touch
  function shapes(d, thick) {
    var more = thick && d.line_mm < LINE ? LINE - d.line_mm : 0, use = more ? widen(d, more) : d;
    var list = T.outline.trace(use.ink, use.w, use.h, { x: (W - use.w * use.step) / 2, y: (W - use.h * use.step) / 2, step: use.step, level: 128, tolerance: 0.05 });
    return { shapes: list, line_mm: d.line_mm + more, tight: tight(use), joined: use !== d && changed(d, use) };
  }

  // ── The caption ────────────────────────────────────────────────────────────
  function wrap(text, lang, grade) { return text ? T.mesh.layoutLines(T.doc.translate(text, lang, grade), [CELLS], 0).length : 0; }
  // → { ok: true, page } or { ok: false, reason: 'no_title' | 'too_long', lines, max }
  function caption(a) {
    var lang = a.language === 'en' ? 'en' : 'it', grade = lang === 'en' && a.grade === 2 ? 2 : 1, tidy = function (s) { return String(s || '').replace(/\s+/g, ' ').trim(); };
    var title = tidy(a.title), author = tidy(a.author), guide = tidy(a.guide);
    if (!title) return { ok: false, reason: 'no_title' };
    var n = [title, author, guide].map(function (s) { return wrap(s, lang, grade); }), all = n[0] + n[1] + n[2], head = author ? 40 : 29;
    var h = head + 10 * (all - 1) + (n[2] ? 4 : 0) + 13;
    if (h > MAX_H) return { ok: false, reason: 'too_long', lines: all, max: Math.floor((MAX_H - head - 17) / 10) + 1 };
    var fit = function (s, cap) { return Math.min(cap, cap * PRINT_W / T.lettering.measure(s, cap)); }, els = [], y = h - head, rows = function (k) { return Array(k).fill(CELLS); };
    els.push({ type: 'print', text: title, x_mm: TEXT_X, y_mm: h - 16, cap_mm: fit(title, 7), align: 'left' });
    if (author) els.push({ type: 'print', text: author, x_mm: TEXT_X, y_mm: h - 27.5, cap_mm: fit(author, 5), align: 'left' });
    [[title, n[0]], [author, n[1]], [guide, n[2]]].forEach(function (p, i) {
      if (!p[1]) return;
      if (i === 2) y -= 4;
      els.push({ type: 'braille', role: i === 2 ? 'fact' : 'label', text: p[0], x_mm: TEXT_X, y_mm: y, line_widths: rows(p[1]) });
      y -= 10 * p[1];
    });
    return { ok: true, page: { number: 2, size_mm: [W, h], corner_radius_mm: RADIUS, cut_corner_mm: CUT, thickness_mm: THICK, elements: els, visual_layer: [] } };
  }

  function build(a) {
    var c = caption(a);
    if (!c.ok) return c;
    if (!a.shapes || !a.shapes.length) return { ok: false, reason: 'empty' };
    var lang = a.language === 'en' ? 'en' : 'it', title = String(a.title).trim();
    return { ok: true, reliefs: { '0:0': a.shapes }, doc: {
      version: T.doc.VERSION, module: 'exhibit', language: lang, braille_grade: lang === 'en' && a.grade === 2 ? 2 : 1, title: title,
      source: { kind: 'drawing', text: title }, review: { status: 'pending' }, print: { orientation: 'standing' },
      pages: [{ number: 1, size_mm: [W, W], corner_radius_mm: RADIUS, cut_corner_mm: CUT, thickness_mm: THICK, visual_layer: [],
        elements: [{ type: 'shape', shape: 'drawing', x_mm: IN, y_mm: IN, w_mm: ART, h_mm: ART }] }, c.page] } };
  }

  T.exhibit = { read: read, shapes: shapes, caption: caption, build: build, LINE: LINE, GAP: GAP, SIDE: 1000 };
})();
