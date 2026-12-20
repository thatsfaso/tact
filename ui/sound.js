// The sounds of the page: window.SFX. Shared by index.html and art.html.
(function () {
  let ctx = null;
  let master = null;
  let enabled = (function() {
    try { return localStorage.getItem("tact-sound") !== "off"; }
    catch (e) { return true; }
  })();

  function ensure() {
    if (ctx) return ctx;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.4;
    master.connect(ctx.destination);
    return ctx;
  }

  // iPhones route Web Audio through the ringer, so with the silent switch on
  // every chime was muted. Declaring the page as "playback" (Safari 16.4+)
  // makes it behave like a video instead. Older iOS gets the same result from
  // one silent <audio> play inside a tap.
  var SILENT_WAV = "data:audio/wav;base64,UklGRnQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YVAAAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA==";
  var recording = false;
  var silentPlayed = false;
  function setSession(type) {
    try { if (navigator.audioSession) navigator.audioSession.type = type; } catch (e) {}
  }

  function wake() {
    var c = ensure();
    if (!c) return;
    if (!recording) setSession("playback");
    if (!navigator.audioSession && !silentPlayed) {
      silentPlayed = true;
      try { var a = new Audio(SILENT_WAV); a.setAttribute("playsinline", ""); a.play().catch(function() { silentPlayed = false; }); } catch (e) {}
    }
    // Safari can also leave the context "interrupted" (after the mic, a call,
    // or switching apps), not only "suspended".
    if (c.state !== "running") c.resume().catch(function() {});
  }

  // Safari only unlocks audio on the end of a tap (touchend/click), never on
  // touchstart, so listen to both ends of the gesture.
  ["pointerdown", "pointerup", "touchstart", "touchend", "click", "keydown"].forEach(function(ev) {
    window.addEventListener(ev, wake, { once: false, passive: true });
  });
  document.addEventListener("visibilitychange", function() {
    if (document.visibilityState === "visible" && ctx && ctx.state !== "running") ctx.resume().catch(function() {});
  });

  function envelope(node, t0, attack, hold, release, peak) {
    peak = peak || 1;
    node.gain.cancelScheduledValues(t0);
    node.gain.setValueAtTime(0.0001, t0);
    node.gain.exponentialRampToValueAtTime(peak, t0 + attack);
    node.gain.setValueAtTime(peak, t0 + attack + hold);
    node.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + hold + release);
  }

  function chime(freqs, opts) {
    opts = opts || {};
    var gain = opts.gain !== undefined ? opts.gain : 0.5;
    var attack = opts.attack !== undefined ? opts.attack : 0.01;
    var hold = opts.hold !== undefined ? opts.hold : 0.04;
    var release = opts.release !== undefined ? opts.release : 0.5;
    var detune = opts.detune || 0;
    if (!enabled) return;
    var c = ensure(); if (!c) return;
    var t = c.currentTime;
    var out = c.createGain();
    out.gain.value = gain;
    var lpf = c.createBiquadFilter();
    lpf.type = "lowpass";
    lpf.frequency.value = 4800;
    lpf.Q.value = 0.4;
    out.connect(lpf);
    lpf.connect(master);
    freqs.forEach(function(f, i) {
      var o = c.createOscillator();
      o.type = "sine";
      o.frequency.value = f;
      o.detune.value = detune + (i - freqs.length / 2) * 1.5;
      var g = c.createGain();
      g.gain.value = 0;
      o.connect(g);
      g.connect(out);
      envelope(g, t, attack, hold, release, 1 / freqs.length);
      o.start(t);
      o.stop(t + attack + hold + release + 0.05);
    });
  }

  function noiseBurst(opts) {
    opts = opts || {};
    var duration = opts.duration !== undefined ? opts.duration : 0.2;
    var gain = opts.gain !== undefined ? opts.gain : 0.15;
    var freq = opts.freq !== undefined ? opts.freq : 2000;
    var q = opts.q !== undefined ? opts.q : 1.2;
    var type = opts.type || "bandpass";
    if (!enabled) return;
    var c = ensure(); if (!c) return;
    var t = c.currentTime;
    var len = Math.max(1, Math.floor(c.sampleRate * duration));
    var buf = c.createBuffer(1, len, c.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = c.createBufferSource();
    src.buffer = buf;
    var f = c.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    var g = c.createGain();
    g.gain.value = 0;
    src.connect(f);
    f.connect(g);
    g.connect(master);
    envelope(g, t, 0.005, 0.02, duration, gain);
    src.start(t);
    src.stop(t + duration + 0.05);
  }

  function startPad() {
    if (!enabled) return null;
    var c = ensure(); if (!c) return null;
    var t = c.currentTime;
    var g = c.createGain();
    g.gain.value = 0;
    var lpf = c.createBiquadFilter();
    lpf.type = "lowpass";
    lpf.frequency.value = 1200;
    g.connect(lpf);
    lpf.connect(master);
    var o1 = c.createOscillator();
    o1.type = "sine"; o1.frequency.value = 220; o1.detune.value = -4;
    var o2 = c.createOscillator();
    o2.type = "sine"; o2.frequency.value = 330; o2.detune.value = +5;
    var o3 = c.createOscillator();
    o3.type = "sine"; o3.frequency.value = 165; o3.detune.value = +2;
    var tremolo = c.createOscillator();
    tremolo.frequency.value = 0.18;
    var tremGain = c.createGain();
    tremGain.gain.value = 0.06;
    tremolo.connect(tremGain);
    tremGain.connect(g.gain);
    [o1, o2, o3].forEach(function(o) { o.connect(g); });
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.18, t + 1.2);
    o1.start(t); o2.start(t); o3.start(t); tremolo.start(t);
    return {
      stop: function() {
        var now = c.currentTime;
        g.gain.cancelScheduledValues(now);
        g.gain.setValueAtTime(g.gain.value, now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);
        [o1, o2, o3, tremolo].forEach(function(o) { o.stop(now + 0.7); });
      }
    };
  }

  var sounds = {
    tap:        function() { chime([880, 1320], { gain: 0.18, attack: 0.005, hold: 0.02, release: 0.18 }); },
    hover:      function() { chime([1760], { gain: 0.05, attack: 0.005, hold: 0.01, release: 0.12 }); },
    listenStart: function() {
      chime([523, 659], { gain: 0.28, attack: 0.01, hold: 0.05, release: 0.45 });
      setTimeout(function() { chime([784, 988], { gain: 0.22, attack: 0.01, hold: 0.04, release: 0.5 }); }, 110);
    },
    listenEnd: function() {
      chime([987], { gain: 0.22, attack: 0.01, hold: 0.04, release: 0.3 });
      setTimeout(function() { chime([659.25, 783.99], { gain: 0.24, attack: 0.01, hold: 0.05, release: 0.6 }); }, 130);
    },
    ready: function() {
      chime([220], { gain: 0.10, attack: 0.04, hold: 0.06, release: 0.5 });
      setTimeout(function() { chime([277, 329.6], { gain: 0.12, attack: 0.04, hold: 0.07, release: 0.7 }); }, 110);
      setTimeout(function() { chime([440, 554], { gain: 0.10, attack: 0.04, hold: 0.07, release: 0.85 }); }, 280);
    },
    pageTurn: function() {
      chime([240], { gain: 0.32, attack: 0.001, hold: 0.005, release: 0.18 });
    },
    download: function() {
      noiseBurst({ duration: 0.04, gain: 0.32, freq: 280, q: 6, type: "bandpass" });
      setTimeout(function() { chime([180], { gain: 0.18, attack: 0.001, hold: 0.005, release: 0.12 }); }, 8);
    },
    startLoader: function() {
      if (!enabled) return null;
      var alive = true;
      var tick = function() {
        if (!alive || !enabled) return;
        chime([110], { gain: 0.12, attack: 0.005, hold: 0.04, release: 0.35 });
        setTimeout(function() { if (alive && enabled) chime([138], { gain: 0.08, attack: 0.005, hold: 0.03, release: 0.3 }); }, 140);
      };
      tick();
      var id = setInterval(tick, 1400);
      return { stop: function() { alive = false; clearInterval(id); } };
    },
    toggle: function() { chime([1175], { gain: 0.16, attack: 0.005, hold: 0.02, release: 0.18 }); },
    type:   function() { noiseBurst({ duration: 0.025, gain: 0.06, freq: 3200, q: 8, type: "bandpass" }); },
    startPad: startPad,
  };

  window.SFX = {
    play: function(name) {
      if (ctx && ctx.state !== "running") ctx.resume().catch(function() {});
      if (sounds[name]) sounds[name]();
    },
    // The microphone cannot run under a "playback" session, so hand the
    // session back to Safari while listening and take it again afterwards.
    recording: function(on) {
      recording = !!on;
      setSession(on ? "auto" : "playback");
    },
    startPad: function() { return sounds.startPad(); },
    startLoader: function() { return sounds.startLoader(); },
    isEnabled: function() { return enabled; },
    setEnabled: function(v) {
      enabled = !!v;
      try { localStorage.setItem("tact-sound", v ? "on" : "off"); } catch (e) {}
    },
  };
})();
