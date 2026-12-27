# Tact outside the page

The same core as the site, for a terminal and for a model on your own computer. Needs Node 22 and nothing else. Nothing is sent anywhere, except by `video` (below).

## From a terminal

```bash
node tools/tact.mjs labels "sale, pepe, limoni" --title cucina
node tools/tact.mjs memory frutta
node tools/tact.mjs cards "forest animals" --lang en
node tools/tact.mjs story my-story.txt --title "the hedgehog" --lang en --picture hedgehog
node tools/tact.mjs art "a boat on the sea with the moon" --title "night sea" --lang en
node tools/tact.mjs sheet recipe.txt --lang en
node tools/tact.mjs pictures sport
```

Files go in `tact-files/`, or where `--out` says: `.stl` for a 3D printer, `.pdf` for swell paper, `.brf` for an embosser or a braille display (`--formats pdf,brf` for only some). `--preview` adds a picture of each piece, `--grade 2` uses contracted English. Every command says how much plastic and time it takes, and what did not fit.

It does not write stories: that is for you, or for the model you use.

A sheet is braille to look things up in: one thing a line, the first line is the title, an empty line before each part. It comes as a PDF for swell paper and a BRF. With `--card` it is a small plastic card, at most 13 lines.

## From a video

```bash
node tools/tact.mjs video recipe.mp4 --lang en
node tools/tact.mjs video "https://www.youtube.com/watch?v=..."
```

This is a first version, tried on short videos made for the purpose and on three public YouTube videos (a recipe, a maths lesson, a history lesson). **The video is seen by Google**: do not use videos of children, or of people who have not agreed.

- **A YouTube link, with a Gemini API key** (`GEMINI_API_KEY`, from [Google AI Studio](https://aistudio.google.com/apikey)): the link goes to Gemini as it is and Google reads the video itself. Nothing is downloaded, and a five-minute video takes under a minute. Only public videos can be read. The model is `gemini-3.5-flash` (`TACT_VIDEO_API_MODEL` to change it).
- **Otherwise**, the Antigravity command line (`agy`), signed in with your own Google account, and your weekly allowance. A file on this computer is copied for it; a YouTube link needs [yt-dlp](https://github.com/yt-dlp/yt-dlp), which fetches the video small (360p, up to 30 minutes), and the video is deleted after. A five-minute video takes about twelve minutes. A video larger than 20 MB (a long one, or one with a lot of movement) is cut into parts of that size, without touching its quality, and read in order: on a Mac with `avconvert`, which every Mac has, elsewhere with [ffmpeg](https://ffmpeg.org).

On [tactbraille.com](https://tactbraille.com) a link is not read yet: it says it is coming soon ([the screens it will have](../assets/mockups/video-link.svg), and why it waits in [D038](../docs/decisions.md)).

1. Gemini watches the video and lists what is in it: things, amounts, steps, exact code, what is pointed at without being said, what is missing.
2. It watches again and answers questions about each number, without being told its first answers.
3. Tact writes plain texts to read and correct: `check.txt` (start here), `sheet.txt`, `card.txt` for things made with the hands, and the code as files.
4. Where the two looks differ, or the voice and the screen disagree, the line says `??` with both values. Write the right one. `sheet` refuses a text that still has `??`.
5. `node tools/tact.mjs sheet .../sheet.txt` makes the files to print. Nothing is made before you run it.

Two looks can agree and still be wrong. For a medicine, an allergy or an electrical repair, check every number on the video itself. Code is never run and never put in braille: a screen reader or a braille display reads the file exactly.

## For a model

`node tools/tact.mjs mcp <folder for the files>` is an [MCP](https://modelcontextprotocol.io) server, which many assistants can use. With the Antigravity CLI, from this folder:

```bash
agy mcp add tact node "$PWD/tools/tact.mjs" mcp "$HOME/Desktop/tact-files"
```

Then ask in your own words: "three cards about musical instruments for a six year old". The model looks for pictures, writes the words, looks at the preview and says what it made. It can only write in that folder, it is told to save only after you say yes, and it never prints.

| Tool | What it does |
|---|---|
| `find_pictures` | searches the library, in Italian or English |
| `make_story`, `make_labels`, `make_memory`, `make_cards`, `make_sheet`, `make_art` | lay out the piece, check it, say what it costs and what did not fit |
| `change_art` | changes a tactile picture and says in words what is where; the rest does not move |
| `preview` | a picture of a piece, front or back |
| `save` | writes the files |

Pictures are drawn by `raster.mjs`, with smooth edges as on the cards; the story page of the site draws its picture in 0.4 mm steps. Otherwise the files are the same. Tested by `tests/tools/check.mjs` and `tests/video/check.mjs`. The time is an estimate for a slow printer (see `cost` in `make.mjs`).
