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
  var EXTRA = { cat_standing: ['gatto', 'cat'], dog_sitting: ['cane', 'dog'], bird_perched: ['uccello', 'bird'], boat_small: ['barca', 'boat'], boat_open: ['barca', 'boat'],
    person_standing: ['persona', 'person'], person_child: ['bambino', 'child'], person_waving: ['persona', 'person'], snowflake: ['fiocco di neve', 'snowflake'] };
  // Things that make sense in a row from side to side.
  var ROWS = { wave: ['onde', 'waves', 'f'], tree_simple: ['alberi', 'trees', 'm'], flower_simple: ['fiori', 'flowers', 'm'], mountain: ['montagne', 'mountains', 'f'],
    cloud: ['nuvole', 'clouds', 'f'], star: ['stelle', 'stars', 'f'], house_simple: ['case', 'houses', 'f'], snowflake: ['fiocchi di neve', 'snowflakes', 'm'], heart: ['cuori', 'hearts', 'm'],
    grass: ['erba', 'grass', 'f'], pine_tree: ['pini', 'pines', 'm'], palm_tree: ['palme', 'palms', 'f'], tulip: ['tulipani', 'tulips', 'm'], rose: ['rose', 'roses', 'f'], sunflower: ['girasoli', 'sunflowers', 'm'] };
  var FEMALE = /^(?:volpe|chiave|ape|auto|forbici|maracas|ciliegie|tigre|moto|nave|torre|televisione|lente|mano|lavatrice|cornice|piramide|patatine|cuffie)$/;
  var MALE = /^(?:fantasma|ananas|koala|panda|lama|astronauta|pirata|pianeta)$/;
  var MANY = /^(?:forbici|maracas|ciliegie|patatine|cuffie|occhiali|pantaloni|spaghetti|scacchi|ballerini|fuochi|scissors|cherries|grapes|trousers|headphones|eyeglasses|fries|stairs|flip-flops|fireworks|dancers)$/;

  function word(t, it) {
    if (t.row) return ROWS[t.picture][it ? 0 : 1];
    return (EXTRA[t.picture] || T.memory.WORDS[t.picture] || [t.picture, t.picture])[it ? 0 : 1];
  }
  function gender(t) {                         // { f, many }
    var w = word(t, true).split(' ')[0];
    if (t.row) return { f: ROWS[t.picture][2] === 'f', many: t.picture !== 'grass' };
    return { f: FEMALE.test(w) || (/a$/.test(w) && !MALE.test(w)), many: MANY.test(w) };
  }
  // "la luna", "lo zaino", "l'albero", "le onde"; kind 'a': "una luna", "un altro albero"
  function named(t, it, kind) {
    var w = word(t, it), many = (t.row && t.picture !== 'grass') || MANY.test(w.split(' ')[0]);
    if (!it && w === 'grass') return kind === 'a' ? 'grass' : 'the grass';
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
  var COUNTS = [['', '', 'due', 'tre', 'quattro', 'cinque', 'sei'], ['', '', 'two', 'three', 'four', 'five', 'six']];
  var NUM = [['', 'Una cosa', 'Due cose', 'Tre cose', 'Quattro cose', 'Cinque cose', 'Sei cose'], ['', 'One thing', 'Two things', 'Three things', 'Four things', 'Five things', 'Six things']];

  // ── Outlines ───────────────────────────────────────────────────────────────
  // Every picture once, centred on 0,0 with its longest side 1.
  var OUT = {};
  // A picture only this module uses: a boat with someone in it has no cabin.
  var OWN = { boat_open: 'art/boat_open' };
  function srcOf(p) { var f = SHAPE_PATHS[p] || OWN[p]; return f ? 'shapes/' + f + '.svg' : null; }
  function load(pictures) {
    if (pictures.some(function (p) { return /^boat_/.test(p); })) pictures = pictures.concat('boat_open');
    var need = pictures.filter(function (p, i) { return srcOf(p) && !OUT[p] && pictures.indexOf(p) === i; });
    if (!need.length) return Promise.resolve();
    var d = { pages: need.map(function (p) { return { elements: [{ type: 'shape', src: srcOf(p), x_mm: 0, y_mm: 0, w_mm: 60, h_mm: 60 }] }; }) };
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
  function blocked(things, gap) {
    var m = new Uint8Array(W * W), R = (gap || GAP) + 0.9, disc = [];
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
    var list = (scene.things || []).filter(function (t) { return srcOf(t.picture) && t.size >= SMALLEST - 1 && t.size <= LARGEST + 1 && isFinite(t.x) && isFinite(t.y); }).slice(0, MAX);
    return load(list.map(function (t) { return t.picture; })).then(function () {
      list = list.filter(function (t) { return OUT[t.picture]; });
      if (!list.length) throw new Error('nothing to restore');
      return { language: scene.language === 'it' ? 'it' : 'en', title: String(scene.title || ''), author: String(scene.author || ''),
        things: list.map(function (t) { last = Math.max(last, t.id || 0); return { id: t.id, picture: t.picture, row: !!t.row && !!ROWS[t.picture], size: t.size, x: t.x, y: t.y,
          k: t.k > 0.1 && t.k < 10 ? t.k : 1, on: list.some(function (o) { return o.id === t.on && o !== t; }) ? t.on : null, col: /^(?:left|center|right)$/.test(t.col) ? t.col : null, band: /^(?:top|bottom)$/.test(t.band) ? t.band : null }; }) };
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
    var up = function (t) { return scene.things.filter(function (o) { return o.on === t.id; }); };
    var order = { top: 0, '': 1, bottom: 2 }, list = scene.things.filter(function (t) { return !t.on; }).sort(function (a, b) {
      var ra = placeOf(a).split(' ')[0], rb = placeOf(b).split(' ')[0]; ra = ra in order ? ra : ''; rb = rb in order ? rb : '';
      return order[ra] - order[rb] || a.x - b.x;
    });
    return (it ? NUM[0] : NUM[1])[n] + '. ' + list.map(function (t) {
      var w = word(t, true), kind = !twin(scene, t) ? '' : seen[w] ? 'other' : 'a', s = sizeSays(t, it);
      seen[w] = true;
      var where = whereSays(t, it);
      return cap(t.row ? where.replace(/,.*$/, '') + ' ' + named(t, it, kind) + where.replace(/^[^,]*/, '') : where.replace(/,.*$/, '') + (/,/.test(where) ? where.slice(where.indexOf(',')) + ',' : '') + ' ' + named(t, it, kind)) + (s ? ', ' + s : '') +
        (up(t).length ? (it ? ', con sopra ' : ', with ') + up(t).map(function (o) { return call(scene, o, it); }).join(it ? ' e ' : ' and ') + (it ? '' : ' on it') : '') + '.';
    }).join(' ');
  }

  // ── A scene ────────────────────────────────────────────────────────────────
  // What a person means by a picture: the sea or the grass at the bottom, from
  // side to side; the moon, the stars and the clouds at the top; the rest in
  // between, standing on the same line, each with a size that makes sense next
  // to the others; who is on a boat, in the boat.
  var SKY = /^(?:moon|sun|star|cloud|bird_flying|airplane|rainbow|kite|snowflake|balloon|rocket|butterfly|bee|comet|lightning|rain|raindrop|planet|earth|ufo|satellite|helicopter|hot_air_balloon|parachute|bat|eagle|dragonfly|fireworks)$/;
  // Sizes next to each other, 1 for an animal or a person.
  var NATURAL = {};
  [[1.5, 'castle_tower lighthouse mountain bridge whale'], [1.3, 'house_simple tree_simple boat_sailboat boat_small boat_open train_simple airplane dinosaur elephant dragon rainbow rocket'],
    [1.15, 'car_simple bicycle goal piano harp horse unicorn deer cow lion bear'], [0.9, 'moon sun cloud knight witch fairy umbrella'],
    [0.8, 'cat_sitting cat_standing rabbit owl penguin swan monkey balloon kite person_child fish turtle'], [0.65, 'star flower_simple bird_flying bird_perched duck hedgehog squirrel frog pumpkin teddy_bear mushroom snowflake treasure_chest lantern backpack'],
    [0.55, 'bee ladybug butterfly snail mouse apple pear banana cherries grapes strawberry lemon key heart ball book bell candle crown gift music_note leaf']]
    .forEach(function (g) { g[1].split(' ').forEach(function (p) { NATURAL[p] = g[0]; }); });
  Object.keys(MORE_PICTURES).forEach(function (p) { NATURAL[p] = MORE_PICTURES[p][3]; });
  function natural(t) { return (NATURAL[t.picture] || 1) * (t.k || 1); }
  function clampSize(v) { return Math.max(SMALLEST, Math.min(LARGEST, v)); }
  function inSky(t) { return t.band === 'top' || (SKY.test(t.picture) && !t.on && t.band !== 'bottom'); }
  function crewOf(things, t) { return things.filter(function (o) { return o.on === t.id; }); }

  // `t` let down on `base` until 3 mm are left: near enough to be on it, far
  // enough for the finger to tell them apart.
  var ON_GAP = 3;
  function drop(t, base, x) {
    var mask = blocked([base], ON_GAP), pts = inkOf(t.picture, t.size), h = half(t)[1], top = Math.min(base.y + half(base)[1] + h + 6, 200), good = null;
    for (var y = top; y > base.y; y -= 0.5) {
      var hit = pts.some(function (p) { var px = Math.round(x + p[0]), py = Math.round(y + p[1]); return px >= 0 && px < W && py >= 0 && py < W && mask[py * W + px]; });
      if (hit) break;
      good = y;
    }
    return good === null ? null : Object.assign({}, t, { x: x, y: good });
  }
  function manned(base) { return /^boat_/.test(base.picture) && OUT.boat_open ? Object.assign({}, base, { picture: 'boat_open' }) : base; }

  // Every thing of a scene in its place, or null when six things are too many
  // for the room. The order from left to right of what is already there is kept.
  function compose(all) {
    var floors = all.filter(function (t) { return t.row && !inSky(t); }), lines = all.filter(function (t) { return t.row && inSky(t); });
    var isBase = function (id) { return all.some(function (o) { return o.id === id && !o.row && !inSky(o) && !o.on; }); };
    var sky = all.filter(function (t) { return !t.row && inSky(t); }), ground = all.filter(function (t) { return !t.row && !inSky(t) && !(t.on && isBase(t.on)); });
    // Nothing but sky: the largest light takes the middle, the others stay above it.
    if (!ground.length && sky.length > 1) { var main = sky.slice().sort(function (a, b) { return natural(b) - natural(a); })[0]; sky.splice(sky.indexOf(main), 1); ground.push(main); }
    var only = !ground.length;
    var side = { left: -1, center: 0, right: 1 }, order = function (list) {
      var l = list.slice(), n = l.length;
      if (l.every(function (t) { return t.seat == null && !t.col; })) {
        // new ones: the first in the middle of three, the largest light at the right
        if (sky.indexOf(l[0]) >= 0) l.sort(function (a, b) { return natural(a) - natural(b); });
        else if (n > 2) l.splice(Math.floor(n / 2), 0, l.shift());
        return l;
      }
      var at = function (t) { return t.col ? 75 + 45 * side[t.col] : t.seat != null ? t.seat : 76; };
      return l.map(function (t, i) { return [at(t), i, t]; }).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).map(function (x) { return x[2]; });
    };
    var spread = function (list, widths, from, to) {      // middles, with the same air everywhere
      var air = (to - from - widths.reduce(function (a, b) { return a + b; }, 0)) / (list.length + 1), x = from + air;
      // one light alone leaves the middle to what stands below
      if (list.length === 1 && list === lone && !list[0].col && list[0].seat == null) return [to - widths[0] / 2 - 14];
      if (list.length === 1 && !list[0].col && list[0].seat != null) return [Math.max(from + widths[0] / 2, Math.min(to - widths[0] / 2, list[0].seat))];
      if (list.length === 1 && list[0].col) return [list[0].col === 'left' ? from + widths[0] / 2 + 4 : list[0].col === 'right' ? to - widths[0] / 2 - 4 : (from + to) / 2];
      return widths.map(function (w) { var m = x + w / 2; x += w + air; return m; });
    };
    var lone = null;
    for (var f = 1; f > 0.3; f -= 0.05) {
      var out = layout(f);
      if (out) return all.map(function (t) { return out.filter(function (o) { return o.id === t.id; })[0]; });
    }
    return null;

    function layout(f) {
      var placed = [], y = ZONE[1], high = ZONE[3], at = function (t, size, x, yy) { var c = Object.assign({}, t, { size: size, x: x, y: yy }); delete c.seat; return c; };
      for (var i = 0; i < floors.length; i++) {
        var size = Math.max(SMALLEST, Math.min(41, (floors[i].picture === 'wave' ? 41 : 40 * (NATURAL[floors[i].picture] || 1)) * (floors[i].k || 1) * (floors.length > 1 ? Math.max(f, 0.7) : 1))), h = OUT[floors[i].picture].h * size;
        placed.push(at(floors[i], size, 75, y + h / 2)); y += h + GAP + 1;
      }
      if (!floors.length && all.length > 1) y = 30;
      lines.forEach(function (t) { var size = clampSize(26 * (t.k || 1)), h = OUT[t.picture].h * size; placed.push(at(t, size, 75, high - h / 2)); high -= h + GAP + 1; });
      // the sky
      var lights = order(sky), unit = only ? [100, 62, 46, 40, 36, 32][Math.min(5, lights.length - 1)] : 35 * Math.max(f, 0.7);
      var sizes = lights.map(function (t) { return only ? clampSize(unit * (t.k || 1) * Math.max(f, 0.5)) : clampSize(unit * natural(t)); }), wide = lights.map(function (t, i) { return OUT[t.picture].w * sizes[i]; });
      var sum = wide.reduce(function (a, b) { return a + b; }, 0), low = high;
      if (lights.length) {
        if (sum + 6 * (lights.length - 1) > ZONE[2] - ZONE[0]) return null;
        lone = only ? null : lights;
        var xs = spread(lights, wide, ZONE[0], ZONE[2]), tall = lights.map(function (t, i) { return OUT[t.picture].h * sizes[i]; });
        for (i = 0; i < lights.length; i++) {
          var yy = only ? (y + high) / 2 : high - tall[i] / 2 - (lights.length > 2 && i % 2 ? 7 : 0), spot = settle(at(lights[i], sizes[i], xs[i], yy), placed, xs[i], yy, 20);
          if (!spot) return null;
          placed.push(spot); low = Math.min(low, spot.y - tall[i] / 2);
        }
      }
      // what stands
      if (ground.length) {
        var line = order(ground), n = line.length, room = (lights.length || lines.length ? low - 5 : high) - y;
        var start = [lights.length || floors.length ? 78 : 92, 60, 46, 38, 33, 30][Math.min(5, n - 1)] * f;
        var groups = line.map(function (t) {
          var crew = crewOf(all, t), base = crew.length ? manned(t) : t, size = clampSize(start * (n === 1 ? (crew.length ? 1.25 : Math.max(0.8, Math.min(1.15, natural(t) / (t.k || 1))) * (t.k || 1)) : natural(base) * (crew.length ? 1.15 : 1)));
          var b = at(base, size, 0, 0), list = [b], w = OUT[base.picture].w * size, each = w * 0.6 / Math.max(1, crew.length);
          for (var j = 0; j < crew.length; j++) {
            var rs = clampSize(Math.min(each, size * 0.55) * Math.max(0.75, Math.min(1.3, natural(crew[j])))), x = (j - (crew.length - 1) / 2) * (w * 0.62 / crew.length);
            var moved = Object.assign({}, b, { x: 75, y: 60 }), r = drop(at(crew[j], rs, 0, 0), moved, 75 + x);
            if (!r) return null;
            list.push(Object.assign(r, { x: r.x - 75, y: r.y - 60 }));
          }
          var l = 0, rr = 0, d = 0, u = 0;
          list.forEach(function (m) { var hh = half(m); l = Math.min(l, m.x - hh[0]); rr = Math.max(rr, m.x + hh[0]); d = Math.min(d, m.y - hh[1]); u = Math.max(u, m.y + hh[1]); });
          return { list: list, w: rr - l, shift: -(l + rr) / 2, h: u - d, down: -d, col: t.col };
        });
        if (groups.some(function (g) { return !g || g.h > room; })) return null;
        var widths = groups.map(function (g) { return g.w; }), total = widths.reduce(function (a, b) { return a + b; }, 0);
        if (total + 7 * (n - 1) > ZONE[2] - ZONE[0]) return null;
        var mids = spread(groups, widths, ZONE[0], ZONE[2]);
        // one thing alone, or with only the sky above it, does not sit on the braille
        var lift = floors.length ? 0 : all.length === 1 ? Math.max(0, (room - groups[0].h) / 2) : Math.min(10, (room - Math.max.apply(null, groups.map(function (g) { return g.h; }))) / 3);
        for (i = 0; i < n; i++) {
          var g = groups[i], put = g.list.map(function (m) { return Object.assign({}, m, { x: mids[i] + g.shift + m.x, y: y + lift + g.down + m.y }); }), mask = blocked(placed);
          if (!put.every(function (m) { return free(m, mask) && !nested(m, placed); })) return null;
          placed = placed.concat(put);
        }
      }
      return placed;
    }
  }

  // ── Making and changing ────────────────────────────────────────────────────
  var last = 0, GROW = { small: 0.7, medium: 1, large: 1.3, huge: 1.6 };
  function thing(a) {
    var row = !!a.row && !!ROWS[a.picture], p = String(a.place || '');
    return { id: ++last, picture: a.picture, row: row, size: SIZES.medium, x: 75, y: 84, k: GROW[a.size] || 1, on: null,
      col: row ? null : /left/.test(p) ? 'left' : /right/.test(p) ? 'right' : p === 'center' ? 'center' : null, band: /top/.test(p) ? 'top' : /bottom/.test(p) ? 'bottom' : null };
  }
  // Things named by their picture ("on": "boat_small") become things by number.
  function settleOn(t, on, things) {
    var base = on && things.filter(function (o) { return o !== t && !o.row && (o.picture === on || word(o, true) === word({ picture: on }, true)); })[0];
    if (base && !base.on && !t.row) { t.on = base.id; t.band = null; }
  }
  // things: [{ picture, place, size, row, on, some }]. What finds no room is named.
  function create(a) {
    var it = a.language === 'it', scene = { language: it ? 'it' : 'en', title: a.title || '', author: a.author || '', things: [] }, out = [], asked = [];
    (a.things || []).filter(function (x) { return OUT[x.picture]; }).forEach(function (x) { asked.push({ a: x, t: thing(x) }); });
    // "le stelle": some, as many as there is room for, at most three
    asked.slice().forEach(function (x) { for (var n = 1; x.a.some && n < 3 && asked.length < MAX; n++) asked.push({ a: { picture: x.a.picture }, t: thing({ picture: x.a.picture, size: x.a.size }) }); });
    out = asked.splice(MAX).map(function (x) { return x.t; });
    asked.forEach(function (x) { settleOn(x.t, x.a.on, asked.map(function (y) { return y.t; })); });
    var list = asked.map(function (x) { return x.t; }), made = null;
    while (list.length && !(made = compose(list))) { var gone = list.pop(); out.unshift(gone); list.forEach(function (t) { if (t.on === gone.id) t.on = null; }); }
    scene.things = made || [];
    var said = describe(scene);
    if (asked.some(function (x) { return x.a.own && scene.things.some(function (t) { return t.id === x.t.id; }); })) said += ' ' + ownSea(it, scene.things);
    if (out.length) said += ' ' + (it ? 'Non c\'era posto per ' : 'There was no room for ') + out.map(function (t) { return named(t, it, 'a'); }).join(', ') + '.';
    return { scene: scene, said: said, left_out: out.map(function (t) { return t.picture; }) };
  }

  // Two things in each other's place: the things of the board after, or null.
  // Each keeps its size if it can; if not the others make room.
  function swapped(a, b, things) {
    if (!a || !b || a === b || a.row || b.row || a.on || b.on || inSky(a) !== inSky(b)) return null;
    var rest = things.filter(function (o) { return o !== a && o !== b; }), free2 = !crewOf(things, a).length && !crewOf(things, b).length;
    // standing things keep standing: the foot goes where the other's foot was
    var na = free2 && settle(a, rest, b.x, b.y - half(b)[1] + half(a)[1], 30, true), nb = na && settle(b, rest.concat([na]), a.x, a.y - half(a)[1] + half(b)[1], 30, true);
    var level = function (n, o) { return Math.abs(n.y - half(n)[1] - o.y + half(o)[1]) < 4; };
    if (nb && level(na, b) && level(nb, a)) return things.map(function (o) { return o === a ? Object.assign(na, { col: null }) : o === b ? Object.assign(nb, { col: null }) : o; });
    return compose(things.map(function (o) { return Object.assign({}, o, { seat: o === a ? b.x : o === b ? a.x : o.x }, o === a || o === b ? { col: null } : {}); }));
  }
  // A thing with a new size or place, with what stands on it: the list of what
  // changes, or null. The free spot nearest to (x, y), at most `far` mm away.
  function refit(things, t, size, x, y, far, moves) {
    var crew = crewOf(things, t), rest = things.filter(function (o) { return o !== t && crew.indexOf(o) < 0; }), big = Object.assign({}, t, { size: size });
    var base = t.on && !moves && things.filter(function (o) { return o.id === t.on; })[0];
    if (base) {
      var down = drop(big, base, t.x), others = rest.filter(function (o) { return o !== base; });
      return down && free(down, blocked(others)) && !nested(down, others) ? [down] : null;
    }
    if (moves) big.on = null;
    if (!crew.length) { var one = settle(big, rest, x, y, far); return one && [one]; }
    var still = crew.map(function (c) { return drop(c, Object.assign({}, big, { x: 75, y: 60 }), 75 + c.x - t.x); }), mask = blocked(rest);
    if (still.some(function (c) { return !c; })) return null;
    for (var d = 0; d <= far; d += 2) for (var k = 0, n = d ? Math.max(8, Math.round(d * 2)) : 1; k < n; k++) {
      var dx = x + d * Math.cos(2 * Math.PI * k / n), dy = y + d * Math.sin(2 * Math.PI * k / n);
      var put = [Object.assign({}, big, { x: dx, y: dy })].concat(still.map(function (c) { return Object.assign({}, c, { x: c.x - 75 + dx, y: c.y - 60 + dy }); }));
      if (put.every(function (m) { return free(m, mask) && !nested(m, rest); })) return put;
    }
    return null;
  }
  function largest(things, t, size, x, y, far, moves, least) {
    for (var s = size; s >= least; s -= 2) { var l = refit(things, t, s, x, y, far, moves); if (l) return l; }
    return null;
  }

  // An offer is a list of steps too, with the exact spot found (spot: [x, y]).
  // steps: [{ do: 'add', picture, place, size, row, on, count, some } | { do: 'remove', id } |
  //   { do: 'size', id, by | to } | { do: 'move', id, to | by, bit } | { do: 'on', id, base } |
  //   { do: 'swap', id, with } | { do: 'title', text }]
  function change(scene, steps) {
    var it = scene.language === 'it', s = Object.assign({}, scene, { things: scene.things.slice() }), says = [], snug = {}, fresh = [], again = false, moved = false;
    var stop = function (said, offer) { return { scene: scene, said: said + ' ' + (it ? 'Non ho cambiato nulla.' : 'I changed nothing.') + (offer ? (it ? ' Vuoi che faccia così?' : ' Shall I do it that way?') : ''), offer: offer || null, refused: true }; };
    var find = function (id) { return s.things.filter(function (t) { return t.id === id; })[0]; };
    var update = function (list) { s.things = s.things.map(function (o) { return list.filter(function (n) { return n.id === o.id; })[0] || o; }); };
    var unclear = it ? 'Non ho capito che cosa cambiare.' : 'I did not understand what to change.';
    var already = function (t) { return cap(call(s, t, it)) + (it ? (gender(t).many ? ' ci sono già.' : ' c\'è già.') : t.row || MANY.test(word(t, false)) ? ' are already there.' : ' is already there.'); };
    // "le onde, la luna e due stelle"
    var list = function (l) {
      var names = [];
      l.forEach(function (t, i) {
        var same = l.filter(function (o) { return o.picture === t.picture && o.row === t.row; }).length;
        if (l.slice(0, i).some(function (o) { return o.picture === t.picture && o.row === t.row; })) return;
        if (same > 1 && ROWS[t.picture]) names.push(COUNTS[it ? 0 : 1][same] + ' ' + ROWS[t.picture][it ? 0 : 1]);
        else for (var n = 0; n < same; n++) names.push(named(t, it, n ? 'other' : twin(s, t) ? 'a' : t.row || SKY.test(t.picture) ? '' : 'a'));
      });
      return names.length > 1 ? names.slice(0, -1).join(', ') + (it ? ' e ' : ' and ') + names[names.length - 1] : names[0];
    };
    if (!steps.length) return stop(unclear);
    for (var i = 0; i < steps.length; i++) {
      var st = steps[i], t = find(st.id), done = steps.slice(0, i), rest = steps.slice(i + 1);
      if (st.do === 'title') { s.title = String(st.text || '').trim(); says.push(it ? 'Il titolo ora è «' + s.title + '».' : 'The title is now “' + s.title + '”.'); continue; }
      if (st.do === 'add') {
        if (!OUT[st.picture]) return stop(it ? 'Non ho questa figura.' : 'I do not have this picture.');
        // one sea is enough
        var lies = st.row && s.things.filter(function (o) { return o.row && o.picture === st.picture; })[0];
        if (lies) { if (steps.length === 1) return stop(already(lies)); says.push(already(lies)); continue; }
        // removals asked for in the same breath make room first
        var going = rest.filter(function (r) { return r.do === 'remove'; }).length, space = MAX - s.things.length + going;
        // "some" leaves room for what else was asked for
        var later = rest.reduce(function (a, r) { return a + (r.do === 'add' ? (r.some ? 1 : r.count || 1) : 0); }, 0);
        var want = Math.max(1, Math.min(MAX, st.some ? Math.min(3, Math.max(1, space - later)) : st.count || 1));
        if (want > space) {
          var one = thing(st), six = it ? 'Sulla tavola stanno al massimo sei cose, di più si confondono sotto le dita.' : 'The board holds six things at most, more get confused under the fingers.';
          // one of several stars can make room for the sea
          var spare = space < 1 && want === 1 && !fresh.length && s.things.filter(function (o) { return !o.row && !o.on && o.picture !== st.picture && inSky(o) && twin(s, o); }).pop();
          if (spare) return stop(six + (it ? ' Posso togliere ' + call(s, spare, it) + ' e aggiungere ' : ' I can take away ' + call(s, spare, it) + ' and add ') + named(one, it, one.row ? '' : 'a') + '.', done.concat([{ do: 'remove', id: spare.id }], steps.slice(i)));
          if (space < 1) return stop(six + (it ? ' Togline una, poi aggiungi ' : ' Take one away, then add ') + named(one, it, 'a') + '.');
          var can = []; while (can.length < space) can.push(one);
          return stop(six + (it ? ' Posso aggiungere ' : ' I can add ') + list(fresh.concat(can)) + '.' + (it ? ' Resterebbe fuori ' : ' Left out would be ') + named(one, it, 'a') + (want - space > 1 ? (it ? ' e altro' : ' and more') : '') + '.', done.concat([Object.assign({}, st, { count: space, some: false })], rest.filter(function (r) { return r.do !== 'add'; })));
        }
        for (var n = 0; n < want; n++) { var f = thing(st); settleOn(f, st.on, s.things); fresh.push(f); s.things.push(f); }
        continue;
      }
      if (!t) return stop(it ? 'Non trovo sulla tavola quello che dici.' : 'I cannot find that on the board.');
      var name = call(s, t, it);
      if (st.do === 'there') return stop(already(t));
      if (st.do === 'remove') {
        s.things = s.things.filter(function (o) { return o !== t; });
        // who stood on it comes down
        crewOf(scene.things, t).forEach(function (c) { var o = find(c.id); if (o) { update([Object.assign({}, o, { on: null })]); again = true; } });
        says.push((it ? 'Ho tolto ' : 'I took away ') + name + '.'); continue;
      }
      if (st.do === 'on') {
        var base = find(st.base);
        if (!base || base === t || base.row || base.on || t.row) return stop(unclear);
        update([Object.assign({}, t, { on: base.id, col: null, band: null })]); again = true; continue;
      }
      if (st.do === 'swap') {
        var pair = swapped(t, find(st.with), s.things);
        if (!pair) return stop(it ? 'Non riesco a scambiarli.' : 'I cannot swap them.');
        update(pair); continue;
      }
      if (st.do !== 'size' && st.do !== 'move') return stop(unclear);
      // "più grande e a sinistra" is one change: the new size is tried in the
      // new place, not in the old one.
      var size = t.size, goal = [t.x, t.y], far = 30, moves = false, sizes = false, vague = false, grows = 0, col = t.col, band = t.band;
      for (; i < steps.length && steps[i].id === t.id && (steps[i].do === 'size' || steps[i].do === 'move'); i++) {
        var one2 = steps[i];
        if (one2.do === 'size') { grows = SIZES[one2.to] || (typeof one2.to === 'number' ? one2.to : size * (BY[one2.by] || 1)); size = Math.max(SMALLEST, Math.min(t.row ? 41 : LARGEST, grows)); sizes = true; vague = !!one2.by; }
        else {
          if (one2.spot) { goal = one2.spot; far = 1; moves = true; continue; }
          var pl = PLACES[one2.to], d = STEP[one2.by] || [0, 0];
          // "a sinistra" keeps the height, "in alto" keeps the side
          if (pl) goal = [/^(?:top|bottom)$/.test(one2.to) ? goal[0] : pl[0], /^(?:left|right)$/.test(one2.to) ? goal[1] : pl[1]];
          else goal = [goal[0] + d[0] * (one2.bit ? 14 : 30), goal[1] + d[1] * (one2.bit ? 14 : 26)];
          far = one2.bit ? 8 : 26; moves = true;
          col = null; band = goal[1] > 102 ? 'top' : goal[1] < 66 ? 'bottom' : null;
        }
      }
      i--; rest = steps.slice(i + 1);
      // what stands stays on its line, smaller or larger
      if (sizes && !moves && !inSky(t) && !t.on) goal[1] += (size - t.size) * OUT[t.picture].h / 2;
      var many = gender(t).many;
      if (sizes && !moves && Math.abs(size - t.size) < 1) return stop(cap(name) + (it ? (many ? ' sono' : ' è') + (grows > t.size ? ' già alla misura massima.' : ' già alla misura minima che si riconosce con le dita.') : grows > t.size ? ' is already as large as it can be.' : ' is already as small as fingers can recognise.'));
      var next = refit(s.things, t, size, goal[0], goal[1], far, moves), went = next && Math.sqrt(Math.pow(next[0].x - t.x, 2) + Math.pow(next[0].y - t.y, 2));
      // What stands does not jump into the air to grow: the others make room.
      if (sizes && !moves && size > t.size && !inSky(t) && !t.on && !t.row && (!next || Math.abs(next[0].y - goal[1]) > 4)) {
        var wider = compose(s.things.map(function (o) { return Object.assign({}, o, { seat: o.x }, o === t ? { k: (t.k || 1) * size / t.size } : {}); })), mine = wider && wider.filter(function (o) { return o.id === t.id; })[0];
        if (mine && mine.size > t.size * 1.1) {
          update(wider); moved = true;
          says.push(cap(name) + (it ? (many ? ' ora sono ' : ' ora è ') + (mine.size < t.size * 1.2 ? 'un po\' ' : '') + 'più ' + (many ? 'grandi' : 'grande') : (many ? ' are now ' : ' is now ') + 'larger') + '.');
          continue;
        }
      }
      if (moves && Math.abs(size - t.size) < 1 && next && went < 4) return stop(cap(name) + (it ? (many ? ' sono già lì.' : ' è già lì.') : ' is already there.'));
      if (!next) {
        var fit = largest(s.things, t, size, goal[0], goal[1], far, moves, moves ? SMALLEST : t.size * 1.08);
        // "più grande" is no exact size: as much as fits is done, and said.
        if (fit && vague && size > t.size * 1.1 && fit[0].size > t.size * 1.1) { next = fit; snug[t.id] = true; }
        var there = !fit && moves && s.things.filter(function (o) { return o !== t && !o.row && Math.sqrt(Math.pow(o.x - goal[0], 2) + Math.pow(o.y - goal[1], 2)) < 34; }).sort(function (a, b) {
          return Math.pow(a.x - goal[0], 2) + Math.pow(a.y - goal[1], 2) - Math.pow(b.x - goal[0], 2) - Math.pow(b.y - goal[1], 2); })[0];
        if (there && swapped(t, there, s.things)) return stop((it ? 'Lì ' + (gender(there).many ? 'ci sono ' : 'c\'è ') : 'In that place is ') + call(s, there, it) + (it ? '. Posso scambiarli di posto.' : '. I can swap them.'),
          done.concat([{ do: 'swap', id: t.id, with: there.id }], rest));
        if (!fit) return stop(moves ? (it ? 'Lì non c\'è posto per ' + name + '. Sposta o togli prima quello che c\'è.' : 'There is no room there for ' + name + '. Move or take away what is there first.')
          : (it ? 'Non c\'è posto per ingrandire ' + name + '. Sposta o togli prima qualcosa vicino.' : 'There is no room to make ' + name + ' larger. Move or take away something near it first.'));
        if (!next) {
          var pct = Math.round(100 * (fit[0].size / t.size - 1));
          var could = pct > 1 ? (it ? 'al massimo può crescere di ' + pct + ' per cento.' : 'at most it can grow by ' + pct + ' percent.') : pct < -1 ? (it ? 'ci sta se diventa più ' + end(t, it, 'piccol') + '.' : 'it fits if it gets smaller.') : (it ? 'ci sta se resta della misura di adesso.' : 'it fits if it keeps its present size.');
          return stop((it ? cap(name) + ' di questa misura non ci sta' + (moves ? ' lì' : '') + ': ' : cap(name) + ' does not fit ' + (moves ? 'there ' : '') + 'at this size: ') + could,
            done.concat([{ do: 'size', id: t.id, to: fit[0].size }].concat(moves ? [{ do: 'move', id: t.id, spot: [fit[0].x, fit[0].y] }] : []), rest));
        }
      }
      next[0] = Object.assign({}, next[0], { k: (t.k || 1) * next[0].size / t.size, col: col, band: band });
      update(next);
    }

    // New things: in their place if it is free and nothing else has to move,
    // otherwise the whole scene is laid out again, and said.
    if (fresh.length || again) {
      var quiet = again ? null : beside(s.things, fresh);
      if (quiet) update(quiet);
      else {
        var made = compose(s.things.map(function (t) { return fresh.indexOf(t) >= 0 ? t : Object.assign({}, t, { seat: t.x }); }));
        if (!made) return stop(it ? 'Non riesco a farci stare tutto. Togli prima qualcosa.' : 'I cannot make it all fit. Take something away first.');
        update(made); moved = true;
      }
    }
    if (moved) {
      // a new size asked for in the same breath is said, measured as it came out
      s.things.forEach(function (t) {
        var was = scene.things.filter(function (o) { return o.id === t.id; })[0], k = was && t.size / was.size, g = gender(t);
        if (!was || !steps.some(function (x) { return x.do === 'size' && x.id === t.id; }) || says.some(function (x) { return x.indexOf(cap(call(s, t, it))) === 0; }) || Math.abs(k - 1) < 0.05) return;
        says.push(cap(call(s, t, it)) + (it ? (g.many ? ' ora sono più ' : ' ora è più ') + (k > 1 ? (g.many ? 'grandi' : 'grande') : end(t, it, 'piccol')) : (t.row || MANY.test(word(t, false)) ? ' are now ' : ' is now ') + (k > 1 ? 'larger' : 'smaller')) + '.');
      });
      if (fresh.length) says.unshift((it ? 'Ho aggiunto ' : 'I added ') + list(fresh) + '.');
      var old = s.things.filter(function (t) { return scene.things.some(function (o) { return o.id === t.id; }); });
      if (old.length) says.push(it ? (fresh.length ? 'Per farci stare tutto bene ho ricomposto il quadro.' : 'Ho ricomposto il quadro.') : (fresh.length ? 'To fit it all in I laid the picture out again.' : 'I laid the picture out again.'));
      return { scene: s, said: says.concat(describe(s), steps.some(function (x) { return x.own; }) ? ownSea(it, s.things) : []).join(' '), refused: false, offer: null };
    }
    fresh.map(function (t) { return find(t.id); }).sort(function (a, b) { return a.x - b.x; }).forEach(function (t, i, all) { says.push((it ? 'Ho aggiunto ' : 'I added ') + named(t, it, all.slice(0, i).concat(scene.things).some(function (o) { return o.picture === t.picture; }) ? 'other' : 'a') + ', ' + whereSays(t, it) + (sizeSays(t, it) ? ', ' + sizeSays(t, it) : '') + '.'); });
    // One sentence for each thing that was already there and is now different.
    var differ = 0;
    s.things.forEach(function (t) {
      var was = scene.things.filter(function (o) { return o.id === t.id; })[0];
      if (!was || was === t) return;
      var name = call(s, t, it), k = t.size / was.size, g = gender(t), by = '';
      if (Math.abs(k - 1) > 0.01) {
        by = (k > 1 && k < 1.2 ? (it ? 'un po\' ' : 'a little ') : '') + (it ? 'più ' + (k > 1 ? (g.many ? 'grandi' : 'grande') : end(t, it, 'piccol')) + (k > 1.6 ? ', quasi il doppio' : k < 0.62 ? ', circa la metà' : '') :
          (k > 1 ? 'larger' : 'smaller') + (k > 1.6 ? ', almost twice the size' : k < 0.62 ? ', about half the size' : ''));
        if (snug[t.id]) by += it ? ', quanto ci sta' : ', as much as fits';
      }
      var shift = Math.sqrt(Math.pow(t.x - was.x, 2) + Math.pow(t.y - was.y, 2)) > 3, where = shift || !by ? whereSays(t, it) : '';
      if (!by && !shift) return;
      differ++;
      // who stands on something goes where that goes
      if (t.on && t.on === was.on && !by) return;
      if (t.on && t.on === was.on) where = '';
      var same = where && placeOf(t) === placeOf(was) && !by, dx = t.x - was.x, dy = t.y - was.y;
      if (same) where = it ? 'un po\' più ' + (Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'a destra' : 'a sinistra') : dy > 0 ? 'in alto' : 'in basso') : 'a little further ' + (Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'up' : 'down');
      var crew = crewOf(s.things, t), along = shift && crew.length ? (it ? ', con ' : ', with ') + crew.map(function (c) { return call(s, c, it); }).join(it ? ' e ' : ' and ') : '';
      says.push(cap(name) + (it ? (g.many ? ' ora sono ' : ' ora è ') : t.row || MANY.test(word(t, false)) ? ' are now ' : ' is now ') + [where, by].filter(Boolean).join(', ') + along + '.');
    });
    var left = s.things.filter(function (t) { return scene.things.some(function (o) { return o.id === t.id; }); }).length - differ;
    if (left) says.push(it ? 'Il resto non è cambiato.' : 'The rest has not changed.');
    return { scene: s, said: says.join(' '), refused: false, offer: null };
  }
  // The new things where a person expects them, when nothing else has to move:
  // the sky at the top, the rest on the line where the others stand. Null otherwise.
  function beside(all, fresh) {
    var here = all.filter(function (t) { return fresh.indexOf(t) < 0; }), out = [];
    if (!here.length || fresh.some(function (t) { return t.row || t.on; })) return null;
    var stand = here.filter(function (t) { return !t.row && !inSky(t) && !t.on; }), alike = stand.length ? stand : here.filter(function (t) { return !t.row; });
    if (!alike.length) return null;
    var unit = alike.reduce(function (a, t) { return a + t.size / natural(t); }, 0) / alike.length, foot = Math.min.apply(null, alike.map(function (t) { return t.y - half(t)[1]; }));
    for (var i = 0; i < fresh.length; i++) {
      var t = fresh[i], up = inSky(t), size = clampSize(up ? 35 * natural(t) : Math.min(unit, 70) * natural(t)), big = Object.assign({}, t, { size: size }), h = half(big), spot = null, now = here.concat(out);
      var xs = t.col ? [{ left: 30, center: 75, right: 112 }[t.col]] : up ? [112, 34, 73] : [112, 34, 75];
      var y = up ? ZONE[3] - h[1] : t.band === 'bottom' || stand.length ? foot + h[1] : 84;
      for (var k = 0; k < xs.length && !spot; k++) { var c = settle(big, now, xs[k], y, up ? 13 : 16, true); if (c && (up ? c.y > 102 : Math.abs(c.y - y) < 5)) spot = c; }
      if (!spot) return null;
      out.push(spot);
    }
    return out;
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
        els.push({ type: 'shape', shape: t.picture, thing: t.id, src: srcOf(t.picture), x_mm: cx - w / 2 - 0.1, y_mm: t.y - h / 2 - 0.1, w_mm: w + 0.2, h_mm: h + 0.2 });
      });
    });
    if (text) els.push({ type: 'braille', role: 'label', text: text, x_mm: TEXT.x, y_mm: TEXT.y, line_widths: [TEXT.cells] });
    return { version: T.doc.VERSION, module: 'art', language: scene.language, braille_grade: grade === 2 && scene.language === 'en' ? 2 : 1,
      title: scene.title || (scene.language === 'it' ? 'tavola' : 'board'), source: { kind: 'idea', text: describe(scene) }, review: { status: 'pending' },
      print: { orientation: 'standing' },
      pages: [{ number: 1, size_mm: [W, W], corner_radius_mm: RADIUS, cut_corner_mm: CUT, thickness_mm: THICK, elements: els, visual_layer: [] }] };
  }

  // ── Plain rules, for when no model answers ─────────────────────────────────
  // Words for a place or an hour are asked for like things, and are drawn with
  // the pictures there are: the sea is the waves, a sky the moon and some stars
  // (or the sun and a cloud, by day), a wood two trees, a meadow the grass.
  var SCENIC = { water: /\b(?:mare|oceano|lago|laghetto|fiume|acqua|spiaggia|stagno|laguna|sea|ocean|lake|river|water|seaside|beach|pond|lagoon|harbou?r)\b/, wood: /\b(?:bosco|boschetto|foresta|woods?|forest)\b/,
    meadow: /\b(?:prato|prati|meadow|lawn)\b/, garden: /\b(?:giardino|garden)\b/, space: /\b(?:nello spazio|spazio profondo|in (?:outer )?space)\b/, town: /\b(?:citta|cittadina|villaggio|city|town|village)\b/, starry: /\b(?:stellat[oaie]|starry|starlit)\b/,
    night: /\b(?:nott[ei]|notturn[oaie]|di sera|night|nighttime)\b/, sky: /\b(?:cielo|cieli|sky|skies)\b/, day: /\b(?:di giorno|diurn[oa]|azzurr[oa]|seren[oa]|soleggiat[oa]|tramonto|alba|by day|daytime|blue|clear|sunset|sunrise)\b/, cloudy: /\b(?:nuvolos[oa]|cloudy)\b/ };
  // Names that hold one of those words and mean something else.
  var NOT_SCENIC = /\b(?:stell[ae]|ricci?o?|leon[ei]|cavall[oi]|cavallucci?o?|lup[oi]|mostr[oi]|frutt[oi]|conchigli[ae]) (?:di mare|marin[oaie])\b|\bsea (?:stars?|lions?|horses?|urchins?|monsters?|shells?|gulls?)\b|\b(?:buona notte|good night)\b/g;
  function hide(p) { return p.replace(NOT_SCENIC, function (m) { return m.replace(/./g, ' '); }); }
  // plain: the pictures already found in the whole sentence. day: the sun is
  // on the board already.
  function scenery(p, plain, day) {
    var out = [], put = function (key, picture, more) { out.push(Object.assign({ picture: picture, at: p.search(SCENIC[key]), count: 1, many: false, scene: true }, more)); };
    var says = function (key) { return SCENIC[key].test(p); }, named = function (re) { return plain.some(function (f) { return re.test(f.picture); }); };
    var lights = named(/^(?:moon|sun|star|cloud|rainbow)$/), some = { some: true };
    if (says('water')) put('water', 'wave');
    if (says('wood')) put('wood', 'tree_simple', { count: 2 });
    if (says('meadow')) put('meadow', 'grass', { row: true });
    if (says('garden')) put('garden', 'flower_simple', { row: true });
    if (says('space') && !named(/^(?:planet|earth)$/)) put('space', 'planet');
    if (says('space') && !named(/^star$/)) put('space', 'star', some);
    if (says('town')) put('town', 'house_simple', { count: 2 });
    if (says('starry')) put('starry', 'star', some);
    if (says('cloudy')) put('cloudy', 'cloud', some);
    if (says('night')) { if (!lights) { put('night', 'moon'); if (!says('starry')) put('night', 'star', some); } }
    else if (says('sky') && !says('starry') && !says('cloudy') && !named(SKY)) {
      if (day || says('day')) { put('sky', 'sun'); put('sky', 'cloud'); } else { put('sky', 'moon'); put('sky', 'star', some); }
    // "un cielo con stelle e simili"
    } else if (says('sky') && !named(/^(?:moon|sun)$/) && (says('starry') || named(/^star$/)) && /\b(?:simili|e altro|and so on|and such|things like)\b/.test(p)) put('sky', 'moon');
    else if (/\b(?:di giorno|by day|daytime|tramonto|alba|sunset|sunrise)\b/.test(p) && !lights) put('day', 'sun');
    return out;
  }
  // Pictures named in a text, in order: [{ picture, at, count, many, word }], and
  // what its places and hours are drawn with (scene: true, with row or some).
  var COUNT = { un: 1, uno: 1, una: 1, a: 1, an: 1, one: 1, due: 2, two: 2, tre: 3, three: 3, quattro: 4, four: 4 };
  // Every word that names a picture, once for each language.
  var NAMES = [];
  function namesIn(li) {
    if (NAMES[li]) return NAMES[li];
    var lang = li ? 'en' : 'it', one = {}, many = [];
    // a second drawing of the same thing comes after the first
    var turn = function (id) { return MORE_PICTURES[id] ? 0 : EXTRA[id] ? 2 : 1; };   // "rosa" is the rose before any flower
    Object.keys(SHAPE_PATHS).sort(function (a, b) { return turn(a) - turn(b); }).forEach(function (id) {
      (PICTURE_WORDS[lang][id] || []).concat(SHAPE_KEYWORDS[lang][id] || [], [word({ picture: id }, !li)]).forEach(function (w) {
        w = T.request.plain(w);
        if (/[^a-z0-9]/.test(w)) many.push({ id: id, words: w, re: new RegExp('\\b' + w.replace(/[^a-z0-9 ]/g, '.?') + '\\b', 'g') });
        else if (!one[w]) one[w] = id;
      });
    });
    Object.keys(ROWS).forEach(function (id) { one[T.request.plain(ROWS[id][li])] = id; });
    many.sort(function (a, b) { return b.words.length - a.words.length; });
    return (NAMES[li] = { one: one, many: many });
  }
  function pictures(text, lang, day) {
    var li = lang === 'it' ? 0 : 1, p = T.request.plain(text), found = [], names = namesIn(li), map = names.one;
    // "stella marina", "albero di natale": taken out first, so they are not a star or a tree
    names.many.forEach(function (n) {
      var at = p.search(n.re); if (at < 0) return;
      var one = p.slice(0, at).split(/[^a-z0-9]+/).filter(Boolean).pop();
      p = p.replace(n.re, function (m) { return m.replace(/./g, ' '); });
      if (!found.some(function (f) { return f.picture === n.id; })) found.push({ picture: n.id, at: at, count: COUNT[one] || 1, many: false, word: n.words });
    });
    p = hide(p);
    var re = /[a-z0-9]+/g, m, prev = '';
    while ((m = re.exec(p))) {
      var id = map[m[0]];
      // "un orso che pesca" is not a peach, "una gatta rosa" is not a rose
      if (id && (/^(?:che|mentre|who|that|while)$/.test(prev) || (/^(?:rosa|orange)$/.test(m[0]) && prev && !/^(?:un|una|la|le|della|delle|di|due|tre|con|e|sulla|nella|a|an|the|one|with|and|of|on)$/.test(prev)))) id = null;
      if (id && !found.some(function (f) { return f.picture === id; })) found.push({ picture: id, at: m.index, count: COUNT[prev] || 1, many: !!ROWS[id] && T.request.plain(ROWS[id][li]).split(' ')[0] === m[0], word: m[0] });
      prev = m[0];
    }
    // "bosco" and "giardino" are also words for one tree, one flower
    found = found.filter(function (f) { return f.picture === 'wave' ? !SCENIC.water.test(f.word) : !SCENIC.wood.test(f.word) && !SCENIC.garden.test(f.word); });
    scenery(p, found, day).forEach(function (f) { if (!found.some(function (o) { return o.picture === f.picture; })) found.push(f); });
    return found.sort(function (a, b) { return a.at - b.at; });
  }
  // Can Tact draw what these words ask for? For when a model says it cannot.
  // Every word that counts must have a picture: a rocking horse is not a horse.
  function known(words, lang) {
    var all = T.request.plain(words), p = hide(all), key;
    for (key in SCENIC) if (key !== 'day' && SCENIC[key].test(p)) return true;
    var found = [];
    pictures(all, lang).forEach(function (f) { found = found.concat(String(f.word || '').split(/[^a-z0-9]+/)); });
    return found.length > 0 && all.split(/[^a-z0-9]+/).every(function (w) { return !w || found.indexOf(w) >= 0 || COUNT[w] || /^(?:il|lo|la|l|i|gli|le|dei|delle|degli|del|della|con|e|ed|simil[ei]|cose|altro|the|some|with|and|of|similar|such|like|things)$/.test(w); });
  }
  // The pictures a change asks to have, without those it wants away: "togli la
  // luna e le stelle | e metti il mare al posto del prato" wants the sea.
  var AWAY = /\b(?:togli\w*|leva\w*|rimuovi\w*|cancella\w*|elimina\w*|remove|delete|take (?:away|off|out))\b/, HAVE = /\b(?:aggiung\w*|mett\w*|vogli\w*|vorrei|deve|devono|fai|fa|ci (?:vuole|vogliono)|add|put|want|should|must|with)\b/;
  function wanted(text, lang, scene) {
    var away = false, day = !!scene && scene.things.some(function (t) { return /^(?:sun|cloud)$/.test(t.picture); });
    if (/\b(?:chiamal[oa]|intitola\w*|titolo|call it|title)\b/.test(T.request.plain(text))) return [];
    return pictures(T.request.plain(text).replace(/\|/g, ',').split(/([,.;]+|\s(?:e|ed|and|then|poi)\s)/).map(function (part) {
      if (AWAY.test(part)) away = true; else if (HAVE.test(part)) away = false;
      return away ? ' ' : part.replace(/\b(?:al posto|invece|senza|instead|without|rather than)\b.*$/, ' ');
    }).join(''), lang, day);
  }
  // A boat comes with the sea, unless it is somewhere else: on something, or
  // among things that stand on land. The only thing Tact adds unasked, so it
  // says so (own: true). list: things or steps; here: what is on the board.
  var LAND = /^(?:tree_simple|flower_simple|mountain|car_simple|bicycle|train_simple|grass|(?:pine|palm|christmas)_tree|cactus|volcano|bus|truck|tractor|motorcycle|scooter|ambulance|fire_truck|police_car|excavator|carriage)$/;
  function onLand(p) { return LAND.test(p) || (/^buildings\//.test(SHAPE_PATHS[p] || '') && !/^(?:lighthouse|bridge)$/.test(p)); }
  var BOAT = /^(?:boat_\w+|ship|pirate_ship|canoe)$/;
  var NO_SEA = /\b(?:senza|niente|without|no)\s+(?:(?:il|le|l|the|any)\s+)?(?:mare|onde|acqua|sea|waves?|water)\b/;
  function withSea(list, text, here) {
    var adds = function (o) { return !o.do || o.do === 'add'; }, wave = function (o) { return o.picture === 'wave'; };
    if (NO_SEA.test(T.request.plain(text))) return list.filter(function (o) { return !(adds(o) && wave(o)); });
    var all = list.filter(adds).concat(here || []), room = MAX - (here || []).length - list.filter(adds).reduce(function (a, o) { return a + (o.count || 1); }, 0);
    if (room < 1 || all.some(function (o) { return wave(o) || onLand(o.picture); }) || !list.some(function (o) { return adds(o) && BOAT.test(o.picture) && (!o.on || o.on === 'wave'); })) return list;
    return list.concat([Object.assign(list[0].do ? { do: 'add', count: 1 } : {}, { picture: 'wave', row: true, own: true })]);
  }
  function ownSea(it, things) {
    var boat = things.filter(function (t) { return BOAT.test(t.picture); })[0], w = boat ? named(boat, it) : it ? 'la barca' : 'the boat';
    return it ? 'Con ' + w + ' ho messo il mare: se non lo vuoi, di\' «togli il mare».' : 'I put the sea under ' + w + ': if you do not want it, say “remove the sea”.';
  }
  // What was named, as a thing to add.
  function asThing(f) {
    return { picture: f.picture, count: f.count, row: !!f.row || f.picture === 'wave' || f.picture === 'grass' || (f.many && f.count < 2 && f.picture !== 'star'), some: f.some || (f.many && f.count < 2 && f.picture === 'star') || undefined };
  }
  function placeIn(p) {
    var r = /\b(?:in alto|in cima|top)\b/.test(p) ? 'top' : /\b(?:in basso|in fondo|bottom)\b/.test(p) ? 'bottom' : '';
    var c = /\b(?:sinistra|left)\b/.test(p) ? 'left' : /\b(?:destra|right)\b/.test(p) ? 'right' : '';
    return (r && c ? r + ' ' + c : r || c) || (/\b(?:al centro|in mezzo|cent(?:er|re)|middle)\b/.test(p) ? 'center' : '');
  }
  // "più a destra" is a shift from where it is, "a destra" is a place.
  function nudge(p) { return /\b(?:piu|un po'?|poco|further|more|a (?:little|bit)|slightly)\s+(?:a |in |verso |to the )*(?:destra|sinistra|alto|basso|su|giu|left|right|up|down)\b/.test(p); }
  var ONTO = /\b(?:su|sul|sullo|sulla|sulle|sui|sopra|in|nel|nella|dentro|on|onto|inside)\b/;
  // A first sentence: what to put on the board.
  function things(text, lang) {
    var p = T.request.plain(text), found = pictures(text, lang), out = [];
    found.forEach(function (f, i) {
      var next = found[i + 1], between = next ? p.slice(f.at, next.at) : '', tail = p.slice(f.at, next ? next.at : p.length);
      var a = asThing(f), x = { picture: f.picture, place: f.scene ? '' : placeIn(tail), row: a.row, some: a.some };
      if (next && !next.scene && ONTO.test(between) && !(inSky(x) && /\b(?:sopra|over|above)\b/.test(between))) x.on = next.picture;   // "la luna sopra la casa" is in the sky
      for (var k = 0; k < (x.row ? 1 : f.count); k++) out.push(Object.assign({}, x));
    });
    return withSea(out, text);
  }
  // A change: the steps it asks for. [] when nothing is understood, and
  // [{ do: 'undo' }] for "go back to the one before".
  function read(text, scene, lang) {
    var p = T.request.plain(text).replace(/\|/g, ',');
    if (/\b(?:torna\w*\s+(?:a\s+)?(?:quell[ao]|com'?e?|indietro|alla)|annulla|come prima|undo|go back|put it back|as it was|previous)\b/.test(p)) return [{ do: 'undo' }];
    var steps = [], cur = scene.things.length === 1 ? scene.things[0].id : null, adding = false;
    p.split(/[,.;]+|\s+(?:e|ed|and|then|poi)\s+/).forEach(function (part) {
      if (!part.trim()) return;
      var here = pictures(part, lang), add = /\b(?:aggiung\w*|mettici|metti (?:un|uno|una|due|tre|anche)\b|add|put (?:a|an|two|three|some)\b)/.test(part);
      var old = here.map(function (f) { return scene.things.filter(function (t) { return t.picture === f.picture || word(t, true) === word({ picture: f.picture }, true); }).pop(); }).filter(Boolean)[0];
      // "aggiungi una stella e un gatto", "togli il cielo", "togli le stelle"
      add = here.length > 0 && (add || (adding && !old && !AWAY.test(part))); adding = add;
      if (AWAY.test(part) && here.some(function (f) { return f.scene || f.many; })) {
        scene.things.forEach(function (t) { if (here.some(function (f) { return f.picture === t.picture || word(t, true) === word({ picture: f.picture }, true); })) steps.push({ do: 'remove', id: t.id }); });
        cur = null; return;
      }
      if (add) {
        here.forEach(function (f) { steps.push(Object.assign({ do: 'add' }, asThing(f), { place: f.scene ? '' : placeIn(part), size: /\b(?:grand\w+|big|large)\b/.test(part) ? 'large' : undefined })); });
        cur = null; return;
      }
      // "metti la volpe sulla barca", both on the board
      var pair = here.map(function (f) { return [f, scene.things.filter(function (t) { return word(t, true) === word({ picture: f.picture }, true); })[0]]; }).filter(function (x) { return x[1]; });
      if (pair.length > 1 && ONTO.test(part.slice(pair[0][0].at, pair[1][0].at))) { steps.push({ do: 'on', id: pair[0][1].id, base: pair[1][1].id }); cur = null; return; }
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
    // Nothing understood, but things that are not there yet are named: "un
    // pinguino", "il tutto sotto un cielo con la luna e le stelle".
    if (!steps.length) wanted(text, lang, scene).filter(function (f) { return !scene.things.some(function (t) { return word(t, true) === word({ picture: f.picture }, true) || t.picture === f.picture; }); }).forEach(function (f) {
      steps.push(Object.assign({ do: 'add', place: '' }, asThing(f)));
    });
    return withSea(steps, text, scene.things);
  }

  T.art = { load: load, restore: restore, create: create, change: change, describe: describe, doc: doc, line: line, caption: caption, things: things, pictures: pictures, known: known, wanted: wanted, withSea: withSea, asThing: asThing, placeIn: placeIn, nudge: nudge, read: read, placeOf: placeOf,
    MAX: MAX, GAP: GAP, PLACES: Object.keys(PLACES), SIZES: Object.keys(SIZES), BY: Object.keys(BY), ROWS: Object.keys(ROWS), where: function (p, lang) { return WHERE[placeOf(p)][lang === 'it' ? 0 : 1]; }, name: function (t, lang) { return word(t, lang === 'it'); }, outline: function (p) { return OUT[p]; } };
})();
