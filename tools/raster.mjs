// Draws the SVGs Tact uses, the pictures of the library and the previews of
// core/tactdoc.js, without a browser and without anything to install.
//
// It knows what those files contain and nothing more: path (M L H V Q C A Z),
// rect, circle, ellipse, groups, rotate/translate/scale, plain fills and
// strokes with round caps and joins. Anything else is an error, not a guess.
//
//   draw(svg, w, h, { box, background }) → { w, h, rgba: Float32Array } colours 0..1
//   bounds(svg)                          → [x0, y0, x1, y1] of what is painted
//   ink(svg, w, h)                       → 0..255 per sample, as core/print.js
//                                          gives it to core/outline.js: cropped
//                                          to the drawing, fitted and centred
//   png(image)                           → Buffer
import { deflateSync, crc32 } from 'node:zlib';

const I = [1, 0, 0, 1, 0, 0];
const mul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3], a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
const at = (m, p) => [m[0] * p[0] + m[2] * p[1] + m[4], m[1] * p[0] + m[3] * p[1] + m[5]];

function transform(s) {
  let m = I;
  for (const [, name, args] of (s || '').matchAll(/(\w+)\s*\(([^)]*)\)/g)) {
    const n = args.trim().split(/[\s,]+/).map(Number);
    if (name === 'translate') m = mul(m, [1, 0, 0, 1, n[0], n[1] || 0]);
    else if (name === 'scale') m = mul(m, [n[0], 0, 0, n[1] ?? n[0], 0, 0]);
    else if (name === 'rotate') {
      const a = n[0] * Math.PI / 180, c = Math.cos(a), k = Math.sin(a), x = n[1] || 0, y = n[2] || 0;
      m = mul(m, [c, k, -k, c, x - c * x + k * y, y - k * x - c * y]);
    } else throw new Error('raster: transform ' + name);
  }
  return m;
}
function color(v) {
  if (!v || v === 'none') return null;
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(v);
  if (!m) throw new Error('raster: colour ' + v);
  const h = m[1].length === 3 ? m[1].replace(/./g, '$&$&') : m[1];
  return [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
}

const STEPS = 24;
function ring(cx, cy, rx, ry, n = 72) { return Array.from({ length: n }, (_, i) => [cx + rx * Math.cos(2 * Math.PI * i / n), cy + ry * Math.sin(2 * Math.PI * i / n)]); }
function roundRect(x, y, w, h, rx, ry) {
  rx = Math.min(rx, w / 2); ry = Math.min(ry, h / 2);
  if (!rx || !ry) return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  const out = [];
  [[x + w - rx, y + ry, -90], [x + w - rx, y + h - ry, 0], [x + rx, y + h - ry, 90], [x + rx, y + ry, 180]].forEach(([cx, cy, a0]) => {
    for (let i = 0; i <= 12; i++) { const a = (a0 + 90 * i / 12) * Math.PI / 180; out.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); }
  });
  return out;
}
// Endpoint arc → points, as in the SVG specification (F.6.5).
function arc(p, rx, ry, rot, large, sweep, q) {
  rx = Math.abs(rx); ry = Math.abs(ry);
  if (!rx || !ry || (p[0] === q[0] && p[1] === q[1])) return [q];
  const f = rot * Math.PI / 180, c = Math.cos(f), s = Math.sin(f), dx = (p[0] - q[0]) / 2, dy = (p[1] - q[1]) / 2;
  const x1 = c * dx + s * dy, y1 = -s * dx + c * dy, l = (x1 / rx) ** 2 + (y1 / ry) ** 2;
  if (l > 1) { rx *= Math.sqrt(l); ry *= Math.sqrt(l); }
  const den = (rx * y1) ** 2 + (ry * x1) ** 2, k = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, ((rx * ry) ** 2 - den) / den));
  const ux = k * rx * y1 / ry, uy = -k * ry * x1 / rx, cx = c * ux - s * uy + (p[0] + q[0]) / 2, cy = s * ux + c * uy + (p[1] + q[1]) / 2;
  const a0 = Math.atan2((y1 - uy) / ry, (x1 - ux) / rx);
  let da = Math.atan2((-y1 - uy) / ry, (-x1 - ux) / rx) - a0;
  if (sweep && da < 0) da += 2 * Math.PI; if (!sweep && da > 0) da -= 2 * Math.PI;
  const n = Math.max(2, Math.ceil(Math.abs(da) / (Math.PI / 36))), out = [];
  for (let i = 1; i <= n; i++) { const a = a0 + da * i / n, X = rx * Math.cos(a), Y = ry * Math.sin(a); out.push(i === n ? q : [c * X - s * Y + cx, s * X + c * Y + cy]); }
  return out;
}
function path(d) {
  const subs = []; let cur = null, p = [0, 0], start = [0, 0];
  for (const [, op, args] of d.matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)) {
    const n = (args.match(/-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) || []).map(Number);
    if (op === 'Z' || op === 'z') { if (cur) cur.closed = true; p = start; cur = null; continue; }
    const size = { M: 2, L: 2, H: 1, V: 1, Q: 4, C: 6, A: 7 }[op];
    if (!size || n.length % size || !n.length) throw new Error('raster: path ' + op + args);
    for (let i = 0; i < n.length; i += size) {
      const a = n.slice(i, i + size);
      if (op === 'M' && !i) { p = start = a; cur = { pts: [p], closed: false }; subs.push(cur); continue; }
      if (!cur) { cur = { pts: [p], closed: false }; subs.push(cur); start = p; }
      const q = op === 'H' ? [a[0], p[1]] : op === 'V' ? [p[0], a[0]] : a.slice(-2);
      if (op === 'Q' || op === 'C') for (let k = 1; k <= STEPS; k++) {
        const t = k / STEPS, u = 1 - t;
        cur.pts.push([0, 1].map(j => op === 'Q' ? u * u * p[j] + 2 * u * t * a[j] + t * t * q[j] : u ** 3 * p[j] + 3 * u * u * t * a[j] + 3 * u * t * t * a[2 + j] + t ** 3 * q[j]));
      } else if (op === 'A') cur.pts.push(...arc(p, a[0], a[1], a[2], !!a[3], !!a[4], q));
      else cur.pts.push(q);
      p = q;
    }
  }
  return subs;
}
// A stroke with round caps and joins is the union of a box per segment and a
// disc per point, all turning the same way, so a non-zero fill joins them.
function strokeRings(sub, w) {
  const r = w / 2, pts = sub.closed ? [...sub.pts, sub.pts[0]] : sub.pts, out = pts.map(p => ring(p[0], p[1], r, r, 40));
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (!l) continue;
    const nx = -(b[1] - a[1]) / l * r, ny = (b[0] - a[0]) / l * r;
    out.push([[a[0] - nx, a[1] - ny], [b[0] - nx, b[1] - ny], [b[0] + nx, b[1] + ny], [a[0] + nx, a[1] + ny]]);
  }
  return out;
}

// → { view: [x, y, w, h], paint: [{ rings, rgb, alpha, evenodd }] } in user units
function parse(svg) {
  const view = (/<svg[^>]*\sviewBox="([^"]+)"/.exec(svg) || [])[1];
  if (!view) throw new Error('raster: no viewBox');
  const stack = [{ m: I, style: { fill: '#000000' } }], paint = [];
  const body = svg.replace(/<!--[\s\S]*?-->/g, '').replace(/<(title|desc)>[\s\S]*?<\/\1>/g, '');
  for (const [, end, tag, attrs, self] of body.matchAll(/<(\/?)([a-zA-Z]+)((?:\s+[\w:-]+="[^"]*")*)\s*(\/?)>/g)) {
    if (end) { if (tag === 'g') stack.pop(); continue; }
    if (tag === 'svg') continue;
    const a = {}; for (const [, k, v] of attrs.matchAll(/([\w:-]+)="([^"]*)"/g)) a[k] = v;
    const up = stack[stack.length - 1], m = mul(up.m, transform(a.transform)), st = { ...up.style };
    for (const k of ['fill', 'stroke', 'stroke-width', 'fill-opacity', 'stroke-opacity', 'fill-rule', 'stroke-linecap', 'stroke-linejoin']) if (a[k] !== undefined) st[k] = a[k];
    if (tag === 'g') { if (!self) stack.push({ m, style: st }); continue; }
    const n = k => Number(a[k] || 0);
    let subs;
    if (tag === 'path') subs = path(a.d || '');
    else if (tag === 'circle') subs = [{ pts: ring(n('cx'), n('cy'), n('r'), n('r')), closed: true }];
    else if (tag === 'ellipse') subs = [{ pts: ring(n('cx'), n('cy'), n('rx'), n('ry')), closed: true }];
    else if (tag === 'rect') subs = [{ pts: roundRect(n('x'), n('y'), n('width'), n('height'), Number(a.rx ?? a.ry ?? 0), Number(a.ry ?? a.rx ?? 0)), closed: true }];
    else throw new Error('raster: <' + tag + '>');
    const fill = color(st.fill), line = color(st.stroke), w = Number(st['stroke-width'] ?? 1);
    const put = (rings, rgb, alpha, evenodd) => paint.push({ rings: rings.map(r => r.map(p => at(m, p))), rgb, alpha: Number(alpha ?? 1), evenodd });
    if (fill) put(subs.map(s => s.pts), fill, st['fill-opacity'], st['fill-rule'] === 'evenodd');
    if (line && w) put(subs.flatMap(s => strokeRings(s, w)), line, st['stroke-opacity'], false);
  }
  return { view: view.split(/[\s,]+/).map(Number), paint };
}

// How much of each pixel the rings cover: 4 scan lines a pixel, exact across.
function cover(rings, evenodd, w, h, put) {
  const SUB = 4, rows = new Map();
  for (const r of rings) for (let i = 0; i < r.length; i++) {
    let a = r[i], b = r[(i + 1) % r.length], dir = 1;
    if (a[1] === b[1]) continue;
    if (a[1] > b[1]) { [a, b] = [b, a]; dir = -1; }
    const from = Math.max(0, Math.ceil(a[1] * SUB - 0.5)), to = Math.min(h * SUB - 1, Math.ceil(b[1] * SUB - 0.5) - 1), k = (b[0] - a[0]) / (b[1] - a[1]);
    for (let s = from; s <= to; s++) { if (!rows.has(s)) rows.set(s, []); rows.get(s).push([a[0] + ((s + 0.5) / SUB - a[1]) * k, dir]); }
  }
  const lines = new Map();
  for (const [s, hits] of rows) {
    hits.sort((p, q) => p[0] - q[0]);
    const y = Math.floor(s / SUB); if (!lines.has(y)) lines.set(y, new Float32Array(w));
    const row = lines.get(y); let wind = 0;
    for (let i = 0; i < hits.length - 1; i++) {
      wind += evenodd ? 1 : hits[i][1];
      if (evenodd ? !(wind & 1) : !wind) continue;
      const x0 = Math.max(0, hits[i][0]), x1 = Math.min(w, hits[i + 1][0]);
      for (let x = Math.floor(x0); x < x1; x++) row[x] += (Math.min(x + 1, x1) - Math.max(x, x0)) / SUB;
    }
  }
  for (const [y, row] of lines) for (let x = 0; x < w; x++) if (row[x] > 0) put(y * w + x, Math.min(1, row[x]));
}

export function bounds(svg) {
  const { view: [vx, vy, vw, vh], paint } = parse(svg), b = [Infinity, Infinity, -Infinity, -Infinity];
  for (const p of paint) for (const r of p.rings) for (const [x, y] of r) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); }
  return b[2] < b[0] ? [vx, vy, vx + vw, vy + vh] : [Math.max(vx, b[0]), Math.max(vy, b[1]), Math.min(vx + vw, b[2]), Math.min(vy + vh, b[3])];
}
export function draw(svg, w, h, { box, background = [1, 1, 1] } = {}) {
  const { view, paint } = parse(svg), [x0, y0, x1, y1] = box || [view[0], view[1], view[0] + view[2], view[1] + view[3]];
  const s = Math.min(w / (x1 - x0), h / (y1 - y0)), dx = (w - (x1 - x0) * s) / 2, dy = (h - (y1 - y0) * s) / 2;
  const rgba = new Float32Array(w * h * 4);
  for (let i = 0; i < w * h; i++) { rgba[i * 4] = background[0]; rgba[i * 4 + 1] = background[1]; rgba[i * 4 + 2] = background[2]; rgba[i * 4 + 3] = 1; }
  for (const p of paint) cover(p.rings.map(r => r.map(([x, y]) => [(x - x0) * s + dx, (y - y0) * s + dy])), p.evenodd, w, h, (i, c) => {
    const a = c * p.alpha; for (let k = 0; k < 3; k++) rgba[i * 4 + k] += (p.rgb[k] - rgba[i * 4 + k]) * a;
  });
  return { w, h, rgba };
}
export function ink(svg, w, h) {
  const { rgba } = draw(svg, w, h, { box: bounds(svg) }), out = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) out[i] = Math.round(255 * (1 - rgba[i * 4] * 0.299 - rgba[i * 4 + 1] * 0.587 - rgba[i * 4 + 2] * 0.114));
  return out;
}
export function png({ w, h, rgba }) {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let k = 0; k < 3; k++) raw[y * (w * 3 + 1) + 1 + x * 3 + k] = Math.round(255 * Math.max(0, Math.min(1, rgba[(y * w + x) * 4 + k])));
  const chunk = (type, data) => { const b = Buffer.alloc(12 + data.length); b.writeUInt32BE(data.length, 0); b.write(type, 4, 'latin1'); data.copy(b, 8); b.writeUInt32BE(crc32(b.subarray(4, 8 + data.length)), 8 + data.length); return b; };
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
