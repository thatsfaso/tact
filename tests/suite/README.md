# Core test

Runs every story of the paper's evaluation (the 60 in `tests/pictures/cases.json`, each in the braille it was made in) through the whole core in `core/`, and checks:

- **Pages.** The story is split into cards exactly as the live app split it, with the same picture or text-only profile per card.
- **STL.** Every page, built from the common tactile document (`core/tactdoc.js`, see `docs/tactile-document.md`), is byte for byte the recorded one, without a picture and with a test picture. `golden.json` holds the SHA-256 of each.
- **Mesh.** Every one of those files is made of closed solids with their faces turned out (`tests/stl.mjs`).
- **BRF.** Every story's braille file is character for character the same.
- **Swell-paper PDF.** Each file is well formed, holds one black dot per braille dot and one filled block per raised block, and draws nothing outside the card.
- No page's braille runs past its last line, and a document survives JSON.

```bash
node tests/suite/check.mjs
```

It runs on GitHub at every push, with the braille and picture tests. `golden.json` was made from `index.html` at commit 2ed8f93; it changes only when the printed output is meant to change. It did once, in December 2026: the braille dot had its faces turned in and became a closed solid. Before recording the new hashes, every page was compared with the old one: same corners, same triangles, only their direction changed.
