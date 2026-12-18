// Tact story service: asks the hosted providers (worker/story-proxy.js) for a
// short story, and falls back to a model running in the browser (WebLLM) when
// the service cannot answer and the device has WebGPU.
window.TACT = window.TACT || {};
(function (TACT) {
  "use strict";

  // ── WebLLM (adaptive, runs entirely in-browser) ──────────────────────────
  var webgpuSupported = (typeof navigator !== 'undefined') && !!navigator.gpu;
  var _engine = null;
  var _activeModel = null;       // the tier actually loaded

  // Candidate models, largest → smallest. vramMB / download from WebLLM's
  // prebuiltAppConfig. We pick the best the device can run and fall back to a
  // smaller one if init fails (out of memory).
  var MODEL_TIERS = [
    { id: 'Llama-3.2-3B-Instruct-q4f16_1-MLC',    vramMB: 2264, label: 'Llama 3.2 3B', dlGB: 1.8 },
    { id: 'gemma-2-2b-it-q4f16_1-MLC-1k',         vramMB: 1583, label: 'Gemma 2 2B',  dlGB: 1.3 },
    { id: 'Llama-3.2-1B-Instruct-q4f16_1-MLC',    vramMB:  879, label: 'Llama 3.2 1B', dlGB: 0.7 },
  ];

  // Choose a STARTING tier from deviceMemory, at most Llama 3.2 3B: WebGPU
  // cannot reveal true VRAM, and the common "deviceMemory=8 / maxBufferSize=
  // 4096MB" reading appears on countless ordinary laptops that could NOT run an
  // 8B model. 3B is the sweet spot that still runs on most WebGPU devices.
  function _startTierIndex() {
    var dev = navigator.deviceMemory || 4;
    if (dev <= 2) return 2;        // very low memory → 1B
    if (dev <= 4) return 1;        // modest → Gemma 2B
    return 0;                      // 8GB+ → 3B
  }

  // Probe the adapter to DEMOTE (never auto-promote) when the GPU is clearly
  // weak. A genuinely small maxBufferSize means even mid models won't fit, so we
  // drop to a safe tier up front instead of failing after a wasted download.
  function _resolveTierIndex(startIdx) {
    return (navigator.gpu.requestAdapter ? navigator.gpu.requestAdapter() : Promise.resolve(null))
      .then(function (adapter) {
        if (!adapter) return MODEL_TIERS.length - 1;            // no adapter → 1B
        var maxBufMB = adapter.limits.maxBufferSize / 1048576;
        if (maxBufMB < 1300) return MODEL_TIERS.length - 1;     // tiny → 1B
        if (maxBufMB < 1900 && startIdx < 1) return 1;          // small → Gemma 2B
        return startIdx;
      })
      .catch(function () { return startIdx; });
  }

  // Ask the browser to protect our storage from eviction, so the downloaded
  // model survives between visits instead of being silently purged. Best-effort:
  // some browsers deny it, and the Cache API still usually persists anyway.
  function _requestPersistentStorage() {
    try {
      if (navigator.storage && navigator.storage.persist) {
        return navigator.storage.persist().catch(function () { return false; });
      }
    } catch (e) { /* ignore */ }
    return Promise.resolve(false);
  }

  // Create an engine, walking DOWN the tier list on failure.
  // onProgress(pct, statusText, modelLabel, fromCache)
  function _createEngine(webllm, idx, onProgress) {
    if (idx >= MODEL_TIERS.length) return Promise.reject(new Error('no model could load'));
    var m = MODEL_TIERS[idx];
    var cachedCheck = (typeof webllm.hasModelInCache === 'function')
      ? webllm.hasModelInCache(m.id).catch(function () { return false; })
      : Promise.resolve(false);
    return cachedCheck.then(function (fromCache) {
      return webllm.CreateMLCEngine(m.id, {
        initProgressCallback: function (report) {
          if (onProgress) onProgress(typeof report.progress === 'number' ? report.progress : 0, report.text || '', m.label, fromCache);
        }
      });
    }).then(function (eng) {
      _engine = eng; _activeModel = m; return eng;
    }).catch(function (err) {
      console.warn('[TACT] ' + m.id + ' failed (' + (err && err.message) + '); trying a smaller model');
      return _createEngine(webllm, idx + 1, onProgress);
    });
  }

  // We ask the model only for PLAIN STORY TEXT — not structured JSON. In-browser
  // models write decent prose but are unreliable at strict JSON schemas. Page
  // split and illustration-shape selection happen deterministically on the
  // client (paginateStory / pickShapeFromText).
  //
  // The craft brief is tuned for the audience: young BLIND children. We favour
  // touch, sound, warmth and movement over colour and sight, give a clear
  // little arc, and ask for gentle rhythm — the qualities that make a tactile
  // story come alive under the fingers.
  function buildSystemPrompt(lang) {
    return (
    'You are a beloved children\'s picture-book author writing for young blind children who will read your words in braille. Your stories are warm, vivid, and gently magical.\n\n' +
    'Write a complete little story from the user\'s idea. Craft it with care:\n' +
    '- Give it a clear arc: a calm beginning, a small wish or problem, a turn, and a warm, satisfying ending.\n' +
    '- Use rich SENSORY detail a blind child can feel: textures, sounds, warmth, smell, movement. Favour touch and sound over colour and sight.\n' +
    '- Use concrete, simple words a 6-year-old knows.\n' +
    '- Write about ' + (lang === 'it' ? '55' : '62') + ' words as ' + (lang === 'it' ? 'SIX or SEVEN' : 'SEVEN or EIGHT') + ' sentences in total. Never more than ' + (lang === 'it' ? 'seven' : 'eight') + '.\n' +
    '- HARD LIMIT: the whole story must stay under ' + (lang === 'it' ? '64' : '72') + ' words. Going over ruins the printed page, so count as you write and stop before the limit.\n' +
    '- Most sentences should run eight to fourteen words, joining ideas with words like and, but, so, until, while, because. Let one or two be short for rhythm. Never write a chain of tiny three or four word sentences.\n' +
    '- Give it a gentle rhythm; you may softly repeat a kind phrase.\n\n' +
    'Output ONLY the story prose — no title, no quotation marks, no notes, no markdown. Write in the SAME language as the request.\n\n' +
    'Match the length, rhythm and sentence count of this example (English):\n' +
    'The little snail woke to cool dew along her shell. Today, she decided, she would climb the tall leaf that swayed above her. Slowly, slowly she began, her soft belly feeling every bump of the green stem. Birds sang somewhere warm and near. The wind pushed against her, and she held on tighter until it passed. At the top, the sun wrapped around her like a blanket. She rested there, and she smiled.'
    );
  }

  // Strip anything that isn't story prose (a stray title line, quotes, fences).
  function _cleanStoryText(raw) {
    var t = String(raw || '').trim();
    t = t.replace(/```[\s\S]*?```/g, ' ');           // code fences
    t = t.replace(/^\s*(title|story)\s*:.*$/gim, ' ');  // "Title: ..." lines
    t = t.replace(/^["'\s]+|["'\s]+$/g, '');            // wrapping quotes/space
    t = t.replace(/\s+/g, ' ').trim();
    return t;
  }

  // ── Cloud path ────────────────────────────────────────────────────────────
  // A small Cloudflare Worker holds the API key, because a static page cannot
  // keep a secret (see worker/). This path needs no model download, so a story
  // arrives in seconds on any device, phones included.
  //
  // Leave CLOUD_ENDPOINT empty to disable it: the page then generates stories
  // in the browser exactly as before. Nothing here is required for Tact to work.
  var CLOUD_ENDPOINT = 'https://tact-story-proxy.tactbraille.workers.dev';
  // For development: http://localhost:8080/?service=local asks a Worker running
  // on this computer instead (see worker/README.md). Only a page served from
  // localhost can do this.
  var here = typeof location === 'undefined' ? null : location;
  if (here && here.hostname === 'localhost' && /[?&]service=local(&|$)/.test(here.search || '')) CLOUD_ENDPOINT = 'http://localhost:8788';

  function _generateStoryCloud(prompt, lang, targetWords) {
    if (!CLOUD_ENDPOINT) return Promise.reject(new Error('cloud-disabled'));
    var ctrl = new AbortController();
    // Slightly longer than the Worker's own timeout, so its error surfaces
    // instead of the client aborting first and hiding the reason.
    var timer = setTimeout(function () { ctrl.abort(); }, 45000);
    return fetch(CLOUD_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: prompt, lang: lang, targetWords: targetWords || 0 }),
      signal: ctrl.signal
    }).then(function (r) {
      if (!r.ok) {
        var e = new Error('cloud-http-' + r.status);
        e.busy = (r.status === 429);
        throw e;
      }
      return r.json();
    }).then(function (data) {
      var text = _cleanStoryText(data && data.story);
      if (!text || text.length < 8) throw new Error('empty-story');
      return text;
    }).finally(function () { clearTimeout(timer); });
  }

  // In-browser model: private and offline-capable, but needs WebGPU and a
  // one-time model download.
  // onProgress(progress 0-1, statusText, modelLabel, fromCache).
  // Fetch the brief the proxy uses, so both paths write to the same rules. Falls
  // back to the copy below if the proxy is unreachable, which is exactly when
  // the in-browser path is needed anyway.
  var _brief = null;
  function _loadBrief(lang) {
    if (!CLOUD_ENDPOINT) return Promise.resolve(null);
    return fetch(CLOUD_ENDPOINT + '/brief?lang=' + (lang === 'it' ? 'it' : 'en'))
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { _brief = (d && d.prompt) || null; return _brief; })
      .catch(function () { return null; });
  }

  function _generateStoryWebLLM(prompt, lang, onProgress) {
    return _loadBrief(lang).then(function () {
    return import('https://esm.run/@mlc-ai/web-llm').then(function (webllm) {
      var enginePromise = _engine
        ? Promise.resolve(_engine)
        : _requestPersistentStorage()
            .then(function () { return _resolveTierIndex(_startTierIndex()); })
            .then(function (idx) { return _createEngine(webllm, idx, onProgress); });

      return enginePromise.then(function (engine) {
        if (onProgress) onProgress(1, 'ready', _activeModel ? _activeModel.label : '');
        var userLang = lang === 'it' ? 'Italian' : 'English';
        return engine.chat.completions.create({
          messages: [
            { role: 'system', content: _brief || buildSystemPrompt(lang) },
            { role: 'user',   content: 'Write the story in ' + userLang + ' about: ' + prompt }
          ],
          temperature: 0.85,
          top_p: 0.9,
          frequency_penalty: 0.3,
          max_tokens: 600
        });
      }).then(function (reply) {
        var text = _cleanStoryText(reply.choices[0].message.content);
        if (!text || text.length < 8) throw new Error('empty-story');
        return text;
      });
    });
    });
  }

  // One transient hiccup should not cost a 1.8 GB download. A single failed
  // request is far more often a blip — a dropped connection, a provider
  // momentarily rate limiting — than a real outage, and the whole chain
  // answers in under a second, so one more try costs the reader nothing they
  // will notice and saves them from the model downloader entirely.
  //
  // "Busy" is different: the service is rate limiting (too many stories from one
  // connection in a minute), and a retry 0.9 s later meets the same limit.
  // Giving up then turned a reader's one-line idea into a one-line page, which
  // is the opposite of a story. So on busy, wait long enough for the minute to
  // free a slot, twice, before falling back.
  function _wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function _cloudWithOneRetry(prompt, lang, targetWords) {
    var ask = function () { return _generateStoryCloud(prompt, lang, targetWords); };
    return ask().catch(function (err) {
      console.warn('[TACT] cloud attempt failed (' + err.message + '); retrying');
      if (!err.busy) return _wait(900).then(ask);
      return _wait(6000).then(ask).catch(function (err2) {
        if (!err2.busy) throw err2;
        return _wait(12000).then(ask);
      });
    });
  }

  // Resolves to the story TEXT. Tries the fast cloud path first, then the
  // in-browser model. If both are unavailable this rejects, and the caller
  // turns the visitor's own words into a real Braille page instead — so there
  // is never a dead end, only a shorter story.
  function generateStory(prompt, lang, onProgress, targetWords) {
    return _cloudWithOneRetry(prompt, lang, targetWords).catch(function (cloudErr) {
      if (CLOUD_ENDPOINT) {
        console.warn('[TACT] cloud story unavailable (' + cloudErr.message + '); trying the in-browser model');
      }
      if (!webgpuSupported) throw new Error('no-webgpu');
      return _generateStoryWebLLM(prompt, lang, onProgress);
    });
  }

  // Cloud only, no fallback of any kind. The page uses this for the optional
  // second pass that tunes a story's length: that pass is a refinement of a
  // story it ALREADY has, so it must never be able to start a model download.
  // Letting it fall through to WebLLM was exactly that bug — a reader with a
  // finished story in hand would suddenly be shown a model downloading.
  function refineStoryCloudOnly(prompt, lang, targetWords) {
    return _generateStoryCloud(prompt, lang, targetWords);
  }

  TACT.webgpuSupported = webgpuSupported;
  TACT.cloudEnabled = !!CLOUD_ENDPOINT;
  TACT.cloudEndpoint = CLOUD_ENDPOINT;
  TACT.generateStory = generateStory;
  TACT.refineStoryCloudOnly = refineStoryCloudOnly;
})(window.TACT);
