// Raised print: capital letters for sighted players, in one colour.
//
// A memory card, a label or a collectible card carries its word twice: in
// braille for the fingers and in large capitals for the eyes. On a print in
// one filament there is no ink, so the letters are raised strokes and their
// shadow makes them readable; on swell paper they are black strokes that swell.
//
// The letters are a single-stroke sans, drawn here as polylines on a grid
// with the cap height at 10 units (baseline 0, y up), so the same outline
// gives the STL, the PDF and the on-screen preview. Strokes are lower than
// the braille dots, so a reading finger meets braille first.
//
// Plain script, no build: needs window.TACT.mesh. Runs in Node for the tests.
(function () {
  var M = window.TACT.mesh;

  // ── Glyphs ─────────────────────────────────────────────────────────────────
  function arc(cx, cy, rx, ry, a0, a1, n) {        // degrees, any direction
    var pts = [];
    n = n || Math.max(6, Math.round(Math.abs(a1 - a0) / 15));
    for (var i = 0; i <= n; i++) {
      var a = (a0 + (a1 - a0) * i / n) * Math.PI / 180;
      pts.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
    }
    return pts;
  }
  function join() { return [].concat.apply([], arguments); }

  // name: [advance width, [polyline, ...]]
  var G = {
    A: [7, [[[0, 0], [3.5, 10], [7, 0]], [[1.3, 3.6], [5.7, 3.6]]]],
    B: [6.5, [join([[0, 5], [0, 10], [3.4, 10]], arc(3.4, 7.5, 2.5, 2.5, 90, -90), [[0, 5], [3.9, 5]], arc(3.9, 2.5, 2.5, 2.5, 90, -90), [[0, 0], [0, 5]])]],
    C: [6.8, [arc(3.6, 5, 3.6, 5, 42, 318)]],
    D: [6.8, [join([[0, 0], [0, 10], [2, 10]], arc(2, 5, 4.6, 5, 90, -90), [[0, 0]])]],
    E: [6, [[[6, 10], [0, 10], [0, 0], [6, 0]], [[0, 5], [5, 5]]]],
    F: [6, [[[6, 10], [0, 10], [0, 0]], [[0, 5], [5, 5]]]],
    G: [7.2, [join(arc(3.6, 5, 3.6, 5, 42, 360), [[7.2, 5], [4.2, 5]])]],
    H: [7, [[[0, 0], [0, 10]], [[7, 0], [7, 10]], [[0, 5], [7, 5]]]],
    I: [0, [[[0, 0], [0, 10]]]],
    J: [5.2, [join([[5.2, 10], [5.2, 3]], arc(2.6, 3, 2.6, 3, 0, -180))]],
    K: [6.5, [[[0, 0], [0, 10]], [[6.2, 10], [0, 3.6]], [[2.2, 5.8], [6.5, 0]]]],
    L: [5.5, [[[0, 10], [0, 0], [5.5, 0]]]],
    M: [8.4, [[[0, 0], [0, 10], [4.2, 1.6], [8.4, 10], [8.4, 0]]]],
    N: [7, [[[0, 0], [0, 10], [7, 0], [7, 10]]]],
    O: [7.6, [arc(3.8, 5, 3.8, 5, 0, 360, 32)]],
    P: [6.3, [join([[0, 0], [0, 10], [3.5, 10]], arc(3.5, 7.3, 2.7, 2.7, 90, -90), [[0, 4.6]])]],
    Q: [7.6, [arc(3.8, 5, 3.8, 5, 0, 360, 32), [[4.6, 2.6], [7.6, -0.4]]]],
    R: [6.5, [join([[0, 0], [0, 10], [3.5, 10]], arc(3.5, 7.3, 2.7, 2.7, 90, -90), [[0, 4.6]]), [[3, 4.6], [6.5, 0]]]],
    S: [6.6, [join(arc(3.3, 7.5, 3, 2.5, 25, 270), arc(3.3, 2.5, 3.3, 2.5, 90, -155))]],
    T: [7, [[[0, 10], [7, 10]], [[3.5, 10], [3.5, 0]]]],
    U: [6.8, [join([[0, 10], [0, 3.4]], arc(3.4, 3.4, 3.4, 3.4, 180, 360), [[6.8, 10]])]],
    V: [7, [[[0, 10], [3.5, 0], [7, 10]]]],
    W: [9.4, [[[0, 10], [2.35, 0], [4.7, 9], [7.05, 0], [9.4, 10]]]],
    X: [7, [[[0, 10], [7, 0]], [[0, 0], [7, 10]]]],
    Y: [7, [[[0, 10], [3.5, 5], [7, 10]], [[3.5, 5], [3.5, 0]]]],
    Z: [6.6, [[[0, 10], [6.6, 10], [0, 0], [6.6, 0]]]],
    '0': [6, [arc(3, 5, 3, 5, 0, 360, 28)]],
    '1': [3, [[[0.4, 8], [3, 10], [3, 0]]]],
    '2': [6, [join(arc(3, 7.2, 2.9, 2.8, 160, -28), [[0, 0], [6, 0]])]],
    '3': [6, [join(arc(3, 7.5, 2.7, 2.5, 150, -90), arc(3, 2.5, 3, 2.5, 90, -150))]],
    '4': [6.4, [[[4.8, 0], [4.8, 10], [0, 3], [6.4, 3]]]],
    '5': [6, [join([[5.6, 10], [0.6, 10], [0.2, 5.6]], arc(3, 3.2, 3, 3.2, 128, -140))]],
    '6': [6, [join([[5.2, 10]], arc(3, 3.1, 3, 3.1, 125, -235, 30))]],
    '7': [6, [[[0, 10], [6, 10], [2, 0]]]],
    '8': [6, [arc(3, 7.6, 2.6, 2.4, -90, 270, 24), arc(3, 2.6, 3, 2.6, 90, 450, 24)]],
    '9': [6, [join(arc(3, 6.9, 3, 3.1, -55, 305, 30), [[0.8, 0]])]],
    '-': [3.6, [[[0, 4.6], [3.6, 4.6]]]],
    "'": [0, [[[0, 10], [0, 7.4]]]],
    '.': [0, [[[0, 0], [0, 0.01]]]],
    ' ': [3.6, []]
  };
  // Accented capitals (Italian): the letter and a short stroke above it.
  var GRAVE = [[-1, 13.2], [1, 11.8]], ACUTE = [[-1, 11.8], [1, 13.2]];
  [['À', 'A', GRAVE], ['È', 'E', GRAVE], ['É', 'E', ACUTE], ['Ì', 'I', GRAVE], ['Ò', 'O', GRAVE], ['Ù', 'U', GRAVE]].forEach(function (a) {
    var base = G[a[1]], mid = base[0] / 2;
    G[a[0]] = [base[0], base[1].concat([a[2].map(function (p) { return [p[0] + mid, p[1]]; })])];
  });

  var STROKE = 0.18;       // stroke width, as a fraction of the cap height
  var GAP = 0.2;           // space between letters, fraction of the cap height
  var HEIGHT_MM = 0.5;     // relief; the braille dots rise 0.85 mm

  function upper(text) { return String(text).toLocaleUpperCase('it'); }
  function supported(ch) { return !!G[ch]; }

  // Width in mm of text at a cap height, from the left edge of the first
  // stroke to the right edge of the last.
  function measure(text, cap) {
    var s = upper(text), w = 0, sw = STROKE * cap;
    for (var i = 0; i < s.length; i++) {
      var g = G[s[i]] || G[' '];
      w += g[0] * cap / 10 + (i < s.length - 1 ? sw + GAP * cap : 0);
    }
    return w + sw;
  }

  // Polylines in page mm. x, y: the anchor on the baseline; align 'left',
  // 'center' or 'right'.
  function layout(text, x, y, cap, align) {
    var s = upper(text), k = cap / 10, sw = STROKE * cap, w = measure(s, cap);
    var left = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
    var pen = left + sw / 2, lines = [];
    for (var i = 0; i < s.length; i++) {
      var g = G[s[i]] || G[' '];
      g[1].forEach(function (pl) {
        lines.push(pl.map(function (p) { return [pen + p[0] * k, y + p[1] * k]; }));
      });
      pen += g[0] * k + sw + GAP * cap;
    }
    return { lines: lines, width: sw, box: [left, y - (s.indexOf('Q') >= 0 ? 0.04 * cap + sw / 2 : sw / 2), left + w, y + (/[ÀÈÉÌÒÙ]/.test(s) ? 1.32 : 1) * cap + sw / 2] };
  }

  // The largest cap height, up to cap, whose letters (accents included) rise
  // no more than room mm above the baseline.
  function fitCap(text, cap, room) {
    var top = (/[ÀÈÉÌÒÙ]/.test(upper(text)) ? 1.32 : 1) + STROKE / 2;
    return Math.min(cap, room / top);
  }

  // ── Mesh: each segment a flat-topped bar, each joint a short octagonal post,
  // so corners and ends are round enough and the strokes are one solid.
  function post(tris, cx, cy, r, z0, z1) {
    var n = 8, pts = [];
    for (var i = 0; i < n; i++) { var a = (i + 0.5) / n * 2 * Math.PI; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
    prism(tris, pts, z0, z1);
  }
  function bar(tris, a, b, w, z0, z1) {
    var dx = b[0] - a[0], dy = b[1] - a[1], l = Math.sqrt(dx * dx + dy * dy);
    if (l < 1e-6) return;
    var nx = -dy / l * w / 2, ny = dx / l * w / 2;
    prism(tris, [[a[0] - nx, a[1] - ny], [b[0] - nx, b[1] - ny], [b[0] + nx, b[1] + ny], [a[0] + nx, a[1] + ny]], z0, z1);
  }
  // A convex polygon (counter-clockwise) extruded from z0 to z1.
  function prism(tris, pts, z0, z1) {
    var n = pts.length, cx = 0, cy = 0;
    pts.forEach(function (p) { cx += p[0] / n; cy += p[1] / n; });
    for (var i = 0; i < n; i++) {
      var p = pts[i], q = pts[(i + 1) % n];
      M.tri(tris, [cx, cy, z1], [p[0], p[1], z1], [q[0], q[1], z1]);
      M.tri(tris, [cx, cy, z0], [q[0], q[1], z0], [p[0], p[1], z0]);
      M.tri(tris, [p[0], p[1], z0], [q[0], q[1], z0], [q[0], q[1], z1]);
      M.tri(tris, [p[0], p[1], z0], [q[0], q[1], z1], [p[0], p[1], z1]);
    }
  }
  function strokesMesh(tris, lines, w, z0, z1) {
    lines.forEach(function (pl) {
      for (var i = 0; i < pl.length; i++) {
        post(tris, pl[i][0], pl[i][1], w / 2, z0, z1);
        if (i) bar(tris, pl[i - 1], pl[i], w, z0, z1);
      }
    });
  }

  window.TACT.lettering = {
    STROKE: STROKE, HEIGHT_MM: HEIGHT_MM, measure: measure, layout: layout, fitCap: fitCap,
    supported: supported, upper: upper, strokesMesh: strokesMesh, prism: prism
  };
})();
