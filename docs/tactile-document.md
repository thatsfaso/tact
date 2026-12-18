# Tactile document format

**Status: draft, version 1.** Field names and the list of element types are a proposal, to be confirmed before other modules are built on it. The code is in `core/tactdoc.js`; the test is `tests/suite/check.mjs`.

Every tactile thing Tact makes is described the same way: a story, a memory game, a set of cards, a sheet of labels. A module fills in a document; the core lays it out and exports it. A new module only writes the document and gets every output for free:

| Output | Function | What it is |
|---|---|---|
| STL | `TACT.doc.toSTL(doc, page, reliefs)` | one plate per page, for a home FDM printer |
| Swell-paper PDF | `TACT.doc.toSwellPDF(doc, reliefs)` | one A4 sheet per page, for microcapsule paper and a fuser |
| BRF | `TACT.doc.toBRF(doc)` | the braille text, 40-cell lines, for an embosser or Duxbury |

All three read the same geometry (`TACT.doc.renderPage`), so the PDF and the print can never disagree.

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
| `module` | `story`, and later `game`, `card`, `label`, `exhibit`, `art`, `tutorial` |
| `language` | `it` or `en` |
| `braille_grade` | 1 (uncontracted) or 2 (contracted English, liblouis) |
| `title` | short name, printed in light grey in the PDF footer |
| `source` | where the content came from: `kind` (idea, video, pdf, photo, voice) and `text`; later a time or page reference, for checking the result against the source |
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

`visual_layer` is reserved for text and pictures meant for sighted readers (games and cards played by blind and sighted players together). The exporters do not draw it yet.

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
- `role`: `body` text goes into the BRF; other roles (`page_number`, `label`) do not.
- `paragraph`: `start` opens a paragraph in the BRF (cell 3); `continue` joins the previous one, as a story does across its pages, so a capital or number that spans a page break is translated as in one text.

**Shape**, a picture from the library:

```json
{ "type": "shape", "shape": "boat_sailboat", "src": "shapes/vehicles/boat_sailboat.svg",
  "x_mm": 103.2, "y_mm": 104, "w_mm": 36.8, "h_mm": 36, "height_mm": 1 }
```

The SVG is turned into raised blocks by the same code that prints a story picture (`reliefFromSvg`, 0.4 mm per pixel), which needs a browser canvas: `await TACT.doc.resolveReliefs(doc)` returns them, keyed `"page:element"`, and is passed to the exporters.

**Relief blocks**, raised rectangles given directly (a picture traced from a photo or drawn by a module):

```json
{ "type": "relief_blocks", "blocks": [x0, y0, x1, y1, ...], "height_mm": 1 }
```

## Swell-paper PDF

Each page is placed at full size on an A4 sheet, centred, 20 mm from the top. Braille dots are black circles of 1.5 mm, the size used on swell paper, at the same spacing as the print; pictures are their raised blocks, filled black. The card outline (a cutting guide) and the footer are light grey, which swells much less than black, but by how much depends on the paper and the fuser: check one sheet before printing a batch. It has not yet been printed on swell paper or read by a blind reader.

## From a story

`TACT.doc.fromStory(pages, { language, grade, idea, title })`, where each page is `{ text, illustrated, shape, src }` as the app decides them (`buildPages`, `pageIsIllustrated`). `tests/suite/check.mjs` checks, on the 60 stories of the paper's evaluation, that the STL of every page and the BRF of every story built through the document are byte for byte what the app made before the core moved into `core/`.
