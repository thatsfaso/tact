# Shape Library Format

**Status: v2.0 — tactile silhouettes (filled, flat view), see "Tactile rules".**

The shape library is TACT's most community-extensible component. This document defines every constraint a shape file must satisfy, the `index.json` contract, how the app chooses a picture, and how contributors add new shapes.

---

## Directory Structure

```
shapes/
├── index.json          ← Machine-readable catalogue (all shapes, all metadata)
├── animals/
│   ├── cat_sitting.svg
│   ├── cat_standing.svg
│   ├── dog_sitting.svg
│   └── ...
├── vehicles/
│   ├── boat_small.svg
│   ├── boat_sailboat.svg
│   └── ...
├── nature/
│   ├── tree_simple.svg
│   ├── flower_simple.svg
│   └── ...
├── buildings/
│   ├── house_simple.svg
│   └── ...
├── people/
│   ├── person_standing.svg
│   └── ...
└── objects/
    ├── book.svg
    └── ...
```

The path of every shape file is `shapes/{category}/{name}.svg`. The `name` must exactly match the `name` field in `index.json`.

---

## SVG File Requirements

Every shape file must satisfy all of the following. Files that fail are rejected from the library.

### Coordinate system

- **viewBox:** always `"0 0 200 200"` — no exceptions. This gives a 200×200 unit canvas. 1 unit = 1mm when rendered at 200mm × 200mm (the illustration zone max size). Scaling down to 40mm×40mm means 1 unit = 0.2mm.
- **Width/height attributes:** omit entirely — let the consumer control size via CSS/SVG transforms.

### Tactile rules (v2, all shapes)

Every shape is printed cropped to its own drawing, with its longest side at about 37 mm in the top-right corner of the page, so **1 unit is roughly 0.2 mm**. The rules below are written for that size. They come from the first print read by a blind reader, who could not tell what the old outline drawing showed, and from Theurel et al. (2013), where early blind children identified raised-line drawings least well (27% against 36% for textured pictures), and the authors trace this to outlines giving few cues and being confused with the background.

- **Filled surfaces, not outlines.** The body of the thing is a solid black region (`fill="#000000"`). The silhouette carries the identity: ears, tail, legs, wheels, crown points.
- **Flat view.** Animals and vehicles from the side, or from above when that is the view people know (turtle, airplane); people, buildings and objects from the front. No perspective, no three-quarter views, no foreshortening.
- **Strokes at least 12 units** (about 2.5 mm). Use strokes only for parts that are naturally thin: legs of a bird, a string, a staff, rays.
- **Gaps and holes at least 14 units** (about 3 mm), and white grooves 16 units. Anything closer merges under a fingertip and under the nozzle.
- **Holes and grooves are drawn in white** (`fill="#ffffff"` or a white stroke) on top of the black body: an eye, a window, a door, spots, a seam. White is read as "no relief".
- **Few details.** No faces on small heads, no fingers, no text. If a detail is under the size limits, leave it out rather than shrink it.
- **No dashes, gradients, opacity or text.**

The relief is built at 0.4 mm per pixel (the width of a standard nozzle), so curves print smooth. The on-screen preview shows that same bitmap, not the vector drawing, so what a parent sees is what the fingers will meet.

### Complexity limit

- Keep it to about 16 distinct elements per file (a snowflake with its branches is the upper bound). More pieces than that stop reading as one thing under a fingertip.
- Maximum total path node count: 400. Excessive nodes cause large STL files and slow slicing.

### File metadata

Every SVG must include this comment block as the second line (after `<svg ...>`):

```xml
<!-- TACT shape: {name} | category: {category} | license: CC0 | source: {url} -->
```

---

## `index.json` Schema

`shapes/index.json` is the machine-readable catalogue. The app itself reads the list in `core/pictures.js` (`SHAPE_PATHS`, `MORE_PICTURES`), so a new shape goes in both.

### Top-level structure

```json
{
  "version": "2.0",
  "updated": "2026-12-19",
  "shapes": [ /* ShapeEntry[] */ ]
}
```

### ShapeEntry

```json
{
  "name": "cat_sitting",
  "file": "animals/cat_sitting.svg",
  "category": "animals",
  "tags": ["cat", "animal", "pet", "sitting", "domestic", "furry"],
  "description": "Cat in a sitting position, front view. Clear ear silhouette, tail curled beside the body.",
  "natural_width_mm": 45,
  "natural_height_mm": 55,
  "has_fill": true,
  "source_url": "",
  "license": "CC0"
}
```

| Field | Type | Required | Notes |
|---|---|---|---|
| `name` | string | yes | Snake_case. Matches the SVG filename (without `.svg`). |
| `file` | string | yes | Relative path from `shapes/`: `{category}/{name}.svg`. |
| `category` | string | yes | One of: `animals`, `vehicles`, `nature`, `buildings`, `people`, `food`, `sport`, `school`, `music`, `objects`. |
| `tags` | string[] | yes | 3–10 lowercase single-word tags. Include synonyms. |
| `description` | string | yes | 1–2 sentences. Describe the visual appearance precisely — what is visible, what orientation, what detail is present or absent. |
| `natural_width_mm` | number | yes | The intended print width at scale 1.0, in mm. Used by the renderer to compute scale factors. |
| `natural_height_mm` | number | yes | The intended print height at scale 1.0, in mm. |
| `has_fill` | boolean | yes | `true` for every shape since v2 (filled silhouettes). `false` only marked the old outline drawings. |
| `source_url` | string | yes | URL to the original CC0 source file, empty for a shape drawn by hand for Tact. |
| `license` | string | yes | Always `"CC0"`. |

### Categories

| Category | What belongs here |
|---|---|
| `animals` | Any animal or creature, real or fictional (incl. dragon, unicorn) |
| `vehicles` | Boats, cars, planes, trains, rockets, bikes |
| `nature` | Trees, flowers, sun, moon, stars, clouds, mountains, water, rainbow, snowflake |
| `buildings` | Houses, castles, lighthouses, towers, bridges |
| `people` | Human & fairy-tale figures, trades, parts of the body — princess, king, queen, witch, wizard, fairy, mermaid, knight, ghost |
| `food` | Fruit, vegetables, bread, sweets, dishes |
| `sport` | Equipment and prizes: racket, goal, whistle, trophy |
| `school` | Pencil, scissors, ruler, backpack, globe, clock |
| `music` | Instruments, microphone, note |
| `objects` | Hats, books, crowns, food, tools, toys, magic wand, sword, lantern, gift… |

### Current catalogue (452 shapes)

The library shipped with TACT is **hand-crafted filled silhouettes** (quality bar: the cat). It was expanded from a study of the most-cited subjects in children's fairy/bedtime stories. `shapes/index.json` is authoritative; `shapes/{category}/{name}.svg` are the files.

**Shape selection (browser):** the illustration for a page is chosen from the story text by `pickShapeFromText` in `core/pictures.js`, using **whole-word** keyword matching (a keyword must equal a full word — so "mare"/sea never matches "re"/king) with comprehensive Italian + English lists (singular, plural, common diminutives) for every shape. Unmatched text falls back to `star`. Pictures that a story would call by chance ("he opened the door") have no story keywords: they are for tactile pictures, games and cards.

**Adding a picture:** one line in `MORE_PICTURES` in `core/pictures.js` holds its folder, its words in Italian and English with plurals (the first is its name, two words are fine), its size next to an animal or a person, and `'story'` if its words may choose the picture of a story page. `node tests/pictures/check.mjs` checks that every word asks for one picture only.

**Note:** every shape in the library is hand-crafted. The early parametric generator has been removed from the repository — edit the SVGs directly.

---

## Can it be recognised?

In December 2026 the 132 drawings of the library at that time were shown, numbered and without names, to a vision model that was asked what each one looked like. The ones it took for something else (a child read as a monkey, a ruler as a comb, a goal as a fence) were redrawn and shown again, mixed with others. It is worth doing for every new shape: it costs a minute and catches drawings that only their author understands. It says how a drawing looks, not how it feels: only a blind reader with the print in hand can say that.

---

## Contributor Quality Checklist

Before opening a GitHub PR to add a shape, verify all of the following:

- [ ] File is in the correct `shapes/{category}/` directory
- [ ] Filename is `{name}.svg` matching exactly the `index.json` `name` field
- [ ] viewBox is exactly `"0 0 200 200"`
- [ ] No `width` or `height` attributes on the `<svg>` element
- [ ] The body is a filled silhouette in a flat view (side or front), not an outline
- [ ] All strokes ≥ 12 units wide, round caps and joins
- [ ] Gaps and holes ≥ 14 units, white grooves ≥ 16 units
- [ ] No text, image, use, gradient, filter, mask, or clip-path elements
- [ ] All paths are closed where possible
- [ ] Checked in the result preview, which shows the printed relief bitmap: nothing thin, nothing merged
- [ ] Total path node count ≤ 400
- [ ] Comment metadata line present as second line of SVG
- [ ] `index.json` entry added with all required fields, and the shape added to `MORE_PICTURES` in `core/pictures.js`
- [ ] Someone who has not been told what it is says what it is
- [ ] Source is CC0, URL provided, or drawn by hand for Tact
- [ ] Printed a test STL at 100mm size on a budget FDM (or verified with a tactile graphics expert)

---

## Contribution Process

1. Fork the TACT repository
2. Draw the shape, or bring a CC0 source to the rules above
3. Verify the quality checklist above
4. Add the `index.json` entry (in alphabetical order within the category)
5. Open a PR with title: `shape: add {name} ({category})`
6. The PR description must include: a photo or screenshot of the cleaned SVG, the CC0 source URL, and any notes about the shape's tactile properties
