# Tact outside the page

The same core as the site, for a terminal and for a model on your own computer. Needs Node 22 and nothing else. Nothing is sent anywhere.

## From a terminal

```bash
node tools/tact.mjs labels "sale, pepe, limoni" --title cucina
node tools/tact.mjs memory frutta
node tools/tact.mjs cards "forest animals" --lang en
node tools/tact.mjs story my-story.txt --title "the hedgehog" --lang en --picture hedgehog
node tools/tact.mjs pictures sport
```

Files go in `tact-files/`, or where `--out` says: `.stl` for a 3D printer, `.pdf` for swell paper, `.brf` for an embosser or a braille display (`--formats pdf,brf` for only some). `--preview` adds a picture of each piece, `--grade 2` uses contracted English. Every command says how much plastic and time it takes, and what did not fit.

It does not write stories: that is for you, or for the model you use.

## For a model

`node tools/tact.mjs mcp <folder for the files>` is an [MCP](https://modelcontextprotocol.io) server, which many assistants can use. With the Antigravity CLI, from this folder:

```bash
agy mcp add tact node "$PWD/tools/tact.mjs" mcp "$HOME/Desktop/tact-files"
```

Then ask in your own words: "three cards about musical instruments for a six year old". The model looks for pictures, writes the words, looks at the preview and says what it made. It can only write in that folder, it is told to save only after you say yes, and it never prints.

| Tool | What it does |
|---|---|
| `find_pictures` | searches the library, in Italian or English |
| `make_story`, `make_labels`, `make_memory`, `make_cards` | lay out the piece, check it, say what it costs and what did not fit |
| `preview` | a picture of a piece, front or back |
| `save` | writes the files |

Pictures are drawn by `raster.mjs`, with smooth edges as on the cards; the story page of the site draws its picture in 0.4 mm steps. Otherwise the files are the same. Tested by `tests/tools/check.mjs`. The time is an estimate for a slow printer (see `cost` in `make.mjs`).
