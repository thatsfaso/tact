// Tact Art (art.html): tactile pictures made by speaking. core/art.js arranges
// and measures, this shows, listens and tells.

// A tactile picture, changed by speaking or writing until the person says it is
// finished. What it contains is always told in words measured on the board
// (core/art.js): a person who cannot see it can trust them.
// onStory is there when the sentence came from the first page.
function ArtResult({ first, t, grade, onAgain, onStory }) {
  const A = window.TACT.art, a = t.art, p = t.pieces;
  const [now, setNow] = useState(first);                 // { scene, reliefs, said, offer }
  const [past, setPast] = useState([]);
  const [words, setWords] = useState("");
  const [busy, setBusy] = useState(false);
  const [ear, setEar] = useState(null);
  const [heard, setHeard] = useState("");               // the words, as the browser hears them
  const earRef = useRef(null), headingRef = useRef(null), runRef = useRef(0), toldRules = useRef(first.noModel);
  // The rest of the conversation (core/agent.js): the files, the hours, a yes
  // to a long print, and something else to make. The board changes with its own words.
  const agentRef = useRef(null);
  if (!agentRef.current) { let format = null; try { format = localStorage.getItem("tact-format"); } catch (e) {} agentRef.current = window.TACT.agent.create(first.scene.language, { format }); }
  useEffect(() => {
    if (headingRef.current) headingRef.current.focus({ preventScroll: true });
    return () => { runRef.current++; if (earRef.current) earRef.current.cancel(); window.speechSynthesis && window.speechSynthesis.cancel(); };
  }, []);
  const scene = now.scene, lang = scene.language;
  // a reload must not lose the work: the board stays in this tab
  useEffect(() => { pass.put("board", { scene, grade }); }, [scene]);
  const doc = useMemo(() => A.doc(scene, grade), [scene, grade]);
  const line = A.line(scene, grade), long = line.cells > line.max;
  const noBraille = window.TACT.doc.withoutBraille(doc);
  window.TACT.agent.see(agentRef.current, { req: { kind: "art", language: lang }, doc, reliefs: now.reliefs, scene });

  const show = async (next, said, offer, step) => {
    const reliefs = next.things === scene.things ? now.reliefs : await window.TACT.doc.resolveReliefs(A.doc(next, grade));
    if (step) setPast(h => [...h, { scene, reliefs: now.reliefs }]);
    setNow({ scene: next, reliefs, said, offer: offer || null });
  };
  const apply = async (steps, before) => {
    await A.load(steps.filter(s => s.picture).map(s => s.picture));
    const r = A.change(scene, steps);
    window.SFX && window.SFX.play(r.refused ? "tap" : "ready");
    await show(r.scene, [before, r.said].filter(Boolean).join(" "), r.offer, !r.refused);
  };
  const undo = () => {
    if (!past.length) { setNow(n => ({ ...n, said: a.noUndo, offer: null })); return; }
    const back = past[past.length - 1];
    window.SFX && window.SFX.play("tap");
    setPast(past.slice(0, -1));
    // the title and the name written meanwhile are kept
    const was = { ...back.scene, author: scene.author, title: back.scene.things === scene.things ? back.scene.title : scene.title };
    setNow({ scene: was, reliefs: back.reliefs, said: a.undone + " " + A.describe(was), offer: null });
  };
  const change = async (said, spoken) => {
    said = (said || "").trim();
    if (!said || busy) return;
    const run = ++runRef.current, plain = window.TACT.request.plain(said).replace(/[.,!]+/g, "").trim();
    if (now.offer && /^(?:si|si grazie|ok|okay|va bene|certo|fai cosi|yes|yes please|sure|do it|do it that way)$/.test(plain)) { setWords(""); apply(now.offer); return; }
    const rules = A.read(spoken || said, scene, lang);
    if (rules.length && rules[0].do === "undo") { setWords(""); undo(); return; }
    if (await talked(said, spoken, rules)) { setWords(""); return; }
    setBusy(true);
    try {
      let steps = rules, before = "";
      try {
        const m = await window.TACT.mind.change(spoken || said, scene);
        steps = m.steps;
        if (m.lacking.length) before = a.lacking(m.lacking.join(", "));
      } catch (err) {
        console.warn("[TACT] no model read the change, using the rules:", err && err.message);
        // said once, and again when the words were not understood
        if (!steps.length || !toldRules.current) before = a.rules;
        toldRules.current = true;
      }
      if (run !== runRef.current) return;
      setWords("");
      if (steps.some(s => s.do === "undo")) undo();
      else if (!steps.length && before && before !== a.rules) setNow(n => ({ ...n, said: before + " " + a.unchanged, offer: null }));
      else await apply(steps, before);
    } catch (err) {
      console.error("[TACT] change failed:", err);
      setNow(n => ({ ...n, said: a.failed, offer: null }));
    } finally { setBusy(false); }
  };
  // Words for the files, the hours or a yes are Tact's, not the board's: no model reads them.
  const talked = async (said, spoken, rules) => {
    const ag = agentRef.current, ruled = window.TACT.agent.rules(ag, said);
    if (ruled.do === "make") {
      const other = window.TACT.request.read(spoken || said, lang);
      if (other.kind !== "art" && other.confidence === "sure") { pass.drop("board"); pass.put("say", { text: spoken || said }); location.href = pageHref("home", lang); return true; }
      return false;
    }
    const answer = ag.pending && (ruled.do === "yes" || ruled.do === "no");
    if (!answer && ruled.do !== "save" && ruled.do !== "time") return false;
    // "mettila in plastica" may also be a change of the board: the board's words first
    if (!answer && rules.length && ruled.do === "save" && !ruled.format) return false;
    if (ruled.do === "save" && (long || !scene.things.length)) { setNow(n => ({ ...n, said: long ? a.tooLong(line.cells, line.max) : A.describe(scene), offer: null })); return true; }
    const r = await window.TACT.agent.turn(ag, said, null);
    if (r.effect && r.effect.save) save(r.effect.save);
    try { if (ag.prefs.format) localStorage.setItem("tact-format", ag.prefs.format); } catch (e) {}
    setNow(n => ({ ...n, said: r.say, offer: null }));
    return true;
  };
  const listen = () => {
    if (earRef.current) { earRef.current.stop(); return; }
    window.speechSynthesis && window.speechSynthesis.cancel();
    const say = (said) => setNow(n => ({ ...n, said }));
    if (!window.TACT.listen.available()) { say(t.noVoice); return; }
    // the microphone and the sounds of the page cannot share Safari (ui/sound.js)
    const over = () => { earRef.current = null; setEar(null); window.SFX && window.SFX.recording(false); };
    try {
      window.SFX && window.SFX.play("listenStart");
      window.SFX && window.SFX.recording(true);
      setEar("on");
      setHeard("");
      earRef.current = window.TACT.listen.start({ lang: lang === "it" ? "it-IT" : "en-US", onHear: setHeard, onEnd: ({ text, spoken, reason }) => {
        over(); window.SFX && window.SFX.play("listenEnd");
        if (text) change(text, spoken); else say(reason === "blocked" ? t.micBlocked : reason === "failed" ? t.voiceFailed : t.notHeard);
      } });
    } catch (err) { over(); say(t.voiceFailed); }
  };
  const aloud = () => {
    const s = window.speechSynthesis; if (!s) return;
    s.cancel();
    const u = new SpeechSynthesisUtterance(now.said); u.lang = lang === "it" ? "it-IT" : "en-US"; s.speak(u);
  };
  const save = (what) => { window.SFX && window.SFX.play("download"); window.TACT.files.save(window.TACT.files[what](doc, now.reliefs)); };
  const field = (key, label) => (
    <label className="flex-1 min-w-[130px] flex flex-col gap-1 text-[13px]" style={{ color: "var(--muted)" }}>{label}
      <input type="text" value={scene[key]} maxLength={40} autoComplete="off" onChange={(e) => { const v = e.target.value; setNow(n => ({ ...n, scene: { ...n.scene, [key]: v } })); }}
        aria-describedby={key === "author" ? "art-private" : undefined}
        className="focus-ring w-full rounded-xl px-3 py-2 text-[16px] outline-none" style={{ color: "var(--ink)", background: "rgba(250,250,247,0.7)", boxShadow: "0 0 0 1px var(--hairline-strong) inset" }} />
    </label>
  );
  return (
    <main aria-label={a.title} className="absolute inset-0 flex flex-col items-center px-6 overflow-y-auto max-md:px-5 pt-24 pb-10 compact:pt-20" style={{ zIndex: 5 }}>
      <div className="w-full max-w-[1100px] my-auto grid grid-cols-12 gap-10 items-center max-md:grid-cols-1 max-md:gap-7">
        {/* Decorative for assistive tech: the words beside it say what it shows. */}
        <div className="col-span-7 rise max-md:col-span-1" aria-hidden="true">
          <div className="mx-auto" style={{ maxWidth: 520, opacity: busy ? 0.55 : 1, transition: "opacity 200ms" }}><Piece job={{ doc, reliefs: now.reliefs }} index={0} /></div>
        </div>
        <div className="col-span-5 flex flex-col gap-5 rise-slow max-md:col-span-1">
          <h1 ref={headingRef} tabIndex={-1} className="mono text-[13px] tracking-[0.18em] uppercase outline-none" style={{ color: "var(--muted)", fontWeight: "inherit" }}>{a.title}</h1>
          <p role="status" aria-live="polite" lang={lang} className="serif text-[25px] leading-[1.32] max-md:text-[21px]" style={{ letterSpacing: "-0.005em" }}>{busy ? a.working : now.said}</p>

          {now.offer && !busy && <button className="btn focus-ring self-start" onClick={() => { const box = document.getElementById("art-change"); if (box) box.focus(); apply(now.offer); }}>{a.accept}</button>}

          <form className="flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); change(words); }}>
            <label htmlFor="art-change" className="text-[15px]" style={{ color: "var(--ink)" }}>{a.ask}</label>
            <div className="flex items-center gap-2 px-2 py-2 rounded-full" style={{ background: "rgba(250,250,247,0.7)", boxShadow: "0 0 0 1px var(--hairline-strong) inset" }}>
              <button type="button" onClick={listen} disabled={busy} aria-label={ear ? a.stop : a.speak} aria-pressed={!!ear} className="focus-ring shrink-0 w-11 h-11 rounded-full flex items-center justify-center"
                style={{ background: ear ? "var(--ink)" : "transparent", color: ear ? "#fafaf7" : "var(--ink)", boxShadow: "0 0 0 1px var(--hairline-strong) inset" }}>
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><rect x="9" y="3" width="6" height="12" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
              </button>
              <input id="art-change" type="text" value={ear ? heard : words} readOnly={!!ear} placeholder={ear ? t.listening : a.hint} onChange={(e) => setWords(e.target.value)} autoComplete="off"
                className="art-change flex-1 min-w-0 bg-transparent outline-none px-2 py-2 text-[16px]" style={{ color: "var(--ink)" }} />
              <button type="submit" disabled={!words.trim() || busy} className="btn shrink-0" style={{ padding: "10px 18px", opacity: words.trim() && !busy ? 1 : 0.4 }}>{a.send}</button>
            </div>
          </form>

          <div className="flex flex-wrap gap-x-5 gap-y-1">
            {[past.length > 0 && [a.undo, undo], window.speechSynthesis && [a.again, aloud]].filter(Boolean).map(([label, act]) => (
              <button key={label} onClick={act} disabled={busy} className="focus-ring text-[15px] underline underline-offset-4" style={{ color: "var(--ink)", minHeight: 44 }}>{label}</button>
            ))}
          </div>

          <div className="flex flex-wrap gap-3">{field("title", a.name)}{field("author", a.author)}</div>
          <p id="art-private" className="text-[13px] -mt-3" style={{ color: "var(--muted)" }}>{a.private}</p>
          {(long || noBraille.length > 0) && <p role="status" className="text-[15px] px-4 py-3 rounded-xl" style={{ background: "rgba(10,10,12,0.06)", color: "var(--ink)" }}>
            {[long && a.tooLong(line.cells, line.max), noBraille.length > 0 && t.noBraille(noBraille.join(" "))].filter(Boolean).join(" ")}</p>}

          <div className="flex flex-col items-start gap-3 max-md:items-stretch">
            {[["stl", p.stl, ""], ["pdf", p.pdf, p.pdfHint], ["brf", p.brf, t.downloadBrailleHint]].filter(([k]) => k !== "brf" || line.cells).map(([k, label, hint]) => (
              <button key={k} className={"btn focus-ring" + (k === "stl" ? "" : " btn-ghost")} title={hint || undefined} disabled={long || busy || !scene.things.length} style={{ opacity: long || busy || !scene.things.length ? 0.4 : 1 }} onClick={() => save(k)}>{DOWNLOAD_ICON}{label}</button>
            ))}
          </div>
          <p className="text-[14px] leading-[1.5]" style={{ color: "var(--muted)" }}>{p.print(1, 1)}</p>
          <div className="flex flex-wrap gap-x-5 gap-y-1">
            {[[p.again, onAgain], onStory && [p.asStory, onStory]].filter(Boolean).map(([label, act]) => (
              <button key={label} onClick={act} className="focus-ring text-[15px] underline underline-offset-4" style={{ color: "var(--ink)", minHeight: 44 }}>{label}</button>
            ))}
          </div>
        </div>
      </div>
    </main>
  );
}

// The board on the first screen: a real one, from the same core. Only to look at.
function SampleBoard({ lang }) {
  const [job, setJob] = useState(null);
  useEffect(() => {
    let on = true;
    const A = window.TACT.art;
    A.load(["boat_sailboat", "wave", "moon", "star"]).then(async () => {
      const { scene } = A.create({ language: lang, title: lang === "it" ? "mare di notte" : "night sea", things: [
        { picture: "boat_sailboat", on: "wave" }, { picture: "wave", row: true }, { picture: "moon", place: "top left", size: "medium" }, { picture: "star", place: "top right", size: "small" }] });
      const doc = A.doc(scene), reliefs = await window.TACT.doc.resolveReliefs(doc);
      if (on) setJob({ doc, reliefs });
    }).catch(() => {});
    return () => { on = false; };
  }, [lang]);
  return <div aria-hidden="true" className="w-full mx-auto" style={{ maxWidth: 480, aspectRatio: "1 / 1" }}>{job && <div className="rise"><Piece job={job} index={0} /></div>}</div>;
}

function ArtApp() {
  const [lang, setLang] = useState(askedLang);
  const [sound, setSound] = useState(window.SFX ? window.SFX.isEnabled() : true);
  const [phase, setPhase] = useState("idle");
  const [text, setText] = useState("");
  const [note, setNote] = useState("");
  const [loadingMsg, setLoadingMsg] = useState("");
  const [helpOpen, setHelpOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const [focused, setFocused] = useState(false);
  const [board, setBoard] = useState(null);
  const inputRef = useRef(null), earRef = useRef(null), runRef = useRef(0), headRef = useRef(null);
  const t = COPY[lang], a = t.art;
  const grade = (() => { try { return localStorage.getItem("tact-grade") === "2" ? 2 : 1; } catch (e) { return 1; } })();
  useEffect(() => { document.documentElement.lang = lang; document.title = "Tact Art - " + a.eyebrow; setNote(""); }, [lang]);

  const [exGrade, setExGrade] = useState(1);      // contracted braille only once it is loaded
  useEffect(() => { let on = true; setExGrade(1); if (phase === "exhibit") readyGrade(lang).then(g => on && setExGrade(g)); return () => { on = false; }; }, [lang, phase === "exhibit"]);
  const play = (name) => window.SFX && window.SFX.play(name);
  const readyGrade = async (language) => {
    if (language !== "en" || grade !== 2) return 1;
    try { await window.TACT.loadGrade2(); return 2; } catch (e) { return 1; }
  };
  const show = async (run, scene, g, said, noModel, from) => {
    const reliefs = await window.TACT.doc.resolveReliefs(window.TACT.art.doc(scene, g));
    if (run !== runRef.current) return;
    setBoard({ key: run, grade: g, from, first: { scene, reliefs, offer: null, noModel: !!noModel, said } });
    setPhase("board");
  };
  // req: what is in the picture, from the models or from the plain rules.
  const make = async (req) => {
    const run = ++runRef.current, A = window.TACT.art, words = COPY[req.language].art;
    const back = (said) => { if (run === runRef.current) { setNote(said); setPhase("idle"); } };
    const things = req.things || A.things(req.about || req.text, req.language), lacking = (req.lacking || []).join(", ");
    if (!things.length) { back(lacking ? words.nothing(lacking) : words.empty); return; }
    setLoadingMsg(COPY[req.language].pieces.preparing); setPhase("loading");
    try {
      const g = await readyGrade(req.language);
      await A.load(things.map(x => x.picture));
      const r = A.create({ things, title: req.topic, language: req.language });
      if (!r.scene.things.length) throw new Error("no picture loaded");
      const line = A.line(r.scene, g);
      if (line.cells > line.max) r.scene.title = "";
      await show(run, r.scene, g, [req.noModel && words.rules, lacking && words.lacking(lacking), r.said].filter(Boolean).join(" "), req.noModel, req.from);
      play("ready");
    } catch (err) {
      console.error("[TACT] picture failed:", err);
      back(COPY[req.language].pieces.failed);
    }
  };
  // On this page everything said is a picture, unless something else is asked
  // for by name ("etichette per il sale"): that is made on the first page.
  const submit = async (q, spoken) => {
    q = (q || "").trim();
    if (!q) return;
    let rules = window.TACT.request.read(spoken || q, lang);
    if (rules.kind !== "art" && rules.confidence === "sure") { pass.put("say", { text: spoken || q }); location.href = pageHref("home", lang); return; }
    if (rules.kind !== "art") rules = window.TACT.request.read((lang === "it" ? "un quadro con " : "a picture with ") + (spoken || q), lang);
    setText(q); setNote("");
    const run = ++runRef.current;
    setLoadingMsg(t.reading); setPhase("loading");
    let req = { ...rules, kind: "art", language: lang, lacking: [] };
    try {
      const said = window.TACT.mind.toRequest(await window.TACT.mind.understand(rules.text, lang), rules);
      if (said.kind === "art") req = said;
    } catch (err) {
      console.warn("[TACT] no model read the sentence, using the rules:", err && err.message);
      req.noModel = true;
    }
    if (run === runRef.current) make(req);
  };
  // What the first page has already understood, or the board of before a reload.
  useEffect(() => {
    const req = pass.take("art"), kept = pass.get("board");
    if (req && COPY[req.language]) { setLang(req.language); setText(req.from || ""); make(req); return; }
    if (!kept || !kept.scene || !kept.scene.things || !kept.scene.things.length) return;
    const run = ++runRef.current, A = window.TACT.art;
    setLang(kept.scene.language); setLoadingMsg(COPY[kept.scene.language].pieces.preparing); setPhase("loading");
    A.restore(kept.scene).then(async (scene) => show(run, scene, await readyGrade(scene.language), A.describe(scene)))
      .catch(() => { pass.drop("board"); setPhase("idle"); });
  }, []);

  const listen = () => {
    if (phase === "listening") { if (earRef.current) { setClosing(true); earRef.current.stop(); } play("listenEnd"); return; }
    if (!window.TACT.listen.available()) { setNote(t.noVoice); inputRef.current && inputRef.current.focus(); return; }
    const over = () => { earRef.current = null; setClosing(false); setPhase("idle"); window.SFX && window.SFX.recording(false); };
    setNote(""); setText(""); play("listenStart"); setPhase("listening");
    try {
      window.SFX && window.SFX.recording(true);
      earRef.current = window.TACT.listen.start({ lang: lang === "it" ? "it-IT" : "en-US", onHear: setText, onEnd: ({ text: said, spoken, reason }) => {
        over();
        if (reason !== "stopped") play("listenEnd");
        if (said) { submit(said, spoken); return; }
        setNote(reason === "blocked" ? t.micBlocked : reason === "failed" ? t.voiceFailed : t.notHeard);
        if (reason === "blocked" || reason === "failed") inputRef.current && inputRef.current.focus();
      } });
    } catch (err) { over(); setNote(t.voiceFailed); play("listenEnd"); }
  };
  const again = () => {
    runRef.current++; play("tap"); pass.drop("board");
    setBoard(null); setText(""); setNote(""); setPhase("idle");
    setTimeout(() => headRef.current && headRef.current.focus({ preventScroll: true }), 0);
  };
  const on = phase === "listening";
  return (
    <div className="relative w-full h-full">
      <Header art lang={lang} setLang={setLang} sound={sound} setSound={setSound} t={t} onHelp={() => { play("tap"); setHelpOpen(true); }} />
      {helpOpen && <HelpPanel t={t} lang={lang} onClose={() => setHelpOpen(false)} />}

      {(phase === "idle" || on) && (
        <main className="absolute inset-0 flex flex-col items-center px-6 overflow-y-auto max-md:px-5 pt-24 pb-10 compact:pt-20" style={{ zIndex: 5 }}>
          <div className="w-full max-w-[1100px] my-auto grid grid-cols-12 gap-12 items-center max-md:grid-cols-1 max-md:gap-10">
            {/* First in the page for those who listen to it, on the right for those who look. */}
            <div className="col-span-6 col-start-7 row-start-1 flex flex-col gap-6 max-md:col-span-1 max-md:col-start-1">
              <div>
                <div className="mono text-[11px] tracking-[0.24em] uppercase rise" style={{ color: "var(--muted)" }}>{a.eyebrow}</div>
                <h1 ref={headRef} tabIndex={-1} className="serif rise mt-3 outline-none" style={{ fontSize: "clamp(42px, 5.4vw, 66px)", lineHeight: 1, letterSpacing: "-0.02em" }}>
                  {a.headline.map((l, i) => <span key={i} className="block">{l} </span>)}
                </h1>
              </div>
              <p className="rise-slow text-[16px] leading-[1.55] max-w-[480px]" style={{ color: "var(--muted)" }}>{a.sub}</p>
              <div className="flex items-center gap-5 rise-slow max-md:flex-col max-md:gap-4">
                <MicButton state={on ? "listening" : "idle"} onClick={listen} t={t} />
                <div aria-hidden="true" className="mono text-[11px] tracking-[0.22em] uppercase" style={{ color: on ? "var(--ink)" : "var(--muted)" }}>{on ? (closing ? t.oneMoment : t.listening) : t.tap}</div>
              </div>
              <div role="status" aria-live="polite" className="text-[15px] empty:hidden" style={{ color: "var(--ink)" }}>{note}</div>
              <form className="w-full flex items-center gap-2 px-2 py-2 rounded-full rise-slow" style={{ background: "rgba(250,250,247,0.7)", boxShadow: "0 0 0 1px var(--hairline-strong) inset" }}
                onSubmit={(e) => { e.preventDefault(); submit(text); }}>
                <div className="relative flex-1 min-w-0">
                  {!text && !on && <IdeaTicker ideas={{ story: a.ideas }} paused={focused} />}
                  <input ref={inputRef} type="text" value={text} readOnly={on} maxLength={300} onChange={(e) => setText(e.target.value)} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
                    aria-label={a.inputLabel} className="relative w-full bg-transparent outline-none px-4 py-2 text-[16px] max-md:px-3" style={{ color: "var(--ink)" }} />
                </div>
                <button type="submit" disabled={!text.trim()} className="btn shrink-0" style={{ padding: "10px 18px", opacity: text.trim() ? 1 : 0.4 }}>{a.create}</button>
              </form>
              <p className="text-[16px] rise-slow pt-5" style={{ color: "var(--muted)", borderTop: "1px solid var(--hairline-strong)" }}>
                {t.exhibit.ask} <button onClick={() => { play("tap"); setNote(""); setPhase("exhibit"); }} className="focus-ring underline underline-offset-4 py-2" style={{ color: "var(--ink)" }}>{t.exhibit.go}</button>
              </p>
            </div>
            <div className="col-span-6 col-start-1 row-start-1 max-md:col-span-1 max-md:row-start-2"><SampleBoard lang={lang} /></div>
          </div>
          <a href={pageHref("home", lang)} className="md:hidden focus-ring mt-10 text-[15px] underline underline-offset-4" style={{ color: "var(--ink)" }}>{a.home}</a>
        </main>
      )}
      {phase === "exhibit" && <ExhibitMaker lang={lang} t={t} grade={exGrade} onBack={again} />}
      {phase === "loading" && <LoadingScreen msg={loadingMsg} progress={null} t={t} onCancel={() => { runRef.current++; play("tap"); setPhase("idle"); }} />}
      {phase === "board" && board && <ArtResult key={board.key} first={board.first} grade={board.grade} t={COPY[board.first.scene.language]} onAgain={again}
        onStory={board.from ? () => { pass.drop("board"); pass.put("say", { text: board.from, story: true }); location.href = pageHref("home", lang); } : null} />}
    </div>
  );
}
