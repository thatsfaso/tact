// Outlines: a drawing becomes smooth closed curves, then a raised solid.
//
// A story picture is printed as 0.4 mm squares. On a card the picture is
// larger and people look at it closely, so its edge is followed instead: the
// drawing is sampled every 0.1 mm, the line between ink and paper is traced
// between the samples, and points that add nothing are dropped. The same curves
// make the print, the swell-paper sheet and the preview.
//
// trace(ink, w, h, opts) → [{ outer: [[x, y], ...], holes: [[[x, y], ...]] }]
//   ink: w × h values 0..255, 255 is full ink, first row at the top.
//   opts: { x, y, step, level, tolerance } in mm; y up, (x, y) bottom left.
//
// Plain script, no build: needs window.TACT.mesh. Runs in Node (tests/outline).
(function () {
  var M = window.TACT.mesh;

  // Marching squares. Walking clockwise around a square of four samples, the
  // curve starts where ink ends and stops where ink begins again; the square
  // next to it sees the same point the other way round, so the pieces join
  // into closed curves that never touch each other.
  function curves(ink, w, h, level) {
    var W = w + 2, H = h + 2, next = new Map(), at = function (x, y) {
      return x < 1 || y < 1 || x > w || y > h ? 0 : ink[(y - 1) * w + x - 1];
    };
    var top = function (x, y) { return 2 * (y * W + x); }, left = function (x, y) { return 2 * (y * W + x) + 1; };
    for (var y = 0; y < H - 1; y++) for (var x = 0; x < W - 1; x++) {
      var v = [at(x, y), at(x + 1, y), at(x + 1, y + 1), at(x, y + 1)], on = v.map(function (k) { return k >= level; });
      if (on[0] === on[1] && on[1] === on[2] && on[2] === on[3]) continue;
      var edge = [top(x, y), left(x + 1, y), top(x, y + 1), left(x, y)], out = [], into = [];
      for (var i = 0; i < 4; i++) { if (on[i] && !on[(i + 1) % 4]) out.push(i); if (!on[i] && on[(i + 1) % 4]) into.push(i); }
      out.forEach(function (o) {
        var to = into[0];
        if (into.length === 2) {          // ink on one diagonal: joined if the middle is ink
          var after = into.slice().sort(function (a, b) { return (a - o + 4) % 4 - (b - o + 4) % 4; });
          to = (v[0] + v[1] + v[2] + v[3]) / 4 >= level ? after[0] : after[1];
        }
        next.set(edge[o], edge[to]);
      });
    }
    var point = function (e) {
      var k = e >> 1, x = k % W, y = (k - x) / W, a = at(x, y), b = e & 1 ? at(x, y + 1) : at(x + 1, y), t = (level - a) / (b - a);
      t = Math.max(0.02, Math.min(0.98, t));        // never exactly on a sample, where two curves could meet
      return e & 1 ? [x, y + t] : [x + t, y];
    };
    var all = [];
    next.forEach(function (_, start) {
      if (!next.has(start)) return;
      var line = [], e = start;
      while (next.has(e)) { line.push(point(e)); var n = next.get(e); next.delete(e); e = n; }
      if (line.length > 2) all.push(line);
    });
    return all;
  }

  // Douglas-Peucker on a closed curve, cut at two far points.
  function simplify(pts, tol) {
    if (pts.length < 8) return pts;
    var far = 0, best = -1;
    pts.forEach(function (p, i) { var d = Math.pow(p[0] - pts[0][0], 2) + Math.pow(p[1] - pts[0][1], 2); if (d > best) { best = d; far = i; } });
    var keep = new Uint8Array(pts.length + 1), ring = pts.concat([pts[0]]), stack = [[0, far], [far, pts.length]];
    keep[0] = keep[far] = 1;
    while (stack.length) {
      var s = stack.pop(), a = ring[s[0]], b = ring[s[1]], dx = b[0] - a[0], dy = b[1] - a[1], len = Math.sqrt(dx * dx + dy * dy) || 1, max = 0, m = -1;
      for (var i = s[0] + 1; i < s[1]; i++) {
        var d = Math.abs((ring[i][0] - a[0]) * dy - (ring[i][1] - a[1]) * dx) / len;
        if (d > max) { max = d; m = i; }
      }
      if (max > tol) { keep[m] = 1; stack.push([s[0], m], [m, s[1]]); }
    }
    return pts.filter(function (_, i) { return keep[i]; });
  }
  function inside(p, poly) {
    var c = false;
    for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      var a = poly[i], b = poly[j];
      if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
  }

  var SPECK = 0.3, PINHOLE = 0.5;    // mm²: too small for a 0.4 mm nozzle, or for a finger
  function trace(ink, w, h, opts) {
    var step = opts.step, outers = [], holes = [];
    curves(ink, w, h, opts.level || 96).forEach(function (line) {
      var c = simplify(line.map(function (p) { return [opts.x + (p[0] - 0.5) * step, opts.y + (h - p[1] + 0.5) * step]; }), opts.tolerance || 0.03);
      if (c.length < 3) return;
      // in y-up millimetres the walk above turns clockwise around ink
      var a = M.area2(c.reverse());
      if (a > 0) { if (a >= SPECK) outers.push({ outer: c, holes: [], area: a }); }
      else if (-a >= PINHOLE) holes.push(c);
    });
    outers.sort(function (a, b) { return a.area - b.area; });
    holes.forEach(function (hole) {
      var home = outers.filter(function (o) { return o.area > -M.area2(hole) && inside(hole[0], o.outer); })[0];
      if (home) home.holes.push(hole);
    });
    return outers.map(function (o) { return { outer: o.outer, holes: o.holes }; });
  }

  // A shape raised from z0 to z1: a closed solid with its faces turned out.
  function prism(tris, shape, z0, z1) {
    var T = M.tri.bind(null, tris);
    M.triangulate(shape.outer, shape.holes).forEach(function (t) {
      T([t[0][0], t[0][1], z1], [t[1][0], t[1][1], z1], [t[2][0], t[2][1], z1]);
      T([t[0][0], t[0][1], z0], [t[2][0], t[2][1], z0], [t[1][0], t[1][1], z0]);
    });
    [shape.outer].concat(shape.holes).forEach(function (ring, k) {
      var ccw = M.area2(ring) > 0, r = ccw === (k === 0) ? ring : ring.slice().reverse();
      for (var i = 0; i < r.length; i++) {
        var p = r[i], q = r[(i + 1) % r.length];
        T([p[0], p[1], z0], [q[0], q[1], z0], [q[0], q[1], z1]);
        T([p[0], p[1], z0], [q[0], q[1], z1], [p[0], p[1], z1]);
      }
    });
  }
  function box(shapes) {
    var b = [Infinity, Infinity, -Infinity, -Infinity];
    shapes.forEach(function (s) { s.outer.forEach(function (p) { b[0] = Math.min(b[0], p[0]); b[1] = Math.min(b[1], p[1]); b[2] = Math.max(b[2], p[0]); b[3] = Math.max(b[3], p[1]); }); });
    return b;
  }

  window.TACT.outline = { trace: trace, prism: prism, box: box, STEP: 0.1 };
})();
