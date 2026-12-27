<div align="center">

# Tact

**A story a blind child asks for, turned into a page they can read with their own hands, printed at home, on a €70 3D printer, for the cost of the filament. And now memory games, labels and collectible cards too.**

[![License: MIT](https://img.shields.io/badge/license-MIT-0a0a0c.svg?style=flat-square)](LICENSE)
[![Runs in the browser](https://img.shields.io/badge/runs-in%20the%20browser-0a0a0c.svg?style=flat-square)](#how-it-works)
[![braille](https://img.shields.io/badge/braille-ISO%2017049%3A2013-0a0a0c.svg?style=flat-square)](#braille-standards)
[![Languages](https://img.shields.io/badge/languages-IT%20%7C%20EN-0a0a0c.svg?style=flat-square)](#bilingual-by-design)
[![No account](https://img.shields.io/badge/account-none%20required-0a0a0c.svg?style=flat-square)](#try-it-now)

<sub>📄 The full design and engineering report (every decision, every study, every rejected alternative) lives in <a href="paper/v3/tact.pdf"><b>paper/v3/tact.pdf</b></a>.</sub>

</div>

---

## The gap this closes

Braille literacy among blind children has fallen from roughly **50% in 1960 to under 10% today.** The reason is not technology. It is content. A braille book costs many times more than its print equivalent, takes weeks to produce, and only exists if someone already decided it was worth transcribing. A sighted five-year-old can ask for a story about *anything* and see it appear that evening. A blind five-year-old, in practice, cannot.

Tact exists to close exactly that gap: an idea, spoken out loud, becomes a physical braille page with a raised tactile picture, ready to print, the same day. The same sentence can ask for something to play with or to use:

| You say | Tact makes |
|---|---|
| *a fox who guarded a castle* | a short story on two braille cards, with a raised picture |
| *a memory game with fruit* | pairs of 70 × 70 mm cards, same picture and word, smooth on the back |
| *labels for salt, pepper and lemons* | a label for each word, in raised letters and braille, with slots for an elastic band |
| *collectible cards of forest animals* | 70 × 100 mm cards, picture and name in front, facts in braille on the back |
| *a picture with a boat on the sea and the moon* | a 150 × 150 mm tactile picture, which you go on changing by speaking: *the moon larger, on the left* |

Pictures have a page of their own, [Tact Art](https://tactbraille.com/art). It also takes a line drawing you already have, a photo of the sheet is enough, and makes an exhibition piece: the drawing in relief, and a caption in raised letters and braille. The drawing is read in the browser and is not sent anywhere.

There is no menu to choose from: the sentence decides.

---

## How it works

A parent, teacher, or the child themselves speaks one sentence. Everything downstream happens automatically:

```mermaid
flowchart LR
    A["🎙️ Voice or text\n'a fox who guarded a castle'"] --> U["Understanding\n(hosted models, fixed rules as fallback)"]
    U -- "story" --> B["Story writing\n(story service, in-browser model as fallback)"]
    U -- "memory, labels, cards" --> M["Cards and labels\nwords, facts, pictures"]
    B --> C["Braille translation\nGrade 1 IT / EN, Grade 2 EN"]
    B --> D["Illustration matching\n132 tactile shapes"]
    C --> E["Page layout\nsquare, picture top-right"]
    D --> E
    M --> T["Tactile document\nall in millimetres"]
    E --> F["Binary STL, standing on the bed"]
    T --> F
    T --> P["PDF for swell paper"]
    E --> Q["BRF for an embosser"]
    T --> Q
    F --> G["🖨️ FDM 3D printer\nPLA / PETG"]
```

The path of a story, step by step:

<div align="center">
<img src="assets/tact_pipeline_architecture.svg" alt="Tact pipeline architecture: voice/text input, speech-to-text, story writing (story service, in-browser model as fallback), parallel braille translation and tactile pictures, page layout, STL generation, 3D printer output" width="720"/>
</div>

The result: a page roughly the size of a postcard, with domed braille dots and a raised silhouette set into the top-right corner: read by touch, kept, re-read, collected into a shelf of stories nobody else has. The physical realization of that page, top view and cross-section, is shown below:

<div align="center">
<img src="assets/tact_page_mockup_corner.svg" alt="Tact page mockup: top view of the 150x150mm page with a filled cat silhouette in the top-right corner, four short braille rows beside it and nine full rows below, and a cross-section comparing domed braille dots to the flat-topped tactile picture relief" width="720"/>
</div>

---

## What's actually interesting here

A few decisions this project made on purpose, because the obvious version of this tool would have failed the people it's for:

**One sentence decides everything, and a model reads it.** People do not speak in commands: they hesitate, repeat, forget commas. So the sentence goes to the same free hosted models that write the stories, which answer with a short list: what to make, in which language, with which words, pictures and facts. The answer is checked field by field before anything is built, and only pictures from Tact's own library can appear. When a theme has few fitting pictures, Tact says so instead of filling in with wrong ones. If no model answers, fixed rules read the sentence, and the page says that too.

**Every product comes from the same core.** A memory card, a label and a collectible card are all [tactile documents](docs/tactile-document.md): braille, pictures and raised letters placed in millimetres. The core turns a document into a file for the 3D printer, a PDF for swell paper and a braille file for an embosser, and checks it first: braille that does not fit, parts too close to each other or to the edge, meshes that are not closed. Games and cards are a single colour, because the relief does all the work.

**Stories come from free hosted models, and the browser can write them on its own.** A small hosted function sends only the one-line idea to several independent free-tier providers at once and returns a story in a second or two, so no single one can take it down. If none answers, Tact loads a small language model over WebGPU and generates the story entirely on the reader's own device. The app profiles the device at runtime and steps down through a tier list, from a 3-billion-parameter model on capable hardware to progressively lighter ones, so nobody is locked out by their laptop, and on that path nothing leaves their machine. Removing the hosted path from the configuration returns the app to browser-only generation. If the device has no GPU at all, the pipeline doesn't fall back to a canned demo: it takes the words the person actually spoke or typed and turns *those* into real braille and a real tactile page. Every visitor gets a working product; the model is a bonus, not a dependency.

**Uncontracted braille is translated in the page and checked against the reference translator.** Grade 1 braille, the uncontracted form for beginning readers, needs no dictionary, but it is not a plain letter-for-cell table either: Italian and English mark capitals, quotes and brackets differently, and both depend on context (a capitalised word, an opening or closing quote, a letter right after a number). Tact implements these rules for both languages, so translation is instant and works offline, and its output matches liblouis, the open translator used by braille software, cell for cell on 60 generated stories and a set of test sentences. Where the published Italian code writes a sign differently (°, €, &, §), Tact follows the code. A [test](tests/braille/) checks this again at every push. Contracted English (UEB Grade 2) has rules far too subtle to hand-roll, so when someone picks it, Tact loads liblouis itself, compiled for the browser (about 470 KB, see [`vendor/liblouis/`](vendor/liblouis/)).

**The on-screen preview and the physical print are generated from the same geometry, in millimetres, from one source of truth.** There is exactly one object describing where every braille dot and every illustration pixel sits on the page. The browser preview renders it as scalable vector shapes; the STL exporter walks the same coordinates into 3D domes and pillars. What a parent sees on screen before printing is what comes out of the nozzle, not an approximation of it.

**Page filling fills greedily, and the last card carries the picture.** A blind child holding a page that's mostly blank knows exactly what that feels like, and it isn't a small thing. The obvious fix is to balance the split so every page is evenly full. Tact did that, then withdrew it, because measurement showed balancing removes the sparse final page by pushing the deficit backwards into pages that were previously full. Each page here is a separate physical card, not a leaf in a bound book, so that trade converts one visibly unfinished card into two, and an intermediate card has no illustration to occupy the space the text doesn't reach. Instead every page but the last is filled to the brim, the last page is the one that receives the illustration whenever its text still fits beside it, and the story length itself is tuned, measured per language and per model, so a two-page story really does read as two full pages.

**The page layout was shaped by the people who read braille.** The first layout wrapped six half-width lines beside a picture in the bottom-right corner. A teacher of students with visual impairments, reviewing the site, advised avoiding short lines of braille, so the picture moved to a band across the bottom and every line ran full width. Then a blind reader printed a page and read it. Three things went wrong:
- the small picture sat in an "ocean" of blank plastic;
- printing the page standing up, which gives the roundest dots, no braille appeared until a third of the print was done;
- the picture could not be recognised.

The picture now sits in the top-right corner, the way a picture book sets an illustration into its text. Only the first four lines are slightly shorter (15 of 21 cells), the rest run full width, and the left margin never moves. The page holds more braille than either earlier layout, and braille is the first thing the printer lays down. Every page also carries its number in braille at the end of the last line, where braille books put it, so the loose cards can be put back in order by touch.

<div align="center">
<img src="assets/tact_layout_band_vs_corner.png" alt="Two illustrated pages side by side. Left, labelled Old version: nine full-width braille lines with a small picture centred in a wide band across the bottom. Right, labelled Updated version: the picture sits in the top-right corner, the first four braille lines are slightly shorter beside it and the first one starts indented, and nine full-width lines fill the rest of the page." width="720"/>
</div>

**The tactile shape library is hand-drawn, not clip art.** One hundred and thirty-two filled silhouettes (animals, fairy-tale figures, everyday objects, weather and sky, fruit, sport, school, music), each in a flat view from the side, the front or above, with strokes of at least 2.5 mm and gaps of at least 3 mm at print size. Filled shapes, not outlines: in a study with early blind children, raised-line drawings were the hardest pictures to identify, because they give the fingers few cues and are easy to confuse with the background (Theurel et al. 2013). The relief of a story page is built at 0.4 mm, the width of the nozzle, and the on-screen preview shows that exact relief, so what a parent sees is what the fingers will meet. Illustrations are matched to a story by whole-word keyword search across Italian and English, covering plurals and diminutives, so "a *lupo*" and "a *wolf*" both correctly summon the same wolf. The pictures were also shown without names to a vision model, and the ones it took for something else were drawn again. That says they look right; whether they feel right is for blind readers to say.

**Everything is free, permanently, by construction, not as a pricing tier.** No step in the pipeline has a paid-only path: speech recognition, story writing, braille translation, illustration, and the 3D file itself are all computed locally or via technology with no usage cost. The only recurring expense is the plastic.

---

## Try it now

Go to [tactbraille.com](https://tactbraille.com). Nothing to install, nothing to configure, no account. To run your own copy, open a terminal in this folder, run `python3 -m http.server 8080` and go to `localhost:8080`.

1. Tap the microphone (or type) and say in one sentence what you would like, in Italian or English: a story, a memory game, labels or collectible cards.
2. Tact writes the story, or prepares the cards and labels, translates everything to braille and picks the tactile pictures.
3. Look at the preview, true to the size it will print at.
4. Download the `.stl` file and print it in PLA or PETG on any FDM printer with a 180 × 180 mm bed and 150 mm of height. The pieces are already standing on their bottom edge: do not lay them down, turn on an 8 mm brim and leave supports off. The [print profiles](print-profiles/) set this for you.

No 3D printer? Every result also comes as a `.brf` braille file for an embosser or a braille display, and as a PDF for swell paper.

**Outside the page.** The same four things can be made from a terminal, or by a model on your own computer, with only [Node](https://nodejs.org) 22: see [`tools/`](tools/README.md).

**Coming soon: a YouTube link.** Paste a link to a public video, a recipe or a lesson, and Tact will make a braille sheet with its steps and numbers, after a person has checked them. On the site a link only says it is coming. On your own computer it already works, from [`tools/`](tools/README.md#from-a-video). [What it will look like](assets/mockups/video-link.svg).

No sign-up, and no single point of failure: the hosted model is an accelerator, not a dependency. Switch it off and the app writes stories in the browser; switch that off too and the reader's own words still become a real braille page. A family that has the file keeps a working tool.

**If you cloned this repository, it works, with one difference worth knowing.** The hosted fast path belongs to this project's own deployment and answers only its own domain, so a clone is declined and the page falls back to generating the story in your browser. That takes a one-time model download, and every other part of Tact behaves identically. It is a deliberate boundary, not a missing feature: one project's free allowance cannot fund everybody's stories. To get sub-second generation on a fork, deploy the small proxy in [`worker/`](worker/) with your own free API key. The README there walks through it in four steps.

---

## Braille standards

Every dimension follows **ISO 17049:2013**, over-built by roughly 20 to 30% to compensate for the way budget FDM printers under-produce small raised features:

| Parameter | Designed | Printed (reference build) | Notes |
|---|---|---|---|
| Dot diameter | 1.6 mm | 1.3 mm | domed profile, never flat |
| Dot height | 0.85 mm | 0.60 mm | cylinder base plus dome cap |
| Illustration relief | 1.0 mm | | 0.15 mm above the dots, so picture and text differ by height alone |
| Dot spacing (within a cell) | 2.5 mm center-to-center | | |
| Cell spacing | 6.0 mm center-to-center | 5.9 mm | |
| Line spacing | 10.0 mm center-to-center | | |
| Base plate | 2 mm | | printed standing up, about 58 g and five and a half hours a page (slicer estimate, PETG, 40 mm/s) |

Printed values come from a single reference print (budget FDM, PLA, measured with a digital caliper on one page), not a multi-printer distribution. Both dot values fall inside the ISO 17049:2013 tolerance band. A blind reader has printed and read a page of the earlier layout, and that feedback shaped the current one (see above). The current layout, and the games, labels and cards, have not been tested by blind readers yet, and test prints are still under way.

<div align="center">
<img src="assets/tact_page_layout_geometry_corner.svg" alt="Dimensioned diagram of the shipped layout: 150x150mm page, four short braille rows of 15 cells beside a 36.8 by 36mm picture zone at origin (103.2, 104) in the top-right corner, and nine full rows of 21 cells below" width="720"/>
</div>

<p align="center"><sub>Dimensioned geometry of the shipped layout. The drawings of the earlier layouts are still in <a href="assets/">assets/</a> for reference.</sub></p>

Italian output is **Grade 1 only**: Italian braille has no contracted form, so this is the correct default rather than a simplification. English defaults to **UEB Grade 1**, the form used for beginning readers before contractions are introduced, and can also be printed in **UEB Grade 2** (contracted) with a switch under the text box, for children who learn contractions from the start.

## Bilingual by design

Italian and English are both first-class from the first commit, not a default language with a translation bolted on. The developer is based in Milan, Italy, and the first real-world partners this project intends to reach are Italian: the Biblioteca Italiana per i Ciechi "Regina Margherita," the Istituto dei Ciechi di Milano, and UICI Lombardia. English exists so the same tool is useful everywhere else on day one.

---

## Hardware

Built around **budget FDM printers** (roughly €50-100: an Ender 3 clone, a Kingroon KP3S, an Elegoo Neptune) rather than a purpose-built braille embosser, because:

- A plastic page can be wiped clean and does not flatten under the fingers the way embossed paper does.
- The same €70 device that prints a page can also print a phone stand or a toy, with no single-purpose hardware purchase required.
- The only cost of a page is its plastic, about 58 g.
- Families and classrooms are far more likely to already own, or be able to justify, a general-purpose 3D printer than a specialized embosser costing three to five times as much.

---

## Tech stack

| Layer | Technology | Why |
|---|---|---|
| Interface | Two HTML pages that share the parts in `ui/`, over a few plain scripts in `core/`, no build step | deploys as static files, nothing to compile; the tests run the same files |
| Speech input | Browser speech recognition | native, free, no key |
| Understanding the sentence | The same hosted models, asked for a short checked list, then fixed rules | a person speaks as they like, and it still works when the cloud does not |
| Story generation | Several hosted models raced behind a key-holding proxy, then an in-browser model over WebGPU, then the reader's own words | a second or two on any device, and still works when the cloud does not |
| braille | Grade 1 rules for IT + EN, signs included, checked against liblouis and the published Italian code | offline, matches the reference cell for cell |
| Games, labels, cards | One [tactile document format](docs/tactile-document.md) for all | a new product only describes its pieces and gets every output |
| Illustration | 452 hand-drawn filled silhouettes, whole-word bilingual matching | tactile-legible, not decorative clip art |
| Page geometry | One shared coordinate system (mm) for preview and export | preview matches print, exactly |
| 3D export | Hand-rolled binary STL writer, closed solids checked by tests | no dependency, full control over dot and picture geometry |
| Other outputs | PDF for swell paper, BRF for embossers | a home without a 3D printer is not left out |
| Hosting | Static file, any web host or none at all | works from `file://`, zero infrastructure |

---

## Status

- [x] Research on audience, standards, and prior art
- [x] Full pipeline running end-to-end, client-side
- [x] In-browser story generation with adaptive model selection and a real (non-demo) offline fallback
- [x] Grade 1 braille translation, Italian and English
- [x] True-to-scale page preview and matching binary STL export
- [x] 452-shape hand-drawn tactile illustration library (filled silhouettes)
- [x] Optional contracted English (UEB Grade 2), braille page numbers, BRF files
- [x] Memory games, labels and collectible cards from one sentence, with STL, swell-paper PDF and BRF
- [x] Sheets to read (recipes, lists, instructions), and a conversation after the first thing is made: add, take away, put it on a card, send it to the display ([D039](docs/decisions.md))
- [ ] Test prints of the 2 mm page, the games, the labels and the cards
- [ ] Independent testing with blind and low-vision readers
- [ ] Partnership conversations with Italian accessibility organizations
- [x] Command line, and tools for a model (MCP), in [`tools/`](tools/README.md)
- [ ] A YouTube link on the site (coming soon; it already works from [`tools/`](tools/README.md#from-a-video))

---

## License

MIT. Free to use, fork, and adapt, including for schools, libraries, and nonprofit organizations. No attribution required, though it's always welcome.

## Organizations this project intends to reach

- Biblioteca Italiana per i Ciechi "Regina Margherita" - Monza
- Istituto dei Ciechi di Milano
- UICI Lombardia (Unione Italiana dei Ciechi e degli Ipovedenti)
- Lega del Filo d'Oro - for the deafblind community, for whom braille is often the only channel

---

## Related work

**[tatto.dev](https://github.com/francescogiuliani87/tatto.dev)** - by **Francesco Giuliani**

An independent fork that rebuilt Tact as a production web application. It replaces the in-browser language model with a fast server-side one, so a story arrives in seconds on any device with no model download; cuts the JavaScript payload by roughly 94%; moves the codebase to TypeScript with a modular architecture and unit tests on the braille tables; adds SEO infrastructure, a reader mode and a responsive navigation; and fixes a bug where the Italian toggle still produced English stories.

The idea of reaching a language model over the network, rather than downloading one into the browser, comes from that work and is the reason Tact now offers the same option. The two projects evolve independently.

---

<div align="center">
<sub>Built on one conviction: a blind child's imagination shouldn't be limited by what a publisher already decided was worth printing.</sub>
</div>
