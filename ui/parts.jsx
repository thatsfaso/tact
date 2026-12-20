// The parts both pages are made of: header, help, microphone, waiting screen,
// the ideas in the text box, a piece drawn as it prints. Babel compiles this file
// in the browser, as it does the pages (no build step).
const { useState, useEffect, useRef, useMemo } = React;

// ─── Between the two pages ────────────────────────────────────────────────────
// The first page is index.html, the pictures are art.html (tactbraille.com/art).
// A small local server does not know the short address. What was said goes from
// one page to the other in this tab only (sessionStorage), never in the address.
const HERE = /^(?:localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
const pageHref = (page, lang) => (page === "art" ? (HERE ? "art.html" : "art") : HERE ? "index.html" : "./") + "?lang=" + (lang === "it" ? "it" : "en");
// The language: the one in the address, else the last one chosen, else the
// browser's. It is also the language the microphone listens in.
const askedLang = () => {
  let asked = null, kept = null;
  try { asked = new URLSearchParams(location.search).get("lang"); } catch (e) { /* none */ }
  try { kept = localStorage.getItem("tact-lang"); } catch (e) { /* none */ }
  const l = [asked, kept, (navigator.language || "").slice(0, 2).toLowerCase()].find(x => x === "it" || x === "en");
  return l || "en";
};
const keepLang = (l) => { try { localStorage.setItem("tact-lang", l); } catch (e) { /* not kept */ } };
const pass = {
  put: (key, value) => { try { sessionStorage.setItem("tact-" + key, JSON.stringify(value)); return true; } catch (e) { return false; } },
  get: (key) => { try { return JSON.parse(sessionStorage.getItem("tact-" + key)); } catch (e) { return null; } },
  drop: (key) => { try { sessionStorage.removeItem("tact-" + key); } catch (e) { /* nothing kept */ } },
  take: (key) => { const v = pass.get(key); pass.drop(key); return v; },
};

// ─── Blob loader ─────────────────────────────────────────────────────────────
function BlobLoader({ size = 220 }) {
  const [t, setT] = useState(0);
  const raf = useRef(0);
  useEffect(() => {
    let start = performance.now();
    const tick = () => { setT((performance.now() - start) / 1000); raf.current = requestAnimationFrame(tick); };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, []);

  const N = 9, cx = 100, cy = 100, baseR = 56;
  const pts = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const wob = Math.sin(t * 0.9 + i * 1.7) * 6 + Math.sin(t * 1.4 + i * 0.6) * 4 + Math.cos(t * 0.5 + i * 2.1) * 5;
    pts.push([cx + Math.cos(a) * (baseR + wob), cy + Math.sin(a) * (baseR + wob)]);
  }
  const path = (() => {
    const p = pts, n = p.length;
    let d = `M ${p[0][0].toFixed(2)},${p[0][1].toFixed(2)} `;
    for (let i = 0; i < n; i++) {
      const p0 = p[(i-1+n)%n], p1 = p[i], p2 = p[(i+1)%n], p3 = p[(i+2)%n];
      const c1x = p1[0]+(p2[0]-p0[0])/6, c1y = p1[1]+(p2[1]-p0[1])/6;
      const c2x = p2[0]-(p3[0]-p1[0])/6, c2y = p2[1]-(p3[1]-p1[1])/6;
      d += `C ${c1x.toFixed(2)},${c1y.toFixed(2)} ${c2x.toFixed(2)},${c2y.toFixed(2)} ${p2[0].toFixed(2)},${p2[1].toFixed(2)} `;
    }
    return d + "Z";
  })();
  const sat = (phase, dist, r) => {
    const a = t * 0.6 + phase;
    return { cx: cx+Math.cos(a)*dist+Math.sin(t*1.3+phase)*3, cy: cy+Math.sin(a)*dist+Math.cos(t*0.9+phase)*3, r: r+Math.sin(t*1.7+phase)*2 };
  };
  const s1 = sat(0, 44, 14), s2 = sat(2.1, 40, 11), s3 = sat(4.3, 48, 9);
  return (
    <svg width={size} height={size} viewBox="0 0 200 200" aria-hidden="true">
      <defs>
        <filter id="goo"><feGaussianBlur in="SourceGraphic" stdDeviation="6" /><feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -10" /></filter>
        <radialGradient id="blobFill" cx="50%" cy="50%" r="50%"><stop offset="0%" stopColor="#0a0a0c" /><stop offset="100%" stopColor="#0a0a0c" /></radialGradient>
      </defs>
      <g filter="url(#goo)">
        <path d={path} fill="url(#blobFill)" />
        <circle cx={s1.cx} cy={s1.cy} r={s1.r} fill="url(#blobFill)" />
        <circle cx={s2.cx} cy={s2.cy} r={s2.r} fill="url(#blobFill)" />
        <circle cx={s3.cx} cy={s3.cy} r={s3.r} fill="url(#blobFill)" />
      </g>
    </svg>
  );
}

// ─── Header ───────────────────────────────────────────────────────────────────
function Header({ lang, setLang, sound, setSound, t, onHelp, art }) {
  return (
    <header className={(art ? "bg-[rgba(250,250,247,0.92)] backdrop-blur-md " : "") + "absolute top-0 left-0 right-0 flex items-center justify-between px-8 py-6 compact:px-4 compact:py-3 compact:bg-[rgba(250,250,247,0.92)] compact:backdrop-blur-md"} style={{ zIndex: 6 }}>
      <div className="flex items-center gap-3">
        <div className="grid grid-cols-2 gap-[3px]" style={{ width: 18 }}>
          <div className="bd"></div><div className="bd off"></div>
          <div className="bd"></div><div className="bd"></div>
          <div className="bd off"></div><div className="bd"></div>
        </div>
        <div className="serif text-[22px] leading-none whitespace-nowrap" style={{ letterSpacing: "-0.01em" }}>Tact{art && <em> Art</em>}</div>
        {!art && <div className="mono text-[10px] uppercase tracking-[0.22em] ml-1 max-md:hidden" style={{ color: "var(--muted-soft)" }}>prototype</div>}
      </div>
      <div className="flex items-center gap-2">
        {art && <a href={pageHref("home", lang)} className="focus-ring text-[14px] underline underline-offset-4 mr-3 max-md:hidden" style={{ color: "var(--ink)" }}>{t.art.home}</a>}
        <button
          onClick={() => { const v = !sound; setSound(v); window.SFX.setEnabled(v); }}
          className="focus-ring w-9 h-9 rounded-full flex items-center justify-center transition-colors"
          style={{ background: "rgba(250,250,247,0.7)", boxShadow: "0 0 0 1px var(--hairline) inset", backdropFilter: "blur(10px)", color: "var(--ink)" }}
          aria-label={sound ? "Mute sounds" : "Unmute sounds"} aria-pressed={sound}
        >
          {sound ? (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a9 9 0 0 1 0 14"/></svg>
          ) : (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M11 5 6 9H2v6h4l5 4z"/><path d="m22 9-6 6"/><path d="m16 9 6 6"/></svg>
          )}
        </button>
        {/* Text label where there is room; on a phone the header already holds
            three controls, so it shrinks to an icon with the same name. */}
        <a href={"about.html?lang=" + lang}
          className="focus-ring h-9 rounded-full flex items-center justify-center gap-2 px-4 text-[13px] font-medium transition-colors max-md:w-9 max-md:px-0"
          style={{ background: "rgba(250,250,247,0.7)", boxShadow: "0 0 0 1px var(--hairline) inset", backdropFilter: "blur(10px)", color: "var(--ink)", textDecoration: "none" }}
          aria-label={t.about.label}>
          <svg className="md:hidden" aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 11v6"/><path d="M12 7.5h.01"/></svg>
          <span className="max-md:hidden" aria-hidden="true">{t.about.short}</span>
        </a>
        <button onClick={onHelp}
          className="focus-ring w-9 h-9 rounded-full flex items-center justify-center transition-colors"
          style={{ background: "rgba(250,250,247,0.7)", boxShadow: "0 0 0 1px var(--hairline) inset", backdropFilter: "blur(10px)", color: "var(--ink)" }}
          aria-label={t.help.button}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3"/><path d="M12 17h.01"/><circle cx="12" cy="12" r="10"/></svg>
        </button>
        <div className="flex items-center gap-1 rounded-full p-1" style={{ background: "rgba(250,250,247,0.7)", boxShadow: "0 0 0 1px var(--hairline) inset", backdropFilter: "blur(10px)" }}>
          {["en", "it"].map((l) => (
            <button key={l} onClick={() => { setLang(l); keepLang(l); window.SFX && window.SFX.play("toggle"); }}
              className="focus-ring mono text-[11px] uppercase tracking-[0.18em] px-3 py-1.5 rounded-full transition-colors max-md:px-2.5"
              style={{ background: lang === l ? "var(--ink)" : "transparent", color: lang === l ? "var(--paper)" : "var(--ink)" }}
              aria-pressed={lang === l} aria-label={l === "en" ? "English" : "Italiano"}>
              {/* Full names do not fit beside the other controls on a phone. */}
              <span className="max-md:hidden">{l === "en" ? "English" : "Italiano"}</span>
              <span className="md:hidden" aria-hidden="true">{l.toUpperCase()}</span>
            </button>
          ))}
        </div>
      </div>
    </header>
  );
}

// ─── Help panel ───────────────────────────────────────────────────────────────
// Built on native <details> elements: they are already operable by keyboard and
// announced properly by screen readers, which matters more here than in most
// places. Escape closes, focus moves into the panel on open and returns to the
// button on close.
function HelpPanel({ t, lang, onClose }) {
  const boxRef = useRef(null);
  // The parent passes a fresh onClose on every render; reading it through a
  // ref keeps the effect below to one run per opening, so focus is not
  // snatched back to the panel (or handed to the opener) on unrelated renders.
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    // Remember who opened the panel so focus can go back there on close; left
    // on <body>, a screen-reader user lands at the top of the page, lost.
    const opener = document.activeElement;
    if (boxRef.current) boxRef.current.focus();
    const onKey = (e) => {
      if (e.key === "Escape") { closeRef.current(); return; }
      // Keep Tab inside the modal: aria-modal tells screen readers, but the
      // keyboard would otherwise walk out behind the panel.
      if (e.key === "Tab" && boxRef.current) {
        // Everything the browser itself would Tab to, <summary> included
        // (the questions are <details>): a selector list missed them once.
        const f = [...boxRef.current.querySelectorAll('*')]
          .filter(el => el.tabIndex >= 0 && !el.disabled && el.offsetParent !== null);
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && (document.activeElement === first || document.activeElement === boxRef.current)) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      if (opener && opener.focus && document.contains(opener)) opener.focus();
    };
  }, []);

  return (
    <div onClick={onClose}
      style={{ position: "fixed", inset: 0, zIndex: 40, background: "rgba(10,10,12,0.35)",
        backdropFilter: "blur(6px)", display: "flex", alignItems: "flex-start",
        justifyContent: "center", padding: "6vh 24px", overflowY: "auto" }}>
      <div role="dialog" aria-modal="true" aria-label={t.help.title}
        ref={boxRef} tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="rise"
        style={{ width: "100%", maxWidth: 640, background: "var(--paper)", borderRadius: 22,
          boxShadow: "0 40px 90px -30px rgba(10,10,12,0.5)", padding: "32px 34px 26px",
          outline: "none" }}>

        <div className="flex items-start justify-between gap-6 mb-6">
          <h2 className="serif" style={{ fontSize: 30, lineHeight: 1.15, letterSpacing: "-0.01em" }}>
            {t.help.title}
          </h2>
          <button onClick={onClose} aria-label={t.help.close}
            className="focus-ring w-9 h-9 rounded-full flex items-center justify-center shrink-0"
            style={{ background: "rgba(10,10,12,0.05)", color: "var(--ink)" }}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
              strokeWidth="1.8" strokeLinecap="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>
          </button>
        </div>

        {t.help.groups.map((g) => (
          <section key={g.name} className="mb-6">
            <h3 className="mono text-[10px] uppercase tracking-[0.22em] mb-3"
              style={{ color: "var(--muted-soft)" }}>{g.name}</h3>
            {g.items.map((it) => (
              <details key={it.q}
                style={{ borderTop: "1px solid var(--hairline)", padding: "12px 0" }}>
                <summary className="focus-ring"
                  style={{ cursor: "pointer", fontSize: 16, lineHeight: 1.4, listStyle: "none",
                    display: "flex", justifyContent: "space-between", gap: 16, alignItems: "baseline" }}>
                  <span>{it.q}</span>
                  <span aria-hidden="true" className="mono text-[13px] shrink-0"
                    style={{ color: "var(--muted-soft)" }}>+</span>
                </summary>
                <p style={{ marginTop: 10, fontSize: 15, lineHeight: 1.6, color: "var(--muted)" }}>
                  {it.a}
                </p>
              </details>
            ))}
          </section>
        ))}

        {/* The full story of the project, for anyone who wants more than the
            short "who made this" answer above. */}
        <div className="pt-4" style={{ borderTop: "1px solid var(--hairline)" }}>
          <a href={"about.html?lang=" + lang}
            className="focus-ring text-[15px] underline underline-offset-4" style={{ color: "var(--ink)" }}>
            {t.about.more}
          </a>
          <p className="mono text-[10px] uppercase tracking-[0.18em] pt-4" style={{ color: "var(--muted-soft)" }}>
            Tact · Iliano Fasolino · MIT
          </p>
        </div>
      </div>
    </div>
  );
}

// ─── Mic button ───────────────────────────────────────────────────────────────
function MicButton({ state, onClick, t }) {
  const isListening = state === "listening";
  return (
    <button onClick={onClick} className="focus-ring relative inline-flex items-center justify-center"
      aria-label={isListening ? t.stop : t.tap} aria-pressed={isListening}
      style={{ width: 96, height: 96, borderRadius: 999, background: "var(--ink)", color: "var(--paper)",
        boxShadow: isListening
          ? "0 0 0 8px rgba(10,10,12,0.06), 0 0 0 18px rgba(10,10,12,0.04), 0 18px 50px -12px rgba(10,10,12,0.5)"
          : "0 1px 0 rgba(255,255,255,0.18) inset, 0 18px 50px -16px rgba(10,10,12,0.4)",
        transition: "box-shadow 0.4s ease", cursor: "pointer" }}>
      {!isListening && <span className="mic-pulse absolute inset-0 rounded-full"></span>}
      {!isListening ? (
        <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <rect x="9" y="3" width="6" height="12" rx="3" /><path d="M5 11a7 7 0 0 0 14 0" /><path d="M12 18v3" />
        </svg>
      ) : (
        <div className="flex items-end gap-[4px]" style={{ height: 28 }}>
          {[0.1, 0.3, 0.5, 0.3, 0.1].map((d, i) => (
            <span key={i} className="wbar" style={{ width: 4, height: "100%", borderRadius: 4, background: "var(--paper)", animationDelay: `${d}s` }} />
          ))}
        </div>
      )}
    </button>
  );
}

// ─── Hint marquee ─────────────────────────────────────────────────────────────
// The ideas turning in the empty text box. Stories take turns with games, labels
// and cards, in a new order at every visit; an idea too long for this screen is
// left out instead of being cut. Only to look at: the box has its own label.
// Still while the reader is in the box, in a hidden tab, or wants less motion.
const shuffled = (a) => a.map(x => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map(p => p[1]);
const textWidth = (() => { let c = null; return (s, font) => { c = c || document.createElement("canvas").getContext("2d"); c.font = font; return c.measureText(s).width; }; })();
function turnIdeas(groups, fits) {
  const left = {}, others = Object.keys(groups).filter(k => k !== "story"), out = [];
  if (!others.length) return groups.story.filter(fits);
  Object.keys(groups).forEach(k => { left[k] = groups[k].filter(fits); });
  for (let i = 0; left.story.length || others.some(k => left[k].length); i++) {
    if (left.story.length) out.push(left.story.shift());
    const k = others[i % others.length];
    if (left[k].length) out.push(left[k].shift());
  }
  return out;
}
function IdeaTicker({ ideas, paused }) {
  const ref = useRef(null);
  const groups = useMemo(() => { const g = {}; Object.keys(ideas).forEach(k => { g[k] = shuffled(ideas[k]); }); return g; }, [ideas]);
  const [list, setList] = useState([]);
  const [at, setAt] = useState({ n: 0, old: null });
  useEffect(() => {
    const fit = () => {
      const el = ref.current; if (!el) return;
      const st = getComputedStyle(el), room = el.clientWidth - parseFloat(st.paddingLeft) - parseFloat(st.paddingRight);
      const next = turnIdeas(groups, s => textWidth(s, `${st.fontWeight} ${st.fontSize} ${st.fontFamily}`) <= room);
      setList(was => was.join() === next.join() ? was : next);
    };
    setAt({ n: 0, old: null });
    fit();
    document.fonts && document.fonts.ready.then(fit);      // the width changes when the font arrives
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [groups]);
  useEffect(() => {
    const less = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");
    if (paused || list.length < 2) return;
    const id = setInterval(() => {
      if (document.hidden || (less && less.matches)) return;
      setAt(a => ({ n: a.n + 1, old: list[a.n % list.length] }));
    }, 4000);
    return () => clearInterval(id);
  }, [paused, list]);
  const idea = list[at.n % (list.length || 1)] || "";
  return (
    <div ref={ref} aria-hidden="true" className="absolute inset-0 flex items-center px-4 max-md:px-3 text-[15px] overflow-hidden pointer-events-none" style={{ color: "var(--muted)", whiteSpace: "pre" }}>
      {at.old && <span key={"old" + at.n} className="idea-out absolute">{at.old}</span>}
      <span key={at.n} className="idea">
        {[...idea].map((ch, k) => <span key={k} style={{ animationDelay: `${(at.n ? 180 : 0) + k * 20}ms` }}>{ch}</span>)}
      </span>
    </div>
  );
}

// ─── Loading screen ───────────────────────────────────────────────────────────
function LoadingScreen({ msg, progress, t, onCancel }) {
  // After 6 seconds of waiting, start rotating little fun facts to make the
  // wait feel shorter (and teach something worth smiling about).
  const [factIdx, setFactIdx] = useState(-1);
  useEffect(() => {
    let interval = null;
    const kickoff = setTimeout(() => {
      setFactIdx(Math.floor(Math.random() * t.facts.length));
      interval = setInterval(() => {
        setFactIdx(i => (i + 1) % t.facts.length);
      }, 6000);
    }, 6000);
    return () => { clearTimeout(kickoff); if (interval) clearInterval(interval); };
  }, [t]);

  return (
    <main className="absolute inset-0 flex flex-col items-center justify-center gap-10 compact:justify-start compact:overflow-y-auto compact:gap-6 compact:pt-20 compact:pb-8 compact:[&>*:first-child]:mt-auto compact:[&>*:last-child]:mb-auto" style={{ zIndex: 5 }}>
      <BlobLoader size={240} />
      <div className="flex flex-col items-center gap-4 rise" style={{ maxWidth: 400, width: '100%', padding: '0 32px' }}>
        <div role="status" aria-live="polite" className="serif text-[28px] text-center" style={{ letterSpacing: "-0.01em" }}>
          {msg || t.weaving}
        </div>
        {progress !== null ? (
          <div style={{ width: '100%' }}>
            <div style={{ height: 2, borderRadius: 2, background: 'rgba(10,10,12,0.1)', overflow: 'hidden' }}>
              <div style={{ height: '100%', borderRadius: 2, background: 'var(--ink)',
                width: Math.round((progress || 0) * 100) + '%', transition: 'width 0.4s ease' }} />
            </div>
            <div className="mono text-center mt-2 text-[11px] tracking-[0.18em]" style={{ color: 'var(--muted)' }}>
              {Math.round((progress || 0) * 100)}%
            </div>
          </div>
        ) : (
          <div className="flex gap-2 mt-1">
            {[0, 1, 2].map(i => (
              <div key={i} style={{ width: 5, height: 5, borderRadius: '50%', background: 'rgba(10,10,12,0.35)',
                animation: 'float-soft 1.2s ease-in-out infinite', animationDelay: i * 0.22 + 's' }} />
            ))}
          </div>
        )}
        {factIdx >= 0 && (
          <div key={factIdx} className="rise text-center" aria-live="polite"
            style={{ color: 'var(--muted)', fontSize: 15, lineHeight: 1.55, maxWidth: 360, minHeight: 48, marginTop: 8 }}>
            {t.facts[factIdx]}
          </div>
        )}
        {progress !== null && <p className="text-[14px] leading-[1.5] text-center" style={{ color: 'var(--muted)' }}>{t.bigModel}</p>}
        {/* Never a screen with no way out. */}
        <button onClick={onCancel} className="focus-ring text-[15px] underline underline-offset-4" style={{ color: 'var(--ink)', minHeight: 44 }}>{t.cancel}</button>
      </div>
    </main>
  );
}

// ─── Games, labels and cards ──────────────────────────────────────────────────
// What the person asked for, when it is not a story: the pieces as they will be
// printed, their words as text, and the files. job: { req, doc, reliefs, note }.
const DOWNLOAD_ICON = <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/></svg>;
const pieceName = (page) => (page.elements.find(e => e.type === "braille") || {}).text || "";

function Piece({ job, index, face, style }) {
  const svg = useMemo(() => window.TACT.doc.toSVG(job.doc, index, job.reliefs, { face })
    .replace(/<svg ([^>]*?) width="[^"]*" height="[^"]*"/, '<svg $1 width="100%" style="display:block;height:auto"'), [job, index, face]);
  // A shadow on the box, not a CSS filter: Safari draws filtered pieces at low
  // resolution, and the pictures came out blurred.
  return <div style={{ borderRadius: 10, boxShadow: "0 16px 26px -14px rgba(10,10,12,0.28)", ...style }} dangerouslySetInnerHTML={{ __html: svg }} />;
}
