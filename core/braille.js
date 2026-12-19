// Tact braille: uncontracted Italian and English (Tact's own translator,
// checked cell for cell against liblouis by tests/braille) and contracted
// English (liblouis itself, compiled to WebAssembly in vendor/liblouis).
//
// Cell form everywhere in Tact: an array of dot numbers (1-6) per cell, []
// for a blank cell (also where a line may break), "BR" for a line break.
window.TACT = window.TACT || {};
(function (TACT) {
  "use strict";

  // ── Braille translation (Grade 1 / uncontracted, pure JS) ────────────────
  // Uncontracted braille needs no dictionary, so it is translated here without
  // loading anything. It is not a plain letter-for-cell lookup, though: Italian
  // and English (UEB) mark capitals, quotes and brackets differently, and both
  // depend on context (a capitalised word, an opening or closing quote, a letter
  // straight after a number). The rules below follow liblouis 3.39, the
  // reference translator (en-ueb-g1.ctb, it-it-comp6.utb), and were checked
  // against it cell for cell on every story of the evaluation set.
  var LETTERS = {
    a:[1], b:[1,2], c:[1,4], d:[1,4,5], e:[1,5], f:[1,2,4], g:[1,2,4,5],
    h:[1,2,5], i:[2,4], j:[2,4,5], k:[1,3], l:[1,2,3], m:[1,3,4], n:[1,3,4,5],
    o:[1,3,5], p:[1,2,3,4], q:[1,2,3,4,5], r:[1,2,3,5], s:[2,3,4], t:[2,3,4,5],
    u:[1,3,6], v:[1,2,3,6], w:[2,4,5,6], x:[1,3,4,6], y:[1,3,4,5,6], z:[1,3,5,6],
  };
  // Digits are the letters a-j after the number sign.
  var DIGITS = { '1':'a', '2':'b', '3':'c', '4':'d', '5':'e', '6':'f', '7':'g', '8':'h', '9':'i', '0':'j' };
  var NUM_SIGN = [3,4,5,6];
  var G1 = {
    en: {
      cap: [6],
      // UEB writes accented letters as a modifier, then the accent, then the letter.
      accents: { '̀':[1,6], '́':[3,4], '̂':[1,4,6], '̃':[1,2,4,5,6],
                 '̈':[2,5], '̊':[1,2,4,6], '̧':[1,2,3,4,6] },
      letters: {},
      punct: { '.':[[2,5,6]], ',':[[2]], ';':[[2,3]], ':':[[2,5]], '?':[[2,3,6]], '!':[[2,3,5]],
               "'":[[3]], '-':[[3,6]], '—':[[6],[3,6]], '/':[[4,5,6],[3,4]],
               '(':[[5],[1,2,6]], ')':[[5],[3,4,5]], '[':[[4,6],[1,2,6]], ']':[[4,6],[3,4,5]],
               // Signs, as Unified English Braille writes them.
               '%':[[4,6],[3,5,6]], '+':[[5],[2,3,5]], '=':[[5],[2,3,5,6]], '×':[[5],[2,3,6]], '÷':[[5],[3,4]],
               '±':[[4,5,6],[2,3,5]], '<':[[4],[1,2,6]], '>':[[4],[3,4,5]], '*':[[5],[3,5]], '°':[[4,5],[2,4,5]],
               '&':[[4],[1,2,3,4,6]], '@':[[4],[1]], '#':[[4,5,6],[1,4,5,6]], '_':[[4,6],[3,6]],
               '€':[[4],[1,5]], '$':[[4],[2,3,4]], '£':[[4],[1,2,3]], '¥':[[4],[1,3,4,5,6]], '¢':[[4],[1,4]],
               '{':[[4,5,6],[1,2,6]], '}':[[4,5,6],[3,4,5]], '|':[[4,5,6],[1,2,5,6]], '\\':[[4,5,6],[1,6]],
               '~':[[4],[3,5]], '^':[[4],[2,6]], '`':[[4,6],[1,6]], '«':[[4,5,6],[2,3,6]], '»':[[4,5,6],[3,5,6]],
               '§':[[4,5],[2,3,4]], '©':[[4,5],[1,4]], '•':[[4,5,6],[2,5,6]],
               '²':[[5,6],[3,5],[3,4,5,6],[1,2]], '³':[[5,6],[3,5],[3,4,5,6],[1,4]],
               '½':[[3,4,5,6],[1],[3,4],[1,2]], '¼':[[3,4,5,6],[1],[3,4],[1,4,5]], '¾':[[3,4,5,6],[1,4],[3,4],[1,4,5]] },
      openQuote: [2,3,6], closeQuote: [3,5,6],
      decimal: [2,5,6],          // 1.5
      afterNumber: [5,6],        // grade 1 indicator before a-j right after digits: 12a
      inWord: [5,6],             // the same indicator before , ; : ? ! between two letters
      passages: true,            // three or more capitalised words: one indicator, then a terminator
      ellipsis: null
    },
    it: {
      cap: [4,6],
      accents: null,
      letters: { 'à':[1,2,3,5,6], 'á':[1,2,3,5,6], 'è':[2,3,4,6], 'é':[1,2,3,4,5,6], 'ì':[3,4], 'í':[3,4],
                 'ò':[3,4,6], 'ó':[3,4,6], 'ù':[2,3,4,5,6], 'ú':[2,3,4,5,6], 'â':[1,6], 'ê':[1,2,6], 'î':[1,4,6],
                 'ô':[1,4,5,6], 'û':[1,5,6], 'ä':[3,4,5], 'ë':[1,2,4,6], 'ï':[1,2,4,5,6], 'ö':[2,4,6],
                 'ü':[1,2,5,6], 'ç':[1,2,3,4,6], 'ñ':[1,2,4,5,6] },
      punct: { '.':[[2,5,6]], ',':[[2]], ';':[[2,3]], ':':[[2,5]], '?':[[2,6]], '!':[[2,3,5]],
               "'":[[3]], '-':[[3,6]], '—':[[4,5,6],[3,6]], '/':[[3,4]],
               '(':[[2,3,5,6]], ')':[[2,3,5,6]], '[':[[1,2,3,5,6]], ']':[[2,3,4,5,6]],
               // Signs, as the published Italian code writes them (Codice Braille
               // Italiano, Biblioteca Italiana per i Ciechi, Monza; six dots).
               '%':[[3,4,5,6],[3,5,6]], '‰':[[3,4,5,6],[3,5,6],[3,5,6]], '+':[[2,3,5]], '=':[[2,3,5,6]],
               '×':[[2,3,6]], '±':[[2,3,5],[3,6]], '<':[[1,2,6]], '>':[[3,4,5]], '≤':[[1,2,6],[2,3,5,6]],
               '≥':[[3,4,5],[2,3,5,6]], '~':[[5],[2,3,5,6]], '*':[[3,5]], '°':[[3,4,5]], '€':[[4,6],[1,5]],
               '&':[[1,2,3,4,6]], '§':[[3,4,6]], '_':[[4,5,6]], '{':[[1,2,3,4,6]], '}':[[1,3,4,5,6]],
               '«':[[2,3,6]], '»':[[3,5,6]], '²':[[3,4,5,6],[1,2],[1,6]], '³':[[3,4,5,6],[1,4],[1,6]],
               '½':[[3,4,5,6],[2],[1,2]], '¼':[[3,4,5,6],[2],[1,4,5]], '¾':[[3,4,5,6],[2,5],[1,4,5]],
               // Signs that code does not list, as liblouis writes them.
               '@':[[3,4,5]], '#':[[3,4,5,6]], '$':[[4,5],[2,3,4]], '£':[[4,5],[1,2,3]], '¥':[[4,5],[1,3,4,5,6]],
               '¢':[[4],[1,4]], '|':[[4],[4,5,6]], '\\':[[1,6]], '^':[[4]], '`':[[6]], '©':[[5],[1,4]], '•':[[2,4,6],[1,3,5]] },
      // Inside a calculation these four change: 3*(2+1), 1/2.
      sums: { '(':[2,6], ')':[3,5], '*':[2,3,6], '/':[2,5,6] },
      openQuote: [2,3,6], closeQuote: [3,5,6],
      decimal: [3],
      afterNumber: [4,5,6],
      inWord: null,
      passages: false,
      ellipsis: [3]              // Italian writes "..." as three dot-3 cells
    }
  };
  var CAPS_TERMINATOR = [[6],[3]];

  // Fold typographic punctuation onto the forms the tables know. Language
  // models (and macOS smart quotes) emit curly apostrophes, ellipses and long
  // dashes constantly. Any character the table misses becomes a blank cell, and
  // a blank cell is also where a line is allowed to break, so "C’era" would
  // read as "C era" and could even split across two lines. Italian elides
  // everywhere (l’orso, un’amica, dov’è), so this is not cosmetic. Long dashes
  // stay a dash (one form, U+2014): braille writes a dash, not a hyphen.
  function normalisePunctuation(text) {
    return String(text)
      .replace(/[‘’‚‛]/g, "'")  // ‘ ’ ‚ ‛
      .replace(/[“”„‟]/g, '"')  // “ ” „ ‟
      .replace(/…/g, '...')                     // … → three periods
      .replace(/[–―]/g, '—')                    // – ― → —
      .replace(/[\u200b-\u200d\u2060\ufe0e\ufe0f\ufeff]/g, '')   // signs that show nothing
      .replace(/[   ]/g, ' ');        // non-breaking spaces
  }

  function isLetter(ch) { return !!ch && ch.toLowerCase() !== ch.toUpperCase(); }
  function isUpper(ch) { return isLetter(ch) && ch === ch.toUpperCase() && ch !== ch.toLowerCase(); }

  // Italian only: which characters belong to a calculation. One starts where a
  // word begins with a number, a square or a curly bracket, or with a round
  // bracket that holds a sum ("(3+4)", not "(3 uova)"), and lasts until the word
  // ends or something that is not mathematics comes: the rule of liblouis.
  function sumsIn(chars) {
    var on = [], open = false;
    chars.forEach(function (ch, i) {
      var starts = i === 0 || /\s/.test(chars[i - 1]);
      if (starts) open = /[0-9\[{]/.test(ch) || (ch === '(' && /^\([0-9][0-9.,]*[+\-*\/=<>]/.test(chars.slice(i, i + 24).join('')));
      else if (open && !/[0-9a-z,+\-*\/()\[\]{}=<>_]/.test(ch) && !(ch === '.' && DIGITS[chars[i + 1]])) open = false;
      on.push(open);
    });
    return on;
  }

  // The characters of a text that braille has no cells for here (an emoji,
  // another alphabet). They become blank cells, so whoever asks must be told.
  function withoutBraille(text, lang) {
    var R = G1[(lang || brailleMode.lang) === 'it' ? 'it' : 'en'], out = [];
    Array.from(normalisePunctuation(text)).forEach(function (ch) {
      if (/\s/.test(ch) || DIGITS[ch] || ch === '"' || R.punct[ch] || letterCells(ch, R)[0].length) return;
      if (out.indexOf(ch) < 0) out.push(ch);
    });
    return out;
  }

  // The cells of one letter, without any capital sign.
  function letterCells(ch, R) {
    var lo = ch.toLowerCase();
    if (LETTERS[lo]) return [LETTERS[lo]];
    if (R.letters[lo]) return [R.letters[lo]];
    var parts = Array.from(lo.normalize('NFD'));
    var base = LETTERS[parts[0]];
    if (!base) return [[]];
    if (R.accents && parts.length > 1 && R.accents[parts[1]]) return [[4,5], R.accents[parts[1]], base];
    return [base];                                  // unknown accent: the plain letter
  }

  // Uncontracted braille for text in lang ('it' or 'en', default: the current
  // mode). Cell forms: dots[] = a cell, [] = space (and word-wrap point),
  // "BR" = line break.
  function grade1Cells(text, lang) {
    var R = G1[(lang || brailleMode.lang) === 'it' ? 'it' : 'en'];
    var chars = Array.from(normalisePunctuation(text));
    var n = chars.length;

    // Capitals are decided per run of letters, and (English only) per run of
    // words: three or more fully capitalised words in a row are a passage.
    var capWordAt = {}, passageStart = {}, passageEnd = {};
    if (R.passages) {
      var words = [], s = -1;
      for (var k = 0; k <= n; k++) {
        var sp = k === n || chars[k] === ' ' || chars[k] === '\n' || chars[k] === '\t';
        if (!sp && s < 0) s = k;
        if (sp && s >= 0) { words.push([s, k]); s = -1; }
      }
      // true, false, or null for a word without letters ("+", "12"): it neither
      // counts nor interrupts a passage ("A + B = C").
      var caps = words.map(function (w) {
        var letters = chars.slice(w[0], w[1]).filter(isLetter);
        return letters.length ? letters.every(isUpper) : null;
      });
      for (var w = 0; w < words.length; ) {
        if (!caps[w]) { w++; continue; }
        var e = w, count = 1;
        for (var x = w + 1; x < words.length && caps[x] !== false; x++) if (caps[x]) { e = x; count++; }
        if (count >= 3) {
          for (var q = w; q <= e; q++) for (var c = words[q][0]; c < words[q][1]; c++) capWordAt[c] = 'passage';
          passageStart[words[w][0]] = true;
          passageEnd[words[e][1] - 1] = true;
        }
        w = e + 1;
      }
    }

    var sums = R.sums ? sumsIn(chars) : null;
    var cells = [];
    var push = function (list) { list.forEach(function (x) { cells.push(x); }); };
    var inNumber = false, inCapsRun = false, passageOpen = false;
    for (var i = 0; i < n; i++) {
      var ch = chars[i], prev = chars[i - 1], next = chars[i + 1];
      if (passageStart[i]) {
        // The passage indicator goes right before the first letter, after any
        // opening punctuation of the first word.
        passageOpen = true;
      }
      if (ch === '\n') { cells.push('BR'); inNumber = false; inCapsRun = false; continue; }
      if (ch === ' ' || ch === '\t') { cells.push([]); inNumber = false; inCapsRun = false; continue; }

      if (DIGITS[ch]) {
        if (!inNumber) cells.push(NUM_SIGN);
        inNumber = true; inCapsRun = false;
        cells.push(LETTERS[DIGITS[ch]]);
        continue;
      }
      // A comma or decimal point between digits keeps the number going: 3,000 and 1.5.
      if (inNumber && (ch === ',' || ch === '.') && DIGITS[next]) {
        cells.push(ch === ',' ? [2] : R.decimal);
        continue;
      }

      if (isLetter(ch)) {
        if (inNumber && 'abcdefghij'.indexOf(ch.toLowerCase()) >= 0) cells.push(R.afterNumber);
        inNumber = false;
        if (passageOpen && capWordAt[i] === 'passage') {
          cells.push(R.cap); cells.push(R.cap); cells.push(R.cap); passageOpen = false;
        }
        if (capWordAt[i] !== 'passage' && isUpper(ch)) {
          if (!inCapsRun) {
            var len = 0; while (isUpper(chars[i + len])) len++;
            if (len >= 2) { cells.push(R.cap); cells.push(R.cap); inCapsRun = true; }
            else cells.push(R.cap);
          }
        } else if (inCapsRun && !isUpper(ch)) {
          push(CAPS_TERMINATOR); inCapsRun = false;        // ABc: the capitals end here
        }
        push(letterCells(ch, R));
        if (!isLetter(next)) inCapsRun = false;
      } else {
        inNumber = false; inCapsRun = false;
        if (ch === '"') {
          var opens = i === 0 || prev === ' ' || prev === '\n' || prev === '(' || prev === '[' || prev === '—';
          cells.push(opens ? R.openQuote : R.closeQuote);
        } else if (ch === '.' && R.ellipsis && next === '.' && chars[i + 2] === '.') {
          cells.push(R.ellipsis); cells.push(R.ellipsis); cells.push(R.ellipsis); i += 2;
        } else if (sums && sums[i] && R.sums[ch]) {
          cells.push(R.sums[ch]);
        } else if (R.punct[ch]) {
          if (R.inWord && ',;:?!'.indexOf(ch) >= 0 && isLetter(prev) && isLetter(next)) cells.push(R.inWord);
          push(R.punct[ch]);
        } else {
          cells.push([]);                                   // unknown → blank cell
        }
      }
      if (passageEnd[i]) push(CAPS_TERMINATOR);
    }
    return cells;
  }

  // Returns Promise<Array> — one entry per Braille cell.
  function translateBraille(text, lang) {
    if (grade2Active()) return Promise.resolve(grade2Cells(text));
    return Promise.resolve(grade1Cells(text, lang));
  }

  // ── Contracted braille (UEB Grade 2), English only ───────────────────────
  // Grade 1 above stays the default and needs nothing. Many children, in the
  // US especially, learn contractions from the start, so English can also be
  // printed in Unified English Braille Grade 2. Contraction rules are far too
  // subtle to hand-roll (a wrong contraction teaches a child wrong braille), so
  // this uses liblouis itself: release 3.39, compiled to WebAssembly with only
  // the UEB tables embedded (vendor/liblouis, see its README). It is loaded on
  // demand, the first time someone picks Grade 2, and never otherwise.
  var LOU_BASE = 'vendor/liblouis/';
  var LOU_TABLE = '/tables/en-ueb-g2.ctb';
  var LOU_MODE = 4 | 64;                  // dotsIO | ucBrl: Unicode braille out
  var g2 = { ready: false, loading: null, translate: null };
  var brailleMode = { lang: 'en', grade: 1 };

  function loadGrade2() {
    if (g2.ready) return Promise.resolve(true);
    if (g2.loading) return g2.loading;
    g2.loading = new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      s.src = LOU_BASE + 'liblouis.js';
      s.onerror = function () { reject(new Error('liblouis did not load')); };
      s.onload = function () {
        window.createLiblouis({ locateFile: function (f) { return LOU_BASE + f; } }).then(function (M) {
          var CS = M._lou_charSize();       // bytes per widechar in this build
          g2.translate = function (text) {
            var units = [];
            for (var i = 0; i < text.length; i++) units.push(text.charCodeAt(i));
            var n = units.length, cap = n * 4 + 64;
            var inBuf = M._malloc((n + 1) * CS), outBuf = M._malloc(cap * CS), lens = M._malloc(8);
            var put = CS === 4 ? function (p, k, v) { M.HEAPU32[(p >> 2) + k] = v; }
                               : function (p, k, v) { M.HEAPU16[(p >> 1) + k] = v; };
            var get = CS === 4 ? function (p, k) { return M.HEAPU32[(p >> 2) + k]; }
                               : function (p, k) { return M.HEAPU16[(p >> 1) + k]; };
            units.forEach(function (u, k) { put(inBuf, k, u); });
            M.HEAP32[lens >> 2] = n; M.HEAP32[(lens >> 2) + 1] = cap;
            var ok = M.ccall('lou_translateString', 'number',
              ['string', 'number', 'number', 'number', 'number', 'number', 'number', 'number'],
              [LOU_TABLE, inBuf, lens, outBuf, lens + 4, 0, 0, LOU_MODE]);
            var out = [];
            if (ok) {
              var m = M.HEAP32[(lens >> 2) + 1];
              for (var j = 0; j < m; j++) out.push(get(outBuf, j));
            }
            M._free(inBuf); M._free(outBuf); M._free(lens);
            if (!ok) throw new Error('liblouis translation failed');
            return out;
          };
          // Fail here, not halfway through a story, if the tables are broken.
          if (grade2Cells('the').length !== 1) throw new Error('UEB tables not usable');
          g2.ready = true;
          resolve(true);
        }).catch(reject);
      };
      document.head.appendChild(s);
    }).catch(function (e) { g2.loading = null; throw e; });
    return g2.loading;
  }

  // Unicode braille (U+2800 + dot bits) back to Tact's cell form: dots[] per
  // cell, [] for a blank cell, which is also where a line may break.
  function grade2Cells(text) {
    // What has no braille is a blank cell in both grades: liblouis would spell
    // out its computer code instead.
    var none = withoutBraille(text, 'en');
    var known = Array.from(normalisePunctuation(text)).map(function (ch) { return none.indexOf(ch) < 0 ? ch : ' '; }).join('');
    var codes = g2.translate(known.replace(/\s+/g, ' '));
    return codes.map(function (c) {
      var bits = (c >= 0x2800 && c <= 0x28ff) ? c - 0x2800 : 0, dots = [];
      for (var d = 0; d < 6; d++) if (bits & (1 << d)) dots.push(d + 1);
      return dots;
    });
  }
  function grade2Active() {
    return brailleMode.lang === 'en' && brailleMode.grade === 2 && g2.ready;
  }

  TACT.normalisePunctuation = normalisePunctuation;
  TACT.grade1Cells = grade1Cells;
  TACT.withoutBraille = withoutBraille;
  TACT.translateBraille = translateBraille;
  TACT.loadGrade2 = loadGrade2;
  TACT.grade2Cells = grade2Cells;
  TACT.grade2Active = grade2Active;
  TACT.setBrailleMode = function (lang, grade) { brailleMode = { lang: lang, grade: grade }; };
})(window.TACT);
