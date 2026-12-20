// Tact Art, the second way in: a line drawing becomes a relief for an
// exhibition, with its caption (core/exhibit.js). The drawing is read in this
// page and goes nowhere.

// Any picture the browser can open → luminance on a sheet of white, with its
// longest side X.SIDE pixels.
async function grayOf(file) {
  let url = null;
  try {
    if (/svg/.test(file.type) || /\.svg$/i.test(file.name)) {
      // without a size of its own, an SVG opens at a size that says nothing
      const doc = new DOMParser().parseFromString(await file.text(), "image/svg+xml"), root = doc.documentElement;
      const box = (root.getAttribute("viewBox") || "").trim().split(/[\s,]+/).map(Number);
      if (box.length === 4 && box[2] > 0 && box[3] > 0) { root.setAttribute("width", box[2]); root.setAttribute("height", box[3]); }
      url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(root)], { type: "image/svg+xml" }));
    } else url = URL.createObjectURL(file);
    const img = new Image();
    img.src = url;
    await img.decode();
    const k = window.TACT.exhibit.SIDE / Math.max(img.naturalWidth, img.naturalHeight), w = Math.max(1, Math.round(img.naturalWidth * k)), h = Math.max(1, Math.round(img.naturalHeight * k));
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const x = c.getContext("2d", { willReadFrequently: true });
    x.fillStyle = "#ffffff"; x.fillRect(0, 0, w, h); x.imageSmoothingQuality = "high"; x.drawImage(img, 0, 0, w, h);
    const d = x.getImageData(0, 0, w, h).data, gray = new Float32Array(w * h);
    for (let i = 0; i < gray.length; i++) gray[i] = d[4 * i] * 0.299 + d[4 * i + 1] * 0.587 + d[4 * i + 2] * 0.114;
    return { gray, w, h };
  } finally { if (url) URL.revokeObjectURL(url); }
}

function ExhibitMaker({ lang, t, grade, onBack }) {
  const X = window.TACT.exhibit, e = t.exhibit, p = t.pieces;
  const [drawing, setDrawing] = useState(null);   // what was read: lines, sizes
  const [made, setMade] = useState(null);         // { shapes, line_mm, tight }
  const [thick, setThick] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [about, setAbout] = useState({ title: "", author: "", guide: "" });
  const [agreed, setAgreed] = useState(false);
  const headRef = useRef(null), fileRef = useRef(null), runRef = useRef(0);
  useEffect(() => { if (headRef.current) headRef.current.focus({ preventScroll: true }); return () => { runRef.current++; }; }, []);
  const pause = () => new Promise(r => setTimeout(r, 40));      // lets the words on the page appear before the work

  const open = async (file) => {
    if (!file || busy) return;
    const run = ++runRef.current, late = () => run !== runRef.current;
    setBusy(true); setNote(e.reading);
    try {
      await pause();
      const g = await grayOf(file), d = X.read(g.gray, g.w, g.h);
      if (late()) return;
      if (!d.ok) { setDrawing(null); setMade(null); setNote(d.reason === "full" ? e.full : e.empty); return; }
      await pause();
      const m = X.shapes(d, false);
      if (late()) return;
      setDrawing(d); setThick(false); setMade(m); setAgreed(false); setNote(e.read);
      window.SFX && window.SFX.play("ready");
    } catch (err) {
      console.warn("[TACT] the drawing did not open:", err && err.message);
      if (!late()) { setDrawing(null); setMade(null); setNote(e.unreadable); }
    } finally { if (!late()) setBusy(false); }
  };
  const widen = async (on) => {
    const run = ++runRef.current;
    setThick(on); setBusy(true); await pause();
    const m = X.shapes(drawing, on);
    if (run === runRef.current) { setMade(m); setBusy(false); setNote(on ? e.widened : e.asDrawn); }
  };

  const title = about.title.trim();
  // The board shows as soon as there is a drawing; the caption when it has a title.
  const piece = useMemo(() => made && X.build({ shapes: made.shapes, ...about, title: title || "-", language: lang, grade }), [made, about, lang, grade]);
  const doc = piece && piece.ok ? piece.doc : null;
  const warnings = [];
  if (made) {
    const mm = (v) => v.toLocaleString(lang, { maximumFractionDigits: 1 });
    if (made.line_mm < X.LINE - 0.4) warnings.push(e.thin(mm(made.line_mm)));
    if (made.joined) warnings.push(e.joined);
    if (made.tight.length) warnings.push(e.tight([...new Set(made.tight.slice(0, 4).map(s => window.TACT.art.where(s, lang)))].join(", ")));
  }
  if (piece && !piece.ok && piece.reason === "too_long") warnings.push(e.long(piece.lines, piece.max));
  if (doc && title) {
    const marks = [...new Set(window.TACT.lettering.upper(title + about.author).split(""))].filter(ch => !window.TACT.lettering.supported(ch)), noBraille = window.TACT.doc.withoutBraille(doc);
    if (noBraille.length) warnings.push(t.noBraille(noBraille.join(" ")));
    if (marks.length) warnings.push(p.noLetter(marks.join(" ")));
  }
  const missing = [!made && e.need.drawing, !title && e.need.title, !agreed && e.need.yes].filter(Boolean), ready = doc && !missing.length && !busy;
  const save = (what) => { window.SFX && window.SFX.play("download"); window.TACT.files.save(window.TACT.files[what](doc, piece.reliefs)); };
  const box = { color: "var(--ink)", background: "rgba(250,250,247,0.7)", boxShadow: "0 0 0 1px var(--hairline-strong) inset" };
  const field = (key, label, hint, rows) => (
    <label className="flex flex-col gap-1 text-[14px]" style={{ color: "var(--ink)" }}>{label}
      {rows ? <textarea value={about[key]} rows={rows} maxLength={240} onChange={(ev) => { const v = ev.target.value; setAbout(a => ({ ...a, [key]: v })); }} aria-describedby={"ex-" + key} className="focus-ring w-full rounded-xl px-3 py-2 text-[16px] leading-[1.5] outline-none resize-none" style={box} />
        : <input type="text" value={about[key]} maxLength={60} autoComplete="off" onChange={(ev) => { const v = ev.target.value; setAbout(a => ({ ...a, [key]: v })); }} aria-describedby={"ex-" + key} className="focus-ring w-full rounded-xl px-3 py-2 text-[16px] outline-none" style={box} />}
      <span id={"ex-" + key} className="text-[13px] leading-[1.45]" style={{ color: "var(--muted)" }}>{hint}</span>
    </label>
  );
  const check = (on, set, label) => (
    <label className="flex items-start gap-3 text-[15px] leading-[1.5] cursor-pointer" style={{ color: "var(--ink)" }}>
      <input type="checkbox" checked={on} disabled={busy} onChange={(ev) => set(ev.target.checked)} className="focus-ring shrink-0 mt-[2px]" style={{ width: 20, height: 20, accentColor: "var(--ink)" }} />{label}
    </label>
  );
  return (
    <main aria-label={e.title} className="absolute inset-0 flex flex-col items-center px-6 overflow-y-auto max-md:px-5 pt-24 pb-10 compact:pt-20" style={{ zIndex: 5 }}
      onDragOver={(ev) => ev.preventDefault()} onDrop={(ev) => { ev.preventDefault(); open(ev.dataTransfer.files[0]); }}>
      <div className="w-full max-w-[1100px] my-auto grid grid-cols-12 gap-12 items-start max-md:grid-cols-1 max-md:gap-8">
        <div className="col-span-6 col-start-7 row-start-1 flex flex-col gap-5 max-md:col-span-1 max-md:col-start-1 max-md:row-start-2">
          <div>
            <div className="mono text-[11px] tracking-[0.24em] uppercase" style={{ color: "var(--muted)" }}>{e.eyebrow}</div>
            <h1 ref={headRef} tabIndex={-1} className="serif mt-3 outline-none" style={{ fontSize: "clamp(34px, 4vw, 48px)", lineHeight: 1.05, letterSpacing: "-0.015em" }}>{e.title}</h1>
          </div>
          <p className="text-[16px] leading-[1.55]" style={{ color: "var(--muted)" }}>{e.sub}</p>
          <div className="flex flex-wrap items-center gap-4">
            <input ref={fileRef} type="file" accept="image/*,.svg" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(ev) => { open(ev.target.files[0]); ev.target.value = ""; }} />
            <button className={"btn focus-ring" + (made ? " btn-ghost" : "")} disabled={busy} onClick={() => fileRef.current.click()}>{made ? e.other : e.choose}</button>
            <span className="text-[14px]" style={{ color: "var(--muted)" }}>{e.stays}</span>
          </div>
          <p role="status" aria-live="polite" className="text-[16px] leading-[1.5] empty:hidden" style={{ color: "var(--ink)" }}>{note}</p>

          {made && (
            <React.Fragment>
              {warnings.length > 0 && <div className="flex flex-col gap-2 text-[15px] leading-[1.5] px-4 py-3 rounded-xl" role="status" style={{ background: "rgba(10,10,12,0.06)", color: "var(--ink)" }}>{warnings.map(w => <p key={w}>{w}</p>)}</div>}
              {drawing.thin && check(thick, widen, e.thicker)}
              {field("title", e.name, e.nameHint)}
              {field("author", e.author, e.authorHint)}
              {field("guide", e.guide, e.guideHint, 3)}
              {check(agreed, setAgreed, e.agree)}
              <div className="flex flex-col items-start gap-3 max-md:items-stretch">
                {[["stl", p.stl, ""], ["pdf", p.pdf, p.pdfHint], ["brf", e.brf, t.downloadBrailleHint]].map(([k, label, hint]) => (
                  <button key={k} className={"btn focus-ring" + (k === "stl" ? "" : " btn-ghost")} title={hint || undefined} disabled={!ready} style={{ opacity: ready ? 1 : 0.4 }} onClick={() => save(k)}>{DOWNLOAD_ICON}{label}</button>
                ))}
              </div>
              <p className="text-[14px] leading-[1.5]" style={{ color: "var(--muted)" }}>{missing.length ? e.missing(missing.join(", ")) : doc ? p.print(2, window.TACT.doc.platePlan(doc).plates.length) : ""}</p>
            </React.Fragment>
          )}
          <button onClick={onBack} className="focus-ring self-start text-[15px] underline underline-offset-4" style={{ color: "var(--ink)", minHeight: 44 }}>{e.back}</button>
        </div>
        {/* Only to look at: everything here is said beside it. */}
        <div aria-hidden="true" className="col-span-6 col-start-1 row-start-1 max-md:col-span-1 max-md:col-start-1 max-md:row-start-1 w-full mx-auto flex flex-col gap-5" style={{ maxWidth: 480, opacity: busy ? 0.55 : 1, transition: "opacity 200ms" }}>
          {doc ? <Piece job={{ doc, reliefs: piece.reliefs }} index={0} /> :
            <div className="flex items-center justify-center text-center rounded-[14px] px-10 max-md:hidden" style={{ aspectRatio: "1 / 1", border: "1px dashed rgba(10,10,12,0.28)", color: "var(--muted)" }}>{e.drop}</div>}
          {doc && title && <Piece job={{ doc, reliefs: piece.reliefs }} index={1} />}
        </div>
      </div>
    </main>
  );
}
