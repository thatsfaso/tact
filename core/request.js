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
// kind: story | memory | labels | cards. confidence: 'sure' (a clear word such
// as "memory" or "etichette"), 'guess' (a loose one, such as "cards") or
// 'default' (nothing matched: a story). missing: what the module still needs
// ('topic' for memory and cards, 'items' for labels).
(function () {
  // Lower case with the accents taken off, one character for one, so that a
  // position in the plain text is the same position in the original.
  var PLAIN = { 'à': 'a', 'á': 'a', 'â': 'a', 'ä': 'a', 'è': 'e', 'é': 'e', 'ê': 'e', 'ë': 'e', 'ì': 'i', 'í': 'i', 'î': 'i', 'ï': 'i',
    'ò': 'o', 'ó': 'o', 'ô': 'o', 'ö': 'o', 'ù': 'u', 'ú': 'u', 'û': 'u', 'ü': 'u', '’': "'", '‘': "'" };
  function plain(s) {
    return s.toLowerCase().replace(/[àáâäèéêëìíîïòóôöùúûü’‘]/g, function (c) { return PLAIN[c]; });
  }

  var STORY = /^\s*(?:(?:una|la|un|uno|a|an|the)\s+)?(?:storia|storiella|favola|fiaba|racconto|story|tale|fairy\s*tale)\b|^\s*(?:raccontami|racconta|scrivimi|scrivi|tell\s+me|write\s+me|write)\b/;
  var KINDS = [
    { kind: 'memory', sure: true, re: /(?:\b(?:un|il|a|the)\s+)?(?:\bgioco\s+(?:del\s+|della\s+|di\s+)?(?:memory|memoria)\b|\bmemory\s+game\b|\bgioco\s+delle\s+coppie\b|\b(?:matching|pairs|concentration)\s+game\b)/ },
    // In Italian "memory" is always the game. In English it is also a common
    // word ("a fox who forgot her memory"), so alone it counts only first.
    { kind: 'memory', sure: true, lang: 'it', re: /(?:\b(?:un|il)\s+)?\bmemory\b/ },
    { kind: 'memory', sure: true, lang: 'en', re: /^\s*(?:(?:a|the)\s+)?memory\b/ },
    { kind: 'labels', sure: true, re: /(?:\b(?:delle|le|some|the|my)\s+)?\b(?:un'|una\s+|an?\s+)?(?:etichett[ae]|cartellin[io]|targhett[ae]|labels?)\b/ },
    { kind: 'cards', sure: true, re: /(?:\b(?:delle|le|some|the)\s+)?(?:\b(?:carte|cartine)\s+(?:da\s+)?collezion\w*|\bfigurin[ae]\b|\b(?:collectible|collector|collectable|trading)\s+cards?\b)/ },
    { kind: 'cards', sure: false, re: /(?:\b(?:delle|le|some|the)\s+)?(?:\bcarte\s+(?=(?:dei|degli|delle|del|della|dello|di|sui|sugli|sulle|con)\b)|\bcards(?=\s+(?:of|about|with|on)\b|\s*[.!]?\s*$))/ }
  ];

  var NUMBERS = { due: 2, tre: 3, quattro: 4, cinque: 5, sei: 6, sette: 7, otto: 8, nove: 9, dieci: 10, undici: 11, dodici: 12,
    quindici: 15, venti: 20, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11,
    twelve: 12, fifteen: 15, twenty: 20 };
  var COUNT = /\b(\d{1,2}|due|tre|quattro|cinque|sei|sette|otto|nove|dieci|undici|dodici|quindici|venti|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty)\s+(coppie|paia|carte|tessere|carte|etichette|pairs|cards|labels)\b/;
  var UNITS = { coppie: 'pairs', paia: 'pairs', pairs: 'pairs', carte: 'cards', tessere: 'cards', cards: 'cards', etichette: 'labels', labels: 'labels' };

  // Words that join the module word to its topic, dropped from both ends.
  var JOIN = ('di del dello della dei degli delle dell con col coi su sul sullo sulla sui sugli sulle per da dal dalla dai dagli ' +
    'a al alla ai agli il lo la i gli le l un uno una mio mia miei mie tuo tua nostro nostra che sia ' +
    'of with about for on from the a an some my our your that and e ed ' +
    'game gioco scritto scritta written says say parola parole word words please favore me nome name').split(' ');
  var JOIN_SET = {};
  JOIN.forEach(function (w) { JOIN_SET[w] = true; });

  function trimJoins(s) {
    var words = s.replace(/[.!?¿¡"“”«»()]/g, ' ').replace(/\b(dell|dall|nell|sull|all|l|un)'/gi, '$1 ').split(/\s+/).filter(Boolean);
    var bare = function (w) { return plain(w).replace(/[,:;]+$/, ''); };
    while (words.length && JOIN_SET[bare(words[0])]) words.shift();
    while (words.length && JOIN_SET[bare(words[words.length - 1])]) words.pop();
    return words.join(' ').replace(/^[\s,:;\-]+|[\s,:;\-]+$/g, '');
  }
  function splitItems(s) {
    return s.split(/\s*(?:,|;|\/|\be\b|\bed\b|\band\b|\+)\s*/i).map(trimJoins).filter(Boolean);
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
    if (!original) { out.missing = ['idea']; return out; }
    if (STORY.test(p)) { out.confidence = 'sure'; return out; }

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
    var singular = /\b(?:un'|una\s+|an?\s+)?(?:etichetta|cartellino|targhetta|label)\b/.test(best.m[0]) && !/labels|etichette|cartellini|targhette/.test(best.m[0]);

    if (out.kind === 'labels') {
      var colon = rest.indexOf(':');
      if (colon >= 0) {
        out.topic = trimJoins(rest.slice(0, colon));
        out.items = splitItems(rest.slice(colon + 1));
      } else {
        var t = trimJoins(rest);
        if (singular && t) out.items = [t];
        else if (/,|;|\s(?:e|ed|and)\s/i.test(t)) out.items = splitItems(t);
        else out.topic = t;
      }
      if (!out.items.length) out.missing.push('items');
    } else {
      out.topic = trimJoins(rest);
      if (!out.topic) out.missing.push('topic');
    }
    return out;
  }

  window.TACT = window.TACT || {};
  window.TACT.request = { read: read, plain: plain };
})();
