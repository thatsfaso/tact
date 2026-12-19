// Checks on a binary STL, shared by the module tests.
//
// checkSTL(buffer, { bed: [w, h], maxZ }) → { triangles, volume, problems: [] }
//   - the size matches the triangle count, every number is finite;
//   - everything lies on the bed and between z = 0 and maxZ;
//   - the mesh is closed: every edge is used once in each direction (each
//     part, plate, dot, stroke, is a closed solid with its faces turned out);
//   - the volume is positive (faces turned out, not in).

// Vertices and edges are numbered, not written out as text: the same comparison
// (to a tenth of a micrometre), many times faster.
const SPAN = 2 ** 24, HALF = 2 ** 23;        // coordinates up to 838 mm either way
const number = (map, k) => { let id = map.get(k); if (id === undefined) map.set(k, id = map.size); return id; };

export function checkSTL(buf, { bed, maxZ }) {
  if ((bed && !bed.every(Number.isFinite)) || (maxZ !== undefined && !Number.isFinite(maxZ))) throw new Error('checkSTL: the limits are not numbers');
  const problems = [], dv = new DataView(buf), n = dv.getUint32(80, true);
  if (buf.byteLength !== 84 + n * 50) return { triangles: n, volume: 0, problems: [`size ${buf.byteLength} for ${n} triangles`] };
  const edges = new Map(), columns = new Map(), points = new Map(), f = (v) => Math.round(v * 1e4) + HALF;
  const key = (x, y, z) => number(points, number(columns, f(x) * SPAN + f(y)) * SPAN + f(z));
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity, top = -Infinity, low = Infinity, volume = 0;
  for (let t = 0; t < n; t++) {
    const P = [];
    for (let v = 0; v < 3; v++) {
      const o = 84 + t * 50 + 12 + v * 12, x = dv.getFloat32(o, true), y = dv.getFloat32(o + 4, true), z = dv.getFloat32(o + 8, true);
      if (!Number.isFinite(x + y + z)) return { triangles: n, volume: 0, problems: ['a vertex is not a number'] };
      if (Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) > 800) return { triangles: n, volume: 0, problems: ['a vertex is more than 800 mm away'] };
      minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      top = Math.max(top, z); low = Math.min(low, z);
      P.push([x, y, z]);
    }
    volume += (P[0][0] * (P[1][1] * P[2][2] - P[1][2] * P[2][1]) - P[0][1] * (P[1][0] * P[2][2] - P[1][2] * P[2][0]) + P[0][2] * (P[1][0] * P[2][1] - P[1][1] * P[2][0])) / 6;
    const K = P.map(p => key(...p));
    for (let i = 0; i < 3; i++) {
      const e = K[i] * SPAN + K[(i + 1) % 3];
      edges.set(e, (edges.get(e) || 0) + 1);
    }
  }
  if (bed && (minX < -1e-3 || minY < -1e-3 || maxX > bed[0] + 1e-3 || maxY > bed[1] + 1e-3))
    problems.push(`runs off the ${bed.join(' x ')} bed (${minX.toFixed(1)}..${maxX.toFixed(1)}, ${minY.toFixed(1)}..${maxY.toFixed(1)})`);
  if (low < -1e-4 || (maxZ != null && top > maxZ + 1e-3)) problems.push(`height ${low.toFixed(2)}..${top.toFixed(2)} mm`);
  let open = 0;
  for (const [e, k] of edges) {
    const b = e % SPAN, a = (e - b) / SPAN;
    if ((edges.get(b * SPAN + a) || 0) !== k) open++;
  }
  if (open) problems.push(`${open} edges without their twin: the mesh is not closed`);
  if (!(volume > 0)) problems.push(`volume ${volume.toFixed(1)} mm³: faces turned inwards`);
  return { triangles: n, volume, problems };
}
