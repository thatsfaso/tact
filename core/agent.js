// The conversation after the first thing is made: "aggiungi il sale", "mandala
// al display", "togli il caffè", "sì". Tact is an agent in a short leash.
//
// Every turn ends in ONE action from a short list (ACTIONS). A model may choose
// it (core/mind.js asks the same hosted models that read the first sentence);
// when none answers, or its answer is not one of these, Tact's own word rules
// choose (rules()). Then Tact does it and says what it did, with what it
// measured on the pieces themselves: names, millimetres, braille lines, hours
// of printing. Never a price, never grams: who prints, and for how much, is not
// Tact's business (some have a teacher who prints for free).
//
// Rules of the conversation:
//   - one question at a time, and a "yes" only from the person's own words;
//   - before a print longer than LONG hours, the time, then a yes;
//   - what Tact cannot do, it says, with what it can;
//   - the conversation lives as long as the page; only the chosen format is
//     remembered, and only on this device (the page keeps it, not this file).
//
//   var s = TACT.agent.create('it', { format: 'brf' });
//   TACT.agent.made(s, { req, doc, reliefs })      → { say, effect }
//   TACT.agent.turn(s, 'aggiungi il sale', decide) → Promise { say, effect, by }
//
// effect, for the page to carry out: { make: req } to make again with changed
// words, { submit: text } for a new sentence, { story: idea } to write a story
// again with more in it, { save: 'brf'|'pdf'|'stl' }, or null. A story is
// told and saved like the rest, never cut; a board of Tact Art changes with its
// own words (core/art.js), and here only its files and hours are dealt with.
// see(s, m) tells the agent what is made without saying it. decide(summary, text) → Promise of an action, or null to use the rules.
//
// Plain script, no build: needs window.TACT (request, doc, and the modules).
(function () {
  var T = window.TACT;
  var LONG = 2;                                   // hours of printing before asking
  var ACTIONS = ['make', 'add', 'remove', 'title', 'on', 'save', 'yes', 'no', 'read', 'time', 'help', 'cant', 'ask'];
  var FORMATS = ['brf', 'pdf', 'stl'];
  var LIMIT = { items: 40, item: 60, text: 400, question: 160 };

  var SAY = {
    it: {
      kinds: { labels: 'etichette', memory: 'memory', cards: 'carte', sheet: 'scheda', story: 'storia' },
      labels: function (n, names, sizes) { return (n === 1 ? "Un'etichetta" : n + ' etichette') + ': ' + names.join(', ') + '. ' + (n === 1 ? 'È alta' : 'Sono alte') + ' 26 millimetri e ' + (n === 1 ? 'larga ' : 'larghe ') + list(sizes, 'it') + ', con le asole per l\'elastico.'; },
      memory: function (n, names) { return 'Un memory di ' + n + ' coppie, ' + n * 2 + ' tessere di 70 millimetri: ' + names.join(', ') + '.'; },
      cards: function (n, names) { return (n === 1 ? 'Una carta' : n + ' carte') + ' di 70 per 100 millimetri, con il disegno davanti e il braille dietro: ' + names.join(', ') + '.'; },
      paper: function (title, lines, pages) { return 'La scheda ' + title + ': ' + lines + (lines === 1 ? ' riga' : ' righe') + ' di braille, su ' + (pages === 1 ? 'un foglio' : pages + ' fogli') + '. Va bene per il display, una stampante braille o la carta a microcapsule.'; },
      card: function (title, lines, w, h) { return 'La scheda ' + title + ' su una tessera di plastica: ' + lines + (lines === 1 ? ' riga' : ' righe') + ', ' + w + ' per ' + h + ' millimetri.'; },
      added: function (w) { return 'Aggiunto: ' + w.join(', ') + '. '; },
      removed: function (w) { return 'Tolto: ' + w.join(', ') + '. '; },
      titled: function (w) { return 'Il titolo ora è ' + w + '. '; },
      notThere: function (w) { return 'Non trovo ' + w.join(', ') + ' tra quello che ho fatto.'; },
      noPicture: function (w) { return 'Non ho un disegno per ' + w.join(', ') + '.'; },
      empty: 'Così non resterebbe niente. Lo lascio com\'è.',
      already: 'C\'è già.',
      swapped: function (a, b) { return 'Al posto di ' + b.join(', ') + ': ' + a.join(', ') + '. '; },
      plastic: function (h) { return 'Con una stampante 3D servono ' + hours(h, 'it') + '.'; },
      onPaperTime: 'Su carta: pochi secondi con una stampante braille, subito su un display.',
      which: 'Lo preparo per il display, per la carta a microcapsule o per la stampante 3D?',
      long: function (h) { return 'Per la stampante 3D servono ' + hours(h, 'it') + ' di stampa. Lo preparo?'; },
      saved: { brf: 'Fatto: è scaricato il file per il display o la stampante braille.', pdf: 'Fatto: è scaricato il PDF per la carta a microcapsule.', stl: 'Fatto: è scaricato il file per la stampante 3D.' },
      took: function (h) { return ' Ci vogliono ' + hours(h, 'it') + ' di stampa.'; },
      paperOnly: function (n) { return 'Questa scheda è per la carta: ' + n + ' righe sono troppe per la plastica. Su una tessera ne stanno 13.'; },
      toCard: 'Su una tessera di plastica ci sta. La metto su tessera?',
      tooTall: function (n) { return 'Su una tessera ne stanno 13 righe, questa ne ha ' + n + '. La lascio su carta.'; },
      onPaper: '',
      onCard: '',
      onlySheet: 'Solo le schede si possono avere su carta o su tessera.',
      okNo: 'Va bene, non lo faccio.',
      okNothing: 'Va bene.',
      cant: 'Questo non lo so fare. So fare etichette, schede da leggere, memory, carte, storie e quadri da toccare, e prepararli per il display, la carta o la stampante 3D.',
      help: 'Puoi dirmi di aggiungere o togliere qualcosa, di cambiare il titolo, di rileggerlo, o di prepararlo per il display, la carta a microcapsule o la stampante 3D. Oppure chiedimi un\'altra cosa da fare.',
      unclear: 'Non ho capito, o forse non lo so fare. Posso aggiungere o togliere qualcosa, rileggerlo, prepararlo per il display, la carta o la stampante 3D, oppure fare altro: etichette, schede, memory, carte, storie.',
      nothingYet: 'Non ho ancora fatto niente. Dimmi cosa ti serve.',
      line: function (l) { return l.join('. ') + '.'; },
      story: function (n, pics) { return 'Una storia di ' + (n === 1 ? 'una pagina' : n + ' pagine') + ' di 180 millimetri' + (pics.length ? ', con ' + (pics.length === 1 ? 'il disegno: ' : 'i disegni: ') + pics.join(', ') : '') + '.'; },
      another: function (w) { return 'Ne scrivo un\'altra, con anche: ' + w.join(', ') + '.'; },
      whole: 'Una storia non la cambio a pezzi. Posso scriverne un\'altra, rileggerla, o prepararla per il display, la carta a microcapsule o la stampante 3D.',
      onBoard: 'Il quadro lo cambi con le parole: aggiungi, togli, sposta.'
    },
    en: {
      kinds: { labels: 'labels', memory: 'memory game', cards: 'cards', sheet: 'sheet', story: 'story' },
      labels: function (n, names, sizes) { return (n === 1 ? 'One label' : n + ' labels') + ': ' + names.join(', ') + '. ' + (n === 1 ? 'It is' : 'They are') + ' 26 millimetres tall and ' + list(sizes, 'en') + ' wide, with slots for an elastic band.'; },
      memory: function (n, names) { return 'A memory game of ' + n + ' pairs, ' + n * 2 + ' tiles of 70 millimetres: ' + names.join(', ') + '.'; },
      cards: function (n, names) { return (n === 1 ? 'One card' : n + ' cards') + ' of 70 by 100 millimetres, the picture in front and braille on the back: ' + names.join(', ') + '.'; },
      paper: function (title, lines, pages) { return 'The sheet ' + title + ': ' + lines + (lines === 1 ? ' line' : ' lines') + ' of braille, on ' + (pages === 1 ? 'one page' : pages + ' pages') + '. It suits a braille display, an embosser or swell paper.'; },
      card: function (title, lines, w, h) { return 'The sheet ' + title + ' on a plastic card: ' + lines + (lines === 1 ? ' line' : ' lines') + ', ' + w + ' by ' + h + ' millimetres.'; },
      added: function (w) { return 'Added: ' + w.join(', ') + '. '; },
      removed: function (w) { return 'Taken away: ' + w.join(', ') + '. '; },
      titled: function (w) { return 'The title is now ' + w + '. '; },
      notThere: function (w) { return 'I cannot find ' + w.join(', ') + ' in what I made.'; },
      noPicture: function (w) { return 'I have no picture for ' + w.join(', ') + '.'; },
      empty: 'Nothing would be left. I am keeping it as it is.',
      already: 'It is there already.',
      swapped: function (a, b) { return 'In place of ' + b.join(', ') + ': ' + a.join(', ') + '. '; },
      plastic: function (h) { return 'A 3D printer needs ' + hours(h, 'en') + '.'; },
      onPaperTime: 'On paper: a few seconds with an embosser, at once on a display.',
      which: 'Shall I prepare it for your braille display, for swell paper or for a 3D printer?',
      long: function (h) { return 'A 3D printer needs ' + hours(h, 'en') + ' for it. Shall I prepare it?'; },
      saved: { brf: 'Done: the file for a braille display or embosser is downloaded.', pdf: 'Done: the PDF for swell paper is downloaded.', stl: 'Done: the file for the 3D printer is downloaded.' },
      took: function (h) { return ' It takes ' + hours(h, 'en') + ' to print.'; },
      paperOnly: function (n) { return 'This sheet is for paper: ' + n + ' lines are too many for plastic. A card holds 13.'; },
      toCard: 'It fits on a plastic card. Shall I put it on a card?',
      tooTall: function (n) { return 'A card holds 13 lines and this has ' + n + '. I am keeping it on paper.'; },
      onPaper: '',
      onCard: '',
      onlySheet: 'Only sheets come on paper or on a card.',
      okNo: 'All right, I will not.',
      okNothing: 'All right.',
      cant: 'I cannot do that. I make labels, sheets to read, memory games, cards, stories and pictures to touch, and prepare them for a braille display, swell paper or a 3D printer.',
      help: 'You can tell me to add or take away something, to change the title, to read it again, or to prepare it for your display, swell paper or a 3D printer. Or ask me for something else to make.',
      unclear: 'I did not understand, or I cannot do it. I can add or take away something, read it again, prepare it for your display, swell paper or a 3D printer, or make something else: labels, sheets, memory games, cards, stories.',
      nothingYet: 'I have not made anything yet. Tell me what you need.',
      line: function (l) { return l.join('. ') + '.'; },
      story: function (n, pics) { return 'A story of ' + (n === 1 ? 'one page' : n + ' pages') + ' of 180 millimetres' + (pics.length ? ', with ' + (pics.length === 1 ? 'the picture: ' : 'the pictures: ') + pics.join(', ') : '') + '.'; },
      another: function (w) { return 'I am writing another one, with this too: ' + w.join(', ') + '.'; },
      whole: 'I do not change a story piece by piece. I can write another one, read it again, or prepare it for your display, swell paper or a 3D printer.',
      onBoard: 'The board is changed with words: add, take away, move.'
    }
  };
  function list(xs, lang) {
    if (xs.length < 2) return xs.join('');
    return xs.slice(0, -1).join(', ') + (lang === 'it' ? ' e ' : ' and ') + xs[xs.length - 1];
  }
  // A rough guide, as in tools/make.mjs: about 6.3 minutes a gram.
  function hours(h, lang) {
    if (h < 0.75) return lang === 'it' ? 'meno di un\'ora' : 'less than an hour';
    var r = Math.round(h * 2) / 2, n = String(r).replace('.', lang === 'it' ? ',' : '.');
    if (r === 1) return lang === 'it' ? 'circa un\'ora' : 'about an hour';
    return (lang === 'it' ? 'circa ' : 'about ') + n + (lang === 'it' ? ' ore' : ' hours');
  }

  function create(lang, prefs) {
    return { language: lang === 'en' ? 'en' : 'it', turns: [], made: null, pending: null,
      prefs: { format: prefs && FORMATS.indexOf(prefs.format) >= 0 ? prefs.format : null }, log: [] };
  }

  // ── What is made, measured ─────────────────────────────────────────────────
  var nameOf = function (page) { return ((page.elements || []).filter(function (e) { return e.type === 'braille'; })[0] || {}).text || ''; };
  function names(m) {
    var d = m.doc;
    if (d.module === 'sheet') return (m.req.lines || []).slice();
    if (d.module === 'story' || d.module === 'art') return pictures(m);
    return d.pages.filter(function (_, i) { return d.module !== 'memory' || i % 2 === 0; }).map(nameOf);
  }
  // The pictures in a story or on a board, by their names, each once.
  function pictures(m) {
    var seen = [];
    m.doc.pages.forEach(function (p) { (p.elements || []).forEach(function (e) {
      if (e.type !== 'shape' || !e.shape) return;
      var n = typeof shapeLabel === 'function' ? shapeLabel(e.shape, m.doc.language) : e.shape.replace(/_/g, ' ');
      if (seen.indexOf(n) < 0) seen.push(n);
    }); });
    return seen;
  }
  // The words of a story, as it was written.
  function storyText(m) {
    return m.doc.pages.map(function (p) { return ((p.elements || []).filter(function (e) { return e.role === 'body'; })[0] || {}).text || ''; }).join(' ').replace(/\s+/g, ' ').trim();
  }
  function shapes(m) {
    return m.doc.pages.filter(function (_, i) { return m.doc.module !== 'memory' || i % 2 === 0; })
      .map(function (p) { return ((p.elements || []).filter(function (e) { return e.type === 'shape'; })[0] || {}).shape; });
  }
  function volume(stl) {
    var dv = new DataView(stl), n = dv.getUint32(80, true), v = 0;
    for (var t = 0; t < n; t++) {
      var f = function (k) { return dv.getFloat32(84 + t * 50 + 12 + k * 4, true); };
      v += f(0) * (f(4) * f(8) - f(5) * f(7)) - f(1) * (f(3) * f(8) - f(5) * f(6)) + f(2) * (f(3) * f(7) - f(4) * f(6));
    }
    return v / 6000;
  }
  // Hours on a 3D printer: PETG, 1.27 g/cm³, about 6.3 minutes a gram.
  function printHours(m) {
    if (m.hours != null) return m.hours;
    var g = m.doc.pages.reduce(function (s, _, i) { return s + volume(T.doc.toSTL(m.doc, i, m.reliefs || {})) * 1.27; }, 0);
    return (m.hours = g * 6.3 / 60);
  }
  function describe(m, lang) {
    var S = SAY[lang], d = m.doc, n = names(m);
    if (d.module === 'labels') return S.labels(d.pages.length, n, d.pages.map(function (p) { return String(Math.round(p.size_mm[0])); }));
    if (d.module === 'memory') return S.memory(n.length, n);
    if (d.module === 'cards') return S.cards(n.length, n);
    if (d.module === 'sheet') {
      var lines = d.pages.reduce(function (s, p) { return s + p.elements.reduce(function (k, e) { return k + (e.role === 'body' ? (e.line_widths || []).length : 0); }, 0); }, 0);
      lines = brfLines(d) || lines;
      return d.on === 'card' ? S.card(d.title, lines, Math.round(d.pages[0].size_mm[0]), Math.round(d.pages[0].size_mm[1])) : S.paper(d.title, lines, d.pages.length);
    }
    if (d.module === 'story') return S.story(d.pages.length, names(m));
    if (d.module === 'art') return m.scene && T.art ? T.art.describe(m.scene) : '';
    return '';
  }
  function brfLines(d) { try { return T.doc.toBRF(d).split('\r\n').filter(function (l) { return l.trim(); }).length; } catch (e) { return 0; } }

  // The page calls this after it made something → { say, effect }. before: what
  // was changed, said first; then: a format to save in right after ('stl' when
  // a sheet was put on a card to be printed).
  function made(s, m, opts) {
    opts = opts || {};
    s.made = { req: m.req, doc: m.doc, reliefs: m.reliefs, scene: m.scene };
    s.pending = null;
    var said = (opts.before || '') + describe(s.made, s.language), effect = null;
    if (opts.then) { var r = save(s, opts.then, false); said += ' ' + r.say; effect = r.effect || null; }
    s.turns.push({ who: 'tact', text: said });
    return { say: said, effect: effect };
  }

  // What is made changed elsewhere (a board changed by its own words): known,
  // not said. A question asked about the old one is dropped.
  function see(s, m) {
    var old = s.made;
    s.made = { req: m.req, doc: m.doc, reliefs: m.reliefs, scene: m.scene };
    if (!old || old.doc !== m.doc) s.pending = s.pending && s.pending.do === 'ask' ? s.pending : null;
  }

  // ── The person's words, read without a model ───────────────────────────────
  var P = function (t) { return T.request.plain(String(t || '')).replace(/\|/g, ' ').replace(/[.!?¿¡]+/g, ' ').replace(/\s+/g, ' ').trim(); };
  var YES = /^(?:si|sì|s[iì]+ grazie|certo|certamente|va bene|ok|okay|d'accordo|daccordo|perfetto|fallo|procedi|vai|dai|esatto|yes|yeah|yep|sure|of course|go ahead|do it|please do|fine|right|alright|all right)(?:\s+(?:grazie|thanks|thank you|please|per favore|fallo|vai|procedi))?$/;
  var NO = /^(?:no|nope|non(?:\s+(?:farlo|ora|adesso|serve|importa|ancora))?|lascia(?:\s+stare|\s+perdere)?|annulla|niente|meglio di no|no grazie|no thanks|cancel|stop|never mind|not now|leave it|don'?t)$/;
  var ASKS = /^(?:(?:ehm|eh|allora|ok|okay|poi|e|ora|adesso|then|and|now|so|please|per favore|puoi|potresti|can you|could you|mi|me)\s+)+/;
  var FORMAT_WORDS = [
    ['brf', /\b(?:display|barr\w* braille|righ\w* braille|stampante braille|embosser|brf|braille display|braille printer)\b/],
    ['pdf', /\b(?:microcapsul\w*|carta (?:a )?rigonfiamento|swell|pdf|thermoform\w*)\b/],
    ['stl', /\b(?:stampante 3d|stampa 3d|3d|stl|plastica|in rilievo stampat\w*|3d printer|plastic)\b/]
  ];
  var ITEMS_SPLIT = /\s*(?:,|;|\be\b|\bed\b|\band\b|\banche\b|\balso\b)\s*/;
  function words(t) {
    return t.split(ITEMS_SPLIT).map(function (w) {
      return w.replace(/^(?:(?:il|lo|la|i|gli|le|l'|un|uno|una|un'|del|dello|della|dei|degli|delle|the|a|an|some)\s*)+/, '').replace(/\b(?:per favore|please|grazie|thanks)\b/g, '').trim();
    }).filter(Boolean);
  }
  function rules(s, text) {
    var p = P(text), bare = p.replace(ASKS, '');
    if (!p) return { do: 'cant' };
    if (YES.test(bare)) return { do: 'yes' };
    if (NO.test(bare)) return { do: 'no' };
    if (/\b(?:quanto (?:tempo|ci (?:mette|vuole|metti|vorra))|quante ore|how long|how many hours)\b/.test(p)) return { do: 'time' };
    // a new thing to make: the sentence names a module ("ora una scheda per...")
    var r = T.request.read(text, s.language);
    var fmt = FORMAT_WORDS.filter(function (f) { return f[1].test(p); })[0];
    var saveWord = /\b(?:salva\w*|scarica\w*|stampa\w*|manda\w*|invia\w*|prepara\w*|mett\w* sul|save|download|print|send|export|prepare|put it on)\b/.test(p);
    if (s.made && s.made.doc.module === 'sheet' && !saveWord) {
      if (/\b(?:su|in|on)\s+(?:una\s+|a\s+)?(?:tessera|plastica|card|plastic)\b/.test(p)) return { do: 'on', on: 'card' };
      if (/\b(?:su|in|on)\s+(?:carta|paper)\b/.test(p) && !fmt) return { do: 'on', on: 'paper' };
    }
    if (fmt && !(r.kind !== 'story' && r.confidence === 'sure')) return { do: 'save', format: fmt[0] };
    if (saveWord && !(r.kind !== 'story' && r.confidence === 'sure')) return { do: 'save' };
    var m;
    if ((m = /^(?:metti\w*|aggiungi\w*)?\s*(.+?)\s+(?:al posto (?:di|del|dello|della|dei|degli|delle|dell')|invece (?:di|del|dello|della|dei|degli|delle|dell'))\s*(.+)$/.exec(bare))) return { do: 'add', items: words(m[1]), instead: words(m[2]) };
    if ((m = /^(?:swap|replace|change)\s+(.+?)\s+(?:for|with)\s+(.+)$/.exec(bare))) return { do: 'add', items: words(m[2]), instead: words(m[1]) };
    if ((m = /^(?:put\s+)?(.+?)\s+instead of\s+(.+)$/.exec(bare))) return { do: 'add', items: words(m[1]), instead: words(m[2]) };
    if ((m = /^(?:aggiungi\w*|aggiungere|metti(?:ci)?\s+anche|metti(?:ci)?|aggiungine|inserisci|e\s+anche|anche|add|also|put in|plus)\s+(.+)$/.exec(bare))) return { do: 'add', items: words(m[1]) };
    if ((m = /^(?:togli\w*|leva\w*|rimuovi\w*|elimina\w*|cancella\w*|senza|remove|delete|take (?:away|out|off)|drop|without)\s+(.+)$/.exec(bare))) return { do: 'remove', items: words(m[1]) };
    if ((m = /^(?:(?:cambia(?:\s+il)?\s+)?titolo|chiamal\w*|intitolal\w*|(?:change the )?title|call it|name it)\s*(?:in|a|:|to)?\s+(.+)$/.exec(bare))) return { do: 'title', text: String(text).replace(/^.*?(?:titolo|chiamal\w*|intitolal\w*|title|call it|name it)\s*(?:in|a|:|to)?\s+/i, '').replace(/[.!?]+$/, '').trim() };
    if (/\b(?:cosa (?:sai|puoi) fare|che cosa sai fare|aiuto|help|what can you do|how does this work|come funziona)\b/.test(p)) return { do: 'help' };
    if (/\b(?:leggi\w*|rileggi\w*|ripeti\w*|cosa (?:c'e|hai fatto)|che cosa hai fatto|dimmi cosa|read|repeat|what did you make|what is on|what's on|say it again)\b/.test(p)) return { do: 'read' };
    if (r.kind !== 'story' || /\b(?:storia|storiella|favola|fiaba|racconto|racconta\w*|story|tale)\b/.test(p)) return r.missing.indexOf('idea') >= 0 ? { do: 'cant' } : { do: 'make', text: String(text).trim() };
    return { do: 'cant', unclear: true };
  }

  // ── A model's action, held to the list ─────────────────────────────────────
  function str(v, max) { return typeof v === 'string' || typeof v === 'number' ? String(v).replace(/[\u0000-\u001f<>{}\[\]|]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max) : ''; }
  function check(a) {
    if (!a || typeof a !== 'object' || ACTIONS.indexOf(a.do) < 0) return null;
    var o = { do: a.do };
    if (a.do === 'add' || a.do === 'remove') {
      o.items = (Array.isArray(a.items) ? a.items : []).map(function (x) { return str(x, LIMIT.item); }).filter(Boolean).slice(0, LIMIT.items);
      if (!o.items.length) return null;
      if (a.do === 'add' && Array.isArray(a.instead)) { var out = a.instead.map(function (x) { return str(x, LIMIT.item); }).filter(Boolean).slice(0, LIMIT.items); if (out.length) o.instead = out; }
    }
    if (a.do === 'title') { o.text = str(a.text, 40); if (!o.text) return null; }
    if (a.do === 'on') { if (a.on !== 'card' && a.on !== 'paper') return null; o.on = a.on; }
    if (a.do === 'save' && a.format != null) { if (FORMATS.indexOf(a.format) < 0) return null; o.format = a.format; }
    if (a.do === 'make') { o.text = str(a.text, LIMIT.text); if (!o.text) return null; }
    if (a.do === 'ask') {
      // one question, short
      var q = str(a.question, LIMIT.question), at = q.indexOf('?');
      if (!q || at < 0) return null;
      o.question = q.slice(0, at + 1);
    }
    return o;
  }

  // What a model is told about the conversation: no pieces, only words.
  function summary(s) {
    var m = s.made;
    return { language: s.language,
      made: m ? { kind: m.doc.module, title: str(m.doc.title, 40), on: m.doc.on || undefined, items: names(m).slice(0, LIMIT.items).map(function (x) { return str(x, LIMIT.item); }) } : null,
      pending: s.pending ? s.pending.do + (s.pending.format ? ' ' + s.pending.format : '') + (s.pending.on ? ' ' + s.pending.on : '') : null,
      turns: s.turns.slice(-6).map(function (t) { return { who: t.who, text: str(t.text, 300) }; }) };
  }

  // ── Doing it ───────────────────────────────────────────────────────────────
  function sameWord(a, b) { var x = P(a), y = P(b); return x === y || x.replace(/i$|e$|s$/, '') === y.replace(/i$|e$|s$/, ''); }
  function pictureFor(word, lang) {
    var li = lang === 'it' ? 0 : 1, W = (T.memory && T.memory.WORDS) || {};
    var k = Object.keys(W).filter(function (id) { return sameWord(W[id][li], word); })[0];
    if (k) return k;
    var f = T.art && T.art.pictures ? T.art.pictures(word, lang)[0] : null;
    return f ? f.picture : null;
  }
  // The same thing, with words added or taken away: a request for the module.
  function changed(s, a) {
    var m = s.made, S = SAY[s.language], req = Object.assign({}, m.req), kind = m.doc.module, have = names(m), lang = s.language;
    var hit = function (x, w) { return sameWord(x, w) || P(x).indexOf(P(w)) === 0; };
    if (kind === 'labels' || kind === 'sheet') {
      var key = kind === 'labels' ? 'items' : 'lines', now = have.slice();
      // "il pepe al posto del sale": in the same place
      if (a.do === 'add' && a.instead) {
        var at = now.map(function (x, i) { return a.instead.some(function (w) { return hit(x, w); }) ? i : -1; }).filter(function (i) { return i >= 0; });
        if (!at.length) return { say: S.notThere(a.instead) };
        var was = at.map(function (i) { return now[i]; }), next = [];
        now.forEach(function (x, i) { if (i === at[0]) next = next.concat(a.items); else if (at.indexOf(i) < 0) next.push(x); });
        req[key] = next.filter(function (x, i) { return next.findIndex(function (y) { return sameWord(x, y); }) === i; });
        return { effect: { make: req }, before: S.swapped(a.items, was) };
      }
      if (a.do === 'add') {
        var fresh = a.items.filter(function (w) { return !now.some(function (x) { return sameWord(x, w); }); });
        if (!fresh.length) return { say: S.already };
        req[key] = now.concat(fresh);
        return { effect: { make: req }, before: S.added(fresh) };
      }
      var gone = a.items.filter(function (w) { return now.some(function (x) { return sameWord(x, w) || P(x).indexOf(P(w)) === 0; }); });
      if (!gone.length) return { say: S.notThere(a.items) };
      var left = now.filter(function (x) { return !gone.some(function (w) { return sameWord(x, w) || P(x).indexOf(P(w)) === 0; }); });
      if (!left.length) return { say: S.empty };
      req[key] = left;
      return { effect: { make: req }, before: S.removed(now.filter(function (x) { return left.indexOf(x) < 0; })) };
    }
    // memory and cards: pictures with their names
    var cards = shapes(m).map(function (sh, i) { var c = { shape: sh, name: have[i] }; if (kind === 'cards') { var f = T.cards.FACTS[sh]; c.facts = f ? f[lang] : []; } return c; });
    var cardFor = function (w) {
      var id = pictureFor(w, lang); if (!id) return null;
      var W = T.memory && T.memory.WORDS[id], c = { shape: id, name: W ? W[lang === 'it' ? 0 : 1] : w }; if (kind === 'cards') { var f = T.cards.FACTS[id]; c.facts = f ? f[lang] : []; }
      return c;
    };
    if (a.do === 'add' && a.instead) {
      var old = cards.filter(function (c) { return a.instead.some(function (w) { return sameWord(c.name, w) || pictureFor(w, lang) === c.shape; }); });
      if (!old.length) return { say: S.notThere(a.instead) };
      var fresh2 = a.items.map(cardFor), missing = a.items.filter(function (_, i) { return !fresh2[i]; });
      if (missing.length) return { say: S.noPicture(missing) };
      fresh2 = fresh2.filter(function (c) { return !cards.some(function (x) { return x.shape === c.shape && old.indexOf(x) < 0; }); });
      if (!fresh2.length) return { say: S.already };
      var first = cards.indexOf(old[0]), kept = cards.filter(function (c) { return old.indexOf(c) < 0; });
      Array.prototype.splice.apply(kept, [Math.min(first, kept.length), 0].concat(fresh2));
      return { effect: { make: Object.assign(req, { cards: kept, none: false, count: null }) }, before: S.swapped(fresh2.map(function (c) { return c.name; }), old.map(function (c) { return c.name; })) };
    }
    if (a.do === 'add') {
      var none = [], put = [];
      a.items.forEach(function (w) {
        var id = pictureFor(w, lang);
        if (!id) { none.push(w); return; }
        if (cards.some(function (c) { return c.shape === id; })) return;
        var W = T.memory && T.memory.WORDS[id], c = { shape: id, name: W ? W[lang === 'it' ? 0 : 1] : w }; if (kind === 'cards') { var f = T.cards.FACTS[id]; c.facts = f ? f[lang] : []; }
        cards.push(c); put.push(c.name);
      });
      if (!put.length) return { say: none.length ? S.noPicture(none) : S.already };
      return { effect: { make: Object.assign(req, { cards: cards, none: false, count: null }) }, before: S.added(put) + (none.length ? S.noPicture(none) + ' ' : '') };
    }
    var out = cards.filter(function (c) { return !a.items.some(function (w) { return sameWord(c.name, w) || pictureFor(w, lang) === c.shape; }); });
    if (out.length === cards.length) return { say: S.notThere(a.items) };
    if (out.length < (kind === 'memory' ? 3 : 1)) return { say: S.empty };
    return { effect: { make: Object.assign(req, { cards: out, none: false, count: null }) }, before: S.removed(cards.filter(function (c) { return out.indexOf(c) < 0; }).map(function (c) { return c.name; })) };
  }

  function lines(m) { return brfLines(m.doc); }
  function save(s, format, sure) {
    var S = SAY[s.language], m = s.made;
    if (!format) { s.pending = { do: 'save' }; return { say: S.which }; }
    if (format === 'stl' && m.doc.module === 'sheet' && m.doc.on !== 'card') {
      var n = lines(m);
      if (n > 13) return { say: S.paperOnly(n) };
      s.pending = { do: 'on', on: 'card', then: 'stl' };
      return { say: S.toCard };
    }
    if (format === 'stl') {
      var h = printHours(m);
      if (h > LONG && !sure) { s.pending = { do: 'save', format: 'stl', sure: true }; return { say: S.long(h) }; }
      s.prefs.format = format;
      return { say: S.saved.stl + (h > LONG ? '' : S.took(h)), effect: { save: 'stl' } };
    }
    s.prefs.format = format;
    return { say: S.saved[format], effect: { save: format } };
  }

  // One action → { say, effect }. Changes s.pending and s.prefs.
  function act(s, a) {
    var S = SAY[s.language], m = s.made, was = s.pending;
    if (a.do !== 'yes' && a.do !== 'no' && !(a.do === 'save' && was && was.do === 'save')) s.pending = null;
    switch (a.do) {
      case 'yes':
        s.pending = null;
        if (!was) return { say: S.okNothing };
        if (was.do === 'save') return save(s, was.format || s.prefs.format, was.sure);
        if (was.do === 'on') return act(s, { do: 'on', on: was.on, then: was.then });
        return { say: S.okNothing };
      case 'no': s.pending = null; return { say: was ? S.okNo : S.okNothing };
      case 'make': return { effect: { submit: a.text } };
      case 'help': return { say: S.help };
      case 'cant': return { say: a.unclear ? S.unclear : S.cant };
      case 'ask': s.pending = { do: 'ask', question: a.question }; return { say: a.question };
    }
    if (!m) return { say: S.nothingYet };
    switch (a.do) {
      case 'read':
        return { say: describe(m, s.language) + (m.doc.module === 'sheet' ? ' ' + S.line(names(m)) : m.doc.module === 'story' ? ' ' + storyText(m) : '') };
      case 'save':
        if (was && was.do === 'save' && !a.format) { s.pending = was; return { say: S.which }; }
        s.pending = null;
        return save(s, a.format || (was && was.do === 'save' ? null : s.prefs.format) || null, false);
      case 'title': {
        if (m.doc.module === 'story') return { say: S.whole };
        if (m.doc.module === 'art') return { say: S.onBoard };
        var req = Object.assign({}, m.req, { topic: a.text });
        return { effect: { make: req }, before: S.titled(a.text) };
      }
      case 'on': {
        if (m.doc.module !== 'sheet') return { say: S.onlySheet };
        if ((m.doc.on || 'paper') === a.on) return a.then ? save(s, a.then, false) : { say: S.already };
        if (a.on === 'card' && lines(m) > 13) return { say: S.tooTall(lines(m)) };
        return { effect: { make: Object.assign({}, m.req, { on: a.on }), then: a.then || null }, before: a.on === 'card' ? S.onCard : S.onPaper };
      }
      case 'add': case 'remove':
        // a story is written again, with more in it; it is not cut
        if (m.doc.module === 'story') {
          if (a.do === 'remove' || a.instead) return { say: S.whole };
          var idea = (m.req && m.req.idea) || (m.doc.source && m.doc.source.text) || '';
          return { effect: { story: (idea ? idea + (s.language === 'it' ? ', con anche ' : ', with ') : '') + list(a.items, s.language) }, say: S.another(a.items) };
        }
        if (m.doc.module === 'art') return { say: S.onBoard };
        return changed(s, a);
      case 'time':
        return { say: m.doc.module === 'sheet' && m.doc.on !== 'card' ? S.onPaperTime : S.plastic(printHours(m)) };
    }
    return { say: S.cant };
  }

  // A turn: the person's words → Promise { say, effect, action, by }.
  // say may be empty when the effect will make something: the page then calls
  // made(s, job, { before, then }) and says that.
  function turn(s, text, decide) {
    var start = Date.now(), S = SAY[s.language];
    s.turns.push({ who: 'you', text: String(text || '').trim() });
    var ruled = rules(s, text);
    // A yes or a no to a question is the person's own word: no model reads it.
    var own = s.pending && s.pending.do !== 'ask' && (ruled.do === 'yes' || ruled.do === 'no');
    var asked = own || !decide ? Promise.resolve(null) : Promise.resolve().then(function () { return decide(summary(s), text); }).catch(function () { return null; });
    return asked.then(function (raw) {
      var a = raw ? check(raw) : null, by = a ? 'model' : 'rules';
      // a model never says yes for the person
      if (a && (a.do === 'yes' || a.do === 'no') && ruled.do !== a.do) { a = ruled; by = 'rules'; }
      // the person named the place or the format in plain words: those words win
      if (a && ruled.do === 'save' && ruled.format && (a.do !== 'save' || a.format !== ruled.format)) { a = ruled; by = 'rules'; }
      // a new thing named for sure ("adesso un memory con...") is a new thing, not an addition
      if (a && a.do !== 'make' && ruled.do === 'make') { var asked2 = T.request.read(text, s.language); if (asked2.kind !== 'story' && asked2.confidence === 'sure') { a = ruled; by = 'rules'; } }
      // the same things, said with more detail ("lievito 7 grammi", not "lievito")
      if (a && a.do === 'add' && ruled.do === 'add' && !a.instead && !ruled.instead && ruled.items.length === a.items.length &&
          ruled.items.every(function (x, i) { var y = a.items[i].toLowerCase(), z = x.toLowerCase(); return z !== y && z.indexOf(y) === 0; })) { a = ruled; by = 'rules'; }
      a = a || ruled;
      var r = act(s, a);
      if (r.say) s.turns.push({ who: 'tact', text: r.say });
      s.log.push({ text: String(text || ''), action: a, by: by, ms: Date.now() - start });
      return { say: r.say || '', effect: r.effect || null, before: r.before || '', then: (r.effect && r.effect.then) || null, action: a, by: by };
    });
  }

  window.TACT.agent = { create: create, turn: turn, made: made, see: see, describe: describe, rules: rules, check: check, act: act, summary: summary,
    printHours: printHours, hours: hours, SAY: SAY, ACTIONS: ACTIONS, LONG: LONG };
})();
