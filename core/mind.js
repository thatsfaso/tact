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
// next(summary, text) asks what to do next in the conversation after
// something is made (core/agent.js) and answers one action.
//
// Plain script, no build. toRequest runs in Node (tests/understand).
(function () {
  var T = window.TACT;
  var WAIT = 15000;

  // The pictures a model gets to choose from. All of them, animals with animals
  // and food with food, only when it has to choose for a theme: the list is long
  // and the free allowance is counted in words. Otherwise the common ones and
  // those the sentence names, which Tact finds by itself.
  function choices(text, lang, scene) {
    var all = Object.keys(SHAPE_PATHS), kind = function (p) { return SHAPE_PATHS[p].split('/')[0]; };
    var plain = T.request.plain(text), theme = !scene && (/^(?:memory|cards)$/.test(T.request.read(text, lang).kind) || /\b(?:gioc\w*|copp?i\w*|cart[ae]|figurin\w*|games?|pairs?|match\w*|cards?)\b/.test(plain));
    if (theme) return all.map(function (p, i) { return [kind(p), i, p]; }).sort(function (a, b) { return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1]; }).map(function (x) { return x[2]; });
    var named = T.art.pictures(text, lang).map(function (f) { return f.picture; }).concat((scene ? scene.things : []).map(function (t) { return t.picture; }));
    return all.filter(function (p) { return !MORE_PICTURES[p] || named.indexOf(p) >= 0; });
  }
  function ask(body, scene) {
    if (!T.cloudEndpoint) return Promise.reject(new Error('cloud-disabled'));
    var ctrl = new AbortController(), timer = setTimeout(function () { ctrl.abort(); }, WAIT);
    return fetch(T.cloudEndpoint + '/understand', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctrl.signal,
      body: JSON.stringify(Object.assign({ pictures: choices(body.text, body.lang, scene) }, body))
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
    var board = scene.things.map(function (t) { return { picture: SHAPE_PATHS[t.picture] ? t.picture : 'boat_small', place: T.art.placeOf(t), size: t.size < 34 ? 'small' : t.size < 58 ? 'medium' : 'large', row: t.row, on: t.on ? scene.things.findIndex(function (o) { return o.id === t.on; }) + 1 : undefined }; });
    return ask({ text: text, lang: scene.language, board: board }, scene).then(function (a) {
      if (!Array.isArray(a.steps)) throw new Error('change-empty');       // a service that does not know boards yet
      return toSteps(a, scene, text);
    });
  }
  // What a model fills in without being told, places and sizes above all, is
  // left out: core/art.js composes better than a guess. "Le stelle", with no
  // number, are some stars.
  function heldTo(o, p, lang) {
    var place = String(o.place || ''), side = /\b(?:sinistra|destra|left|right|centro|center|centre|middle|mezzo)\b/.test(p), level = /\b(?:alto|basso|cima|fondo|top|bottom)\b/.test(p);
    if (!side) place = place.replace(/left|right|center/, ''); if (!level) place = place.replace(/top|bottom/, '');
    o.place = place.trim() || undefined;
    if (!/\b(?:grand\w*|piccol\w*|enorm\w*|medi[ao]|minuscol\w*|big\w*|small\w*|large\w*|huge|tiny|little|medium)\b/.test(p)) o.size = undefined;
    var many = T.art.pictures(p, lang).filter(function (f) { return f.picture === o.picture && (f.many || f.some) && f.count < 2; })[0];
    if (many && !o.row) { o.some = true; o.count = 1; }
    if (o.picture === 'wave' || o.picture === 'grass') o.row = true;
    return o;
  }
  // "Un cielo" is the moon and some stars, or what the sentence says is in it:
  // a sun the model chose by itself goes. said: the pictures of the sentence.
  var LIGHT = /^(?:moon|sun|star|cloud)$/;
  function lit(list, said) {
    if (!said.some(function (f) { return f.scene && LIGHT.test(f.picture); })) return list;
    return list.filter(function (o) { return !LIGHT.test(o.picture) || (o.do && o.do !== 'add') || said.some(function (f) { return f.picture === o.picture; }); });
  }
  function missing(list, said) { return said.filter(function (f) { return f.scene && LIGHT.test(f.picture) && !list.some(function (o) { return o.picture === f.picture; }); }); }
  // Words that move something. "Sotto un cielo" does not.
  var MOVES = /\b(?:sinistra|destra|alto|basso|cent(?:ro|er|re)|mezzo|cima|fondo|su|giu|sotto|sopra|vicin\w*|avvicin\w*|lontan\w*|allontan\w*|accanto|fianco|lato|parte|angolo|dove|sposta\w*|muov\w*|alza\w*|abbassa\w*|left|right|top|bottom|middle|up|down|under|below|above|over|near\w*|close\w*|far|away|beside|next|side|corner|where|move\w*|lift|raise|lower)\b/;
  // The model's steps, held to the words that were said: models also take "a
  // sinistra" for "più a sinistra".
  function toSteps(a, scene, text) {
    var p = T.request.plain(text).replace(/\|/g, ','), TO = { left: 'left', right: 'right', up: 'top', down: 'bottom' }, lacking = a.lacking || [], seen = {};
    var sized = /\b(?:piu|meno|grand\w*|piccol\w*|enorm\w*|ingrandi\w*|rimpicciol\w*|big\w*|small\w*|large\w*|huge|tiny|shrink|enlarge|grow|size|doppio|meta|half|double|twice)\b/.test(p);
    var moved = MOVES.test(p.replace(/\b(?:sotto|under|below)\s+(?:\w+\s+){0,2}(?:cielo|sky|luna|moon|stelle|stars|sole|sun)\b/g, ' ').replace(/\bsu\s+(?:un|una|uno)\b/g, ' '));
    var steps = a.steps.map(function (s) {
      var t = s.n && scene.things[s.n - 1], b = s.base && scene.things[s.base - 1], o = Object.assign({}, s);
      delete o.n; if (t) o.id = t.id; if (b) o.base = b.id;
      if (o.do === 'add') heldTo(o, p, scene.language);
      if (o.do === 'move' && o.by && !T.art.nudge(p)) { o.to = TO[o.by]; delete o.by; delete o.bit; }
      return o;
    }).filter(function (o) {
      if (o.do === 'size' && !sized) return false;
      if (o.do === 'move' && !moved) return false;
      // "le stelle" answered as three stars one by one
      if (o.do === 'add' && o.some) { if (seen[o.picture]) return false; seen[o.picture] = true; }
      return true;
    });
    // Models can count wrong and take away the fox for a star. When the sentence
    // names things of the board, only those are touched.
    var it = scene.language, called = function (t) { return T.art.name(t, 'it'); };
    var named = T.art.pictures(p, it).map(called), onBoard = scene.things.filter(function (t) { return named.indexOf(called(t)) >= 0 || named.indexOf(called({ picture: t.picture })) >= 0; });
    if (onBoard.length && !/\b(?:quell[oaie]|quest[oaie]|tutt[oaie]|rest[oa]|altr[oaie]|ultim[oa]|cos[ae]|that|those|this|these|one|ones|all|everything|rest|other|last|thing|things)\b/.test(p)) {
      var used = {};
      steps = steps.filter(function (o) {
        if (!/^(?:remove|size|move)$/.test(o.do) || onBoard.some(function (t) { return t.id === o.id; })) return true;
        var right = onBoard.filter(function (t) { return !used[o.do + t.id] && !steps.some(function (x) { return x !== o && x.do === o.do && x.id === t.id; }); }).pop();
        if (!right) return false;
        used[o.do + right.id] = true; o.id = right.id;
        return true;
      });
    }
    var wants = T.art.wanted(text, it, scene);
    steps = lit(steps, wants);
    // a sea or a sun nobody named ("aggiungine un'altra" names nothing: it stays)
    if (wants.length) steps = steps.filter(function (o) { return o.do !== 'add' || !(o.picture === 'wave' || LIGHT.test(o.picture)) || wants.some(function (f) { return f.picture === o.picture; }) || scene.things.some(function (t) { return t.picture === o.picture; }); });
    if (steps.some(function (o) { return o.do === 'add'; }) || a.steps.length > steps.length) missing(steps.concat(scene.things), wants).forEach(function (f) { steps.push(Object.assign({ do: 'add' }, T.art.asThing(f))); });
    // "Mi manca il mare", with the waves in the library: what a model says it
    // cannot draw is looked up, and with it whatever else it left out.
    var had = lacking.length, same = function (x, y) { return x.picture === y.picture || called(x) === called(y) || called({ picture: x.picture }) === called({ picture: y.picture }); };
    lacking = lacking.filter(function (w) { return !T.art.known(w, it); });
    if (lacking.length < had) wants.forEach(function (f) {
      if (!scene.things.some(function (t) { return same(t, f); }) && !steps.some(function (o) { return o.do === 'add' && same(o, f); })) steps.push(Object.assign({ do: 'add' }, T.art.asThing(f)));
    });
    if (!steps.length && !lacking.length) {
      steps = T.art.read(text, scene, it);
      // asked for, and on the board already
      var there = !steps.length && had && scene.things.filter(function (t) { return wants.some(function (f) { return same(t, f); }); }).pop();
      if (there) steps = [{ do: 'there', id: there.id }];
    }
    return { lacking: lacking, steps: T.art.withSea(steps, text, scene.things) };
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
      req.lacking = (a.lacking || []).filter(function (w) { return !T.art.known(w, lang); });
      // "Una giraffa", in the title and in no list: a model left it out in silence.
      var talk = T.request.plain(rules.about || rules.text).split(/[^a-z0-9]+/);
      T.request.plain(a.title || '').split(/[^a-z0-9]+/).forEach(function (w) {
        var at = talk.indexOf(w);
        if (w.length > 3 && at > 0 && /^(?:un|uno|una|il|lo|la|l|due|tre|a|an|the|two|three)$/.test(talk[at - 1]) && !T.art.known(w, lang) && !/^(?:piccol|grand|bell|vecchi|nuov|giovan|felic|magic|little|small|big|large|happy|old|young|beautiful)/.test(w)
          && !(a.lacking || []).some(function (x) { return T.request.plain(x).indexOf(w) >= 0; }) && !T.art.pictures(rules.text, lang).some(function (f) { return String(f.word || '').split(' ').indexOf(w) >= 0; })) req.lacking.push(w);
      });
      // what the model says it cannot draw, and Tact can
      // or left out, or drew as something else: "un pirata su una nave", a
      // person on a boat
      var calls = T.art.wanted(rules.about || rules.text, lang).filter(function (f) { return !f.scene; }).map(function (f) { return T.art.name({ picture: f.picture }, lang); });
      var want = T.art.wanted(rules.about || rules.text, lang), drawn = req.things.map(function (c) { return T.art.name({ picture: c.picture }, lang); });
      var lost = calls.some(function (n) { return drawn.indexOf(n) < 0; }), other = lost && drawn.some(function (n) { return calls.indexOf(n) < 0; });
      if (lost || (a.lacking || []).some(function (w) { return T.art.known(w, lang); })) T.art.things(rules.about || rules.text, lang).forEach(function (f, i, all) {
        if (!f.own && !want.some(function (x) { return x.picture === f.picture; })) return;   // "senza la luna"
        var name = T.art.name({ picture: f.picture }, lang), again = all.slice(0, i).some(function (o) { return o.picture === f.picture; });
        if (again ? req.things.indexOf(all[i - 1]) >= 0 : !req.things.some(function (c) { return T.art.name({ picture: c.picture }, lang) === name; })) req.things.push(f);
      });
      var plain = T.request.plain(rules.text).replace(/\|/g, ','), seen = {};
      req.things = req.things.map(function (c) { return heldTo(Object.assign({}, c), plain, lang); }).filter(function (c) { if (!c.some) return true; if (seen[c.picture]) return false; return (seen[c.picture] = true); });
      var sky = T.art.pictures(rules.about || rules.text, lang);
      req.things = lit(req.things, sky);
      missing(req.things, sky).forEach(function (f) { var t = T.art.asThing(f); delete t.count; req.things.push(t); });
      // and a sea or a sun nobody named: only a boat brings the sea with it
      req.things = req.things.filter(function (c) { return !(c.picture === 'wave' || LIGHT.test(c.picture)) || c.own || sky.some(function (f) { return f.picture === c.picture; }); });
      // Something has no picture: what nobody named is the model's stand-in for it.
      if (other || req.lacking.length || (a.lacking || []).length) {
        var gone = req.lacking.map(T.request.plain).join(' ').split(' '), name = T.request.plain(req.topic).split(/[^a-z0-9]+/);
        if (name.some(function (w) { return w.length > 2 && gone.indexOf(w) >= 0; })) req.topic = '';   // no title for what is not there
        var said = T.art.pictures(rules.text, lang).map(function (f) { return T.art.name(f, lang); });
        req.things = req.things.filter(function (c) { return c.own || said.indexOf(T.art.name(c, lang)) >= 0 || said.indexOf(T.art.name({ picture: c.picture }, lang)) >= 0; });
      }
      // Who stands on what is in the sentence: "un pirata su una nave e un
      // pappagallo" has no parrot on the pirate.
      var pairs = T.art.things(rules.about || rules.text, lang).filter(function (f) { return f.on; }), call = function (p) { return T.art.name({ picture: p }, lang); };
      req.things = req.things.map(function (c) {
        var pair = pairs.filter(function (f) { return call(f.picture) === call(c.picture); })[0], base = pair && req.things.filter(function (o) { return call(o.picture) === call(pair.on); })[0];
        return Object.assign({}, c, { on: base ? base.picture : c.on === 'wave' ? 'wave' : undefined });
      });
      req.things = T.art.withSea(req.things, rules.about || rules.text);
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
    // A thin answer on a theme Tact has a list for ("mestieri": a doctor and two
    // cars) keeps what belongs and is filled up from the list. Cards keep what
    // the model gives: their facts are written with them.
    var theme = a.kind === 'memory' && !rules.count && req.cards.length < 8 && T.memory.THEMES.filter(function (th) {
      var topic = T.request.plain(rules.topic || a.title || '').replace(/^(?:(?:il|lo|la|i|gli|le|the|sui|sugli|sulle|sul|sulla)\s+|l')/, '').trim();
      return th.name.some(function (x) { return T.request.plain(x) === topic; });   // the theme itself, not "calciatori" for sport
    })[0];
    if (theme) {
      req.cards = req.cards.filter(function (c) { return theme.shapes.indexOf(c.shape) >= 0; });
      theme.shapes.forEach(function (s) { if (req.cards.length < Math.min(8, theme.shapes.length) && !req.cards.some(function (c) { return c.shape === s; })) req.cards.push({ shape: s, name: T.memory.WORDS[s][lang === 'it' ? 0 : 1], facts: [] }); });
    }
    // One or two pairs are not a game, unless that is what was asked for.
    var n = req.cards.length, asked = rules.count && (rules.count.unit === 'cards' ? Math.ceil(rules.count.n / 2) : rules.count.n);
    if (a.kind === 'memory' && n && n < 3 && !(asked && asked <= n)) { req.few = n; req.cards = []; }
    // The theme is clear but there is nothing in the library for it.
    if (!req.cards.length) { req.cards = null; req.none = true; if (!req.topic) req.missing.push('topic'); }
    return req;
  }

  // The next turn of the conversation (core/agent.js): one action, or an error,
  // and then Tact's own rules choose. An older service answers with a "kind":
  // that is not an action either.
  function next(summary, text) {
    return ask({ text: text, lang: summary.language, turn: summary, pictures: [] }).then(function (a) { if (!a || !a.do) throw new Error('turn-empty'); return a; });
  }

  T.mind = { understand: understand, change: change, next: next, choices: choices, toSteps: toSteps, toRequest: toRequest };
})();
