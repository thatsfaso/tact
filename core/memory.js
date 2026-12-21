// Memory game: pairs of cards, each with the same raised picture, its word in
// raised capitals for sighted players and in braille for blind players.
//
// The card is the one in assets/mockups/memory.svg: 70 x 70 mm on a 2 mm
// plate, the top-right corner cut so a shuffled card shows which way is up,
// the picture at the top, the print word in the middle, the braille word
// always in the same place at the bottom left. The back is smooth, so cards
// lying face down all feel the same.
//
// A topic ("frutta", "farm animals") picks a theme; a theme is a list of
// pictures from the library, chosen to feel different from each other under a
// finger, each with its word in Italian and English. Topics with no theme are
// refused with the list of themes, so the interface can ask; nothing is
// invented.
//
// Plain script, no build: needs SHAPE_PATHS (core/pictures.js), window.TACT
// (braille, lettering, doc, request). Runs in Node for the tests.
(function () {
  var T = window.TACT;

  // Word on the card for each picture: [Italian, English].
  var WORDS = {
    apple: ['mela', 'apple'], pear: ['pera', 'pear'], banana: ['banana', 'banana'], cherries: ['ciliegie', 'cherries'],
    grapes: ['uva', 'grapes'], strawberry: ['fragola', 'strawberry'], lemon: ['limone', 'lemon'],
    watermelon: ['anguria', 'watermelon'], pineapple: ['ananas', 'pineapple'],
    cow: ['mucca', 'cow'], pig: ['maiale', 'pig'], sheep: ['pecora', 'sheep'], horse: ['cavallo', 'horse'],
    duck: ['anatra', 'duck'], dog_standing: ['cane', 'dog'], cat_sitting: ['gatto', 'cat'], rabbit: ['coniglio', 'rabbit'],
    mouse: ['topo', 'mouse'], fish: ['pesce', 'fish'], whale: ['balena', 'whale'], turtle: ['tartaruga', 'turtle'],
    boat_sailboat: ['barca', 'boat'], lighthouse: ['faro', 'lighthouse'], wave: ['onda', 'wave'],
    umbrella: ['ombrello', 'umbrella'], sun: ['sole', 'sun'], fox: ['volpe', 'fox'], owl: ['gufo', 'owl'],
    deer: ['cervo', 'deer'], squirrel: ['scoiattolo', 'squirrel'], hedgehog: ['riccio', 'hedgehog'], bear: ['orso', 'bear'],
    wolf: ['lupo', 'wolf'], mushroom: ['fungo', 'mushroom'], tree_simple: ['albero', 'tree'], snail: ['lumaca', 'snail'],
    leaf: ['foglia', 'leaf'], butterfly: ['farfalla', 'butterfly'], bee: ['ape', 'bee'], ladybug: ['coccinella', 'ladybird'],
    frog: ['rana', 'frog'], flower_simple: ['fiore', 'flower'], castle_tower: ['castello', 'castle'], crown: ['corona', 'crown'],
    dragon: ['drago', 'dragon'], unicorn: ['unicorno', 'unicorn'], princess: ['principessa', 'princess'], king: ['re', 'king'],
    queen: ['regina', 'queen'], witch: ['strega', 'witch'], fairy: ['fata', 'fairy'], magic_wand: ['bacchetta', 'wand'],
    knight: ['cavaliere', 'knight'], wizard: ['mago', 'wizard'], treasure_chest: ['tesoro', 'treasure'], sword: ['spada', 'sword'],
    mermaid: ['sirena', 'mermaid'], ghost: ['fantasma', 'ghost'], moon: ['luna', 'moon'], star: ['stella', 'star'],
    cloud: ['nuvola', 'cloud'], rocket: ['razzo', 'rocket'], rainbow: ['arcobaleno', 'rainbow'], airplane: ['aereo', 'plane'],
    kite: ['aquilone', 'kite'], balloon: ['palloncino', 'balloon'], snowflake: ['neve', 'snowflake'], bird_flying: ['uccello', 'bird'],
    car_simple: ['auto', 'car'], bicycle: ['bicicletta', 'bicycle'], train_simple: ['treno', 'train'], ball: ['palla', 'ball'],
    teddy_bear: ['orsetto', 'teddy'], robot: ['robot', 'robot'], gift: ['regalo', 'gift'], book: ['libro', 'book'],
    bell: ['campana', 'bell'], candle: ['candela', 'candle'], lantern: ['lanterna', 'lantern'], mountain: ['montagna', 'mountain'],
    elephant: ['elefante', 'elephant'], lion: ['leone', 'lion'], monkey: ['scimmia', 'monkey'], snake: ['serpente', 'snake'],
    penguin: ['pinguino', 'penguin'], dinosaur: ['dinosauro', 'dinosaur'], heart: ['cuore', 'heart'], key: ['chiave', 'key'],
    racket: ['racchetta', 'racket'], trophy: ['coppa', 'trophy'], medal: ['medaglia', 'medal'], whistle: ['fischietto', 'whistle'],
    jersey: ['maglia', 'shirt'], hoop: ['canestro', 'hoop'], bowling_pin: ['birillo', 'bowling pin'], roller_skate: ['pattino', 'skate'],
    goal: ['porta', 'goal'], sneaker: ['scarpa', 'shoe'], pencil: ['matita', 'pencil'], scissors: ['forbici', 'scissors'],
    ruler: ['righello', 'ruler'], backpack: ['zaino', 'backpack'], notebook: ['quaderno', 'notebook'], globe: ['mappamondo', 'globe'],
    clock: ['orologio', 'clock'], paintbrush: ['pennello', 'paintbrush'], calculator: ['calcolatrice', 'calculator'], guitar: ['chitarra', 'guitar'],
    violin: ['violino', 'violin'], piano: ['pianoforte', 'piano'], drum: ['tamburo', 'drum'], trumpet: ['tromba', 'trumpet'],
    flute: ['flauto', 'recorder'], harp: ['arpa', 'harp'], maracas: ['maracas', 'maracas'], xylophone: ['xilofono', 'xylophone'],
    music_note: ['nota', 'note'], triangle: ['triangolo', 'triangle'], microphone: ['microfono', 'microphone'], house_simple: ['casa', 'house'],
    hat_pirate: ['cappello', 'hat'], pumpkin: ['zucca', 'pumpkin'], swan: ['cigno', 'swan'], mirror: ['specchio', 'mirror'],
    bridge: ['ponte', 'bridge']
  };
  Object.keys(PICTURE_WORDS.it).forEach(function (id) { WORDS[id] = [PICTURE_WORDS.it[id][0], PICTURE_WORDS.en[id][0]]; });

  // Themes, most specific first: "animali del bosco" is the forest, not every
  // animal. stems: the start of the words that call the theme, without accents.
  var THEMES = [
    { id: 'fruit', name: ['frutta', 'fruit'], stems: ['frutt', 'fruit'],
      shapes: ['apple', 'pear', 'banana', 'cherries', 'grapes', 'strawberry', 'lemon', 'watermelon', 'pineapple'] },
    { id: 'farm', name: ['fattoria', 'farm'], stems: ['fattori', 'farm', 'campagn', 'stall', 'barn'],
      shapes: ['cow', 'pig', 'sheep', 'horse', 'duck', 'dog_standing', 'cat_sitting', 'rabbit', 'mouse', 'hen', 'rooster', 'donkey', 'goat', 'chick', 'turkey', 'bull', 'tractor'] },
    { id: 'sea', name: ['mare', 'sea'], stems: ['mare', 'marin', 'ocean', 'spiagg', 'sea', 'beach'],
      shapes: ['fish', 'whale', 'turtle', 'boat_sailboat', 'lighthouse', 'wave', 'umbrella', 'sun', 'dolphin', 'octopus', 'crab', 'starfish', 'shark', 'seal', 'jellyfish', 'shell'] },
    { id: 'forest', name: ['bosco', 'forest'], stems: ['bosc', 'forest', 'selv', 'wood'],
      shapes: ['fox', 'owl', 'deer', 'squirrel', 'hedgehog', 'bear', 'wolf', 'mushroom', 'tree_simple', 'snail'] },
    { id: 'garden', name: ['giardino', 'garden'], stems: ['giardin', 'insett', 'prat', 'garden', 'insect', 'bug', 'meadow'],
      shapes: ['butterfly', 'bee', 'ladybug', 'snail', 'frog', 'flower_simple', 'leaf', 'mushroom'] },
    { id: 'fairy', name: ['fiabe', 'fairy tales'], stems: ['fiab', 'favol', 'magi', 'castell', 'princip', 'fairy', 'magic', 'castle', 'princess', 'prince', 'knight', 'cavalier'],
      shapes: ['castle_tower', 'crown', 'dragon', 'unicorn', 'princess', 'king', 'witch', 'fairy', 'magic_wand', 'knight', 'wizard', 'treasure_chest', 'mermaid', 'queen'] },
    { id: 'sky', name: ['cielo', 'sky'], stems: ['ciel', 'spazi', 'stell', 'pianet', 'sky', 'space', 'star', 'planet'],
      shapes: ['sun', 'moon', 'star', 'cloud', 'rocket', 'rainbow', 'airplane', 'kite', 'snowflake', 'bird_flying'] },
    { id: 'vehicles', name: ['mezzi di trasporto', 'vehicles'], stems: ['mezz', 'trasport', 'veicol', 'viagg', 'vehicle', 'transport', 'travel'],
      shapes: ['car_simple', 'bicycle', 'airplane', 'train_simple', 'rocket', 'boat_sailboat', 'bus', 'truck', 'helicopter', 'tractor', 'ship', 'motorcycle', 'submarine'] },
    { id: 'jobs', name: ['mestieri', 'jobs'], stems: ['mestier', 'profession', 'job', 'occupation'],
      shapes: ['teacher', 'doctor', 'chef', 'firefighter', 'farmer', 'mail_carrier', 'police_officer', 'hairdresser', 'builder', 'painter', 'gardener', 'waiter', 'mechanic', 'scientist'] },
    { id: 'sport', name: ['sport', 'sport'], stems: ['sport', 'calci', 'tennis', 'basket', 'palestr', 'atlet', 'olimpi', 'football', 'soccer', 'gym'],
      shapes: ['ball', 'racket', 'whistle', 'jersey', 'goal', 'trophy', 'sneaker', 'hoop', 'medal', 'bowling_pin', 'roller_skate', 'bicycle'] },
    { id: 'school', name: ['scuola', 'school'], stems: ['scuol', 'scolast', 'cancelleri', 'school', 'classroom', 'stationer'],
      shapes: ['pencil', 'book', 'scissors', 'backpack', 'ruler', 'notebook', 'clock', 'globe', 'paintbrush', 'calculator'] },
    { id: 'music', name: ['musica', 'music'], stems: ['music', 'strument', 'orchestr', 'instrument', 'orchestra'],
      shapes: ['guitar', 'drum', 'trumpet', 'piano', 'violin', 'flute', 'maracas', 'xylophone', 'harp', 'triangle', 'bell', 'microphone', 'music_note'] },
    { id: 'toys', name: ['giocattoli', 'toys'], stems: ['giocattol', 'giochi', 'toy'],
      shapes: ['ball', 'balloon', 'kite', 'teddy_bear', 'robot', 'gift', 'book', 'bell'] },
    { id: 'christmas', name: ['Natale', 'Christmas'], stems: ['natal', 'christmas', 'xmas', 'invern', 'winter'],
      shapes: ['gift', 'bell', 'star', 'candle', 'snowflake', 'tree_simple', 'lantern', 'heart'] },
    { id: 'animals', name: ['animali', 'animals'], stems: ['animal', 'besti', 'zoo'],
      shapes: ['cat_sitting', 'dog_standing', 'horse', 'elephant', 'lion', 'bear', 'rabbit', 'fish', 'bird_flying', 'turtle',
        'frog', 'duck', 'owl', 'monkey', 'snake', 'whale', 'penguin', 'fox', 'cow', 'pig', 'sheep', 'dinosaur', 'giraffe', 'zebra', 'tiger', 'crocodile', 'kangaroo', 'panda', 'camel', 'rhino', 'hippo', 'dolphin', 'parrot'] },
    { id: 'nature', name: ['natura', 'nature'], stems: ['natur'],
      shapes: ['tree_simple', 'flower_simple', 'leaf', 'sun', 'moon', 'cloud', 'mountain', 'rainbow', 'mushroom', 'wave'] }
  ];
  var DEFAULT_PAIRS = 8, MIN_PAIRS = 2;

  function findTheme(topic) {
    var words = T.request.plain(topic || '').split(/[^a-z]+/).filter(Boolean);
    for (var i = 0; i < THEMES.length; i++) {
      var th = THEMES[i];
      if (words.some(function (w) { return th.stems.some(function (s) { return w.indexOf(s) === 0; }); })) return th;
    }
    return null;
  }

  // ── The card, as in the mockup (mm, origin bottom left) ────────────────────
  var CARD = 70, RADIUS = 4, CUT = 7, THICK = 2.0, CELLS = 10;   // 10 cells end 3.9 mm from the edge
  var BRAILLE_X = 8.8, BRAILLE_Y = 8.8;     // first dot of the last line
  var PRINT_CAP = 5.5, PRINT_Y = 23, PRINT_MAX_W = CARD - 12;
  var PIC = { x: 15, y: 31.5, w: 40, h: 32.5 };   // 2.5 mm above the print

  function card(word, shape, lang, grade, number) {
    var cells = T.doc.translate(word, lang, grade), shown = null;
    var rows = T.doc.wrapCells(cells, CELLS), lines = Math.min(rows.length, 2), up = (lines - 1) * 10;
    // A longer name goes on two lines: at a space, or with a braille hyphen,
    // never cut bare. One cell wider than the text, so nothing wraps again.
    if (rows.length > 1) rows.forEach(function (l, i) { shown = (shown || []).concat(i ? ['BR'] : [], l); });
    var cap = Math.min(PRINT_CAP, PRINT_CAP * PRINT_MAX_W / T.lettering.measure(word, PRINT_CAP));
    var widths = []; for (var i = 0; i < lines; i++) widths.push(shown ? CELLS + 1 : CELLS);
    return {
      number: number, size_mm: [CARD, CARD], corner_radius_mm: RADIUS, cut_corner_mm: CUT, thickness_mm: THICK,
      elements: [
        { type: 'shape', shape: shape, src: 'shapes/' + SHAPE_PATHS[shape] + '.svg',
          x_mm: PIC.x, y_mm: PIC.y + up, w_mm: PIC.w, h_mm: PIC.h - up, height_mm: T.mesh.ILL_ABOVE },
        { type: 'print', text: word, x_mm: CARD / 2, y_mm: PRINT_Y + up, cap_mm: cap, align: 'center' },
        shown ? { type: 'braille', role: 'word', text: word, cells: shown, x_mm: BRAILLE_X, y_mm: BRAILLE_Y + up, line_widths: widths }
              : { type: 'braille', role: 'word', text: word, x_mm: BRAILLE_X, y_mm: BRAILLE_Y + up, line_widths: widths }
      ],
      visual_layer: []
    };
  }

  // opts: { topic, pairs, language, grade, source }, or cards: [{ shape, name }]
  // chosen by someone else (a model, core/mind.js) instead of a theme
  // → { ok: true, doc, theme, pairs, asked } or { ok: false, reason, themes }
  function build(opts) {
    var lang = opts.language === 'en' ? 'en' : 'it', li = lang === 'it' ? 0 : 1;
    var grade = lang === 'en' && opts.grade === 2 ? 2 : 1;
    var chosen = opts.cards && opts.cards.length >= MIN_PAIRS ? opts.cards : null;   // [{ shape, name }]
    var th = chosen ? { id: 'custom', name: [opts.topic || '', opts.topic || ''], shapes: chosen.map(function (c) { return c.shape; }) }
                    : opts.none ? null : findTheme(opts.topic);
    var themes = THEMES.map(function (t) { return t.name[li]; });
    if (!th) return { ok: false, reason: opts.topic ? 'unknown_topic' : 'no_topic', themes: themes };
    var asked = opts.pairs || (chosen ? chosen.length : DEFAULT_PAIRS);
    var n = Math.max(MIN_PAIRS, Math.min(asked, th.shapes.length));
    var doc = {
      version: T.doc.VERSION, module: 'memory', language: lang, braille_grade: grade,
      title: 'memory ' + th.name[li],
      source: { kind: (opts.source && opts.source.kind) || 'idea', text: (opts.source && opts.source.text) || opts.topic || '' },
      review: { status: 'pending' },
      print: { orientation: 'standing' },
      game: { theme: th.id, pairs: n },
      pages: []
    };
    th.shapes.slice(0, n).forEach(function (shape, k) {
      var word = chosen ? chosen[k].name : WORDS[shape][li];
      for (var copy = 0; copy < 2; copy++) {
        var page = card(word, shape, lang, grade, doc.pages.length + 1);
        page.pair = k;
        doc.pages.push(page);
      }
    });
    return { ok: true, doc: doc, theme: th.id, pairs: n, asked: asked };
  }

  // From what TACT.request.read() returned.
  function fromRequest(req, opts) {
    opts = opts || {};
    var pairs = null;
    if (req.count) pairs = req.count.unit === 'cards' ? Math.ceil(req.count.n / 2) : req.count.n;
    return build({ topic: req.topic, pairs: pairs, cards: req.cards, none: req.none, language: req.language, grade: opts.grade,
      source: { kind: opts.sourceKind || 'idea', text: req.text } });
  }

  window.TACT.memory = { build: build, fromRequest: fromRequest, findTheme: findTheme, THEMES: THEMES, WORDS: WORDS,
    CARD: { size: CARD, radius: RADIUS, cut: CUT, thickness: THICK, cells: CELLS } };
})();
