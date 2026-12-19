// Tact pages: how a story is split into cards, how full they are (the fit loop
// in the app asks the story service again until two cards come back full),
// and the braille file. Top-level declarations are shared with the app.

// The paginator measures text synchronously, with the one translator
// (core/braille.js), so the fit can never disagree with the page that prints.
function textToBrailleCells(text) {
  // Contracted English (Grade 2) comes from liblouis once it is loaded.
  if (window.TACT.grade2Active()) return window.TACT.grade2Cells(text);
  return window.TACT.grade1Cells(text);
}

// ─── Page layout ──────────────────────────────────────────────────────────────
// Illustrated pages set the picture into the top-right corner: four shortened
// lines beside it, then full-width lines to the foot of the page. Text-only
// pages use the whole width on every line. Geometry from window.TACT_LAYOUT
// (core/print.js), so pagination, preview and print agree.
const LAYOUT = window.TACT_LAYOUT;
const LINE_WIDTHS = LAYOUT.LINE_WIDTHS;              // illustrated pages (odd): 4 short + 9 full lines
const LINE_WIDTHS_FULL = LAYOUT.LINE_WIDTHS_FULL;   // text-only pages (even): full width
// A story is one paragraph. It opens in cell 3 on page 1; every later page is a
// runover and starts in cell 1 (standard braille formatting).
const indentForPage = (pageNumber) => pageNumber === 1 ? LAYOUT.PARA_INDENT : 0;
// Page profile by 1-based page number: odd pages carry the illustration, even
// pages are text-only. Kept in one place so pagination, preview and STL agree.
const isTextOnlyPage = (pageNumber) => pageNumber % 2 === 0;
const widthsForPage = (pageNumber) => isTextOnlyPage(pageNumber) ? LINE_WIDTHS_FULL : LINE_WIDTHS;

// Word-wrap cells into lines whose width varies per line, the same wrapping
// the STL uses (TACT.mesh.layoutLines). indent: blank cells opening the first
// line (paragraph start, cell 3); they are not break points.
const layoutBrailleLinesVar = (cells, widths = LINE_WIDTHS, indent = 0) =>
  window.TACT.mesh.layoutLines(cells, widths, indent);

// A story rarely ends exactly at the foot of a page, so the last card tends to
// carry only part of a page of Braille. Give that card the illustration too, so
// it does not read as a scrap of an unfinished page. Only when the remaining text
// still fits the illustrated layout; if it needs the full width, it gets none.
function pageIsIllustrated(pageNumber, totalPages, text) {
  if (!isTextOnlyPage(pageNumber)) return true;          // odd pages always
  if (pageNumber !== totalPages) return false;           // middle pages: text only
  return layoutBrailleLinesVar(textToBrailleCells(text), LINE_WIDTHS, indentForPage(pageNumber)).length <= LINE_WIDTHS.length;
}
const widthsForRendering = (pageNumber, totalPages, text) =>
  pageIsIllustrated(pageNumber, totalPages, text) ? LINE_WIDTHS : LINE_WIDTHS_FULL;

// ─── Braille file (.brf) ──────────────────────────────────────────────────────
// What a braille teacher opens in Duxbury or sends to an embosser: the cells
// Tact printed, 40 to a line, the paragraph opening in cell 3 (core/tactdoc.js).
function storyToBRF(text) {
  return window.TACT.doc.brfParagraph(textToBrailleCells(text));
}
function downloadBRF(text, slug) {
  window.TACT.saveFile(storyToBRF(text), (slug || "tact") + ".brf", "text/plain");
}

// A story as a tactile document (core/tactdoc.js), for the swell-paper PDF and
// for the tools outside the page. pages: what buildPages returns.
function storyDoc(pages, lang, opts = {}) {
  return window.TACT.doc.fromStory(pages.map((p, i) => {
    const illustrated = pageIsIllustrated(i + 1, pages.length, p.text);
    const shape = illustrated ? p.illustration?.elements?.[0]?.shape || null : null;
    return { text: p.text, illustrated, shape, src: shape && SHAPE_PATHS[shape] ? 'shapes/' + SHAPE_PATHS[shape] + '.svg' : null };
  }), { language: lang, grade: lang === 'en' && window.TACT.grade2Active() ? 2 : 1, idea: opts.idea, title: opts.title });
}

// How many Braille rows a run of words needs under a given width profile.
function lineCount(words, widths, indent = 0) {
  return layoutBrailleLinesVar(textToBrailleCells(words.join(' ')), widths, indent).length;
}
// Does this run of words fit within the profile's row count?
function wordsFit(words, widths, indent = 0) {
  return lineCount(words, widths, indent) <= widths.length;
}

// Paginate a story respecting the per-page profile: odd pages hold less (the
// picture shortens the first four rows), even pages hold all 13 full rows.
// Fill each page to capacity so no page before the last is left with empty rows.
function paginateStory(text) {
  const words = text.split(/\s+/).filter(w => w.length > 0);
  if (!words.length) return [text];

  // Greedy fill: take as many words as each page's profile allows, in order.
  const pages = [];
  let i = 0, pageNum = 1;
  while (i < words.length) {
    const widths = widthsForPage(pageNum);
    let cur = [];
    while (i < words.length) {
      if (cur.length && !wordsFit(cur.concat(words[i]), widths, indentForPage(pageNum))) break;
      cur.push(words[i]); i++;
    }
    if (!cur.length) { cur.push(words[i]); i++; } // safety: never stall on one long word
    pages.push(cur);
    pageNum++;
  }

  // No rebalancing: every page before the last stays completely full, and the
  // leftover collects on the final card, which carries the illustration (see
  // pageIsIllustrated). Spreading the slack backwards instead would leave a
  // middle page with empty rows and no picture to fill them, which is exactly
  // the thing that looked unfinished.

  return pages.map(g => g.join(' '));
}

// How well a story lands on the printed pages: how many cards it needs, how
// full the emptiest one is, and how many braille rows it uses in total. Each
// page is measured with the profile it will actually be drawn with (the last
// card carries the picture when its text fits), so a page that looks full is
// never scored as half empty.
function measureFit(text) {
  const pages = paginateStory(text);
  let rows = 0;
  const fills = pages.map((t, i) => {
    const w = widthsForRendering(i + 1, pages.length, t);
    const n = layoutBrailleLinesVar(textToBrailleCells(t), w, indentForPage(i + 1)).length;
    rows += n;
    return n / w.length;
  });
  return { pages: pages.length, minFill: Math.min.apply(null, fills), rows };
}

// Good enough to print: two cards, the second at least 11 of its 13 rows.
function fitIsGood(fit) {
  return fit.pages === 2 && fit.minFill >= 0.84;
}

// Higher is better. Two cards beat one or three; among two-card stories the
// fuller second card wins.
function fitScore(fit) {
  if (fit.pages === 2) return 1 + fit.minFill;
  return fit.minFill * 0.5;
}

// Two full cards are 26 rows; aim for 25 so the second card ends near its foot
// without spilling onto a third.
const TARGET_ROWS = LINE_WIDTHS.length + LINE_WIDTHS_FULL.length - 1;

// First request: the number of words to ASK for so that two cards come back
// full. Measured on real stories from the live service (October 2026): a word
// takes about 0.345 braille rows in English and 0.37 in Italian (capitals,
// accents and word wrapping included), so two full cards are about 72 English
// or 67 Italian words. Since the service lets the sentence count follow the
// requested length, the model writes close to what it is asked in both
// languages; the second, parallel request asks about 10% more.
// Contracted English (UEB Grade 2) packs words tighter: on real stories it
// takes about 0.78 of the Grade 1 cells, so two cards need about a quarter
// more words.
function firstWordTarget(lang, contracted) {
  if (contracted) return 88;
  return lang === "it" ? 66 : 70;
}

// Correction: how many words this story would need to fill the target rows,
// calibrated on its own density, then divided by how far the model fell short
// of (or overshot) the last request, so the next request lands where needed.
function wordTargetFrom(text, asked) {
  const words = text.split(/\s+/).filter(Boolean).length || 1;
  const fit = measureFit(text);
  const needed = words * TARGET_ROWS / Math.max(1, fit.rows);
  const bias = asked ? Math.max(0.6, Math.min(1.4, words / asked)) : 1;
  return Math.max(45, Math.min(110, Math.round(needed / bias)));
}

// Turn a story into page objects. Odd pages (1,3,5…) carry an illustration; even
// pages are text-only (see isTextOnlyPage). Each illustrated page picks a shape
// from its OWN text so a multi-page story can vary its pictures, falling back to
// the story's main subject when a page names nothing in the shape library.
// idea: what the reader asked for, which decides the picture when it names one.
function buildPages(storyText, lang, idea = '') {
  const mainShape = pickShapeFromText(storyText, lang, idea, storyText);
  const texts = paginateStory(storyText);
  return texts.map((text, idx) => {
    const pageNumber = idx + 1;
    const illustrated = pageIsIllustrated(pageNumber, texts.length, text);
    let illustration = null;
    if (illustrated) {
      let shape = pickShapeFromText(text, lang, idea, storyText);
      if (shape === 'star') shape = mainShape; // no subject on this page → anchor
      illustration = {
        scene: text, layout_hint: "center",
        elements: [{ shape, scale: 1.0, position: "center", mirror: false }]
      };
    }
    return { page_number: pageNumber, text, full: !illustrated, illustration };
  });
}
