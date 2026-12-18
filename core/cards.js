// Collectible cards: a picture and a name on the front, three short facts in
// braille and the number in the series on the back.
//
// The card is the one in assets/mockups/collectible.svg: 70 x 100 mm on a 2 mm
// plate, the top-right corner cut (top left on the back) so it shows which way
// is up. Front: a picture as large as the card allows, the name in raised
// capitals and in braille at the bottom left. Back: up to 7 lines of 9 braille
// cells, 10 mm apart as on a story page, the number in raised print at the
// bottom left and in braille at the bottom right. It is printed standing up,
// because both faces are raised.
//
// A topic ("animali del bosco", "farm animals") picks a series, a list of
// pictures from the library. The facts are written here, short enough for the
// card, and are elementary; nobody has reviewed them yet, so a document starts
// with review: pending like every other. A topic with no series is refused with
// the list of series, so the interface can ask. A person, or a model the
// person then checks, can give other cards: build({ cards: [{ name, shape,
// facts }] }).
//
// Plain script, no build: needs SHAPE_PATHS (core/pictures.js), window.TACT
// (braille, lettering, doc, request, memory for the names). Runs in Node.
(function () {
  var T = window.TACT, WORDS = T.memory.WORDS;

  // Three facts for each picture: { it: [...], en: [...] }.
  var FACTS = {
    fox: { it: ['vive nel bosco', 'esce di notte', 'mangia frutti e topi'], en: ['lives in the woods', 'hunts at night', 'eats mice'] },
    owl: { it: ['vola senza rumore', 'caccia di notte', 'ha occhi grandi'], en: ['flies in silence', 'hunts at night', 'has big eyes'] },
    deer: { it: ['mangia foglie', 'corre e salta', 'il maschio ha corna'], en: ['eats leaves', 'runs and leaps', 'males have antlers'] },
    squirrel: { it: ['sta sugli alberi', 'mangia noci', 'ha la coda folta'], en: ['climbs trees', 'eats nuts', 'has a bushy tail'] },
    hedgehog: { it: ['ha aculei sul dorso', 'si chiude a palla', "d'inverno dorme"], en: ['has sharp spines', 'rolls into a ball', 'sleeps in winter'] },
    bear: { it: ['è grande e forte', 'mangia bacche e miele', "d'inverno dorme"], en: ['big and strong', 'eats berries and honey', 'sleeps in winter'] },
    wolf: { it: ['vive in branco', 'ulula di notte', 'caccia con gli altri'], en: ['lives in a pack', 'howls at night', 'hunts with others'] },

    cow: { it: ['mangia erba', 'ci dà il latte', 'dice muu'], en: ['eats grass', 'gives us milk', 'says moo'] },
    pig: { it: ['annusa col muso', 'ama il fango', 'dice oink'], en: ['sniffs with its snout', 'loves mud', 'says oink'] },
    sheep: { it: ['ha il pelo di lana', 'vive in gregge', 'dice bee'], en: ['has a wool coat', 'lives in a flock', 'says baa'] },
    horse: { it: ['corre al galoppo', 'mangia fieno', 'dorme in piedi'], en: ['gallops fast', 'eats hay', 'can sleep standing'] },
    duck: { it: ['nuota e vola', 'ha il becco largo', 'dice qua qua'], en: ['swims and flies', 'has a wide beak', 'says quack'] },
    dog_standing: { it: ['ha un gran fiuto', 'fa la guardia', 'dice bau'], en: ['has a great nose', 'guards the house', 'says woof'] },
    cat_sitting: { it: ['vede bene al buio', 'fa le fusa', 'si lava da solo'], en: ['sees well in the dark', 'purrs', 'washes itself'] },
    rabbit: { it: ['ha orecchie lunghe', 'scava tane', 'salta veloce'], en: ['has long ears', 'digs burrows', 'hops fast'] },
    mouse: { it: ['è piccolo e svelto', 'rosicchia semi', 'ha la coda lunga'], en: ['small and quick', 'gnaws seeds', 'has a long tail'] },

    fish: { it: ['vive in acqua', 'respira con le branchie', 'nuota con le pinne'], en: ['lives in water', 'breathes with gills', 'swims with fins'] },
    whale: { it: ['è un mammifero', 'respira aria', 'è enorme'], en: ['is a mammal', 'breathes air', 'is huge'] },
    turtle: { it: ['ha il guscio', 'cammina piano', 'vive a lungo'], en: ['has a hard shell', 'walks slowly', 'lives very long'] },
    penguin: { it: ['non sa volare', 'nuota benissimo', 'vive sulle coste'], en: ['cannot fly', 'swims very well', 'lives by the sea'] },

    butterfly: { it: ['nasce bruco', 'ha quattro ali', 'beve nettare'], en: ['has four wings', 'drinks nectar', 'tastes with its feet'] },
    bee: { it: ['fa il miele', 'vola di fiore in fiore', "vive in un'arnia"], en: ['makes honey', 'visits flowers', 'lives in a hive'] },
    ladybug: { it: ['è rossa a puntini', 'mangia afidi', 'ha sei zampe'], en: ['is red with spots', 'eats aphids', 'has six legs'] },
    snail: { it: ['porta la casa', 'striscia piano', 'esce con la pioggia'], en: ['carries its shell', 'moves slowly', 'comes out in rain'] },
    frog: { it: ['salta lontano', 'nasce girino', 'dice cra cra'], en: ['leaps far', 'starts as a tadpole', 'croaks'] },

    elephant: { it: ['usa il naso come una mano', 'ha grandi orecchie', 'mangia piante'], en: ['its nose works as a hand', 'has big ears', 'eats plants'] },
    lion: { it: ['ruggisce', 'il maschio ha la criniera', 'vive in branco'], en: ['roars', 'males have a mane', 'lives in a pride'] },
    monkey: { it: ['sale sugli alberi', 'ama la frutta', 'usa bene le mani'], en: ['climbs trees', 'likes fruit', 'has clever hands'] },
    snake: { it: ['non ha zampe', 'striscia', 'cambia la pelle'], en: ['has no legs', 'slides along', 'sheds its skin'] },
    bird_flying: { it: ['ha le ali', 'fa il nido', 'canta al mattino'], en: ['has wings', 'builds a nest', 'sings at dawn'] },
    dinosaur: { it: ['visse molto tempo fa', 'nasceva da un uovo', 'è estinto'], en: ['lived long ago', 'hatched from an egg', 'is extinct'] },

    apple: { it: ['ha la buccia liscia', 'è croccante', 'ha dentro i semi'], en: ['has smooth skin', 'is crunchy', 'has seeds inside'] },
    pear: { it: ['è stretta in alto', 'è dolce e succosa', 'ha il picciolo'], en: ['narrow at the top', 'sweet and juicy', 'has a stem'] },
    banana: { it: ['è lunga e curva', 'si sbuccia', 'dentro è morbida'], en: ['long and curved', 'has a thick peel', 'is soft inside'] },
    cherries: { it: ['stanno a coppie', 'sono piccole', 'hanno un nocciolo'], en: ['hang in pairs', 'small and round', 'have a stone'] },
    grapes: { it: ['cresce a grappoli', 'ha tanti acini', 'si fa il vino'], en: ['grow in bunches', 'small and juicy', 'make wine'] },
    strawberry: { it: ['profuma molto', 'ha i semi fuori', 'cresce in basso'], en: ['smells sweet', 'has seeds outside', 'grows low down'] },
    lemon: { it: ['è molto aspro', 'ha la buccia ruvida', 'profuma'], en: ['is very sour', 'has a rough peel', 'smells fresh'] },
    watermelon: { it: ['è grande e pesante', 'è piena di acqua', 'si mangia fresca'], en: ['big and heavy', 'full of water', 'eaten in summer'] },
    pineapple: { it: ['ha la buccia che punge', 'ha un ciuffo', 'è dolce e aspro'], en: ['has a spiky skin', 'has a leafy top', 'sweet and sour'] },

    sun: { it: ['è una stella', 'ci dà luce e calore', 'è enorme'], en: ['is a star', 'gives us light and heat', 'is huge'] },
    moon: { it: ['è un satellite', 'riflette il sole', 'si vede di notte'], en: ['goes around us', 'reflects the sun', 'seen at night'] },
    star: { it: ['è un sole lontano', 'fa luce da sola', 'si vede di notte'], en: ['is a far away sun', 'makes its own light', 'seen at night'] },
    cloud: { it: ['è fatta di gocce', 'porta la pioggia', 'va col vento'], en: ['is made of drops', 'brings rain', 'moves with the wind'] },
    rainbow: { it: ['nasce da sole e pioggia', 'è un arco', 'ha tanti colori'], en: ['comes from sun and rain', 'is an arc', 'has many colours'] },
    snowflake: { it: ['ha sei punte', 'è di ghiaccio', 'cade piano'], en: ['has six points', 'is made of ice', 'falls slowly'] }
  };

  // Series, most specific first. stems: the start of the words that call it,
  // without accents, as in core/memory.js.
  var SERIES = [
    { id: 'forest', name: ['animali del bosco', 'forest animals'], stems: ['bosc', 'forest', 'selv', 'wood'],
      shapes: ['fox', 'owl', 'deer', 'squirrel', 'hedgehog', 'bear', 'wolf'] },
    { id: 'farm', name: ['animali della fattoria', 'farm animals'], stems: ['fattori', 'farm', 'campagn', 'stall', 'barn'],
      shapes: ['cow', 'pig', 'sheep', 'horse', 'duck', 'dog_standing', 'cat_sitting', 'rabbit', 'mouse'] },
    { id: 'sea', name: ['animali del mare', 'sea animals'], stems: ['mare', 'marin', 'ocean', 'sea', 'acqua'],
      shapes: ['fish', 'whale', 'turtle', 'penguin'] },
    { id: 'insects', name: ['insetti', 'insects'], stems: ['insett', 'insect', 'bug'],
      shapes: ['butterfly', 'bee', 'ladybug'] },
    { id: 'garden', name: ['animali del giardino', 'garden animals'], stems: ['giardin', 'prat', 'garden', 'meadow'],
      shapes: ['butterfly', 'bee', 'ladybug', 'snail', 'frog', 'hedgehog', 'bird_flying'] },
    { id: 'fruit', name: ['frutta', 'fruit'], stems: ['frutt', 'fruit'],
      shapes: ['apple', 'pear', 'banana', 'cherries', 'grapes', 'strawberry', 'lemon', 'watermelon', 'pineapple'] },
    { id: 'sky', name: ['cielo', 'sky'], stems: ['ciel', 'sky', 'meteo', 'weather'],
      shapes: ['sun', 'moon', 'star', 'cloud', 'rainbow', 'snowflake'] },
    { id: 'animals', name: ['animali', 'animals'], stems: ['animal', 'besti', 'zoo', 'savan'],
      shapes: ['elephant', 'lion', 'monkey', 'snake', 'penguin', 'bear', 'horse', 'whale', 'turtle', 'owl', 'dinosaur', 'cat_sitting',
        'dog_standing', 'rabbit', 'fox', 'frog', 'butterfly', 'duck', 'cow', 'sheep', 'pig', 'fish', 'bird_flying', 'squirrel', 'wolf'] }
  ];
  var DEFAULT_CARDS = 12;

  function topicWords(topic) { return T.request.plain(topic || '').split(/[^a-z]+/).filter(Boolean); }
  function findSeries(topic) {
    var words = topicWords(topic);
    for (var i = 0; i < SERIES.length; i++) {
      var s = SERIES[i];
      if (words.some(function (w) { return s.stems.some(function (st) { return w.indexOf(st) === 0; }); })) return s;
    }
    return null;
  }
  // "carte della volpe e del gufo": the pictures named in the topic, in order.
  function namedShapes(topic, li) {
    var out = [];
    topicWords(topic).forEach(function (w) {
      Object.keys(FACTS).forEach(function (shape) {
        if (T.request.plain(WORDS[shape][li]) === w && out.indexOf(shape) < 0) out.push(shape);
      });
    });
    return out;
  }

  // ── The card, as in the mockup (mm, origin bottom left of each face) ───────
  var W = 70, H = 100, RADIUS = 4, CUT = 7, THICK = 2.0, LINE = 10;
  var X = 8.8, BOTTOM = 9.8;                  // first dot of the last line, on both faces
  var NAME_CELLS = 10, NAME_CAP = 6, NAME_Y = 27, NAME_MAX_W = W - 12;
  var PIC = { x: 8, y: 37, w: 54, h: 56 };
  var FACT_CELLS = 9, FACT_LINES = 7, FACT_TOP = 84.2;   // bottom dot row of the first line
  var NUMBER_CAP = 5, NUMBER_Y = 9;

  var wrap = T.doc.wrapCells;
  // The facts that fit on the back as they are: whole words, seven lines in all.
  function fitFacts(facts, lang, grade) {
    var rows = 0;
    return facts.filter(function (f) {
      var lines = wrap(T.doc.translate(f, lang, grade || 1), FACT_CELLS);
      if (lines.some(function (l) { return l.indexOf(T.doc.HYPHEN) >= 0; }) || rows + lines.length > FACT_LINES) return false;
      rows += lines.length;
      return true;
    });
  }
  // A name that fits on a card: two lines of braille.
  function fitName(name, lang, grade) { return wrap(T.doc.translate(name, lang, grade || 1), NAME_CELLS).length <= 2; }
  // Lines as one braille element. The element is one cell wider than the text,
  // so the layout never wraps a line that is already cut to size.
  function braille(role, text, lines, y, max, room) {
    var cells = [];
    lines.forEach(function (l, i) { if (i) cells.push('BR'); cells = cells.concat(l); });
    var widths = [];
    for (var i = 0; i < Math.max(1, Math.min(lines.length, room)); i++) widths.push(max + 1);
    return { type: 'braille', role: role, text: text, cells: cells, x_mm: X, y_mm: y, line_widths: widths };
  }

  function card(c, number, lang, grade) {
    var name = wrap(T.doc.translate(c.name, lang, grade), NAME_CELLS), two = name.length > 1;
    // A name on two braille lines moves the print up 4 mm and the picture 3.
    var up = two ? 4 : 0, picUp = two ? 3 : 0;
    var cap = T.lettering.fitCap(c.name, NAME_CAP, PIC.y + picUp - NAME_Y - up - 1.5);
    cap = Math.min(cap, cap * NAME_MAX_W / T.lettering.measure(c.name, cap));
    var front = [];
    if (c.shape) front.push({ type: 'shape', shape: c.shape, src: 'shapes/' + SHAPE_PATHS[c.shape] + '.svg',
      x_mm: PIC.x, y_mm: PIC.y + picUp, w_mm: PIC.w, h_mm: PIC.h - picUp, height_mm: T.mesh.ILL_ABOVE });
    front.push({ type: 'print', text: c.name, x_mm: W / 2, y_mm: NAME_Y + up, cap_mm: cap, align: 'center' });
    front.push(braille('name', c.name, name, BOTTOM + (two ? LINE : 0), NAME_CELLS, 2));

    var back = [], row = 0;
    c.facts.forEach(function (fact) {
      var lines = wrap(T.doc.translate(fact, lang, grade), FACT_CELLS);
      back.push(braille('fact', fact, lines, FACT_TOP - row * LINE, FACT_CELLS, FACT_LINES - row));
      row += lines.length;
    });
    var num = T.doc.translate(String(number), lang, grade);
    back.push({ type: 'print', text: String(number), x_mm: 8.5, y_mm: NUMBER_Y, cap_mm: NUMBER_CAP, align: 'left' });
    // the last cell ends 8 mm from the edge, where a story page has its number
    back.push({ type: 'braille', role: 'number', cells: num, x_mm: W - 8 - 0.8 - 2.5 - (num.length - 1) * 6, y_mm: BOTTOM, line_widths: [num.length] });
    return {
      number: number, size_mm: [W, H], corner_radius_mm: RADIUS, cut_corner_mm: CUT, thickness_mm: THICK,
      elements: front, back: { elements: back }, visual_layer: []
    };
  }

  // opts: { topic, count, cards, title, language, grade, source }
  // → { ok: true, doc, series, count, asked } or { ok: false, reason, series }
  function build(opts) {
    var lang = opts.language === 'en' ? 'en' : 'it', li = lang === 'it' ? 0 : 1;
    var grade = lang === 'en' && opts.grade === 2 ? 2 : 1;
    var list, id = 'custom', title = opts.title || opts.topic || '';
    if (opts.cards && opts.cards.length) {
      list = opts.cards.map(function (c) {
        return { name: String(c.name || '').trim(), shape: SHAPE_PATHS[c.shape] ? c.shape : null,
          facts: (c.facts || []).map(function (f) { return String(f).trim(); }).filter(Boolean) };
      });
      if (list.some(function (c) { return !c.name; })) return { ok: false, reason: 'no_name', series: [] };
    } else {
      var s = opts.none ? null : findSeries(opts.topic), shapes = s ? s.shapes : opts.none ? [] : namedShapes(opts.topic, li);
      if (!shapes.length) {
        return { ok: false, reason: opts.topic ? 'unknown_topic' : 'no_topic', series: SERIES.map(function (x) { return x.name[li]; }) };
      }
      if (s) { id = s.id; title = s.name[li]; }
      list = shapes.slice(0, Math.max(1, opts.count || DEFAULT_CARDS)).map(function (shape) {
        return { name: WORDS[shape][li], shape: shape, facts: FACTS[shape][lang] };
      });
    }
    var doc = {
      version: T.doc.VERSION, module: 'cards', language: lang, braille_grade: grade,
      title: (lang === 'it' ? 'carte ' : 'cards ') + title,
      source: { kind: (opts.source && opts.source.kind) || 'idea', text: (opts.source && opts.source.text) || opts.topic || '' },
      review: { status: 'pending' },
      print: { orientation: 'standing' },
      series: { id: id, total: list.length },
      pages: list.map(function (c, i) { return card(c, i + 1, lang, grade); })
    };
    return { ok: true, doc: doc, series: id, count: list.length, asked: opts.count || null };
  }

  // From what TACT.request.read() returned.
  function fromRequest(req, opts) {
    opts = opts || {};
    return build({ topic: req.topic, cards: req.cards, none: req.none, count: req.count && req.count.n, language: req.language, grade: opts.grade,
      source: { kind: opts.sourceKind || 'idea', text: req.text } });
  }

  window.TACT.cards = { build: build, fitFacts: fitFacts, fitName: fitName, fromRequest: fromRequest, findSeries: findSeries, SERIES: SERIES, FACTS: FACTS,
    CARD: { width: W, height: H, thickness: THICK, name_cells: NAME_CELLS, fact_cells: FACT_CELLS, fact_lines: FACT_LINES } };
})();
