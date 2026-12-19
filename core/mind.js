// Understanding the sentence with a model: the same hosted models that write
// the stories (worker/understand.js) read what was said or typed and answer
// what to make, with which words or pictures. Tact's own rules
// (core/request.js) are only the spare, for when no model answers.
//
// understand(text, lang) asks; toRequest(answer, rules) turns the answer into
// the same request the rules give, so the modules do not care who read it.
// Nothing from the model is trusted as it is: pictures must be in the library,
// words must fit the card, and facts already written in core/cards.js win.
//
// change(text, scene) asks what to change on a tactile picture (core/art.js)
// and answers { steps, lacking } with the things of that scene.
//
// Plain script, no build. toRequest runs in Node (tests/understand).
(function () {
  var T = window.TACT;
  var WAIT = 15000;

  function ask(body) {
    if (!T.cloudEndpoint) return Promise.reject(new Error('cloud-disabled'));
    var ctrl = new AbortController(), timer = setTimeout(function () { ctrl.abort(); }, WAIT);
    return fetch(T.cloudEndpoint + '/understand', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctrl.signal,
      body: JSON.stringify(Object.assign({ pictures: Object.keys(SHAPE_PATHS) }, body))
    }).then(function (r) {
      if (!r.ok) throw new Error('understand-http-' + r.status);
      return r.json();
    }).then(function (d) {
      if (!d || !d.answer) throw new Error('understand-empty');
      return d.answer;
    }).finally(function () { clearTimeout(timer); });
  }
  function understand(text, lang) {
    return ask({ text: text, lang: lang, art: true }).then(function (a) { if (!a.kind) throw new Error('understand-empty'); return a; });
  }
  function change(text, scene) {
    var board = scene.things.map(function (t) { return { picture: t.picture, place: T.art.placeOf(t), size: t.size < 34 ? 'small' : t.size < 58 ? 'medium' : 'large', row: t.row }; });
    return ask({ text: text, lang: scene.language, board: board }).then(function (a) {
      if (!Array.isArray(a.steps)) throw new Error('change-empty');       // a service that does not know boards yet
      return toSteps(a, scene, text);
    });
  }
  // The model's steps, held to the words that were said. Models fill in places
  // and sizes nobody asked for, and take "a sinistra" for "più a sinistra".
  function toSteps(a, scene, text) {
    var p = T.request.plain(text), where = T.art.placeIn(p) || /\b(?:dove|posto|vicino|accanto|where|place|next|near|instead|invece)\b/.test(p);
    var size = /\b(?:grand\w*|piccol\w*|enorm\w*|medi[ao]|big\w*|small\w*|large\w*|huge|tiny|little|medium)\b/.test(p);
    var TO = { left: 'left', right: 'right', up: 'top', down: 'bottom' };
    return { lacking: a.lacking || [], steps: a.steps.map(function (s) {
      var t = s.n && scene.things[s.n - 1], o = Object.assign({}, s);
      delete o.n; if (t) o.id = t.id;
      if (o.do === 'add') { if (!where) { delete o.place; delete o.on; } if (!size) delete o.size; }
      if (o.do === 'move' && o.by && !T.art.nudge(p)) { o.to = TO[o.by]; delete o.by; delete o.bit; }
      return o;
    }) };
  }

  // rules: what core/request.js read in the same sentence.
  function toRequest(a, rules) {
    var lang = a.language === 'en' ? 'en' : 'it';
    var req = { kind: a.kind, confidence: 'model', topic: a.title || '', items: [], count: null, language: lang, missing: [], unsure: false, text: rules.text };
    if (a.kind === 'story') { req.topic = ''; return req; }
    if (a.kind === 'unclear') {
      // An object was asked for by name, but not which: ask about that object.
      if (rules.kind === 'story') { req.kind = 'story'; req.missing = ['idea']; return req; }
      rules.unsure = rules.items.length > 0;
      return rules;
    }
    if (a.kind === 'art') {
      // "una barca di notte" asks for no picture: without a word for one, a story.
      if (!/\b(?:quadr\w*|disegn\w*|dipin\w*|pittur\w*|immagin[ei]|figur[ae]|scen[ae]|tavol[ae]|oper[ae]|arte|artistic\w*|ritratt\w*|paesaggi\w*|draw\w*|paint\w*|pictures?|images?|scenes?|art|artworks?|sketch\w*|portraits?|landscapes?|boards?)\b/.test(T.request.plain(rules.text))) { req.kind = 'story'; req.topic = ''; return req; }
      req.things = (a.things || []).filter(function (c) { return SHAPE_PATHS[c.picture]; });
      req.lacking = a.lacking || [];
      // Something has no picture: what nobody named is the model's stand-in for it.
      if (req.lacking.length) {
        var gone = req.lacking.map(T.request.plain).join(' ').split(' '), name = T.request.plain(req.topic).split(/[^a-z0-9]+/);
        if (name.some(function (w) { return w.length > 2 && gone.indexOf(w) >= 0; })) req.topic = '';   // no title for what is not there
        var said = T.art.pictures(rules.text, lang).map(function (f) { return T.art.name(f, lang); });
        req.things = req.things.filter(function (c) { return said.indexOf(T.art.name(c, lang)) >= 0 || said.indexOf(T.art.name({ picture: c.picture }, lang)) >= 0; });
      }
      return req;
    }
    if (a.kind === 'labels') {
      req.items = (a.labels || []).slice();
      req.proposed = !!a.proposed && req.items.length > 0;
      if (!req.items.length) req.missing.push('items');
      return req;
    }
    // Two drawings of one animal or thing share the facts written for it.
    var SAME = { cat_standing: 'cat_sitting', dog_sitting: 'dog_standing', bird_perched: 'bird_flying', boat_small: 'boat_sailboat' };
    req.cards = (a.cards || []).filter(function (c) { return SHAPE_PATHS[c.picture]; }).map(function (c) {
      var word = T.memory.WORDS[c.picture], known = T.cards.FACTS[SAME[c.picture] || c.picture];
      return { shape: c.picture, name: word ? word[lang === 'it' ? 0 : 1] : c.name,
        facts: known ? known[lang] : T.cards.fitFacts(c.facts || [], lang), written: !known && (c.facts || []).length > 0 };
    }).filter(function (c) { return T.cards.fitName(c.name, lang); });
    // One or two pairs are not a game, unless that is what was asked for.
    var n = req.cards.length, asked = rules.count && (rules.count.unit === 'cards' ? Math.ceil(rules.count.n / 2) : rules.count.n);
    if (a.kind === 'memory' && n && n < 3 && !(asked && asked <= n)) { req.few = n; req.cards = []; }
    // The theme is clear but there is nothing in the library for it.
    if (!req.cards.length) { req.cards = null; req.none = true; if (!req.topic) req.missing.push('topic'); }
    return req;
  }

  T.mind = { understand: understand, change: change, toSteps: toSteps, toRequest: toRequest };
})();
