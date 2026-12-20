// Listening: from the browser's speech recognition to one clean sentence.
//
// Browsers hand over speech in very different ways, and each one broke Tact:
//   - Safari gives a piece per pause, with no space between them and a capital
//     on each ("cucina" + "Del sale"), and can end without marking a piece as
//     final;
//   - Chrome on Android repeats everything said so far in every piece;
//   - all of them close the microphone by themselves after a pause, in the
//     middle of a sentence, while the person is still thinking.
// So the sentence is rebuilt from the whole list of pieces at every event, the
// microphone is opened again when the browser closes it, and the sentence is
// handed over once: when the person taps stop, or after a long silence.
//
// The pauses are kept as "|" in `spoken`: in a list of labels a pause is a
// comma (core/request.js). `text` is the same sentence without them.
//
//   var ear = TACT.listen.start({ lang: 'it-IT', onEnd: function (r) { ... }, onHear: function (text) { ... } });
//     onHear, if given, gets the sentence so far, for a page that shows it
//   ear.stop();
//   r = { text, spoken, reason: 'stopped' | 'silence' | 'blocked' | 'failed' }
//
// Plain script, no build. tests/listen plays the browsers' habits to it.
(function () {
  // Hesitations, never words of a sentence in either language.
  var HUMS = /(^|[\s|,])(?:e+h+m*|u+h*m+|u+h+|m+h*m+|m+h+|a+h+m+|hm+)(?=$|[\s|,.!?…])[,.…]*/gi;

  function words(s) { return s.toLowerCase().replace(/[^\p{L}\p{N}']+/gu, ' ').trim(); }
  // The pieces of one sentence put together, pauses marked with "|".
  function join(pieces) {
    var out = [];
    pieces.forEach(function (p) {
      p = String(p || '').replace(/\s+/g, ' ').trim();
      if (!p) return;
      var all = words(out.join(' ')), mine = words(p);
      if (!mine) return;
      if (all && (mine === all || mine.indexOf(all + ' ') === 0)) { out = [p]; return; }   // everything again, and more
      if (out.length && mine === words(out[out.length - 1])) return;                       // the same piece twice
      // A capital after a pause is the browser's, not the speaker's.
      if (out.length && !/[.!?]$/.test(out[out.length - 1]) && !/^(?:I\b|\p{Lu}\p{Lu})/u.test(p)) p = p.charAt(0).toLowerCase() + p.slice(1);
      out.push(p);
    });
    var spoken = out.join(' | ').replace(HUMS, '$1').replace(/\s+/g, ' ').replace(/ ([,.!?])/g, '$1');
    spoken = spoken.replace(/(?:\| ?)+/g, '| ').replace(/^[\s|,.]+|[\s|,]+$/g, '');
    return { spoken: spoken, text: spoken.replace(/\s*\|\s*/g, ' ') };
  }

  var WAIT_LAST = 1500;     // after stop: how long the last words may take to arrive
  var LONGEST = 90000;      // a forgotten microphone closes by itself

  function start(opts) {
    var w = typeof window !== 'undefined' ? window : {};
    var SR = opts.Recognition || w.SpeechRecognition || w.webkitSpeechRecognition;
    var before = [], now = [], lastFinal = false, sr = null, over = false, stopping = false, blocked = false, broken = false, empty = 0, timer = null;

    var finish = function (reason) {
      if (over) return;
      over = true; clearTimeout(timer); clearTimeout(limit);
      var r = join(before.concat(now));
      r.reason = reason;
      if (sr) { var old = sr; sr = null; old.onresult = old.onerror = old.onend = null; try { old.abort && old.abort(); } catch (e) { /* already closed */ } }
      opts.onEnd(r);
    };
    var open = function () {
      var mine = sr = new SR();
      now = []; lastFinal = false;
      mine.lang = opts.lang; mine.continuous = true; mine.interimResults = true;
      mine.onresult = function (e) {
        if (over || mine !== sr) return;
        now = [];
        for (var i = 0; i < e.results.length; i++) { now.push(e.results[i][0].transcript); lastFinal = e.results[i].isFinal; }
        if (opts.onHear) opts.onHear(join(before.concat(now)).text);
      };
      mine.onerror = function (e) {
        var what = e && e.error;
        if (what === 'not-allowed' || what === 'service-not-allowed') blocked = true;
        else if (what !== 'no-speech' && what !== 'aborted') broken = true;   // network, no microphone
      };
      mine.onend = function () {
        if (over || mine !== sr) return;
        if (blocked) return finish('blocked');
        // Safari may still owe the last words when it says it has ended.
        if (stopping) { if (lastFinal || !now.length) finish('stopped'); else { clearTimeout(timer); timer = setTimeout(function () { finish('stopped'); }, 250); } return; }
        if (broken) return finish('failed');
        empty = now.length ? 0 : empty + 1;
        before = before.concat(now); now = [];
        if (empty) return finish('silence');            // a whole turn with no words
        try { open(); } catch (err) { finish('silence'); }
      };
      mine.start();
    };
    var limit = setTimeout(function () { ear.stop(); }, LONGEST);
    var ear = {
      stop: function () {
        if (over || stopping) return;
        stopping = true;
        timer = setTimeout(function () { finish('stopped'); }, WAIT_LAST);
        try { sr.stop(); } catch (e) { finish('stopped'); }
      },
      cancel: function () { opts.onEnd = function () {}; finish('stopped'); }
    };
    try { open(); } catch (err) { clearTimeout(limit); over = true; throw err; }
    return ear;
  }
  function available() { return !!(window.SpeechRecognition || window.webkitSpeechRecognition); }

  window.TACT = window.TACT || {};
  window.TACT.listen = { start: start, join: join, available: available };
})();
