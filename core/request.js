// What the person asked for, read from the sentence they spoke or typed.
//
// The first screen of Tact has no menu: "a memory game with farm animals",
// "labels for salt, pepper and sugar" or "collectible cards of forest animals"
// choose the module by themselves, and anything else is a story, as always.
// This file reads that sentence with plain word rules, in Italian and English:
// no model, no network, the same answer every time, and a test on real
// sentences (tests/request). A model is only needed later, when a sentence
// is unclear, and the interface then asks the person rather than guessing.
//
//   TACT.request.read("un memory di frutta con 6 coppie", "it")
//   → { kind: 'memory', confidence: 'sure', topic: 'frutta', items: [],
//       count: { n: 6, unit: 'pairs' }, language: 'it', missing: [] }
//
// kind: story | memory | labels | cards | sheet | art. confidence: 'sure' (a clear word such
// as "memory" or "etichette"), 'guess' (a loose one, such as "cards") or
// 'default' (nothing matched: a story). missing: what the module still needs
// ('topic' for memory and cards, 'items' for labels, 'idea' when nothing but
// "create me some..." was said). unsure: the words of the labels were guessed
// from a list with no commas, so the interface shows them before making them.
//
// Most sentences are spoken, so: "ehm", "vorrei" and "creami" are not content,
// a "|" is a pause (core/listen.js), and a list often has no commas.
(function () {
  // Lower case with the accents taken off, one character for one, so that a
  // position in the plain text is the same position in the original.
  var PLAIN = { 'à': 'a', 'á': 'a', 'â': 'a', 'ä': 'a', 'è': 'e', 'é': 'e', 'ê': 'e', 'ë': 'e', 'ì': 'i', 'í': 'i', 'î': 'i', 'ï': 'i',
    'ò': 'o', 'ó': 'o', 'ô': 'o', 'ö': 'o', 'ù': 'u', 'ú': 'u', 'û': 'u', 'ü': 'u', '’': "'", '‘': "'" };
  function plain(s) {
    return s.toLowerCase().replace(/[àáâäèéêëìíîïòóôöùúûü’‘]/g, function (c) { return PLAIN[c]; });
  }

  var STORY = /^(?:(?:una|la|un|uno|a|an|the)\s+)?(?:storia|storiella|favola|fiaba|racconto|story|tale|fairy\s*tale)\b|^(?:raccontami|racconta|raccontare|tell\s+me)\b/;
  // Words that ask, greet or hesitate: not what the thing is about.
  var ASK_SET = {};
  ('creami crea crei creare giocare crearmi creamele fammi fai fa fare farmi facciamo facci vorrei voglio volevo vorremmo mi ci servono serve servirebbero servirebbe ' +
    'puoi potresti potrei posso dammi prepara preparami preparare stampa stampami stampare genera generami generare scrivi scrivimi scrivere scrivermi ' +
    'bisogno ho avere avrei favore grazie ciao tact ok okay allora ehm eh beh ecco cioe diciamo insomma senti ascolta si poi magari qualche facessi faccia facesse ' +
    'create make making to play me i want wanted need would like i\'d can could you give please print generate get let\'s have hello hi hey um uh well so write thanks just')
    .split(' ').forEach(function (w) { ASK_SET[w] = true; });
  var KINDS = [
    { kind: 'memory', sure: true, re: /(?:\b(?:un|il|a|the)\s+)?(?:\bgioco\s+(?:del\s+|della\s+|di\s+)?(?:memory|memoria)\b|\bmemory\s+game\b|\bgioco\s+delle\s+coppie\b|\b(?:matching|pairs|concentration)\s+game\b)/ },
    // In Italian "memory" is always the game. In English it is also a common
    // word ("a fox who forgot her memory"), so alone it counts only first.
    { kind: 'memory', sure: true, lang: 'it', re: /(?:\b(?:un|il)\s+)?\bmemory\b/ },
    { kind: 'memory', sure: true, lang: 'en', re: /^\s*(?:(?:a|the)\s+)?memory\b|\bplay\s+(?:a\s+)?memory\b/ },
    { kind: 'labels', sure: true, re: /(?:\b(?:delle|le|some|the|my)\s+)?\b(?:un'|una\s+|an?\s+)?(?:etichett[ae]|cartellin[io]|targhett[ae]|etichettare|etichettarmi|labels?)\b/ },
    // Braille to look things up in: a recipe, a list, instructions (core/sheet.js).
    { kind: 'sheet', sure: true, re: /(?:\b(?:una|la|le|delle|a|the)\s+)?\b(?:sched[ae]|scheda\s+braille|foglio\s+braille|fogli\s+braille|lista\s+della\s+spesa|promemoria|ricett[ae]|braille\s+sheets?|cheat\s+sheets?|recipe\s+cards?|sheets?|recipes?|shopping\s+list)\b/ },
    { kind: 'cards', sure: true, re: /(?:\b(?:delle|le|some|the)\s+)?(?:\b(?:carte|cartine)\s+(?:da\s+)?collezion\w*|\bfigurin[ae]\b|\b(?:collectible|collector|collectable|trading)\s+cards?\b)/ },
    { kind: 'cards', sure: false, re: /(?:\b(?:delle|le|some|the)\s+)?(?:\bcarte\s+(?:da\s+gioco\s+)?(?=(?:dei|degli|delle|del|della|dello|di|sui|sugli|sulle|sul|sullo|sulla|con|stile|tipo|a\s+tema|riguardo|riguardanti)\b)|\bcards(?=\s+(?:of|about|with|on)\b|\s*[.!]?\s*$))/ },
    // A picture to touch, when it is said what is in it.
    { kind: 'art', sure: true, lang: 'it', re: /(?:\b(?:un|il)\s+)?\b(?:quadro|disegno|dipinto|quadretto|disegnino)(?:\s+(?:tattile|in\s+rilievo|da\s+toccare))?(?=\s+(?:con|di|del|dello|della|dell'|dei|degli|delle|d'|in\s+cui|dove)\b|\s*[:.!]?\s*$)|^\s*(?:mi\s+)?disegna(?:mi|re)?\b/ },
    { kind: 'art', sure: true, lang: 'en', re: /(?:\b(?:a|the)\s+)?\b(?:tactile\s+)?(?:drawing|painting|picture|artwork)(?:\s+to\s+touch)?(?=\s+(?:of|with|where)\b|\s*[:.!]?\s*$)|^\s*draw(?:\s+me)?\b/ }
  ];

  var NUMBERS = { due: 2, tre: 3, quattro: 4, cinque: 5, sei: 6, sette: 7, otto: 8, nove: 9, dieci: 10, undici: 11, dodici: 12,
    quindici: 15, venti: 20, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11,
    twelve: 12, fifteen: 15, twenty: 20 };
  var COUNT = /\b(\d{1,2}|due|tre|quattro|cinque|sei|sette|otto|nove|dieci|undici|dodici|quindici|venti|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty)\s+(coppie|paia|carte|tessere|carte|etichette|pairs|cards|labels)\b/;
  var UNITS = { coppie: 'pairs', paia: 'pairs', pairs: 'pairs', carte: 'cards', tessere: 'cards', cards: 'cards', etichette: 'labels', labels: 'labels' };

  // Words that join the module word to its topic, dropped from both ends.
  var JOIN = ('di del dello della dei degli delle dell con col coi su sul sullo sulla sui sugli sulle per da dal dalla dai dagli ' +
    'riguardo riguardante riguardanti sopra stile tema circa intorno about regarding style themed ' +
    'a al alla ai agli il lo la i gli le l un uno una mio mia miei mie tuo tua nostro nostra che sia ' +
    'of with about for on from the a an some my our your that and e ed ' +
    'game gioco scritto scritta scritte written says say saying parola parole word words please favore me nome name nomi names come tipo cioe poi also').split(' ');
  var JOIN_SET = {};
  JOIN.forEach(function (w) { JOIN_SET[w] = true; });

  function trimJoins(s) {
    var words = s.replace(/\.(?!\d)|[!?¿¡"“”«»()|]/g, ' ').replace(/\b(dell|dall|nell|sull|all|l|un)'/gi, '$1 ').split(/\s+/).filter(Boolean);
    var bare = function (w) { return plain(w).replace(/[,:;]+$/, ''); };
    while (words.length && JOIN_SET[bare(words[0])]) words.shift();
    while (words.length && JOIN_SET[bare(words[words.length - 1])]) words.pop();
    return words.join(' ').replace(/^[\s,:;\-]+|[\s,:;\-]+$/g, '');
  }
  function bareWord(w) { return plain(w).replace(/^[^a-z0-9]+|[^a-z0-9']+$/g, ''); }
  // Without the words that ask, at both ends ("vorrei", "per favore") or, for
  // what comes before the module word, everywhere.
  function trimAsks(s, everywhere) {
    var w = s.split(/\s+/).filter(Boolean), ask = function (x) { return ASK_SET[bareWord(x)] || x === '|' || !bareWord(x); };
    if (everywhere) return w.filter(function (x) { return !ask(x); }).join(' ');
    while (w.length && ask(w[0])) w.shift();
    return w.join(' ');
  }

  // ── The words of the labels ────────────────────────────────────────────────
  // Where labels go: said after "etichette", it is the topic, not a label.
  var PLACES = ('cucina bagno dispensa spezie erbe barattoli barattolo vasetti scatole scatola contenitori bottiglie cassetti cassetto armadio armadi frigo ' +
    'frigorifero freezer camera cameretta garage cantina scuola casa ufficio libri libreria vestiti giochi giocattoli medicine medicinali farmaci quaderni ' +
    'kitchen bathroom pantry spices spice herbs jars jar boxes box bottles containers drawers drawer closet wardrobe fridge bedroom school home house office books clothes toys medicines')
    .split(' ');
  var HOLDERS = /^(?:barattol|vasett|scatol|contenitor|bottigli|jar|box|bottle|container)/;
  // Things people label, to take apart a list said without commas ("sale pepe
  // zucchero"). Longer names first, so "noce moscata" stays whole.
  var KNOWN = {};
  ('sale|sale fino|sale grosso|pepe|pepe nero|pepe bianco|zucchero|zucchero di canna|zucchero a velo|caffè|tè|the|camomilla|tisana|farina|lievito|bicarbonato|amido|riso|pasta|pane|pangrattato|' +
    'biscotti|cereali|avena|orzo|farro|lenticchie|ceci|fagioli|piselli|olio|olio d\'oliva|aceto|aceto balsamico|miele|marmellata|cacao|cioccolato|latte|burro|uova|formaggio|yogurt|acqua|vino|birra|succo|' +
    'origano|basilico|rosmarino|salvia|timo|prezzemolo|alloro|menta|paprika|curry|curcuma|zenzero|cannella|noce moscata|chiodi di garofano|peperoncino|cumino|zafferano|vaniglia|aglio|cipolla|cipolle|' +
    'limone|limoni|arancia|arance|mela|mele|pera|pere|banana|banane|pomodoro|pomodori|patata|patate|carota|carote|noci|nocciole|mandorle|pistacchi|uvetta|tonno|sugo|' +
    'shampoo|balsamo|sapone|bagnoschiuma|dentifricio|crema|crema mani|deodorante|profumo|cotone|cerotti|disinfettante|detersivo|ammorbidente|candeggina|carta igienica|asciugamani|' +
    'calze|calzini|mutande|magliette|maglie|pantaloni|camicie|pigiama|sciarpe|guanti|cappelli|scarpe|matite|penne|pennarelli|colori|forbici|colla|quaderni|libri|chiavi|monete|pile|batterie|viti|chiodi|bottoni|aghi|filo|' +
    'salt|pepper|black pepper|sugar|brown sugar|coffee|tea|flour|rice|pasta|bread|cookies|cereal|oats|lentils|beans|peas|oil|olive oil|vinegar|honey|jam|cocoa|chocolate|milk|butter|eggs|cheese|yoghurt|water|wine|juice|' +
    'oregano|basil|rosemary|sage|thyme|parsley|mint|paprika|turmeric|ginger|cinnamon|nutmeg|cloves|chilli|chili|cumin|saffron|vanilla|garlic|onion|onions|baking powder|baking soda|' +
    'lemon|lemons|orange|oranges|apple|apples|pear|pears|bananas|tomato|tomatoes|potato|potatoes|carrots|nuts|almonds|walnuts|tuna|' +
    'shampoo|conditioner|soap|toothpaste|cream|hand cream|deodorant|perfume|cotton|plasters|detergent|bleach|towels|socks|underwear|shirts|trousers|pyjamas|scarves|gloves|hats|shoes|' +
    'pencils|pens|markers|crayons|scissors|glue|notebooks|books|keys|coins|batteries|screws|nails|buttons|needles|thread')
    .split('|').forEach(function (k) { KNOWN[plain(k)] = true; });
  var ARTICLE = /^(?:il|lo|la|i|gli|le|the|del|dello|della|dei|degli|delle)$/;
  var LINK = /^(?:riguardo|riguardant[ei]|stile|tema|circa|about|regarding|di|da|del|dello|della|dei|degli|delle|dell'.*|d'.*|a|al|alla|con|per|in|su|of|for|with|in|on|and|e|un|una|il|lo|la|i|gli|le|the|a|an)$/;

  // A run of words with no comma in it, as labels. Cut where an article starts
  // a new thing ("il sale il pepe"), then into things it knows, when they cover
  // every word. `state.unsure` when a known thing is left next to something else.
  function splitRun(s, state) {
    var w = s.split(/\s+/).filter(Boolean), runs = [[]];
    w.forEach(function (x, i) {
      var b = bareWord(x), prev = i ? bareWord(w[i - 1]) : '';
      if (/^(?:il|lo|la|i|gli|le|the)$/.test(b) && prev && !LINK.test(prev) && i < w.length - 1) runs.push([]);
      else if (/^l'/.test(b) && prev && !LINK.test(prev)) runs.push([]);
      runs[runs.length - 1].push(x);
    });
    var out = [];
    runs.forEach(function (run) {
      var t = trimJoins(run.join(' '));
      if (!t) return;
      var ws = t.split(' '), got = [], k = 0, hit = false;
      while (k < ws.length) {
        var n = Math.min(3, ws.length - k), found = 0;
        for (; n > 0; n--) if (KNOWN[ws.slice(k, k + n).map(bareWord).join(' ')]) { found = n; break; }
        if (found) { got.push(ws.slice(k, k + found).join(' ')); k += found; hit = true; }
        else if (got.length && ARTICLE.test(bareWord(ws[k]))) k++;     // "sale del pepe"
        else { got = null; k++; while (k < ws.length) { if (KNOWN[bareWord(ws[k])]) hit = true; k++; } }
        if (!got) break;
      }
      if (got && got.length) { out = out.concat(got); return; }
      if ((hit && ws.length > 1) || ws.length > 5) state.unsure = true;
      out.push(t);
    });
    return out;
  }
  function splitItems(s, state) {
    // A pause is a comma, unless the words before it are waiting for more
    // ("la scatola dei | bottoni").
    s = s.replace(/(^|[\s|,])(?:quell[aeo]|quelli|the ones?|those)\s+(?=(?:del|dello|della|dei|degli|delle|di|per|con|for|of|with)\b)/gi, '$1');   // "quella del sale"
    s = s.replace(/(?:^|\s)(?:un'altra|una|uno|one|another)\s+(?:per|con|for|with)\s/gi, ', ');   // "una per il sale una per il pepe"
    s = s.replace(/(\S+)\s*\|\s*/g, function (_, w) { return LINK.test(bareWord(w)) ? w + ' ' : w + ', '; });
    // "1/2 litro", "CD/DVD", "3+4", "D3+K2", "C++" and "1,5 kg" are one thing,
    // not a list; "1,2,3" is a list.
    s = s.replace(/(\d|\b[A-Z0-9]{1,4})\/(?=\d|[A-Z0-9]{1,4}\b)/g, '$1\u0001').replace(/\+\+/g, '\u0002').replace(/(\d)\+(?=[A-Z]?\d)/g, '$1\u0003')
      .replace(/(^|[^\d,])(\d+),(\d+)(?=\s*(?!(?:e|ed|and|o|or)\b)[a-z%€°$£])/gi, '$1$2\u0004$3');
    var commas = /[,;\/+]/.test(s), out = [];
    s.split(/\s*(?:,|;|\/|\be\b(?!')|\bed\b|\band\b|\+)\s*/i).forEach(function (part) {
      part = trimAsks(part.replace(/\u0001/g, '/').replace(/\u0002/g, '++').replace(/\u0003/g, '+').replace(/\u0004/g, ','));
      if (!trimJoins(part)) return;
      if (commas && trimJoins(part).split(' ').length <= 4 && !/\s(?:il|lo|la|i|gli|le|the)\s/i.test(' ' + trimJoins(part) + ' ')) {
        // written with commas: trusted, except for things it knows side by side
        var before = { unsure: false }, cut = splitRun(part, before);
        out = out.concat(cut.length > 1 ? cut : [trimJoins(part)]);
      } else out = out.concat(splitRun(part, state));
    });
    return out.filter(Boolean);
  }
  // A list written by hand, one thing a line or with commas: "farina 1,5" is
  // one thing, "1,2,3" is three.
  function list(s) {
    return String(s).replace(/(^|[^\d,])(\d+),(\d+)(?![\d,])/g, '$1$2\u0004$3').split(/[\n,;]+/)
      .map(function (w) { return w.replace(/\u0004/g, ',').trim(); }).filter(Boolean);
  }
  var listOf = list;   // read() has a variable of its own called list
  // "da cucina per il sale, pepe e limoni" → topic "cucina", the rest is the
  // list. Returns null when the words do not start with a place.
  function leadingPlace(s) {
    var w = s.replace(/\|/g, ' | ').split(/\s+/).filter(Boolean), k = 0;
    while (k < w.length && (w[k] === '|' || LINK.test(bareWord(w[k])) || ASK_SET[bareWord(w[k])] || /^(?:mio|mia|miei|mie|my|our)$/.test(bareWord(w[k])))) k++;
    if (k >= w.length || PLACES.indexOf(bareWord(w[k])) < 0) return null;
    var next = w.slice(k + 1), n0 = next.length ? bareWord(next[0]) : '', place = w[k].replace(/[,.;:]+$/, '');
    if (!next.length) return { topic: place, rest: '' };
    if (/^(?:e|ed|and)$/.test(n0) || /,$/.test(w[k])) return /,$/.test(w[k]) && k > 0 && !/^(?:sale|libri)$/.test(bareWord(w[k])) ? { topic: place, rest: next.join(' '), weak: true } : null;
    // "i barattoli della cucina": a place in a place, and no words yet
    var left = next.filter(function (x) { return !LINK.test(bareWord(x)); });
    if (left.length === 1 && /^(?:di|da|del|della|dei|delle|in|of)$/.test(n0) && PLACES.indexOf(bareWord(left[0])) >= 0) return { topic: w.slice(k).join(' '), rest: '' };
    // "i libri di scuola" is one place; "i barattoli di sale" is a jar of something
    if (/^(?:di|da|del|della|dei|delle|of)$/.test(n0) && !HOLDERS.test(bareWord(place)) && PLACES.indexOf(bareWord(next[next.length - 1])) >= 0) return { topic: w.slice(k).join(' '), rest: '' };
    return { topic: place, rest: next.join(' ') };
  }

  // A guess at the language of the sentence, for the braille translation.
  var IT = /\b(?:di|del|della|dei|degli|delle|per|con|un|una|uno|il|gli|le|che|sulla|sul|carte|etichett\w*|storia|gioco)\b/g;
  var EN = /\b(?:of|the|for|with|a|an|about|and|cards|labels|story|game|who|my)\b/g;
  function language(p, fallback) {
    var it = (p.match(IT) || []).length, en = (p.match(EN) || []).length;
    return it > en ? 'it' : en > it ? 'en' : (fallback === 'it' ? 'it' : 'en');
  }

  function read(text, lang) {
    var original = String(text || '').trim(), p = plain(original);
    var out = { kind: 'story', confidence: 'default', topic: '', items: [], count: null,
      language: language(p, lang), missing: [], text: original };
    if (original.indexOf('|') >= 0) { out.text = original.replace(/\s*\|\s*/g, ' '); p = p.replace(/\|/g, ' '); }
    // nothing asked yet: "ehm, creami delle"
    if (!trimJoins(trimAsks(original, true))) { out.missing = ['idea']; return out; }
    if (STORY.test(trimAsks(p))) { out.confidence = 'sure'; return out; }

    // A count ("6 coppie", "12 cards"): the number is taken out before the
    // module is read, its word ("coppie") after, unless it is the module word.
    var c = COUNT.exec(p), numEnd = 0;
    if (c) {
      out.count = { n: /^\d+$/.test(c[1]) ? parseInt(c[1], 10) : NUMBERS[c[1]], unit: UNITS[c[2]] };
      numEnd = c.index + c[1].length;
      p = p.slice(0, c.index) + ' '.repeat(c[1].length) + p.slice(numEnd);
    }
    // The module word that comes first wins: "etichette per le carte da
    // collezione" are labels.
    var best = null;
    KINDS.forEach(function (k) {
      if (k.lang && k.lang !== out.language) return;
      var m = k.re.exec(p);
      if (m && (!best || m.index < best.m.index || (m.index === best.m.index && k.sure && !best.k.sure))) best = { k: k, m: m };
    });
    if (!best) { out.count = null; return out; }
    // "un orso che colleziona etichette", "write about a fox who plays the
    // memory game": someone who does something is a story.
    var lead = trimAsks(p.slice(0, best.m.index), true);
    if (/\S\s+(?:che|chi|who|that|which|whose)\b/.test(lead)) { out.count = null; return out; }
    out.kind = best.k.kind;
    out.confidence = best.k.sure ? 'sure' : 'guess';

    // What is left once the module word is taken out is the topic.
    var start = best.m.index, end = start + best.m[0].length;
    var keep = original.split('');
    var drop = function (a, b) { for (var i = a; i < b; i++) keep[i] = ' '; };
    drop(start, end);
    if (c) {
      drop(c.index, numEnd);
      var u0 = c.index + c[0].length - c[2].length, u1 = c.index + c[0].length;
      if (u1 <= start || u0 >= end) drop(u0, u1);
    }
    var rest = keep.join('');
    // what every label is already: not part of its words
    if (out.kind === 'labels') rest = rest.replace(/(^|\s)(?:in\s+(?:braille|rilievo)|braille|tattil[ei]|tactile|raised)(?=\s|[,:|]|$)/gi, function (m) { return ' '.repeat(m.length); });
    var singular = !/^label$/.test(best.m[0].trim()) && /\b(?:un'|una\s+|an?\s+)?(?:etichetta|cartellino|targhetta|label)\b/.test(best.m[0]) && !/labels|etichette|cartellini|targhette/.test(best.m[0]);

    var pre = trimAsks(rest.slice(0, start), true), post = rest.slice(start);
    if (out.kind === 'labels') {
      var state = { unsure: false }, colon = post.replace(/(\d):(?=\d)/g, '$1.').indexOf(':'), preTopic = trimJoins(pre);
      if (colon >= 0) {
        out.topic = trimJoins(trimAsks(post.slice(0, colon))) || preTopic;
        out.items = splitItems(post.slice(colon + 1), state);
      } else {
        var place = singular ? null : leadingPlace(post);
        var list = place ? place.rest : post;
        var t = trimJoins(trimAsks(list.replace(/^[\s|,]+/, '')));
        if (place) out.topic = trimJoins(place.topic);
        if (singular && t) out.items = [t];
        else if (t) {
          var found = splitItems(list, state);
          // One thing nobody knows, after "etichette per": the word of the label
          // or a topic? Shown to the person, who decides.
          if (place || state.unsure || found.length > 1 || KNOWN[plain(found[0] || '')] || /\bscritt[oaie]\b|\bsaying\b|\bsays?\b/i.test(list)) out.items = found;
          else { out.topic = t; out.items = found; state.unsure = true; }
        }
        if (preTopic) { if (out.items.length || !out.topic) out.topic = out.topic || preTopic; }
      }
      // a sentence that starts with the things: "sale e pepe, due etichette"
      if (!out.items.length && preTopic && !out.topic.replace(preTopic, '') && /\s(?:e|ed|and)\s|,/.test(preTopic)) { out.items = splitItems(preTopic, state); out.topic = ''; }
      out.unsure = state.unsure && out.items.length > 0;
      if (!out.items.length) out.missing.push('items');
    } else if (out.kind === 'sheet') {
      // "una scheda per il pane: farina 500 grammi, acqua 350 ml": the title,
      // then one line for each piece; a pause is a new line.
      var said = post.replace(/(^|\s)(?:in\s+plastica|su\s+(?:una\s+)?tessera|in\s+plastic|on\s+a\s+small\s+card)(?=\s|[,:|]|$)/gi, function (m) { return ' '.repeat(m.length); });
      var at = said.replace(/(\d):(?=\d)/g, '$1.').indexOf(':'), pieces = at < 0 ? said.split('|').filter(function (x) { return trimJoins(trimAsks(x)); }) : [];
      var head = at >= 0 ? said.slice(0, at) : pieces.length > 1 ? pieces[0] : said, body = at >= 0 ? said.slice(at + 1) : pieces.length > 1 ? pieces.slice(1).join(',') : '';
      out.topic = trimJoins(trimAsks(head.replace(/\|/g, ' '))) || trimJoins(pre) || (/spesa|shopping/.test(best.m[0]) ? trimJoins(trimAsks(original.slice(start, end))) : '');
      out.lines = listOf(body.replace(/\|/g, ',')).map(function (l) { return trimAsks(l); }).filter(Boolean);
      if (/\b(?:in\s+plastica|tessera|plastic|small\s+card)\b/.test(plain(original))) out.on = 'card';
      if (!out.lines.length) out.missing.push('lines');
    } else {
      out.topic = trimJoins(pre + ' ' + trimAsks(post.replace(/\|/g, ' ')));
      if (out.kind === 'art') { out.about = pre + ' ' + post; out.topic = ''; out.count = null; return out; }
      if (!out.topic) out.missing.push('topic');
    }
    return out;
  }

  window.TACT = window.TACT || {};
  window.TACT.request = { list: list, read: read, plain: plain };
})();
