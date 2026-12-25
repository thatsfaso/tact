// Mockup of a raised drawing for a lesson read from a video
// (assets/mockups/lesson.svg, and en/lesson.svg with --en). The two boards
// are real: the figure is drawn with simple lines, then read, measured and
// raised by core/exhibit.js, as an exhibition piece is. The sheet texts come
// from the trials of 2026-12-25 (tools/video.mjs on two public videos).
//
//   node scripts/lesson-mockup.mjs [--en] [output folder]
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { loadCore, ROOT } from '../tests/load-core.mjs';
import { ink } from '../tools/raster.mjs';

const EN = process.argv.includes('--en'), args = process.argv.slice(2).filter(a => a !== '--en');
const OUT = args[0] || path.join(ROOT, 'assets/mockups', EN ? 'en' : ''), lang = EN ? 'en' : 'it';
mkdirSync(OUT, { recursive: true });
const { TACT: T } = loadCore(['braille', 'print', 'lettering', 'outline', 'tactdoc', 'exhibit']), X = T.exhibit, DOC = T.doc, N = 900;
const L = (it, en) => (EN ? en : it);

// ── The two drawings, in plain lines ─────────────────────────────────────────
// Pythagoras: two squares of side a + b. Left, the squares on the two legs and
// four triangles; right, the square on the hypotenuse and the same triangles.
const a = 40, b = 60, s = a + b, g = 24, sw = 5.4;
// Left: Q2 (a × a) top left, Q3 (b × b) bottom right, and the two a × b
// rectangles, each cut by a diagonal into two of the triangles.
const left = `<path d="M0 0H${s}V${s}H0Z M${a} 0V${s} M0 ${a}H${s} M${a} 0L${s} ${a} M0 ${a}L${a} ${s}"/>`;
const right = `<g transform="translate(${s + g},0)"><path d="M0 0H${s}V${s}H0Z M${a} 0L${s} ${a}L${b} ${s}L0 ${b}Z"/></g>`;
const pyth = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-sw} ${-sw - 60} ${2 * s + g + 2 * sw} ${s + 2 * sw + 120}"><g fill="none" stroke="#000" stroke-width="${sw}" stroke-linejoin="round">${left}${right}</g></svg>`;
// The Colosseum from above: the outer wall and the arena.
const colo = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 220 220"><g fill="none" stroke="#000" stroke-width="5"><ellipse cx="110" cy="110" rx="104" ry="86"/><ellipse cx="110" cy="110" rx="48" ry="30"/><path d="M6 110H62 M158 110H214"/></g></svg>`;

async function board(svg, title, guide) {
  const i = ink(svg, N, N), gray = new Float32Array(N * N);
  for (let k = 0; k < gray.length; k++) gray[k] = 250 - i[k] * 0.86;
  const d = X.read(gray, N, N);
  if (!d.ok) throw new Error(title + ': ' + d.reason);
  const sh = X.shapes(d, false), r = X.build({ shapes: sh.shapes, title, guide, language: lang });
  if (!r.ok) throw new Error(title + ': ' + r.reason + ' ' + (r.lines || ''));
  const reliefs = { ...(await DOC.resolveReliefs(r.doc)), ...r.reliefs };
  const problems = DOC.check(r.doc, reliefs).map(p => p.text);
  console.log(`  ${title}: lines ${sh.line_mm.toFixed(1)} mm, ${sh.tight.length} places too close${problems.length ? ', ' + problems.join('; ') : ''}`);
  return { board: DOC.toSVG(r.doc, 0, reliefs), caption: DOC.toSVG(r.doc, 1, reliefs), capH: r.doc.pages[1].size_mm[1], line: sh.line_mm, tight: sh.tight.length };
}
const P = await board(pyth, L('Teorema di Pitagora', 'Pythagorean theorem'),
  L('Due quadrati uguali. A sinistra i quadrati dei cateti e quattro triangoli; a destra il quadrato dell\'ipotenusa e gli stessi triangoli.',
    'Two equal squares. Left, the squares on the legs and four triangles; right, the square on the hypotenuse and the same triangles.'));
const C = await board(colo, L('Il Colosseo dall\'alto', 'The Colosseum from above'),
  L('L\'anello largo sono le gradinate, l\'ovale al centro è l\'arena. Le due linee sono gli ingressi principali.',
    'The wide ring is the seating, the oval in the middle is the arena. The two lines are the main entrances.'));

// ── The page ─────────────────────────────────────────────────────────────────
const INK = '#0a0a0c', MUTED = 'rgba(10,10,12,0.6)', SOFT = 'rgba(10,10,12,0.42)', HAIR = 'rgba(10,10,12,0.16)', TINT = '#f1f0ea', PAPER = '#fafaf7';
const SANS = "Geist, -apple-system, system-ui, sans-serif", MONO = "'Geist Mono', ui-monospace, monospace", SERIF = "'Instrument Serif', Georgia, serif";
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const text = (x, y, t, size, font = SANS, fill = INK, extra = '') => `<text x="${x}" y="${y}" font-family="${font}" font-size="${size}" fill="${fill}" ${extra}>${esc(t)}</text>`;
const caps = (x, y, t, fill = MUTED, size = 11) => text(x, y, t.toUpperCase(), size, MONO, fill, 'letter-spacing="2.4"');
const lines = (x, y, ls, size = 15, fill = INK, gap = 22) => ls.map((l, i) => text(x, y + i * gap, l, size, SANS, fill)).join('');
const put = (svg, x, y, w, h) => svg.replace(/width="[\d.]+mm" height="[\d.]+mm"/, `x="${x}" y="${y}" width="${w}" height="${h}"`);
const card = (x, y, w, h, body) => `<g transform="translate(${x},${y})"><rect width="${w}" height="${h}" rx="14" fill="${PAPER}" stroke="${HAIR}"/>${body}</g>`;
const wrap = (t, n) => t.split(' ').reduce((ls, w) => { if ((ls[ls.length - 1] + ' ' + w).length > n) ls.push(w); else ls[ls.length - 1] += (ls[ls.length - 1] ? ' ' : '') + w; return ls; }, ['']);
const K = 3.2;                                           // px per mm for the boards

const row = (y, label, sheet, B, note) => caps(40, y, label) +
  card(40, y + 16, 470, 150 * K + 40, caps(24, 36, L('Il foglio, in braille', 'The sheet, in braille'), MUTED, 10) + lines(24, 66, sheet, 14.5, INK, 21)) +
  caps(540, y, L('La tavola, 150 × 150 mm', 'The board, 150 × 150 mm')) + put(B.board, 540, y + 16, 150 * K, 150 * K) +
  caps(1060, y, L('La didascalia', 'The caption')) + put(B.caption, 1060, y + 16, 150 * K, B.capH * K) +
  wrap(note, 66).map((l, i) => text(1060, y + 36 + B.capH * K + i * 19, l, 13.5, SANS, SOFT)).join('');
const pythSheet = EN
  ? ['Pythagorean theorem', '', 'to remember', 'in every right triangle, the square on the', 'hypotenuse equals the sum of the squares', 'on the legs.', 'two equal squares are built, with side', 'equal to the short leg plus the long leg.', 'the first holds four triangles and the', 'squares on the legs; the second the same', 'four triangles and the square on the', 'hypotenuse.', 'take the four triangles away from each:', 'what is left is the same.']
  : ['teorema di Pitagora', '', 'da ricordare', 'in ogni triangolo rettangolo, il quadrato', 'costruito sull\'ipotenusa è equivalente alla', 'somma dei quadrati costruiti sui cateti.', 'si costruiscono due quadrati congruenti', 'di lato pari alla somma dei due cateti.', 'il primo contiene quattro triangoli e i', 'quadrati Q2 e Q3 dei cateti; il secondo', 'gli stessi quattro triangoli e il quadrato', 'Q1 dell\'ipotenusa.', 'tolti i quattro triangoli da ciascuno,', 'Q1 è equivalente alla somma di Q2 e Q3.'];
const coloSheet = EN
  ? ['history of the Colosseum', '', 'to remember', 'begun in 72 AD by the emperor Vespasian,', 'where the lake of the Domus Aurea had', 'been drained.', 'it is 50 metres tall, more than half a', 'kilometre around, and held more than', '60,000 people.', 'the travertine came from Tivoli, 30 km', 'away, on carts pulled by oxen.', '… 3 more points']
  : ['storia del Colosseo', '', 'da ricordare', 'la costruzione fu iniziata nel 72 d.C.', 'dall\'imperatore Vespasiano, dove era il', 'lago prosciugato della Domus Aurea.', 'è alto 50 metri, ha un giro di oltre', 'mezzo chilometro e accoglieva più di', '60.000 persone.', 'il travertino veniva da Tivoli, a 30 km,', 'su carri trainati da buoi.', '… altri 3 punti'];
// In Italian, the sheets as the trials wrote them (print-tests/ is not in git:
// without it, the lines above stay).
const TRIAL = path.join(ROOT, 'print-tests/video-youtube/con-chiave-api');
const real = (dir, max) => {
  const f = path.join(TRIAL, dir, 'foglio.txt');
  if (EN || !existsSync(f)) return null;
  const out = readFileSync(f, 'utf8').trim().split('\n').flatMap(l => (l ? wrap(l, 44) : ['']));
  return out.length > max ? [...out.slice(0, max - 1), '…'] : out;
};
const say = (B) => B.tight
  ? L(`Linee di ${mm(B.line)} mm; ${B.tight} punti troppo vicini, dove le linee si incontrano ad angolo stretto. Tact li dice.`, `Lines ${mm(B.line)} mm wide; ${B.tight} places too close, where lines meet at a narrow angle. Tact says so.`)
  : L(`Linee di ${mm(B.line)} mm, nessun punto troppo vicino.`, `Lines ${mm(B.line)} mm wide, no place too close.`);
const mm = (v) => v.toFixed(1).replace('.', EN ? '.' : ',');
const notes = EN ? [
  'At most one drawing for a lesson, and only when the video draws or shows a shape: a proof, a plan, a map. A story or an interview gets none.',
  'The model does not draw. It says the figure in simple lines (squares, triangles, ovals, with their proportions); Tact draws them, measures them as it does for an exhibition piece, and says what is too thin or too close.',
  'The board has no braille, so a hand meets only the drawing. The caption says where things are, and the sheet explains.',
  'The person sees the drawing before anything is made, and can leave it out.',
  'Not yet in Tact. The two boards here are real: drawn, read and raised by core/exhibit.js. The sheets are translated from the Italian trials of 25 December 2026.',
] : [
  'Al massimo un disegno per lezione, e solo quando il video disegna o mostra una forma: una dimostrazione, una pianta, una carta. Una storia o un\'intervista non ne hanno.',
  'Il modello non disegna. Dice la figura con linee semplici (quadrati, triangoli, ovali, con le loro proporzioni); Tact le disegna, le misura come per un pezzo da mostra, e dice cosa è troppo sottile o troppo vicino.',
  'Sulla tavola non c\'è braille: la mano incontra solo il disegno. La didascalia dice dove sono le cose, il foglio spiega.',
  'La persona vede il disegno prima che si faccia qualcosa, e può lasciarlo fuori.',
  'Non è ancora in Tact. Le due tavole qui sono vere: disegnate, lette e messe in rilievo da core/exhibit.js, con i testi delle prove del 25 dicembre 2026.',
];
const top = 128, rowH = 150 * K + 110;
let ny = top + 2 * rowH + 40;
const noteSVG = caps(40, ny - 16, L('Note', 'Notes')) + notes.map(n => wrap(n, 150).map((l, i) => text(40 + (i ? 14 : 0), (ny += 22) - 22 + 8, (i ? '' : '• ') + l, 15, SANS, MUTED)).join('') + ((ny += 6), '')).join('');
const W = 1580, H = ny + 40;
const body = text(40, 62, L('Un disegno in rilievo per la lezione', 'A raised drawing for the lesson'), 40, SERIF) +
  text(40, 96, L('Da un video di matematica e da uno di storia: il foglio da leggere, la tavola da toccare, la didascalia.', 'From a maths video and a history video: the sheet to read, the board to touch, the caption.'), 16, SANS, MUTED) +
  row(top, L('Pitagora', 'Pythagoras'), real('teorema-di-pitagora', 22) || pythSheet, P, say(P)) +
  row(top + rowH, L('Colosseo', 'Colosseum'), real('storia-del-colosseo', 22) || coloSheet, C, say(C)) + noteSVG;
writeFileSync(path.join(OUT, 'lesson.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img"><title>${esc(L('Mockup: un disegno in rilievo per la lezione', 'Mockup: a raised drawing for the lesson'))}</title><desc>${esc(L('Il teorema di Pitagora e il Colosseo: foglio, tavola in rilievo e didascalia.', 'The Pythagorean theorem and the Colosseum: sheet, raised board and caption.'))}</desc><style>@import url('https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&amp;family=Geist:wght@400;500;700&amp;family=Geist+Mono&amp;display=swap');</style><rect width="${W}" height="${H}" fill="${TINT}"/>${body}</svg>`);
console.log('ok', path.join(OUT, 'lesson.svg'));
