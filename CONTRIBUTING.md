# Contributing

Thanks for your interest in Tact. What to know before changing something:

- **No build step.** `index.html` and `art.html` (Tact Art) load the same parts from `ui/` and a few plain scripts from `core/`. Serve the folder with any static server (`python3 -m http.server 8080`) and open it.
- **One optional service.** Stories and sentences are handled by a small Cloudflare Worker (`worker/`), which accepts only this site. Without it a copy of Tact still works: the browser writes the story and fixed rules read the sentence. To run your own, see [worker/README.md](worker/README.md).
- **After changing a file in `core/` or `ui/`**, run `node scripts/stamp-core.mjs`, so that readers get the new version and not the one their browser kept.
- **Run the tests.** They need only Node 22: `for t in tests/*/check.mjs; do node $t; done`. GitHub runs the same ones at every push.
- **Pictures** follow [docs/shape-library-format.md](docs/shape-library-format.md), **the interface** [docs/design-rules.md](docs/design-rules.md), **new products** [docs/tactile-document.md](docs/tactile-document.md). Why things are the way they are is in [docs/decisions.md](docs/decisions.md).
- Examples and test content are invented. Never use a real child's story or name.
- Keep pull requests small and focused.

Reports from people who print a page or read one are worth more than code: [open an issue](https://github.com/thatsfaso/tact/issues).

See [README.md](README.md) for the full overview.
