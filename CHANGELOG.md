# Changelog

The main changes to Tact. The reasons are in [docs/decisions.md](docs/decisions.md).

## Unreleased

### Added
- **Tact goes on talking.** After the first thing is made, the same box and the same microphone take the next sentence: "add salt", "take away the coffee", "put it on a card", "send it to my display", "yes". Tact does one thing at a time, says what it measured (names, millimetres, braille lines, hours of printing), asks before a print of more than two hours, and says what it cannot do. A voice is answered aloud, a typed sentence in writing. It never states a price or grams. After a story it goes on too: send it to the display, how long it takes, read it again, or "add a dragon", which writes another story with the dragon in it. In Tact Art the board still changes with its own words, and now "print it in 3D", "how long does it take" and a request for labels or a game work there as well.
- **Sheets on the site**: "a sheet for bread: flour 500 g, water 350 ml" becomes braille for a display, an embosser or swell paper, or a small plastic card.
- **Tact Art** ([tactbraille.com/art](https://tactbraille.com/art)), a page for tactile pictures. The first page leads there with one line, "Feeling artsy? Try Tact Art".
- **Exhibition pieces.** A line drawing, also as a photo of the sheet, becomes a relief with a caption in raised letters and braille. Tact measures the lines and says which are too thin or too close for the fingers; it makes them thicker only if you ask. The drawing stays on your computer.
- **Tactile pictures made by speaking.** "A picture with a boat on the sea and the moon" becomes a raised board of up to six things. Then you change it in your own words, "the moon larger, on the left", until you decide it is finished. Tact says what is on the board and where, measured on the board itself.
- **320 new pictures, 452 in all**: giraffe, octopus, pirate, teacher, tractor, church, pizza, telescope and many more, for tactile pictures, games, cards and stories. Each was shown without its name; the fourteen that were taken for something else were redrawn.
- Stories also come as a PDF for swell paper.
- Tact from the command line and as tools for a model, in `tools/`.

- **Sheets**: braille to look things up in, on A4 paper or on a small plastic card (`tools/`).
- **From a video to braille, on your own computer** (`tools/`, first version): a recipe becomes a full braille sheet and a card with the amounts, a programming tutorial becomes a file with the code and a braille sheet with the explanation. A person checks the texts before anything is made. It also takes a public YouTube link: with a Gemini API key the link goes to Gemini as it is and nothing is downloaded (under a minute for a five-minute video); without one, the video is fetched small with yt-dlp, read and deleted. On the site a pasted YouTube link says it is coming soon ([the screens](assets/mockups/video-link.svg)), and the project page explains what is coming.
- **Tact in 87 seconds**, a short video on the project page, with a voice and English captions.

### Fixed
- **A large video goes in parts.** Without a Gemini key, a video over 20 MB, like a 13-minute recipe of 60 MB, went unread by the command line. Now it is cut into parts of that size, in order, without touching its quality.
- **Tact Art composes a scene**: the sea at the bottom, the sky at the top, things on one line in between, who is on a boat in the boat. Before, new things went to the nearest free spot.
- **"The sea" and "a sky" always work in Tact Art.** Sometimes it answered that it had no picture for them. Places and hours are now drawn with the pictures there are: waves, moon and stars, trees, flowers. When the board is full, Tact offers to take away a star to make room.
- Tact Art: a boat comes with the sea under it, and Tact says how to take it away. Nothing else is added unless you ask for it.
- Tact Art: "Hear it again" reads the words on the screen, and while you speak the box shows what is heard.
- The pages open in the language of the browser, or in the last one chosen. The microphone listens in that language: an address without a language used to open, and to listen, in English.
- **Signs are written in braille.** `%`, `+`, `=`, `&`, `@`, `€`, `°`, `×` and others were left as blank spaces, so a label "cocoa 70%" read "cocoa 70". Italian follows the published Italian code, English follows UEB.
- A character that has no braille, such as an emoji, still leaves a blank space, and now the page says which one it is.
- English passages in capitals are marked correctly when a number or a sign stands between the words.
- The raised letters on labels and cards now include `% ° / & + = € , : ( ) ! ? "`, and the curly apostrophe that phones write.
- "1/2 litre", "C++", "1,5 kg", "8:30", "CD/DVD" and "D3+K2" in a list of labels are no longer split in two.
- The tactile checks no longer report a story's picture as too close to its text.

## 2026-12-19

### Added
- **Memory games, labels and collectible cards**, asked for in the same sentence box as stories. Each comes as an STL for the 3D printer, a PDF for swell paper and a BRF for an embosser.
- **Understanding.** Hosted models read the sentence, typed or spoken, and fixed rules take over when none answers.
- **39 new pictures**: fruit, sport, school and music. The library now has 132.
- The text box shows ideas that keep changing, 42 in each language.
- A common format for everything tactile, checks on every mesh, and design rules for the interface, all run at every push.

### Changed
- **The story page is 2 mm thick and its file has it standing on its bottom edge.** It was 0.5 mm and lay flat. Turn on an 8 mm brim, leave supports off. The print profiles are updated.
- 19 pictures redrawn to be easier to recognise.
- `index.html` is lighter: its core moved into plain scripts in `core/`.

### Fixed
- Braille dots are closed solids with their faces turned out.

## 2026-11-11
- Third version of the paper (`paper/v3/`).

## 2026-10-26 to 2026-11
- The picture moves to the top-right corner, and every drawing becomes a filled silhouette.
- Braille page numbers, BRF files, optional contracted English (UEB Grade 2).
- Uncontracted braille follows liblouis in both languages.

## 2026-09-11
- Full-width braille lines, with the picture in a band at the bottom.

## 2026-07-01
- Square 150 × 150 mm page with a preview true to scale.
