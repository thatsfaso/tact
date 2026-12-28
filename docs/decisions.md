# Design Decisions Log

This file records every significant design decision made, why it was made, and what alternatives were rejected. Update this file whenever a new decision is made.

---

## Decided

### D001 — Primary output medium: FDM 3D printing (not BrailleRAP embossing)
**Decision:** Use FDM 3D printers as primary hardware target.
**Rationale:** Lower acquisition cost (€50-100 vs €250-350 to build BrailleRAP), more durable output (TPU/PETG survives years of use vs paper), true 3D tactile objects possible, recycled PET filament brings material cost near zero, massive existing community. Print time tradeoff (hours/page) is acceptable because output is a durable re-read artifact, not a disposable bulletin.
**Rejected alternative:** BrailleRAP (open-source embosser) — better for high-volume page production, but paper output degrades and acquisition requires self-assembly.

### D002 — Tactile graphics approach: LLM art director + shape library
**Decision:** Use LLM to generate a *placement spec* from a library of pre-built tactile SVG shapes, then render deterministically.
**Rationale:** No GPU required, deterministic/standards-compliant output, clean separation of AI and engineering, community-extensible shape library, degrades gracefully (geometric primitives as fallback).
**Rejected alternatives:**
- Direct LLM SVG generation: hit-or-miss quality, non-deterministic dimensions
- Text→image→edge detection: too many steps, noisy output, requires image generation API
- tactile-svgdreamer: requires CUDA GPU — not viable

### D003 — Braille translation library: Liblouis
**Decision:** Use Liblouis (`louis` Python package) for all Braille translation.
**Rationale:** Battle-tested, ~150 languages including Italian and English UEB, LGPL 2.1 license, compiled to WASM for browser use, used by NVDA/JAWS/BRLTTY. Do not reinvent.
**Rejected alternative:** Custom translation — no justification for this, Liblouis is authoritative.

### D004 — Italian Braille: Grade 1 only
**Decision:** Italian Braille output is always Grade 1 (uncontracted).
**Rationale:** Italian Braille does not use contractions. There is no Grade 2 Italian Braille. This simplifies translation logic significantly.

### D005 — English Braille: UEB Grade 1 as default
**Decision:** English defaults to UEB Grade 1 (uncontracted). Grade 2 is a future option.
**Rationale:** Target audience is children learning Braille — Grade 1 first. Grade 2 can be a settings toggle for advanced users later.

### D006 — LLM cost model: zero mandatory cost
**Decision:** No step in the pipeline should ever require payment. Every module has a free path.
**Implementation:**
- STT: Whisper (free) or Web Speech API (free)
- LLM: Ollama local (free) → WebLLM in-browser (free) → user's own API key (their cost) → manual text input (always free)
- Braille: Liblouis (free)
- Graphics: shape library (free) + LLM art director (Ollama/WebLLM)
- STL: trimesh/numpy-stl (free)
**Rejected:** Any architecture where a paid API is required by default.

### D007 — Open source license: MIT
**Decision:** MIT license.
**Rationale:** Permissive — organizations (schools, associations, NGOs) can adopt, fork, and integrate without copyleft concerns. Maximizes adoption in the accessibility space where trust and legal simplicity matter.
**Rejected:** GPL — copyleft can deter institutional partners. AGPL — too restrictive for a tool meant to be embedded in other systems.

### D008 — Web deployment: GitHub Pages (static, client-side only)
**Decision:** Web app is fully client-side, no backend server, hosted on GitHub Pages.
**Rationale:** Zero hosting cost, zero maintenance of servers, forkable by anyone, works forever without infrastructure.
**Implementation detail:** `index.html` at repo root, single self-contained file with all JS inlined. Works on `file://` locally (no local server needed) and deploys unchanged to GitHub Pages.

### D009 — Default page layout: Option A (picture book style)
**Decision:** Default to Option A — ~5 lines Braille text (~20 words) + one illustration per page.
**Rationale:** Most engaging for young children, most similar to sighted children's picture books, page count is not a problem (10 pages for 200-word story = 10 evenings of printing = a beautiful ritual). All three layout options (A, B, C) supported as configurable parameters.

### D010 — Primary language of Braille output: both IT and EN equally
**Decision:** Italian and English are both first-class from day one. No UI language is "default."
**Rationale:** Developer is Italian (Milan), primary partnership targets are Italian, but project aims to be international from the start. Language selection is a prominent first-screen choice, not a settings afterthought.

### D011 — FDM dot height over-design: +30%
**Decision:** All Braille dot geometry specs are designed 30% taller than ISO standard to compensate for FDM shrinkage.
**Rationale:** Budget FDM under-produces small raised features. On a single reference print (budget FDM, PLA, measured with a digital caliper on one page) a 0.85mm designed dot came out at ~0.60mm (−29%) and a 1.6mm diameter at ~1.3mm (−19%), both inside the ISO 17049:2013 tolerance band. The over-design is an engineering correction observed on that print, not a multi-printer calibration and not a claim about reader preference surveys. Testing with blind readers is still open.

### D012 — Operator model: sighted helper + blind reader
**Decision:** The system assumes a sighted parent, teacher, or org member operates the 3D printer. The software UI is fully accessible (screen-reader compatible, voice-first), but the printer is a shared appliance.
**Rationale:** This is honest design, not a compromise. The blind user is the reader; the sighted helper is the printer operator.

### D013 — Double-sided printing: deferred to post-MVP
**Decision:** Double-sided (interpoint) Braille printing is NOT in MVP.
**Rationale:** Technically complex with FDM (dots on one side interfere with other side). Solvable, but not a first-version problem.

### D014 — Web app structure: single self-contained index.html
**Decision:** The web app is one file — `index.html` at the repo root — with all JavaScript inlined. No build step, no bundler, no separate source files to fetch.
**Rationale:** Works on `file://` locally without a local server. Deploys to GitHub Pages without configuration. Instantly shareable. The JSX is processed by Babel Standalone in-browser, so no pre-compilation needed.
**Implementation:** Sound system + WebGL shader as plain `<script>` tags; React components in one `<script type="text/babel">` tag.

### D015 — Project name: TACT
**Decision:** Project name is TACT — Tactile Accessible Content Tool.
**Rationale:** Previous working name was "Tocca" (Italian for "touch"). TACT works equally well in Italian and English, is an acronym that describes the tool, and has appropriate thematic resonance (touch/tact).

### D016 — Primary LLM backend: WebLLM (in-browser), Ollama as future option
**Decision:** WebLLM is the primary LLM backend in the web app. Ollama is a planned future option, presented with a terminal tutorial (paste-to-run commands), not required for MVP.
**Rationale:** WebLLM runs small models (Llama 3.2 1B, Phi-3 mini) entirely in-browser via WebGPU — zero cost, no API key, no server, works on any modern laptop (2020+). This preserves the zero-mandatory-cost constraint and zero-backend-infrastructure constraint simultaneously. Ollama is the right next tier for users who want larger models or have older hardware, but requires terminal access — justified with a clear tutorial.
**Implementation:**
- Detect WebGPU at runtime; if available, download and cache model on first use (browser IndexedDB)
- System prompt from `docs/json-schema.md` LLM section; parse JSON response; retry once on parse failure
- Fallback chain: WebLLM → (future) Ollama at `localhost:11434` → user API key → manual text input
- Ollama tutorial: one-liner `curl -fsSL https://ollama.com/install.sh | sh && ollama pull llama3.2:3b` shown in a copyable terminal block in the settings panel
**Rejected alternatives:**
- Ollama-first: requires terminal access, harder barrier for non-technical parents/teachers
- A paid API-first approach (e.g. OpenAI): violates zero-cost constraint, requires account creation

### D017 — Adaptive in-browser model selection (cap auto at 3B; 8B opt-in)
**Decision:** The app picks the best WebLLM model the device can run, automatically, from a tier list (largest → smallest): Llama-3.1-8B → Qwen2.5-3B → Llama-3.2-3B → Gemma-2-2B → Llama-3.2-1B. Automatic selection is **capped at Llama-3.2-3B**; the 8B tier is available only by explicit manual choice. If the chosen model fails to initialise (out of memory), the engine falls back down the list. If no model loads, the app uses the user's own words (keyword path).
**Why:** Llama-3.2-1B (the previous fixed model) is the smallest LLM that exists and writes flat, "simple and loose" prose. A 3B-class model is a large quality jump and still runs on most WebGPU devices. WebGPU does NOT expose true VRAM — the common `deviceMemory=8 / maxBufferSize=4096MB` reading appears on countless ordinary laptops that could not run an 8B model — so auto-selecting 8B would send many users to download ~3.5GB and then OOM-fall back. Capping auto at 3B avoids that; demotion-on-weak-signals + runtime fallback handle the low end.
**Also:** the model is asked for PLAIN STORY TEXT, not JSON (small models are unreliable at strict schemas); pages and illustration shapes are derived deterministically client-side. The system prompt is a craft brief tuned for blind children — favour touch/sound/warmth/movement over colour/sight, a clear arc, gentle rhythm, with one few-shot style example.
**Implementation:** `window.TACT` exposes `models`, `getActiveModel()`, `setPreferredModel(id)`. Loading UI shows the active model label (e.g. "Downloading AI model · Llama 3.2 3B").
**Future ideas (not yet built):**
- **Manual model picker UI** — let the user choose their model explicitly (e.g. a settings dropdown driven by `window.TACT.models` + `setPreferredModel`), including opting into 8B on capable hardware or forcing 1B for speed. Surfaces the freedom and avoids lock-in to one model.
- **Remember the choice** in localStorage so returning users skip re-selection.
- **Per-model "download size / quality" hints** in that UI so users make an informed download tradeoff.
- **Two-pass "write then improve"** refine step for higher quality at the cost of ~2× generation time (left out for now to keep generation fast).
**Rejected alternatives:**
- Fixed single model: either too weak (1B) or excludes too many devices (8B).
- Auto-selecting 8B from `deviceMemory`/`maxBufferSize`: those signals can't reliably identify 8B-capable hardware.

### D018 — Braille translation: pure-JS Grade 1, not Liblouis WASM (supersedes D003 in the web app)
**Decision:** The browser app translates Braille with a small pure-JS Grade-1 map, not Liblouis.
**Rationale:** The Liblouis WASM build (`liblouis-build@3.2.0-rc`) is unusable in-browser: the English UEB tables fail to compile (`numericnocontchar`), several tables abort the WASM heap, and a null result crashed the worker so the app hung forever on "Translating to Braille…". This project is **Grade 1 only** (D004/D005) — a deterministic character→cell mapping — so a JS translator is exact, instant, dependency-free, works offline/`file://`, and drops a 1.6MB download. Liblouis (D003) remains the reference for the future Python CLI or if a known-good WASM build appears.

### D019 — Page layout: square 150×150 with corner illustration (supersedes D009 layout options; superseded by D022)
**Decision:** One shipped layout: a **square 150×150mm page** with an **L-shaped Braille region** (7 full rows + 6 narrow rows) wrapping a **bottom-right corner illustration**. Geometry is defined once in `window.TACT_LAYOUT` and shared by a true-to-scale SVG preview and the STL generator.
**Rationale:** Square matches the design intent and the 220×220 bed; the corner layout packs ~37 words/page while keeping a clear tactile illustration. A single mm source of truth makes the preview an exact mirror of the print (no drift). The earlier three-option A/B/C model and a brief portrait/picture-book detour were dropped as over-complex; alternatives stay as possible future `layout` modes.
**Rejected:** Portrait 150×200 (never a requirement — was a leftover print size that leaked into the preview and broke the composition); fixed-pixel preview (didn't scale responsively with the window).

### D020 — Balanced pagination + story length targeting (balancing later withdrawn, see D022)
**Decision:** Split a story into the fewest pages whose *even* word split fits every page (`paginateByLines`), and target ~65–75 words in the AI prompt.
**Rationale:** Greedy fill left ugly orphan pages (50 words → `[37,13]`). Even distribution (`[25,25]`) reads as intentional and never near-empty; a fuller word target keeps multi-page stories filling their pages. Guarantees no clipping.

### D021 — Shape library: hand-crafted tactile SVGs, expanded to ~89, whole-word keyword selection
**Decision:** Ship ~89 hand-crafted line-art SVGs covering the most-cited fairy/bedtime subjects (creatures, animals, people, objects, nature). Illustration is chosen from story text by **whole-word** IT+EN keyword matching (not substring).
**Rationale:** Hand-crafted shapes read far better under the fingers than parametric primitives (the cat is the quality bar). Whole-word matching fixes false positives (e.g. "mare"/sea no longer matches "re"/king) and covers plurals/diminutives, so most stories get a fitting illustration instead of the default star. **Note:** the entire library is now hand-crafted and the early parametric generator has been removed from the repository.

### D022 — Full-width braille lines, illustration as a bottom band (supersedes D019; withdraws D020 balancing; superseded by D023)
**Decision:** Every braille line runs the full 21-cell width. Illustrated pages hold 9 rows above a 130×38mm band at origin (10, 12), with the shape drawn aspect-preserving and centred; text-only pages hold 13 rows. Pagination is greedy: each page is filled before the next, and the leftover lands on the final card, which carries the picture. Illustration relief is 1.0mm, 0.15mm above the 0.85mm dots.
**Rationale:** Chris Bischke, Ph.D., TVI, DT/V (University of Utah and Utah State University) reviewed the site (he did not print a page) and advised placing pictures at the very beginning or end of a story to avoid short lines of braille. The revision costs about 14% of the cells on an illustrated page (189 vs 219), accepted because every line being readable matters more than density for a child learning by touch. Balanced pagination was withdrawn because it moved empty rows into middle pages, which have no picture to fill them, turning one unfinished card into two.


### D023 — Picture in the top-right corner, tactile silhouettes, 0.4 mm relief (supersedes D022 layout)
**Decision:** The picture sits in the top-right corner (36.8×36mm). The first four lines are shortened to 15 cells, and the remaining nine run full width (249 cells per illustrated page). The relief is built at 0.4mm per pixel, cropped to the drawing. All 93 shapes are redrawn as filled silhouettes in a flat view: strokes ≥ 2.5mm, gaps and holes ≥ 3mm at print size. Page 1 opens the paragraph in cell 3.
**Rationale:** A blind reader printed a page standing up, the orientation that gives the smoothest dots, and reported three problems:
- the small picture sat in an "ocean" of blank plastic;
- no braille appeared until a third of the print was done;
- the picture could not be recognised.

The 2mm relief made a 38mm picture into a 19×19 grid with broken outlines. In Theurel et al. (2013), raised-line drawings were the hardest pictures for early blind children to identify, and the authors trace this to outlines giving few cues and being confused with the background. Four lines at 71% width are a much smaller cost than the old six at 57%, the left margin never moves, and the picture-book convention is familiar.
**Rejected:** Centring a larger picture on top, which still leaves blank sides. A separate picture card, which needs a second layout and another print.

### D024 - Braille page number on every page
**Decision:** Every page prints its number in braille at the right end of the last line: the number sign and the digits, right-aligned at cell 21. The last line now holds 16 cells of text, so a one-digit number sits 3 blank cells after the story.
**Rationale:** A story comes off the printer as separate cards. Until now the page number existed only on screen, so a blind reader depended on someone sighted to put the cards in order. Bottom right is where braille books put the page number, so readers already know where to find it.
**Rejected:** A number in the bottom margin, which would sit only 2.7mm from the edge of the plate. A notch or cut corner per page, which does not say which page it is.

### D025 - Optional contracted English (UEB Grade 2) through liblouis
**Decision:** English can be printed in UEB Grade 2 with a switch under the text box; Grade 1 stays the default and Italian stays Grade 1 only. Grade 2 is translated by liblouis 3.39.0 compiled to WebAssembly, with only the nine UEB tables embedded (`vendor/liblouis/`). It loads only when someone picks it. If it fails to load, the story is printed in Grade 1 and the page says so.
**Rationale:** Feedback from a braille reader asked for contracted braille: many children, in the US especially, learn contractions from the start. Contraction rules depend on syllables and word position, so a hand-written table would teach a child wrong braille. liblouis is the reference open source translator. Output was checked against native liblouis cell for cell.
**Rejected:** Hand-coding the common contractions. Translating on the server, which would add a dependency for something the browser can do.

### D026 - Grade 1 follows liblouis, per language
**Decision:** Uncontracted braille keeps its own translator in the page, but its rules now follow liblouis 3.39 for each language: `en-ueb-g1.ctb` for English, `it-it-comp6.utb` for Italian. One translator serves both the page measurement and the printed page.
**Rationale:** The old single table mixed conventions. Checked against liblouis on the 60 stories of the paper's evaluation, it differed in all 20 Italian stories and in 5 of the 40 English ones:
- Italian capitals used the English sign (dot 6) instead of dots 4-6;
- the English question mark used the Italian cell (dots 2-6) instead of dots 2-3-6;
- closing quotes repeated the opening cell;
- brackets used old forms;
- fully capitalised words had no word indicator.

The new rules match liblouis cell for cell on all 60 stories and on 41 test sentences with numbers, capitals, quotes, brackets, accents and dashes. Long dashes are now kept as a dash (they were folded into a hyphen), which also corrects Grade 2.
**Rejected:** Loading liblouis for Grade 1 as well, which would add a 470 KB download, plus an Italian table, to every story for rules that fit in a page of code.

### D027 - The page is 2 mm thick and stands in the file
**Decision:** A story page is 2 mm thick, and its STL has it standing on its bottom edge, like cards and labels. The slicer needs an 8 mm brim and no supports.
**Rationale:** Printed standing, the dots come out rounder, but the blind reader who printed a 0.5 mm page that way saw it buckle. Stiffness grows with the cube of the thickness, so 2 mm is 64 times stiffer. With the file already standing, nobody has to know they should turn it.
**Cost:** about 58 g and five and a half hours a page, against 17 g and three hours and twenty for the old page lying flat (PrusaSlicer, each with its own profile). Not printed yet.
**Rejected:** A 1 mm page lying flat.

### D028 - Memory games, labels and collectible cards on one tactile document
**Decision:** Tact makes four things from a sentence. Cards and labels are described by a common document in millimetres (`docs/tactile-document.md`), which the core turns into STL, swell-paper PDF and BRF. They are one colour: what sighted players read is raised too.
**Rationale:** A module only says what goes where, so each new one gets every output and every check for free, and one filament is enough.
**Rejected:** A separate generator for each product. Colour changes during the print.

### D029 - The sentence is understood by the hosted models, then by rules
**Decision:** A sentence that is not plainly a story goes to the models that write the stories (`POST /understand`), which answer with a short list. The list is rebuilt field by field, and only library pictures get through. If no model answers, the rules in `core/request.js` read the sentence and the page says so.
**Rationale:** People dictate without commas, hesitate and ask in their own way, and rules alone misread them.
**Rejected:** A button for each product, which would turn a question into a menu.

### D030 - 132 shapes, checked by someone who does not know their names
**Decision:** The library grows from 93 to 132 shapes, with fruit, sport, school and music for games and cards. Nineteen drawings were redone: four had detached parts, the others were hard to recognise when shown without their names.
**Rationale:** A picture that has to be explained does not work under a finger either. The check is by sight: the one by touch is still to be done.

### D031 - The same tools for a person and for a model
**Decision:** `tools/` runs the core in Node, as a command line and as an MCP server with seven tools. The model understands, chooses and writes; the tools know what fits under a finger, say what they left out and refuse what does not exist. They return a cost (grams, hours, sheets, braille lines) with everything they make, and write files only after the person has said yes.
**Rationale:** A model that draws its own braille page gets it wrong in ways nobody sighted would notice. With tools it can only make what Tact would make. The cost is there because the choice between plastic, swell paper and a braille file depends on it.
**Rejected:** Asking people to install a browser, or anything besides Node: `tools/raster.mjs` draws the pictures by itself.

### D032 - Signs: the published Italian code first, then liblouis
**Decision:** Every sign on a keyboard, and the common ones beyond it, has its braille cells.
- English follows UEB as liblouis writes it.
- Italian follows the *Codice Braille Italiano* of the Biblioteca Italiana per i Ciechi (Monza), six dots. For the signs that code does not list (`@`, `#`, `$`, `£`, `¥`, `¢`, `|`, `\`, `^`, the backtick, `©`, `•`) it follows the Italian table of liblouis.
- Inside a calculation brackets, `*` and `/` change cells in Italian, with the rule of liblouis.
- What has no braille stays a blank cell and is named to the person. `÷` is one of these in Italian, because the code uses it for "from... to...", not for a division.

**Rationale:** Signs were blank cells and nobody was told. The Italian table of liblouis says it follows the Monza code, but differs from it on `°` (345 in the code, 356 in the table), `€` (46-15, not 45-15), `&` (12346, not 5-12346) and `§` (346 before the number). The code is what Italian readers can look up, so it wins. `tests/braille` holds Tact to both: the signs on which they agree to liblouis, the others to the entries of the code.
**Still open:** An Italian braille reader should confirm those four. The code has `½` as a simple fraction (numerator in lowered digits); `1/2` typed with a slash is written as a division, which the code also allows.

### D033 - From a video: read twice, checked by a person, then braille
**Decision:** `tools/video.mjs` turns a video file into plain texts, and `core/sheet.js` turns a checked text into braille.
- What is in the video decides what to make, the amount of braille decides what to print it on. A recipe is a full sheet for paper and a plastic card with only the amounts, heat and times. Code is a text file, and its explanation a sheet: no plastic.
- The model watches twice. The second time it only gets the questions, not its first answers. Values that differ, or that the video itself contradicts, are written as `??` with both, and no file is made until a person chooses.
- What is missing is listed, never filled in.
- It runs on the person's computer with their own Google login. It is not on the site.

**Rationale:** A wrong number in braille cannot be noticed at a glance, and the reader may have no way to see the screen it came from. Asking the model "are you sure?" proves little if it sees its own answer. Plain text files can be read and corrected with any screen reader, with no new interface.
**Rejected:** A whole recipe in plastic as the usual choice (over five hours for 14 lines). Code in six-dot braille: an indentation or a sign read wrongly changes the program, and eight-dot braille needs its own study. New pictures from video frames: a separate work.
**Still open:** Real, long, edited videos; links; what blind cooks and programmers find useful.

### D034 - Tactile pictures: the person decides, Tact measures
**Decision:** `core/art.js` arranges pictures of the library on a 150 x 150 mm board and changes them as the person asks, by voice or in writing.
- The picture is composed as a scene: the sea or the grass at the bottom from side to side, the sky at the top, the rest on one line in between, with sizes that make sense next to each other; who is on a boat is in the boat (an open hull used only here). Places and sizes a model adds without being told are ignored.
- At most six things, at least 4 mm apart (3 mm between a thing and what it stands on), none in the hollow of another. No braille inside the picture: title and name go on one line at the bottom.
- Only what is named changes. The rest keeps its place exactly, so a hand that already knows the board is not lost. When something new does not fit beside it, as a sea under a boat, the scene is laid out again and Tact says so and describes it all.
- A request that does not fit changes nothing. Tact says so and offers what would fit; the person says yes or asks for something else.
- A model reads the sentence and answers with steps ("size, thing 2, bigger"). It never places anything and never describes the board: the words are written from the measured geometry.
- Something with no picture in the library is named as missing, never replaced.
- Nothing is added that was not asked for, with one exception chosen by the author: a boat comes with the sea, unless it stands on something or among things on land. Tact says that it put it there and how to take it away.
- Whether a picture is missing is decided by the library, not by the model. Words for a place or an hour are drawn with the pictures there are: the sea is the waves, a sky the moon and some stars (by day the sun and a cloud), a wood two trees, a meadow the grass, a garden a row of flowers.

**Rationale:** A person who cannot see the preview has only two ways to know what the board looks like, touching it and being told. So what is told must be true, and a change nobody asked for would be found out only after hours of printing.
**Changed on 2026-12-20:** the first version looked for the nearest free spot, and asked before adding anything that did not fit. The author asked for a fox on a boat, then for the sea, the moon and the stars, and got waves beside the boat and a star as large as the fox.
**Changed on 2026-12-21:** the same model, given the same sentence, once drew the sea and the sky and once answered that it had no picture for them. What a model says it lacks is now looked up. Told what a sky is, it then moved the boat by itself and chose the sun: a move with no word for it in the sentence is ignored, and "a sky" with nothing else is the moon and some stars, unless the sun is on the board.
**Rejected:** Pictures drawn by a model from text: they would need the same checks as the library, one by one. Shrinking things in silence to make them fit.
**Still open:** Whether 4 mm and six things are right under the fingers; nobody has touched a board yet. Boards in more than one height.

### D035 - Tact Art, a page of its own
**Decision:** Tactile pictures and exhibition pieces live on `art.html` (tactbraille.com/art). The first page gets one line that leads there, and a sentence that asks for a picture still works on it and opens the new page. The two pages share the parts in `ui/`; what was said passes between them in the tab (`sessionStorage`), never in the address. The board is kept in the tab too, so a reload does not lose it.
**Rationale:** A story is asked for and downloaded, a picture is changed many times, and an exhibition piece starts from a file. On one page they would have needed buttons, and the first page has to stay "speak or write and it works".
**Cost:** the shared parts are loaded as separate files, so the page no longer opens from the disk without a small local server. Opened that way, it says how.

### D036 - Exhibition pieces: the drawing is measured, not corrected
**Decision:** `core/exhibit.js` reads a line drawing in the browser (file, scan or photo), evens out the light, and raises its lines on a 150 x 150 mm board with no braille on it. The caption is a second piece: title and author in raised capitals and in braille, then one sentence that says where things are, written by a person.
- The width of the lines and the space between them are measured in mm at print size. Under about 2 mm, or with less than 3 mm between two lines, Tact says so. Lines become 2.5 mm wide only if the person asks.
- A picture with too much dark is refused: it is not a line drawing.
- No file is made until someone states that the author agrees to the copy and to showing it.
- The drawing is never sent anywhere.

**Rationale:** The work belongs to its author: a program that joins or moves lines makes another drawing. But an unreadable relief does not serve the author either, so the measures are told.
**Rejected:** Letting a model turn photos and paintings into line drawings, or describe the work: both are decisions for a person, and would send the drawing to a service.
**Still open:** Whether 2.5 and 3 mm are right for a drawing explored for the first time; no one has touched one yet. Works larger than one board.

### D037 - 452 pictures
**Decision:** The library grows from 132 to 452 pictures, drawn by hand in the same style: animals, people and trades, parts of the body, nature, buildings, vehicles, food, everyday objects. Each brings its own words, its plurals and its natural size (`MORE_PICTURES` in `core/pictures.js`).
**Rationale:** On a page where anything can be asked for, a library is felt through what it lacks. The author asked for a giraffe near a tree under the moon and got the tree and the moon.
- Names of two words are one thing ("stella marina", "cavallo a dondolo").
- When a model draws something else in place of a picture the library has (a person for a pirate), the picture that was named is used. A thing the model leaves out without saying so is named as missing.
- Who stands on what is read in the sentence, not taken from the model, which put a parrot on a pirate.
- Only pictures that can be the subject of a story choose the picture of a story page.
- A model gets the whole list, sorted by kind, only when it has to choose for a theme (games and cards). Otherwise it gets the common pictures and those the sentence names: with the whole list every time, the free allowance ran out after three requests and the answers were slower.

**Rejected:** Icon sets with a free licence: their lines and gaps are made for the eye, and each would need redrawing. Pictures drawn on the spot by a model (D034).
**Checked on 2026-12-22**, by sight, as in D030: the 320 new pictures were shown numbered and without names to a model (Gemini). It named 287 at the first guess and 15 more at the second. Fourteen were redrawn because they were taken for something else or were hard to name: the coconut for a mask, the chocolate for a window, the pan for a magnifying glass, the kiwi for a doughnut, the sunflower for a daisy, the door for a window, the tent for a teepee, the mammoth for an elephant, Santa Claus for a gnome, and the corn, the pirate, the hairdresser, the scarf and the white cane. Shown again without names, twelve were named at the first guess; the hairdresser and the sunflower at the second ("girl with scissors", "flower").
**Still open:** Nobody has touched them yet.

### D038 - A YouTube link: Google reads the video, the site waits
**Decision:** `tools/video.mjs` also takes a link to a public YouTube video.
- With a Gemini API key, the plain link (`watch?v=` and the id, nothing else the person pasted) goes to the Gemini API, and Google reads the video itself. Nothing is downloaded. The two looks and the `??` stay as in D033.
- Without a key, the video is fetched small with yt-dlp into the folder the model reads, and deleted with it.
- On the site, a pasted YouTube link says that videos are coming soon. No model is called.

**Rationale:** Tried on 2026-12-25 on three public videos (a recipe, a maths lesson, a history lesson), each read two or three times. With the key: 10 to 30 seconds each, against about twelve minutes through the command line, with the same amounts, numbers and facts. The sheets are a little shorter, and the model rarely lists what the video leaves out.
**Why not on the site yet:** The Gemini API terms allow only paid use for a service open to people in the EU, Switzerland or the UK, and no use in a service likely to be used by people under 18. The limits belong to one project and would be shared by everyone on the site. Paying, a spend cap, limits per person, and what the second rule means for Tact are decisions still to take. The screens are drawn in `assets/mockups/video-link.svg`, with the texts of the trial.
**Still open:** Everything in D033, and the site.

### D039 - The agent, in the main page
**Decision:** After the first thing is made, the main page becomes a conversation, in the same box and with the same microphone, without new buttons (`core/agent.js`, `Talk` in `index.html`). "Aggiungi il sale", "togli il caffè", "mettila su una tessera", "mandala al display", "sì".
- Every turn ends in ONE action from a short list: add (also in place of something), remove, title, on (card or paper), save, yes, no, read, time (how long it takes), help, make, ask, cant. The hosted models choose it (`/understand` with a `turn`, `worker/understand.js`); when none answers, or the answer is not in the list, Tact's own word rules choose. Tact then does it and says what it measured on the pieces: names, millimetres, braille lines, hours of printing.
- One question at a time. Before a print longer than two hours, the time and a yes. A yes or a no to a question is read from the person's own words, never from a model.
- Never a price and never grams of plastic: who prints, and for how much, is not Tact's business (some have a teacher who prints for free). Only the time.
- What Tact cannot do, it says, with what it can.
- A voice is answered aloud, a typed sentence in writing, in a live region for screen readers, so the two never talk over each other.
- The conversation lives as long as the page. Only the format chosen last is remembered, on the device (`localStorage`).
- Sheets come to the site too: "una scheda per il pane: farina 500 grammi, acqua 350 ml" is read without a model (the lines are the person's own), on paper by default (braille display, embosser, swell paper), on a plastic card when asked and when it fits in 13 lines.
- The first sentence is read as before (D034 and earlier): the agent starts after it.

**Rationale:** Asked by the user on 2026-12-27: inside the main page, for blind adults and for those who prepare for others at once, starting with labels, sheets, games and stories. The free models answer the same sentence differently from one time to the next (D034): a short list of actions, checked and carried out by Tact, keeps the conversation reliable whoever answers.
**After a story and in Tact Art (2026-12-27):** after a story the same box takes the next sentence. The story is saved, timed and read again like the rest; it is never cut or retitled piece by piece, and "add a dragon" writes another story from the same idea with that in it, saying so. A model is told the names of its pictures, never the story. In Tact Art the board keeps changing with its own words (core/art.js); the agent only takes the files, the hours, the yes to a long print, and a request for something else, which opens on the first page. No model reads those words.
**Still open:** Live trials, by hand, several times (`node tests/agent/live.mjs`): on 2026-12-27, 9 of 11 after the first deploy; after the second, with the rules, 10, 12 and 11 of 12. What the providers' terms say about children (read on 2026-12-27, not legal advice): Groq allows an app that minors may use and makes the customer responsible for the laws that apply (Services Agreement, 6.3; the account holder must be 18, section 2). Mistral forbids letting minors use its models without consent from a parent or guardian, and the customer must pass that rule on to its users (Commercial Terms, 2.2(c) and 1.4). Agnes: by the user's own reading, like Groq. Unlike Gemini (D038), none forbids a service for children outright. The user decided (2026-12-27) to keep Mistral in the chain.

---

## Resolved (were pending)

- **P001 — Shape library format:** DONE. `docs/shape-library-format.md` + `shapes/index.json` (452 shapes, D030 and D037).
- **P002 — Page format specification:** DONE. `docs/page-format-spec.md` v4.1 (picture in the top-right corner, see D023).
- **P003 — STL geometry specification:** DONE. `docs/stl-geometry-spec.md`; implemented in `core/print.js`.

---

## Status vs. original implementation order

The whole pipeline (STT → generate → Braille → layout → STL) is implemented **in the browser** (`index.html` and `core/`), not as Python modules. The original Python-CLI order below is now optional/secondary future scope.

1. ✅ `docs/shape-library-format.md`, `docs/page-format-spec.md`, `docs/stl-geometry-spec.md`
2. ✅ `shapes/index.json` + shape library (452 SVGs)
3. ✅ Braille translation (Grade 1 in the page, D026; optional Grade 2, D025)
4. ✅ STL generator (browser JS, binary)
5. ✅ Layout engine (browser JS, `window.TACT_LAYOUT`, D023)
6. ✅ Tactile graphics (relief from SVG, scored picker, D023)
7. ✅ LLM generator (hosted models, then WebLLM adaptive, D017) + fallback
8. ✅ STT (Web Speech API)
9. ✅ Memory games, labels, collectible cards (D028, D029)
10. ✅ Command line and tools for a model, in Node (D031); sheets and a first version of video to braille (D033), also from a YouTube link (D038; on the site: coming soon)
11. ✅ The agent in the main page: a conversation after the first thing is made (D039); sheets on the site
12. ⏳ Contact Italian organizations with the working demo
