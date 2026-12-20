// Tactile art: a picture a person makes by speaking, and changes by speaking.
//
// The board is the one in assets/mockups/art.svg: 150 x 150 mm, 2 mm thick, up
// to six things from the picture library, title and name in braille at the
// bottom left. The person says what they want, feels it, asks for changes, and
// decides when it is finished.
//
// Three promises:
//   - things stay 4 mm apart, so a finger feels where one ends;
//   - only what was asked for changes, the rest does not move by a hair;
//   - a request that does not fit is not bent in silence: nothing changes, and
//     the answer says what would fit instead (offer), for the person to accept.
// What Tact says about the board is measured on the board, never written by a
// model, so it can be trusted by someone who cannot see it.
//
//   await load([picture, ...])              outlines of the pictures, once
//   create({ things, title, author, language }) → { scene, said, left_out }
//   change(scene, steps) → { scene, said } or { scene (as it was), said, offer }
//   describe(scene), doc(scene, grade), read(text, scene, lang): the spare rules
//
// Plain script, no build: needs window.TACT (braille, outline, doc, memory for
// the words, request) and the picture library. Runs in Node (tests/art).
(function () {
  var T = window.TACT;
  var W = 150, MAX = 6, GAP = 4, SMALLEST = 20, LARGEST = 112, THICK = 2, RADIUS = 4, CUT = 10;
  var ZONE = [8, 26, 142, 142];              // where pictures go: above the braille line
  var TEXT = { x: 8, y: 14, cells: 22 };
  var PLACES = { 'top left': [30, 122], 'top': [75, 122], 'top right': [120, 122], 'left': [30, 84], 'center': [75, 84], 'right': [120, 84],
    'bottom left': [30, 46], 'bottom': [75, 46], 'bottom right': [120, 46] };
  var SIZES = { small: 28, medium: 46, large: 64, huge: 92 };
  var BY = { much_smaller: 0.55, smaller: 0.72, bit_smaller: 0.85, bit_bigger: 1.18, bigger: 1.4, much_bigger: 1.75 };
  var STEP = { left: [-1, 0], right: [1, 0], up: [0, 1], down: [0, -1] };

  // ── Words ──────────────────────────────────────────────────────────────────
  var EXTRA = { cat_standing: ['gatto', 'cat'], dog_sitting: ['cane', 'dog'], bird_perched: ['uccello', 'bird'], boat_small: ['barca', 'boat'],
    person_standing: ['persona', 'person'], person_child: ['bambino', 'child'], person_waving: ['persona', 'person'], snowflake: ['fiocco di neve', 'snowflake'] };
  // Things that make sense in a row from side to side.
  var ROWS = { wave: ['onde', 'waves', 'f'], tree_simple: ['alberi', 'trees', 'm'], flower_simple: ['fiori', 'flowers', 'm'], mountain: ['montagne', 'mountains', 'f'],
    cloud: ['nuvole', 'clouds', 'f'], star: ['stelle', 'stars', 'f'], house_simple: ['case', 'houses', 'f'], snowflake: ['fiocchi di neve', 'snowflakes', 'm'], heart: ['cuori', 'hearts', 'm'] };
  var FEMALE = /^(?:volpe|chiave|ape|auto|forbici|maracas|ciliegie)$/, MALE = /^(?:fantasma|ananas)$/, MANY = /^(?:forbici|maracas|ciliegie|scissors|cherries|grapes)$/;

  function word(t, it) {
    if (t.row) return ROWS[t.picture][it ? 0 : 1];
    return (EXTRA[t.picture] || T.memory.WORDS[t.picture] || [t.picture, t.picture])[it ? 0 : 1];
  }
  function gender(t) {                         // { f, many }
    var w = word(t, true).split(' ')[0];
    if (t.row) return { f: ROWS[t.picture][2] === 'f', many: true };
    return { f: FEMALE.test(w) || (/a$/.test(w) && !MALE.test(w)), many: MANY.test(w) };
  }
  // "la luna", "lo zaino", "l'albero", "le onde"; kind 'a': "una luna", "un altro albero"
  function named(t, it, kind) {
    var w = word(t, it), many = t.row || MANY.test(w);
    if (!it) return (kind === 'other' ? (many ? 'more ' : 'another ') : kind === 'a' ? (many ? '' : /^[aeiou]/.test(w) && !/^uni/.test(w) ? 'an ' : 'a ') : 'the ') + w;
    var g = gender(t), vowel = /^[aeiouàèéìòù]/.test(w), hard = /^(?:s[^aeiou]|z|gn|ps|x|y)/.test(w);
    if (kind === 'other') return (g.many ? (g.f ? 'altre ' : 'altri ') : g.f ? "un'altra " : 'un altro ') + w;
    if (kind === 'a') return (g.many ? (g.f ? 'delle ' : vowel || hard ? 'degli ' : 'dei ') : g.f ? (vowel ? "un'" : 'una ') : hard ? 'uno ' : 'un ') + w;
    if (g.many) return (g.f ? 'le ' : vowel || hard ? 'gli ' : 'i ') + w;
    return (vowel ? "l'" : g.f ? 'la ' : hard ? 'lo ' : 'il ') + w;
  }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function end(t, it, stem) { var g = gender(t); return it ? stem + (g.many ? (g.f ? 'e' : 'i') : g.f ? 'a' : 'o') : ''; }
  var WHERE = {
    'top left': ['in alto a sinistra', 'top left'], 'top': ['in alto al centro', 'top centre'], 'top right': ['in alto a destra', 'top right'],
    'left': ['a sinistra, a metà altezza', 'on the left, halfway up'], 'center': ['al centro', 'in the centre'], 'right': ['a destra, a metà altezza', 'on the right, halfway up'],
    'bottom left': ['in basso a sinistra', 'bottom left'], 'bottom': ['in basso al centro', 'bottom centre'], 'bottom right': ['in basso a destra', 'bottom right'] };
  var HEIGHT = { top: ['in alto', 'at the top'], center: ['a metà altezza', 'halfway up'], bottom: ['in basso', 'at the bottom'] };
  var NUM = [['', 'Una cosa', 'Due cose', 'Tre cose', 'Quattro cose', 'Cinque cose', 'Sei cose'], ['', 'One thing', 'Two things', 'Three things', 'Four things', 'Five things', 'Six things']];

  // ── Outlines ───────────────────────────────────────────────────────────────
  // Every picture once, centred on 0,0 with its longest side 1.
  var OUT = {};
  function load(pictures) {
    var need = pictures.filter(function (p, i) { return SHAPE_PATHS[p] && !OUT[p] && pictures.indexOf(p) === i; });
    if (!need.length) return Promise.resolve();
    var d = { pages: need.map(function (p) { return { elements: [{ type: 'shape', src: 'shapes/' + SHAPE_PATHS[p] + '.svg', x_mm: 0, y_mm: 0, w_mm: 60, h_mm: 60 }] }; }) };
    return T.doc.resolveReliefs(d).then(function (reliefs) {
      need.forEach(function (p, i) {
        var s = reliefs[i + ':0'];
        if (!s || !s.length) return;
        var b = T.outline.box(s), k = Math.max(b[2] - b[0], b[3] - b[1]), cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2;
        var move = function (r) { return r.map(function (q) { return [(q[0] - cx) / k, (q[1] - cy) / k]; }); };
        OUT[p] = { w: (b[2] - b[0]) / k, h: (b[3] - b[1]) / k, shapes: s.map(function (o) { return { outer: move(o.outer), holes: o.holes.map(move) }; }) };
      });
    });
  }
  function inRing(p, r) {
    var c = false;
    for (var i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c;
    return c;
  }
  // Points of the ink at a size in mm: the edge every mm, the inside every 3 mm.
  var INK = {};
  function inkOf(picture, size) {
    var key = picture + '@' + Math.round(size * 10);
    if (INK[key]) return INK[key];
    var o = OUT[picture], pts = [];
    o.shapes.forEach(function (s) {
      [s.outer].concat(s.holes).forEach(function (r) {
        for (var i = 0; i < r.length; i++) {
          var a = r[i], b = r[(i + 1) % r.length], n = Math.max(1, Math.ceil(Math.sqrt(Math.pow(b[0] - a[0], 2) + Math.pow(b[1] - a[1], 2)) * size));
          for (var k = 0; k < n; k++) pts.push([(a[0] + (b[0] - a[0]) * k / n) * size, (a[1] + (b[1] - a[1]) * k / n) * size]);
        }
      });
      for (var x = -0.5; x <= 0.5; x += 3 / size) for (var y = -0.5; y <= 0.5; y += 3 / size)
        if (inRing([x, y], s.outer) && !s.holes.some(function (h) { return inRing([x, y], h); })) pts.push([x * size, y * size]);
    });
    return (INK[key] = pts);
  }
  // A row: how many copies fit from side to side, and how far apart.
  function copies(t) {
    if (!t.row) return [t.x];
    var w = OUT[t.picture].w * t.size, room = ZONE[2] - ZONE[0], n = Math.max(1, Math.floor((room + GAP + 0.5) / (w + GAP + 0.5)));
    var step = n > 1 ? (room - w) / (n - 1) : 0, at = [];
    for (var i = 0; i < n; i++) at.push(n > 1 ? ZONE[0] + w / 2 + i * step : W / 2);
    return at;
  }
  function half(t) { var o = OUT[t.picture]; return [t.row ? (ZONE[2] - ZONE[0]) / 2 : o.w * t.size / 2, o.h * t.size / 2]; }
  // Cells of 1 mm where nothing else may go.
  function blocked(things) {
    var m = new Uint8Array(W * W), R = GAP + 0.9, disc = [];
    for (var dx = -5; dx <= 5; dx++) for (var dy = -5; dy <= 5; dy++) if (dx * dx + dy * dy <= R * R) disc.push([dx, dy]);
    things.forEach(function (t) {
      copies(t).forEach(function (cx) {
        inkOf(t.picture, t.size).forEach(function (p) {
          var x = Math.round(cx + p[0]), y = Math.round(t.y + p[1]);
          disc.forEach(function (d) { var i = x + d[0], j = y + d[1]; if (i >= 0 && j >= 0 && i < W && j < W) m[j * W + i] = 1; });
        });
      });
    });
    return m;
  }
  // A small thing in the hollow of a larger one (a star in the moon) is 4 mm
  // away and still feels like a part of it: boxes may only overlap a little.
  function nested(t, others) {
    var h = half(t);
    return !t.row && others.some(function (o) {
      if (o.row) return false;
      var k = half(o), x = Math.min(t.x + h[0], o.x + k[0]) - Math.max(t.x - h[0], o.x - k[0]), y = Math.min(t.y + h[1], o.y + k[1]) - Math.max(t.y - h[1], o.y - k[1]);
      return x > 0 && y > 0 && x * y > 0.12 * Math.min(4 * h[0] * h[1], 4 * k[0] * k[1]);
    });
  }
  function free(t, mask) {
    var h = half(t), x = t.row ? W / 2 : t.x;
    if (x - h[0] < ZONE[0] - 0.01 || x + h[0] > ZONE[2] + 0.01 || t.y - h[1] < ZONE[1] - 0.01 || t.y + h[1] > ZONE[3] + 0.01) return false;
    var pts = inkOf(t.picture, t.size);
    return copies(t).every(function (cx) {
      return pts.every(function (p) {
        var px = cx + p[0], py = t.y + p[1];
        return px + py <= 2 * W - CUT - 4.5 && !mask[Math.round(py) * W + Math.round(px)];
      });
    });
  }
  // The free spot nearest to (x, y), at most `far` mm from it. level: rather
  // slide along the ground than leave it.
  function settle(t, others, x, y, far, level) {
    var h = half(t);
    if (h[0] > (ZONE[2] - ZONE[0]) / 2 + 0.01 || h[1] > (ZONE[3] - ZONE[1]) / 2 + 0.01) return null;
    x = t.row ? W / 2 : Math.max(ZONE[0] + h[0], Math.min(ZONE[2] - h[0], x)); y = Math.max(ZONE[1] + h[1], Math.min(ZONE[3] - h[1], y));
    var mask = blocked(others), spots = [[0, 0, 0]];
    for (var i = -66; i <= 66; i += 2) { if (t.row && i) continue; for (var j = -58; j <= 58; j += 2) { var d = Math.sqrt(i * i + j * j); if (d && d <= far) spots.push([i, j, level ? Math.sqrt(i * i + 16 * j * j) : d]); } }
    spots.sort(function (a, b) { return a[2] - b[2]; });
    for (var k = 0; k < spots.length; k++) {
      var c = Object.assign({}, t, { x: x + spots[k][0], y: y + spots[k][1] });
      if (!nested(c, others) && free(c, mask)) return c;
    }
    return null;
  }
  // The largest size up to t.size that fits there.
  function shrink(t, others, x, y, far, least, level) {
    for (var s = t.size; s >= (least || SMALLEST); s -= 2) { var c = settle(Object.assign({}, t, { size: s }), others, x, y, far, level); if (c) return c; }
    return null;
  }

  // A board kept from before: its things are checked, not trusted.
  function restore(scene) {
    var list = (scene.things || []).filter(function (t) { return SHAPE_PATHS[t.picture] && t.size >= SMALLEST - 1 && t.size <= LARGEST + 1 && isFinite(t.x) && isFinite(t.y); }).slice(0, MAX);
    return load(list.map(function (t) { return t.picture; })).then(function () {
      list = list.filter(function (t) { return OUT[t.picture]; });
      if (!list.length) throw new Error('nothing to restore');
      return { language: scene.language === 'it' ? 'it' : 'en', title: String(scene.title || ''), author: String(scene.author || ''),
        things: list.map(function (t) { last = Math.max(last, t.id || 0); return { id: t.id, picture: t.picture, row: !!t.row && !!ROWS[t.picture], size: t.size, x: t.x, y: t.y }; }) };
    });
  }

  // ── Where things are, in words ─────────────────────────────────────────────
  function placeOf(t) {
    var r = t.y > 102 ? 'top' : t.y < 66 ? 'bottom' : '', c = t.row ? '' : t.x < 57 ? 'left' : t.x > 93 ? 'right' : '';
    return (r && c ? r + ' ' + c : r || c) || 'center';
  }
  function whereSays(t, it) {
    var li = it ? 0 : 1, p = placeOf(t);
    return t.row ? HEIGHT[p][li] + (it ? ', da un lato all\'altro' : ', from side to side') : WHERE[p][li];
  }
  function sizeSays(t, it) {
    if (t.row) return '';
    return t.size < 32 ? (it ? end(t, it, 'piccol') : 'small') : t.size >= 60 ? (it ? (gender(t).many ? 'grandi' : 'grande') : 'large') : '';
  }
  function twin(scene, t) { return scene.things.filter(function (o) { return word(o, true) === word(t, true); }).length > 1; }
  function call(scene, t, it) { return named(t, it, twin(scene, t) ? 'a' : ''); }
  function describe(scene) {
    var it = scene.language === 'it', seen = {}, n = scene.things.length;
    if (!n) return it ? 'La tavola è vuota.' : 'The board is empty.';
    var order = { top: 0, '': 1, bottom: 2 }, list = scene.things.slice().sort(function (a, b) {
      var ra = placeOf(a).split(' ')[0], rb = placeOf(b).split(' ')[0]; ra = ra in order ? ra : ''; rb = rb in order ? rb : '';
      return order[ra] - order[rb] || a.x - b.x;
    });
    return (it ? NUM[0] : NUM[1])[n] + '. ' + list.map(function (t) {
      var w = word(t, true), kind = !twin(scene, t) ? '' : seen[w] ? 'other' : 'a', s = sizeSays(t, it);
      seen[w] = true;
      var where = whereSays(t, it);
      return cap(t.row ? where.replace(/,.*$/, '') + ' ' + named(t, it, kind) + where.replace(/^[^,]*/, '') : where.replace(/,.*$/, '') + (/,/.test(where) ? where.slice(where.indexOf(',')) + ',' : '') + ' ' + named(t, it, kind)) + (s ? ', ' + s : '') + '.';
    }).join(' ');
  }

  // ── Making and changing ────────────────────────────────────────────────────
  var last = 0;
  function thing(a) {
    var row = !!a.row && !!ROWS[a.picture];
    var s = typeof a.size === 'number' ? a.size : SIZES[a.size] || SIZES.medium;
    return { id: ++last, picture: a.picture, row: row, size: Math.max(SMALLEST, Math.min(LARGEST, row ? Math.min(s, 41) : s)), x: 75, y: 84 };
  }
  var SKY = /^(?:moon|sun|star|cloud|bird_flying|airplane|rainbow|kite|snowflake|balloon|rocket|butterfly|bee)$/;
  // ground: in a first picture, what is not in the sky stands on one line, the
  // sea or the ground, as a person expects ("una casa e due alberi").
  function target(a, t, things, ground) {
    var on = a.on && things.filter(function (o) { return o.picture === a.on; })[0], at = PLACES[a.place] || null;
    if (on) return [at ? at[0] : on.row ? W / 2 : on.x, on.y + half(on)[1] + GAP + 1 + half(t)[1]];
    if (!at && !t.row && ground && SKY.test(t.picture)) at = PLACES[things.some(function (o) { return SKY.test(o.picture) && !o.row; }) ? 'top left' : 'top right'];
    at = at || (t.row ? PLACES.bottom : PLACES.center);
    if (ground && !t.row && at[1] === 84 && !SKY.test(t.picture)) {
      var floor = things.filter(function (o) { return o.row && o.y < 66; })[0];
      return [at[0], (floor ? floor.y + half(floor)[1] + GAP + 1 : 32) + half(t)[1]];
    }
    return at;
  }
  // things: [{ picture, place, size, row, on }]. Sizes here are Tact's own
  // first proposal, so they shrink to fit; what finds no room is named.
  function create(a) {
    var it = a.language === 'it', scene = { language: it ? 'it' : 'en', title: a.title || '', author: a.author || '', things: [] }, out = [];
    var asked = (a.things || []).filter(function (x) { return OUT[x.picture]; }), n = asked.length;
    var list = asked.slice(0, MAX).map(function (x, i) {
      var size = x.size || (n === 1 ? 'huge' : SKY.test(x.picture) && !x.row ? 30 : n === 2 ? 'large' : i === 0 ? 52 : 'medium');
      return { a: x, t: thing(Object.assign({}, x, { size: size })), i: i };
    });
    // What stands on the ground shares its width, so it can stay on one line.
    var stand = list.filter(function (x) { return n > 1 && !x.t.row && !x.a.on && !SKY.test(x.t.picture) && !/top|bottom/.test(x.a.place || ''); });
    var wide = stand.reduce(function (sum, x) { return sum + OUT[x.t.picture].w * x.t.size; }, 0), room = ZONE[2] - ZONE[0] - 4 - (GAP + 3) * (stand.length - 1);
    // two of them share the middle
    if (stand.length === 2) stand.forEach(function (x, i) { if (!x.a.place) x.side = i ? 106 : 44; });
    stand.forEach(function (x) { x.level = true; if (wide > room) x.t.size = Math.max(SMALLEST, x.t.size * room / wide); });
    list.sort(function (p, q) { return (q.t.row - p.t.row) || ((p.a.on ? 1 : 0) - (q.a.on ? 1 : 0)) || q.t.size - p.t.size || p.i - q.i; }).forEach(function (x) {
      var to = target(x.a, x.t, scene.things, n > 1);
      if (x.side) to = [x.side, to[1]];
      var t = shrink(x.t, scene.things, to[0], to[1], x.level ? 70 : 30, x.t.size * 0.6, x.level) || shrink(x.t, scene.things, to[0], to[1], 200);
      if (t) scene.things.push(t); else out.push(x.t);
    });
    asked.slice(MAX).forEach(function (x) { out.push(thing(x)); });
    var said = describe(scene);
    if (out.length) said += ' ' + (it ? 'Non c\'era posto per ' : 'There was no room for ') + out.map(function (t) { return named(t, it, 'a'); }).join(', ') + '.';
    return { scene: scene, said: said, left_out: out.map(function (t) { return t.picture; }) };
  }

  // An offer is a list of steps too, with the exact spot found (spot: [x, y]).
  // steps: [{ do: 'add', picture, place, size, row, on, count } | { do: 'remove', id } |
  //   { do: 'size', id, by | to } | { do: 'move', id, to | by, bit } | { do: 'title', text }]
  // Two things in each other's place, each with its own size, or null.
  function swapped(a, b, things) {
    if (!a || !b || a.row || b.row) return null;
    var rest = things.filter(function (o) { return o !== a && o !== b; });
    // standing things keep standing: the foot goes where the other's foot was
    var na = settle(a, rest, b.x, b.y - half(b)[1] + half(a)[1], 30, true), nb = na && settle(b, rest.concat([na]), a.x, a.y - half(a)[1] + half(b)[1], 30, true);
    return nb ? [na, nb] : null;
  }
  function change(scene, steps, trial) {
    var it = scene.language === 'it', s = Object.assign({}, scene, { things: scene.things.slice() }), says = [], touched = {}, snug = {};
    var stop = function (said, offer) { return { scene: scene, said: said + ' ' + (it ? 'Non ho cambiato nulla.' : 'I changed nothing.') + (offer ? (it ? ' Vuoi che faccia così?' : ' Shall I do it that way?') : ''), offer: offer || null, refused: true }; };
    var find = function (id) { return s.things.filter(function (t) { return t.id === id; })[0]; };
    // Something to add has no room where it was asked: what can be done instead,
    // with every new thing in a spot that is really free, and what is left out.
    var full = function (from) {
      var there = begun.slice(), plan = steps.slice(0, from), out = [];
      var can = there.filter(function (t) { return !scene.things.some(function (o) { return o.id === t.id; }); });
      steps.slice(from).forEach(function (st) {
        if (st.do !== 'add') { plan.push(st); return; }
        for (var n = 0; n < Math.max(1, Math.min(MAX, st.count || 1)); n++) {
          var fresh = OUT[st.picture] && thing(st), to = fresh && target(st, fresh, there, true), put = null;
          if (!fresh) continue;
          if (!st.size) fresh.size = fresh.row ? 41 : SIZES.small;
          if (there.length < MAX) put = settle(fresh, there, to[0], to[1], 200) || shrink(fresh, there, to[0], to[1], 200);
          if (!put) { out.push(fresh); continue; }
          there.push(put); can.push(put);
          plan.push(Object.assign({}, st, { size: put.size, spot: [put.x, put.y], count: 1 }));
        }
      });
      var list = function (l, more) { return l.map(function (t, i) { return named(t, it, l.slice(0, i).some(function (o) { return o.picture === t.picture; }) ? 'other' : 'a') + (more ? ' ' + whereSays(t, it) : ''); }).join(', '); };
      var six = it ? 'Sulla tavola stanno al massimo sei cose, di più si confondono sotto le dita.' : 'The board holds six things at most, more get confused under the fingers.';
      if (!can.length || trial || change(scene, plan, true).refused) return stop(there.length >= MAX ? six + (it ? ' Togline una, poi aggiungi ' : ' Take one away, then add ') + list(out.slice(0, 1)) + '.' :
        (it ? 'Non c\'è posto per ' : 'There is no room for ') + list(out.length ? out : can) + (it ? '. Togli prima qualcosa.' : '. Take something away first.'));
      return stop((out.length && there.length >= MAX ? six : it ? 'Così non ci sta.' : 'It does not fit that way.') + (it ? ' Posso aggiungere ' : ' I can add ') + list(can, true) + '.' +
        (out.length ? (it ? ' Resterebbe fuori ' : ' Left out would be ') + list(out) + '.' : ''), plan);
    };
    if (!steps.length) return stop(it ? 'Non ho capito che cosa cambiare.' : 'I did not understand what to change.');
    for (var i = 0; i < steps.length; i++) {
      var st = steps[i], t = find(st.id), rest = steps.slice(i + 1), done = steps.slice(0, i), begun = s.things.slice();
      if (st.do === 'title') { s.title = String(st.text || '').trim(); says.push(it ? 'Il titolo ora è «' + s.title + '».' : 'The title is now “' + s.title + '”.'); continue; }
      if (st.do === 'add') {
        for (var n = 0; n < Math.max(1, Math.min(MAX, st.count || 1)); n++) {
          if (!OUT[st.picture]) return stop(it ? 'Non ho questa figura.' : 'I do not have this picture.');
          var fresh = thing(st);
          if (s.things.length >= MAX) return full(i);
          if (!st.size) fresh.size = fresh.row ? 41 : s.things.length ? SIZES.small : SIZES.large;
          var to = st.spot || target(st, fresh, s.things), open = !st.spot && !st.place && !st.on;
          // Without a place: somewhere in the upper part with air around it.
          var tries = open && !fresh.row ? ['top', 'top right', 'top left', 'right', 'left', 'center', 'bottom right', 'bottom left', 'bottom'].map(function (k) { return PLACES[k]; }) : [to], put = null;
          for (var k = 0; k < tries.length && !put; k++) put = settle(fresh, s.things, tries[k][0], tries[k][1], open ? 22 : st.count > 1 ? 45 : 30);
          if (!put) return full(i);
          s.things.push(put); touched[put.id] = true;
          says.push((it ? 'Ho aggiunto ' : 'I added ') + named(put, it, twin(s, put) ? 'other' : 'a') + ', ' + whereSays(put, it) + (sizeSays(put, it) ? ', ' + sizeSays(put, it) : '') + '.');
        }
        continue;
      }
      if (!t) return stop(it ? 'Non trovo sulla tavola quello che dici.' : 'I cannot find that on the board.');
      var others = s.things.filter(function (o) { return o !== t; }), name = call(s, t, it);
      if (st.do === 'remove') { s.things = others; says.push((it ? 'Ho tolto ' : 'I took away ') + name + '.'); continue; }
      if (st.do === 'swap') {
        var pair = swapped(t, find(st.with), s.things);
        if (!pair) return stop(it ? 'Non riesco a scambiarli.' : 'I cannot swap them.');
        s.things = s.things.map(function (o) { return o.id === pair[0].id ? pair[0] : o.id === pair[1].id ? pair[1] : o; });
        continue;
      }
      if (st.do !== 'size' && st.do !== 'move') return stop(it ? 'Non ho capito che cosa cambiare.' : 'I did not understand what to change.');
      // "più grande e a sinistra" is one change: the new size is tried in the
      // new place, not in the old one.
      var size = t.size, goal = [t.x, t.y], far = 30, moves = false, sizes = false, vague = false, grows = 0;
      for (; i < steps.length && steps[i].id === t.id && (steps[i].do === 'size' || steps[i].do === 'move'); i++) {
        var one = steps[i];
        if (one.do === 'size') { grows = SIZES[one.to] || (typeof one.to === 'number' ? one.to : size * (BY[one.by] || 1)); size = Math.max(SMALLEST, Math.min(t.row ? 41 : LARGEST, grows)); sizes = true; vague = !!one.by; }
        else {
          if (one.spot) { goal = one.spot; far = 1; moves = true; continue; }
          var pl = PLACES[one.to], d = STEP[one.by] || [0, 0];
          // "a sinistra" keeps the height, "in alto" keeps the side
          if (pl) goal = [/^(?:top|bottom)$/.test(one.to) ? goal[0] : pl[0], /^(?:left|right)$/.test(one.to) ? goal[1] : pl[1]];
          else goal = [goal[0] + d[0] * (one.bit ? 14 : 30), goal[1] + d[1] * (one.bit ? 14 : 26)];
          far = one.bit ? 8 : 26; moves = true;
        }
      }
      i--; rest = steps.slice(i + 1);
      if (sizes && !moves && Math.abs(size - t.size) < 1) return stop(cap(name) + (it ? (gender(t).many ? ' sono' : ' è') + (grows > t.size ? ' già alla misura massima.' : ' già alla misura minima che si riconosce con le dita.') : grows > t.size ? ' is already as large as it can be.' : ' is already as small as fingers can recognise.'));
      var big = Object.assign({}, t, { size: size }), next = settle(big, others, goal[0], goal[1], far);
      var same = moves && Math.abs(size - t.size) < 1, went = next && Math.sqrt(Math.pow(next.x - t.x, 2) + Math.pow(next.y - t.y, 2));
      if (same && next && went < 4) return stop(cap(name) + (it ? (gender(t).many ? ' sono già lì.' : ' è già lì.') : ' is already there.'));
      if (!next) {
        var fit = shrink(big, others, goal[0], goal[1], far, moves ? SMALLEST : t.size * 1.08);
        // "molto più grande" is no exact size: nearly that much is done, and said.
        if (fit && vague && size > t.size * 1.1 && fit.size > Math.max(t.size * 1.1, size * 0.85)) { next = fit; snug[t.id] = true; }
        var there = !fit && moves && others.filter(function (o) { return !o.row && Math.sqrt(Math.pow(o.x - goal[0], 2) + Math.pow(o.y - goal[1], 2)) < 34; }).sort(function (a, b) {
          return Math.pow(a.x - goal[0], 2) + Math.pow(a.y - goal[1], 2) - Math.pow(b.x - goal[0], 2) - Math.pow(b.y - goal[1], 2); })[0];
        if (there && !t.row && swapped(t, there, s.things)) return stop((it ? 'Lì ' + (gender(there).many ? 'ci sono ' : 'c\'è ') : 'In that place is ') + call(s, there, it) + (it ? '. Posso scambiarli di posto.' : '. I can swap them.'),
          done.concat([{ do: 'swap', id: t.id, with: there.id }], rest));
        if (!fit) return stop(moves ? (it ? 'Lì non c\'è posto per ' + name + '. Sposta o togli prima quello che c\'è.' : 'There is no room there for ' + name + '. Move or take away what is there first.')
          : (it ? 'Non c\'è posto per ingrandire ' + name + '. Sposta o togli prima qualcosa vicino.' : 'There is no room to make ' + name + ' larger. Move or take away something near it first.'));
        if (!next) {
          var pct = Math.round(100 * (fit.size / t.size - 1));
          var could = pct > 1 ? (it ? 'al massimo può crescere di ' + pct + ' per cento.' : 'at most it can grow by ' + pct + ' percent.') : pct < -1 ? (it ? 'ci sta se diventa più ' + end(t, it, 'piccol') + '.' : 'it fits if it gets smaller.') : (it ? 'ci sta se resta della misura di adesso.' : 'it fits if it keeps its present size.');
          return stop((it ? cap(name) + ' di questa misura non ci sta' + (moves ? ' lì' : '') + ': ' : cap(name) + ' does not fit ' + (moves ? 'there ' : '') + 'at this size: ') + could,
            done.concat([{ do: 'size', id: t.id, to: fit.size }, { do: 'move', id: t.id, spot: [fit.x, fit.y] }], rest));
        }
      }
      s.things[s.things.indexOf(t)] = next; touched[next.id] = true;
    }
    // One sentence for each thing that was already there and is now different.
    s.things.forEach(function (t) {
      var was = scene.things.filter(function (o) { return o.id === t.id; })[0];
      if (!was || was === t) return;
      var name = call(s, t, it), k = t.size / was.size, g = gender(t), by = '';
      if (Math.abs(k - 1) > 0.01) {
        by = it ? 'più ' + (k > 1 ? (g.many ? 'grandi' : 'grande') : end(t, it, 'piccol')) + (k > 1.6 ? ', quasi il doppio' : k < 0.62 ? ', circa la metà' : '') :
          (k > 1 ? 'larger' : 'smaller') + (k > 1.6 ? ', almost twice the size' : k < 0.62 ? ', about half the size' : '');
        if (snug[t.id]) by += it ? ', quanto ci sta' : ', as much as fits';
      }
      var shift = Math.sqrt(Math.pow(t.x - was.x, 2) + Math.pow(t.y - was.y, 2)) > 3, where = shift || !by ? whereSays(t, it) : '';
      var same = where && placeOf(t) === placeOf(was) && !by, dx = t.x - was.x, dy = t.y - was.y;
      if (same) where = it ? 'un po\' più ' + (Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'a destra' : 'a sinistra') : dy > 0 ? 'in alto' : 'in basso') : 'a little further ' + (Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'up' : 'down');
      says.push(cap(name) + (it ? (g.many ? ' ora sono ' : ' ora è ') : t.row || MANY.test(word(t, false)) ? ' are now ' : ' is now ') + [where, by].filter(Boolean).join(', ') + '.');
    });
    var left = s.things.filter(function (t) { return scene.things.indexOf(t) >= 0; }).length;
    if (left) says.push(it ? 'Il resto non è cambiato.' : 'The rest has not changed.');
    return { scene: s, said: says.join(' '), refused: false, offer: null };
  }

  // ── The board as a tactile document ────────────────────────────────────────
  function caption(scene) { return [scene.title, scene.author].map(function (s) { return String(s || '').trim(); }).filter(Boolean).join(', '); }
  // How many braille cells the line under the picture takes, of how many.
  function line(scene, grade) {
    var c = caption(scene);
    return { cells: c ? T.doc.translate(c, scene.language, grade || 1).length : 0, max: TEXT.cells };
  }
  function doc(scene, grade) {
    var text = caption(scene), els = [];
    scene.things.forEach(function (t) {
      var o = OUT[t.picture], w = o.w * t.size, h = o.h * t.size;
      copies(t).forEach(function (cx) {
        // 0.1 mm of margin: resolveReliefs draws a hair inside its box
        els.push({ type: 'shape', shape: t.picture, thing: t.id, src: 'shapes/' + SHAPE_PATHS[t.picture] + '.svg', x_mm: cx - w / 2 - 0.1, y_mm: t.y - h / 2 - 0.1, w_mm: w + 0.2, h_mm: h + 0.2 });
      });
    });
    if (text) els.push({ type: 'braille', role: 'label', text: text, x_mm: TEXT.x, y_mm: TEXT.y, line_widths: [TEXT.cells] });
    return { version: T.doc.VERSION, module: 'art', language: scene.language, braille_grade: grade === 2 && scene.language === 'en' ? 2 : 1,
      title: scene.title || (scene.language === 'it' ? 'tavola' : 'board'), source: { kind: 'idea', text: describe(scene) }, review: { status: 'pending' },
      print: { orientation: 'standing' },
      pages: [{ number: 1, size_mm: [W, W], corner_radius_mm: RADIUS, cut_corner_mm: CUT, thickness_mm: THICK, elements: els, visual_layer: [] }] };
  }

  // ── Plain rules, for when no model answers ─────────────────────────────────
  // Pictures named in a text, in order: [{ picture, at, count, many }].
  var COUNT = { un: 1, uno: 1, una: 1, a: 1, an: 1, one: 1, due: 2, two: 2, tre: 3, three: 3, quattro: 4, four: 4 };
  function pictures(text, lang) {
    var li = lang === 'it' ? 0 : 1, p = T.request.plain(text), found = [], KEYS = SHAPE_KEYWORDS[li ? 'en' : 'it'], map = {};
    // a second drawing of the same thing comes after the first
    Object.keys(SHAPE_PATHS).sort(function (a, b) { return (EXTRA[a] ? 1 : 0) - (EXTRA[b] ? 1 : 0); }).forEach(function (id) {
      (KEYS[id] || []).concat([word({ picture: id }, !li)]).forEach(function (w) { w = T.request.plain(w); if (!map[w]) map[w] = id; });
    });
    Object.keys(ROWS).forEach(function (id) { map[T.request.plain(ROWS[id][li])] = id; });
    var re = /[a-z0-9]+/g, m, prev = '';
    while ((m = re.exec(p))) {
      var id = map[m[0]];
      if (id && !found.some(function (f) { return f.picture === id; })) found.push({ picture: id, at: m.index, count: COUNT[prev] || 1, many: !!ROWS[id] && T.request.plain(ROWS[id][li]).split(' ')[0] === m[0] });
      prev = m[0];
    }
    return found;
  }
  function placeIn(p) {
    var r = /\b(?:in alto|in cima|sopra|top|above)\b/.test(p) ? 'top' : /\b(?:in basso|in fondo|sotto|bottom|below)\b/.test(p) ? 'bottom' : '';
    var c = /\b(?:sinistra|left)\b/.test(p) ? 'left' : /\b(?:destra|right)\b/.test(p) ? 'right' : '';
    return (r && c ? r + ' ' + c : r || c) || (/\b(?:al centro|in mezzo|cent(?:er|re)|middle)\b/.test(p) ? 'center' : '');
  }
  // "più a destra" is a shift from where it is, "a destra" is a place.
  function nudge(p) { return /\b(?:piu|un po'?|poco|further|more|a (?:little|bit)|slightly)\s+(?:a |in |verso |to the )*(?:destra|sinistra|alto|basso|su|giu|left|right|up|down)\b/.test(p); }
  // A first sentence: what to put on the board.
  function things(text, lang) {
    var p = T.request.plain(text), found = pictures(text, lang), out = [];
    found.forEach(function (f, i) {
      var next = found[i + 1], between = next ? p.slice(f.at, next.at) : '', tail = p.slice(f.at, next ? next.at : p.length);
      var x = { picture: f.picture, place: placeIn(tail), row: f.picture === 'wave' || (f.many && f.count < 2 && f.picture !== 'star') };
      if (next && !x.place && /\b(?:su|sul|sullo|sulla|sulle|sui|sopra|on|over)\b/.test(between)) x.on = next.picture;
      if (!x.place && /^(?:moon|sun|star|cloud|bird_flying|airplane|rainbow|kite|snowflake)$/.test(f.picture)) { x.place = found.length > 1 ? (f.picture === 'star' ? 'top left' : 'top right') : ''; if (found.length > 1) x.size = 'small'; }
      for (var k = 0; k < (x.row ? 1 : f.count); k++) out.push(Object.assign({}, x));
    });
    return out;
  }
  // A change: the steps it asks for. [] when nothing is understood, and
  // [{ do: 'undo' }] for "go back to the one before".
  function read(text, scene, lang) {
    var p = T.request.plain(text).replace(/\|/g, ',');
    if (/\b(?:torna\w*\s+(?:a\s+)?(?:quell[ao]|com'?e?|indietro|alla)|annulla|come prima|undo|go back|put it back|as it was|previous)\b/.test(p)) return [{ do: 'undo' }];
    var steps = [], cur = scene.things.length === 1 ? scene.things[0].id : null;
    p.split(/[,.;]+|\s+(?:e|ed|and|then|poi)\s+/).forEach(function (part) {
      if (!part.trim()) return;
      var here = pictures(part, lang), add = /\b(?:aggiung\w*|mettici|metti (?:un|uno|una|due|tre|anche)\b|add|put (?:a|an|two|three|some)\b)/.test(part);
      var old = here.map(function (f) { return scene.things.filter(function (t) { return t.picture === f.picture || word(t, true) === word({ picture: f.picture }, true); }).pop(); }).filter(Boolean)[0];
      if (add && here.length) {
        here.forEach(function (f) { steps.push({ do: 'add', picture: f.picture, place: placeIn(part), count: f.count, row: f.picture === 'wave' || (f.many && f.count < 2), size: /\b(?:grand\w+|big|large)\b/.test(part) ? 'large' : undefined }); });
        cur = null; return;
      }
      if (old) cur = old.id; else if (here.length) { cur = null; return; }
      if (cur === null) return;
      if (/\b(?:togli\w*|leva\w*|rimuovi\w*|cancella\w*|elimina\w*|remove|delete|take (?:away|off|out)|without)\b/.test(part)) { steps.push({ do: 'remove', id: cur }); cur = null; return; }
      var much = /\b(?:molto|tanto|much|a lot)\b/.test(part), bit = /\b(?:un po'?|poco|leggermente|a (?:little|bit)|slightly)\b/.test(part);
      var up = /\b(?:piu grand\w|ingrandi\w*|bigger|larger|enlarge)\b/.test(part), down = /\b(?:piu piccol\w|rimpiccioli\w*|smaller|shrink)\b/.test(part), at = placeIn(part);
      if (up || down) steps.push({ do: 'size', id: cur, by: (much ? 'much_' : bit ? 'bit_' : '') + (up ? 'bigger' : 'smaller') });
      if (at && !(up || down) || (at && /\b(?:destra|sinistra|left|right|alto|basso|centro|top|bottom|center|centre)\b/.test(part))) {
        var dir = { left: 'left', right: 'right', top: 'up', bottom: 'down' }[at];
        var more = nudge(part);
        steps.push(dir && more ? { do: 'move', id: cur, by: dir, bit: bit } : { do: 'move', id: cur, to: at });
      }
    });
    return steps;
  }

  T.art = { load: load, restore: restore, create: create, change: change, describe: describe, doc: doc, line: line, caption: caption, things: things, pictures: pictures, placeIn: placeIn, nudge: nudge, read: read, placeOf: placeOf,
    MAX: MAX, GAP: GAP, PLACES: Object.keys(PLACES), SIZES: Object.keys(SIZES), BY: Object.keys(BY), ROWS: Object.keys(ROWS), where: function (p, lang) { return WHERE[placeOf(p)][lang === 'it' ? 0 : 1]; }, name: function (t, lang) { return word(t, lang === 'it'); }, outline: function (p) { return OUT[p]; } };
})();
