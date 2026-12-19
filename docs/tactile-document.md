# Tactile document format

**Status: draft, version 1.** Field names and the list of element types are a proposal, to be confirmed before other modules are built on it. The code is in `core/tactdoc.js`; the tests are `tests/suite/check.mjs` (stories), `tests/memory/check.mjs`, `tests/labels/check.mjs` and `tests/cards/check.mjs`.

Every tactile thing Tact makes is described the same way: a story, a memory game, a set of cards, a sheet of labels. A module fills in a document; the core lays it out and exports it. A new module only writes the document and gets every output for free:

| Output | Function | What it is |
|---|---|---|
| STL | `TACT.doc.toSTL(doc, page, reliefs)` | one plate per page, for a home FDM printer |
| STL, several cards | `TACT.doc.toSTLPlate(doc, pages, reliefs, { bed_mm })` | cards or labels on one bed (`platePlan` says which) |
| Swell-paper PDF | `TACT.doc.toSwellPDF(doc, reliefs)` | as many pages as fit on each A4 sheet, for microcapsule paper and a fuser |
| BRF | `TACT.doc.toBRF(doc)` | the braille text, 40-cell lines, for an embosser or Duxbury |
| Preview | `TACT.doc.toSVG(doc, page, reliefs)` | the page seen from the front, for the interface; `{ face: 'back' }` for the other side of a card |

`TACT.doc.check(doc, reliefs)` lists what a program can find wrong before printing:
- braille that does not fit its lines;
- braille closer than 3 mm to a picture or to print;
- print closer than 1 mm to a picture, or with capitals under 3 mm (a very long label);
- anything raised closer than 3 mm to the edge or to a cut corner.

All of them read the same geometry (`TACT.doc.renderPage`), so the PDF and the print can never disagree.

## Coordinates

Millimetres, origin at the bottom left of the page, y up, as in `docs/page-format-spec.md`. The braille geometry is Tact's own and is the same for every document (dot 1.6 mm, dot spacing 2.5 mm, cell 6.0 mm, line 10.0 mm, `docs/stl-geometry-spec.md`); a document says where braille goes, not how big it is.

## Document

```json
{
  "version": 1,
  "module": "story",
  "language": "en",
  "braille_grade": 1,
  "title": "paper boat",
  "source": { "kind": "idea", "text": "two friends and a paper boat" },
  "review": { "status": "pending" },
  "pages": [ ... ]
}
```

| Field | Meaning |
|---|---|
| `version` | format version, 1 |
| `module` | `story`, `memory`, `labels`, `cards`, `sheet` (with `on`: `card` or `paper`), `art`, and later `exhibit` |
| `language` | `it` or `en` |
| `braille_grade` | 1 (uncontracted) or 2 (contracted English, liblouis) |
| `title` | short name, printed in light grey in the PDF footer |
| `source` | where the content came from: `kind` (idea, video, pdf, photo, voice) and `text`; later a time or page reference, for checking the result against the source |
| `print` | optional, `{ "orientation": "standing" }`: see Standing up, below |
| `series` | collectible cards: `id` and `total`, how many cards the series has |
| `review` | human review: `pending`, `approved`, `corrected`. Nothing is ready to print before a person approves it |

## Page

```json
{
  "number": 1,
  "size_mm": [150, 150],
  "corner_radius_mm": 10,
  "elements": [ ... ],
  "visual_layer": []
}
```

Optional:
- `thickness_mm`: the plate (default 2, the story page).
- `cut_corner_mm`: the top-right corner cut straight, which tells which way is up when cards are shuffled (memory cards and labels: 7 mm on a 2 mm plate).
- `holes`: openings through the plate, so far `{ "type": "slot", "x_mm", "y_mm", "w_mm", "h_mm" }`, a rounded slot centred on x, y (the elastic slots of a label). Raised parts keep 2 mm from a hole, a hole 3 mm from the edge.

- `back`: `{ "elements": [ ... ] }`, the other face of a collectible card. Its coordinates are those of someone looking at the back: origin at its bottom left, so the cut corner is at the top left. The plate, the corner and the holes are shared.

Pages of one document may have different sizes (labels are as long as their word); plates and A4 sheets are then filled row by row.

`visual_layer` is reserved. What sighted players read is printed in relief, in the same colour, as a `print` element: one filament, the relief does it all.

## Elements

Drawn in order.

**Braille**, from text or from given cells:

```json
{ "type": "braille", "role": "body", "text": "Two friends folded...", "paragraph": "start",
  "x_mm": 10, "y_mm": 135, "line_widths": [15, 15, 15, 15, 21, 21, 21, 21, 21, 21, 21, 21, 16], "indent_cells": 2 }
{ "type": "braille", "role": "page_number", "cells": [[3, 4, 5, 6], [1]], "x_mm": 124, "y_mm": 15, "line_widths": [2] }
```

- `x_mm`, `y_mm`: bottom left of the first cell of the first line.
- `line_widths`: cells per line, top to bottom; the element has as many lines as entries. Text is word-wrapped exactly as on a story page; text that does not fit is reported (`renderPage(...).overflow`) and not printed.
- `text` is translated with the document's language and grade; `cells` (dot numbers per cell) is printed as given.
- `hang_cells`: optional, every line after the first starts this many cells in, also in the BRF; `line_widths` already counts it. `space_before`: an empty line before it in the BRF.
- `role`: `body` text goes into the BRF; `page_number` and `number` never do. Games, cards and labels put every other braille element on its own line.
- `paragraph`: `start` opens a paragraph in the BRF (cell 3); `continue` joins the previous one, as a story does across its pages, so a capital or number that spans a page break is translated as in one text.

**Shape**, a picture from the library:

```json
{ "type": "shape", "shape": "boat_sailboat", "src": "shapes/vehicles/boat_sailboat.svg",
  "x_mm": 103.2, "y_mm": 104, "w_mm": 36.8, "h_mm": 36, "height_mm": 1 }
```

The SVG is drawn at the size of the element, without stretching it, and its edge is followed as a smooth curve (`core/outline.js`, sampled every 0.1 mm), which the page does with a canvas and `tools/` with its own drawing engine. The story page in the app keeps its own picture, made of 0.4 mm blocks. `await TACT.doc.resolveReliefs(doc)` returns the outlines, keyed `"page:element"` (`"page:back:element"` on a back), to pass to the exporters.

**Print**, capitals for sighted players, raised strokes of a single-stroke sans (`core/lettering.js`), lower than the braille dots:

```json
{ "type": "print", "text": "mela", "x_mm": 35, "y_mm": 23, "cap_mm": 5.5, "align": "center" }
```

`x_mm`, `y_mm`: the anchor on the baseline; `cap_mm`: height of a capital; the stroke is 18% of it and rises 0.5 mm. It draws A to Z, the Italian accented capitals, the digits, and `- ' . , : ! ? " ( ) / & + = % ° €`; for any other sign `check` reports `print_char`. On swell paper the strokes are black and swell like the braille.

**Relief blocks**, raised rectangles given directly (a picture traced from a photo or drawn by a module):

```json
{ "type": "relief_blocks", "blocks": [x0, y0, x1, y1, ...], "height_mm": 1 }
```

## Standing up

Story pages, memory cards, labels and collectible cards are laid out on the print bed standing on their bottom edge: the dots come out rounder, and a card can be raised on both faces. `platePlan` fills the bed (150 × 150 mm unless told otherwise) in rows 10 mm apart, at most 8 pieces a plate, because one that comes loose can spoil the others. The pieces are 2 mm thick and up to 100 mm high (a story page is 150 mm), so they need a brim, which is set in the slicer. `{ orientation: 'flat' }` lays them down instead; a card with a raised back always stands. A story page has a file of its own, made by `TACT.generateSTL` in `core/print.js` and identical to the one made from its document. None of these plates has been printed yet.

## Downloads

`core/files.js` turns a document into the files a person saves: `TACT.files.stl(doc, reliefs)` (one `.stl`, or a `.zip` with one per plate when there are several), `pdf`, `brf`, each `{ name, bytes, type }`, and `save(file)`. Tested by `tests/files/check.mjs`.

## Swell-paper PDF

Pages are placed at full size on A4 sheets, as many as fit inside 15 mm margins with 10 mm between them (one story page, six memory cards, four collectible cards), 20 mm from the top. Collectible cards take two sheets, the fronts and the backs, with each back placed behind its front, so the two can be glued back to back and cut. Cards have a dashed cutting line. Braille dots are black circles of 1.5 mm, the size used on swell paper, at the same spacing as the print; pictures are their raised blocks, filled black. The card outline (a cutting guide) and the footer are light grey, which swells much less than black, but by how much depends on the paper and the fuser: check one sheet before printing a batch. It has not yet been printed on swell paper or read by a blind reader.

## From a story

`TACT.doc.fromStory(pages, { language, grade, idea, title })`, where each page is `{ text, illustrated, shape, src }` as the app decides them (`buildPages`, `pageIsIllustrated`). `tests/suite/check.mjs` checks, on the 60 stories of the paper's evaluation, that the STL of every page and the BRF of every story built through the document are the recorded ones: what the app made before the core moved into `core/`, with two changes since, the corrected braille dot (see Braille dots below) and the 2 mm page standing on its edge. It also checks that the file the app downloads is the same.

## Memory game

`TACT.memory.fromRequest(TACT.request.read(sentence))` or `TACT.memory.build({ topic, pairs, language })`. The topic picks a theme (fruit, farm, sea, forest, garden, fairy tales, sky, vehicles, toys, Christmas, animals, nature, sport, school, music), a list of library pictures chosen to feel different from each other, each with its word in Italian and English. A topic with no theme is refused with the list of themes, so the interface can ask. Each card is the one in `assets/mockups/memory.svg`: 70 × 70 mm, 2 mm plate, cut corner, picture, the word in raised capitals and in braille at the bottom left, up to 10 cells a line; a longer word goes on two lines with a braille hyphen. `tests/memory/check.mjs` builds every theme in both languages through every output.

## Labels

`TACT.labels.fromRequest(TACT.request.read(sentence))` or `TACT.labels.build({ items, topic, language })`. One label per word or phrase, as in `assets/mockups/labels.svg`: 26 mm high, 50 to 150 mm long as the text needs, 2 mm plate, cut corner, a slot for an elastic band at each end, the text in raised capitals above and in braille below, both centred between the slots (the mockup had them on the left). A text longer than 21 cells wraps onto more braille lines and the label grows 10 mm a line; accented capitals, which are taller, make the print slightly smaller. A sentence can be spoken: asking words ("ehm, creami"), pauses and lists without commas are read (`core/request.js`), and when the words had to be guessed the request is marked `unsure`, so the interface shows them first. With a topic and no words nothing is made: the interface asks, and for spices, kitchen and bathroom it can offer a list to confirm.

## Collectible cards

`TACT.cards.fromRequest(TACT.request.read(sentence))` or `TACT.cards.build({ topic, count, language })`. The topic picks a series (forest, farm, sea, insects, garden, fruit, sport, school, music, vehicles, fairy tales, sky, animals), or the cards named in it ("carte della volpe e del gufo"). A topic with no series is refused with the list, so the interface can ask. Each card is the one in `assets/mockups/collectible.svg`, 70 × 100 mm on a 2 mm plate:
- front: a picture up to 54 × 56 mm, the name in raised capitals and in braille at the bottom left, up to 10 cells a line and two lines;
- back: three facts in up to 7 lines of 9 cells, the number in print at the bottom left and in braille at the bottom right.

The facts of the series are in `core/cards.js`, in Italian and English. They are elementary and were read through once by the author of Tact, not by a teacher. `build({ cards: [{ name, shape, facts }] })` makes cards from anyone's own words; facts that do not fit are reported by `check`, not cut silently. `tests/cards/check.mjs` builds every series in both languages through every output.

## Braille dots

Every module prints the same dot (`docs/stl-geometry-spec.md`, `TACT.mesh.dot`), a closed solid with its faces turned out. Until December 2026 its faces were turned in and its tip the other way. The corners and triangles are the same as before, only their direction changed. `tests/stl.mjs` checks that every STL, stories included, is made of closed solids.
