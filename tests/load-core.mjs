// Runs Tact's core scripts (core/*.js) in Node, in the order index.html loads
// them, inside a context that is its own `window`, as in a page. Just enough of
// a browser for them: liblouis is loaded from vendor/ through a <script> stub.
//
//   import { loadCore } from '../load-core.mjs';
//   const window = loadCore(['braille', 'print', 'tactdoc']);

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import vm from 'node:vm';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function loadCore(names) {
  const context = vm.createContext({
    console, setTimeout, clearTimeout, URL, TextDecoder, TextEncoder, WebAssembly, Response,
    navigator: {}, location: { search: '' }, performance,
    localStorage: { getItem: () => null, setItem() {} },
    fetch: async (url) => {
      const file = path.join(ROOT, String(url).replace(/^\.?\//, ''));
      return new Response(readFileSync(file), { headers: { 'Content-Type': 'application/wasm' } });
    },
    document: {
      head: {
        appendChild(el) {   // a <script> tag: run the file it points to
          try { vm.runInContext(readFileSync(path.join(ROOT, el.src), 'utf8'), context); el.onload && el.onload(); }
          catch (e) { console.error(e); el.onerror && el.onerror(e); }
        },
      },
      createElement: () => ({}),
    },
  });
  context.window = context.self = context;
  for (const name of names) {
    const file = path.join(ROOT, 'core', name + '.js');
    vm.runInContext(readFileSync(file, 'utf8'), context, { filename: file });
  }
  // Top-level const/function declarations of plain scripts are shared between
  // scripts but are not properties of window; expose what the tests read.
  vm.runInContext(`this.core = {
    ${names.includes('pictures') ? 'SHAPE_PATHS, SHAPE_KEYWORDS, MORE_PICTURES, PICTURE_WORDS, pickShapeFromText, shapeLabel,' : ''}
    ${names.includes('pages') ? 'textToBrailleCells, paginateStory, storyToBRF, buildPages, storyDoc, measureFit, wordTargetFrom, pageIsIllustrated,' : ''}
  };`, context);
  return context;
}
