// Mockups of the memory cards, labels and collectible cards (assets/mockups/).
// Drawn with Tact's own braille (core/braille.js) and pictures (shapes/), in
// real millimetres: printed at 100% they have the size of the real pieces.
//
//   node scripts/module-mockups.mjs [output folder]
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { loadCore, ROOT } from '../tests/load-core.mjs';

const OUT = process.argv[2] || path.join(ROOT, 'assets/mockups');
mkdirSync(OUT, { recursive: true });
const ctx = loadCore(['braille', 'pictures']);
const T = ctx.window.TACT;
const cells = (s) => T.grade1Cells(s, 'it');

// Tact rules (docs/stl-geometry-spec.md, page-format-spec.md)
const DOT_R = 0.8, DOT_P = 2.5, CELL = 6, LINE = 10, CELL_H = 2 * DOT_P + 2 * DOT_R; // 6.6
const INK = '#0a0a0c', CARD = '#f4f2ec', PAPER = '#fafaf7', MUTED = 'rgba(10,10,12,0.55)', HAIR = 'rgba(10,10,12,0.22)';
const SANS = "Geist, -apple-system, system-ui, sans-serif", MONO = "'Geist Mono', ui-monospace, monospace", SERIF = "'Instrument Serif', Georgia, serif";

const shape = (name) => {
  const rel = ctx.core.SHAPE_PATHS[name];
  const svg = readFileSync(path.join(ROOT, 'shapes', rel + '.svg'), 'utf8');
  return svg.replace(/<svg[^>]*>|<\/svg>|<!--[\s\S]*?-->/g, '').replace(/#000000/g, INK).trim();
};
const picture = (name, x, y, w, h) =>
  `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="0 0 200 200" preserveAspectRatio="xMidYMid meet">${shape(name)}</svg>`;

// braille: x,y = top-left of the first cell (top dot row centre at y + DOT_R)
function braille(cs, x, y) {
  let s = '';
  cs.forEach((dots, i) => {
    for (const d of dots) {
      const col = d > 3 ? 1 : 0, row = (d - 1) % 3;
      s += `<circle cx="${(x + i * CELL + DOT_R + col * DOT_P).toFixed(2)}" cy="${(y + DOT_R + row * DOT_P).toFixed(2)}" r="${DOT_R}" fill="url(#dot)"/>`;
    }
  });
  return s;
}
const wrap = (text, max) => {               // word wrap by braille cells
  const lines = []; let cur = '';
  for (const w of text.split(' ')) {
    const t = cur ? cur + ' ' + w : w;
    if (cells(t).length <= max) cur = t; else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  return lines;
};
// card outline: rounded corners, top-right corner cut (orientation)
function outline(x, y, w, h, r, cut) {
  return `M${x + r},${y} H${x + w - cut} L${x + w},${y + cut} V${y + h - r} Q${x + w},${y + h} ${x + w - r},${y + h} H${x + r} Q${x},${y + h} ${x},${y + h - r} V${y + r} Q${x},${y} ${x + r},${y} Z`;
}
const card = (x, y, w, h, extra = '') =>
  `<path d="${outline(x, y, w, h, 4, 7)}" fill="${CARD}" stroke="${INK}" stroke-opacity="0.35" stroke-width="0.3" ${extra}/>`;
const print = (txt, cx, y, cap) =>  // raised print, y = baseline
  `<text x="${cx}" y="${y}" font-family="${SANS}" font-weight="700" font-size="${(cap / 0.72).toFixed(2)}" letter-spacing="0.6" text-anchor="middle" fill="${INK}" fill-opacity="0.88">${txt}</text>`;

// dimension line with label (horizontal or vertical)
function dim(x1, y1, x2, y2, label, side = 1) {
  const v = x1 === x2, off = 4 * side;
  const ax1 = v ? x1 + off : x1, ay1 = v ? y1 : y1 + off, ax2 = v ? x2 + off : x2, ay2 = v ? y2 : y2 + off;
  const mx = (ax1 + ax2) / 2, my = (ay1 + ay2) / 2;
  const t = v
    ? `<text x="${ax1 + 1.6 * side}" y="${my + 0.9}" font-family="${MONO}" font-size="2.6" fill="${MUTED}" text-anchor="${side > 0 ? 'start' : 'end'}">${label}</text>`
    : `<text x="${mx}" y="${ay1 + (side > 0 ? 3.6 : -1.4)}" font-family="${MONO}" font-size="2.6" fill="${MUTED}" text-anchor="middle">${label}</text>`;
  return `<g stroke="${MUTED}" stroke-width="0.2"><line x1="${ax1}" y1="${ay1}" x2="${ax2}" y2="${ay2}" marker-start="url(#ar)" marker-end="url(#ar)"/>` +
    `<line x1="${x1}" y1="${y1}" x2="${ax1}" y2="${ay1}" stroke-dasharray="0.6 0.6"/><line x1="${x2}" y1="${y2}" x2="${ax2}" y2="${ay2}" stroke-dasharray="0.6 0.6"/></g>${t}`;
}
const note = (x, y, lines, anchor = 'start') => lines.map((l, i) =>
  `<text x="${x}" y="${y + i * 3.6}" font-family="${SANS}" font-size="2.8" fill="${INK}" fill-opacity="0.72" text-anchor="${anchor}">${l}</text>`).join('');
const head = (x, y, t, sub) =>
  `<text x="${x}" y="${y}" font-family="${SERIF}" font-size="8" fill="${INK}">${t}</text>` +
  (sub ? `<text x="${x}" y="${y + 5.5}" font-family="${SANS}" font-size="3" fill="${MUTED}">${sub}</text>` : '');
const label = (x, y, t) => `<text x="${x}" y="${y}" font-family="${MONO}" font-size="2.6" letter-spacing="0.3" fill="${MUTED}">${t.toUpperCase()}</text>`;

const DEFS = `<defs>
<radialGradient id="dot" cx="38%" cy="35%" r="70%"><stop offset="0" stop-color="#5a5a60"/><stop offset="0.55" stop-color="${INK}"/><stop offset="1" stop-color="${INK}"/></radialGradient>
<marker id="ar" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="3" markerHeight="3" orient="auto-start-reverse"><path d="M1 1L9 5L1 9" fill="none" stroke="${MUTED}" stroke-width="1.6"/></marker>
</defs>`;
const sheet = (w, h, title, desc, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}mm" height="${h}mm" viewBox="0 0 ${w} ${h}" role="img">
<title>${title}</title><desc>${desc}</desc><style>@import url('https://fonts.googleapis.com/css2?family=Instrument+Serif&amp;family=Geist:wght@400;700&amp;family=Geist+Mono&amp;display=swap');</style>${DEFS}
<rect width="${w}" height="${h}" fill="${PAPER}"/>${body}</svg>`;

// mini A4 sheet with cards and cut lines, scale s
function a4(x, y, s, items) {
  let b = `<rect x="${x}" y="${y}" width="${210 * s}" height="${297 * s}" fill="#fff" stroke="${HAIR}" stroke-width="0.3"/>`;
  for (const it of items) b += `<g transform="translate(${x + it.x * s},${y + it.y * s}) scale(${s})">${it.svg}</g>`;
  return b;
}
const cutRect = (w, h) => `<path d="${outline(0, 0, w, h, 4, 7)}" fill="none" stroke="${INK}" stroke-opacity="0.35" stroke-width="0.6" stroke-dasharray="3 2"/>`;

// ─── 1. Memory: 70 × 70 ───
function memoryCard(x, y, word, pic) {
  const W = 70, cs = cells(word), bx = x + 8, by = y + 70 - 8 - CELL_H;
  return card(x, y, W, W) + picture(pic, x + 15, y + 6, 40, 34) + print(word.toUpperCase(), x + W / 2, y + 47, 5.5) + braille(cs, bx, by);
}
function memorySheet() {
  const X = 20, Y = 30;
  let b = head(14, 14, 'Memory', 'Carta 70 × 70 mm, coppie identiche. Il retro è liscio: carte coperte tutte uguali al tatto.');
  b += label(X, Y - 3, 'fronte, scala reale');
  b += memoryCard(X, Y, 'gatto', 'cat_sitting');
  b += dim(X, Y + 70, X + 70, Y + 70, '70 mm', 1) + dim(X, Y, X, Y + 70, '70', -1);
  b += dim(X + 70, Y + 6, X + 70, Y + 40, '34', 1);
  b += dim(X + 70, Y + 70 - 8 - CELL_H, X + 70, Y + 70 - 8, 'braille', 1);
  b += dim(X + 70, Y + 70 - 8, X + 70, Y + 70, '8', 1);
  // second card + back
  const X2 = 108;
  b += label(X2, Y - 3, 'la coppia');
  b += memoryCard(X2, Y, 'farfalla', 'butterfly');
  b += label(X2 + 82, Y - 3, 'retro');
  b += card(X2 + 82, Y, 70, 70);
  b += note(X2 + 87, Y + 36, ['liscio, solo', 'l’angolo tagliato']);
  b += note(X, Y + 86, [
    '• Angolo in alto a destra tagliato: dice dove è l’alto, anche a carte mescolate.',
    '• Braille sempre nello stesso punto, in basso a sinistra a 8 mm dal bordo: il dito lo trova senza cercare.',
    '• Fino a 10 celle per riga (60 mm). Le parole più lunghe vanno a capo col trattino braille e la figura si accorcia.',
    '• Figura piena, in rilievo come nelle pagine delle storie, almeno 3 mm lontana dal braille.',
    '• Scritta in rilievo, maiuscola, alta 5,5 mm, per chi vede: stesso filamento, la legge l’ombra.',
    '• Variante “abbina”: su una carta la figura, sull’altra solo la parola.',
  ]);
  // how it prints
  const PY = Y + 116;
  b += label(X, PY, 'come si stampa');
  b += note(X, PY + 6, ['Stampante 3D: in piedi come le pagine, piatto di 2 mm,', '8 carte per stampa (4 coppie).', '', 'Carta a microcapsule: 6 carte per foglio A4,', 'con il bordo tratteggiato da ritagliare.', '', 'Goffratrice braille: file BRF con le parole,', 'una carta per riga.']);
  const items = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) {
    const w = [['gatto', 'cat_sitting'], ['farfalla', 'butterfly'], ['gufo', 'owl']][r];
    items.push({ x: 30 + c * 80, y: 30 + r * 85, svg: cutRect(70, 70) + memoryCard(0, 0, w[0], w[1]).replace(/fill="#f4f2ec" stroke="[^"]+" stroke-opacity="[^"]+"/, 'fill="none" stroke="none" stroke-opacity="0"') });
  }
  b += a4(150, PY - 2, 0.34, items);
  b += note(150, PY + 103, ['foglio A4 a microcapsule']);
  return sheet(270, 270, 'Mockup TACT: carte del memory', 'Carta del memory 70 per 70 mm con figura, scritta in rilievo e braille, e come si stampa.', b);
}

// ─── 2. Labels: height 26, width from the text ───
function labelPiece(x, y, word) {
  const cs = cells(word), slot = 3, inset = 4;
  const textW = Math.max(cs.length * CELL - (CELL - (2 * DOT_R + DOT_P)), word.length * 4.4);
  const W = Math.max(50, Math.ceil(2 * (inset + slot + 4) + textW + 2)), H = 26;
  const bx = x + inset + slot + 4;
  let s = card(x, y, W, H);
  s += `<rect x="${x + inset}" y="${y + 6}" width="${slot}" height="${H - 12}" rx="1.5" fill="${PAPER}" stroke="${INK}" stroke-opacity="0.35" stroke-width="0.3"/>`;
  s += `<rect x="${x + W - inset - slot}" y="${y + 6}" width="${slot}" height="${H - 12}" rx="1.5" fill="${PAPER}" stroke="${INK}" stroke-opacity="0.35" stroke-width="0.3"/>`;
  s += `<text x="${bx}" y="${y + 10.5}" font-family="${SANS}" font-weight="700" font-size="${(5.5 / 0.72).toFixed(2)}" letter-spacing="0.6" fill="${INK}" fill-opacity="0.88">${word.toUpperCase()}</text>`;
  s += braille(cs, bx, y + H - 5 - CELL_H);
  return { svg: s, W, H };
}
function labelsSheet() {
  const X = 20, Y = 32;
  let b = head(14, 14, 'Etichette', 'Altezza 26 mm, lunghezza secondo la parola. Due asole per un elastico: niente colla, si tolgono e si riusano.');
  b += label(X, Y - 3, 'scala reale');
  const a = labelPiece(X, Y, 'sale');
  b += a.svg + dim(X, Y + a.H, X + a.W, Y + a.H, `${a.W} mm`, 1) + dim(X, Y, X, Y + a.H, '26', -1);
  const c = labelPiece(X + a.W + 12, Y, 'origano');
  b += c.svg + dim(X + a.W + 12, Y + c.H, X + a.W + 12 + c.W, Y + c.H, `${c.W} mm`, 1);
  const Y2 = Y + 40;
  const d = labelPiece(X, Y2, 'peperoncino');
  b += d.svg + dim(X, Y2 + d.H, X + d.W, Y2 + d.H, `${d.W} mm`, 1);
  b += dim(X + d.W, Y2 + 26 - 5 - CELL_H, X + d.W, Y2 + 26 - 5, 'braille', 1) + dim(X + d.W, Y2 + 26 - 5, X + d.W, Y2 + 26, '5', 1);
  // on a jar (side sketch)
  const JX = 168, JY = Y - 4;
  b += `<g stroke="${INK}" stroke-opacity="0.4" stroke-width="0.35" fill="none"><rect x="${JX}" y="${JY + 8}" width="44" height="52" rx="6"/><rect x="${JX + 6}" y="${JY}" width="32" height="9" rx="2"/></g>`;
  b += `<path d="M${JX - 1} ${JY + 30} H${JX + 45}" stroke="${INK}" stroke-opacity="0.55" stroke-width="1.2"/><path d="M${JX - 1} ${JY + 44} H${JX + 45}" stroke="${INK}" stroke-opacity="0.55" stroke-width="1.2"/>`;
  b += `<rect x="${JX + 4}" y="${JY + 25}" width="36" height="24" rx="3" fill="${CARD}" stroke="${INK}" stroke-opacity="0.35" stroke-width="0.3"/>`;
  b += note(JX + 22, JY + 70, ['sul barattolo,', 'con un elastico'], 'middle');
  b += note(X, Y2 + 44, [
    '• Scritta sopra, braille sotto, come nei cartelli tattili. Il braille parte sempre a 11 mm dal bordo sinistro.',
    '• Angolo in alto a destra tagliato: dice subito se l’etichetta è dritta.',
    '• Piatto di 2 mm: rigido, non si piega sul barattolo. Si può scegliere un foro per un anello (chiavi, borse).',
    '• Senza figura: una parola si legge in un secondo. Una figura piccola si aggiunge solo se chiesta.',
    '• Microcapsule: una serie di etichette per foglio A4 da ritagliare. Goffratrice: una parola per riga, nel BRF.',
  ]);
  return sheet(230, 150, 'Mockup TACT: etichette', 'Etichette alte 26 millimetri con scritta in rilievo, braille e due asole per un elastico.', b);
}

// ─── 3. Collectible: 70 × 100, front and back ───
function collectFront(x, y, name, pic) {
  const W = 70, H = 100;
  return card(x, y, W, H) + picture(pic, x + 8, y + 7, 54, 56) + print(name.toUpperCase(), x + W / 2, y + 73, 6) +
    braille(cells(name), x + 8, y + H - 9 - CELL_H);
}
function collectBack(x, y, lines, num) {
  const W = 70, H = 100;
  let s = card(x, y, W, H, `transform="translate(${2 * x + W},0) scale(-1,1)"`);
  let row = 0;
  for (const l of lines) for (const w of wrap(l, 9)) { s += braille(cells(w), x + 8, y + 10 + row * LINE); row++; }
  const nc = cells(num);
  s += braille(nc, x + W - 8 - (nc.length * CELL - (CELL - (2 * DOT_R + DOT_P))), y + H - 9 - CELL_H);
  s += `<text x="${x + 8}" y="${y + H - 9}" font-family="${SANS}" font-weight="700" font-size="${(5 / 0.72).toFixed(2)}" fill="${INK}" fill-opacity="0.88">${num.replace('#', '')}</text>`;
  return { svg: s, rows: row };
}
function collectSheet() {
  const X = 20, Y = 32;
  let b = head(14, 14, 'Carte da collezione', 'Carta 70 × 100 mm stampata sui due lati: davanti figura e nome, dietro le informazioni e il numero.');
  b += label(X, Y - 3, 'fronte, scala reale');
  b += collectFront(X, Y, 'volpe', 'fox');
  b += dim(X, Y + 100, X + 70, Y + 100, '70 mm', 1) + dim(X, Y, X, Y + 100, '100', -1);
  b += dim(X + 70, Y + 7, X + 70, Y + 63, 'figura 56', 1);
  const X2 = 120;
  b += label(X2, Y - 3, 'retro');
  const back = collectBack(X2, Y, ['vive nel bosco', 'esce di notte', 'mangia frutti e topi'], '#3');
  b += back.svg;
  b += dim(X2 + 70, Y + 10, X2 + 70, Y + 10 + LINE, '10', 1);
  b += note(X2 + 74, Y + 30, ['righe ogni', '10 mm, come', 'nelle storie']);
  b += note(X2 + 74, Y + 92, ['numero', 'della serie']);
  b += note(X, Y + 116, [
    '• Davanti la figura è grande, 54 × 56 mm: si riconosce l’animale con tutta la mano.',
    '• Il nome è due volte: scritta in rilievo per chi vede, braille in basso a sinistra.',
    '• Dietro fino a 7 righe di 9 celle. Il numero sta in basso a destra, come il numero di pagina nelle storie.',
    '• Stampata in piedi, i due lati vengono bene senza supporti. Dietro l’angolo tagliato è a sinistra.',
    '• Microcapsule: un foglio con 4 fronti e uno con 4 retro. Goffratrice: il BRF del retro.',
    '• Una serie (es. animali del bosco) ha carte numerate 1 di 12, 2 di 12 e così via.',
  ]);
  return sheet(230, 175, 'Mockup TACT: carte da collezione', 'Carta da collezione 70 per 100 millimetri, fronte con figura e nome, retro con tre informazioni in braille e il numero.', b);
}

writeFileSync(path.join(OUT, 'memory.svg'), memorySheet());
writeFileSync(path.join(OUT, 'labels.svg'), labelsSheet());
writeFileSync(path.join(OUT, 'collectible.svg'), collectSheet());
console.log('ok', OUT);
