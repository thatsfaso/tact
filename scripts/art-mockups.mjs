// Mockups of two modules that do not exist yet: tactile art made by speaking,
// and pieces for an exhibition (assets/mockups/art.svg, exhibit.svg). The
// pieces in them are real tactile documents, drawn and checked by the core, so
// what the mockup shows can be printed.
//
//   node scripts/art-mockups.mjs [output folder]
import { writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { TACT as T, core } from '../tools/make.mjs';
import { ROOT } from '../tests/load-core.mjs';

const OUT = process.argv[2] || path.join(ROOT, 'assets/mockups'), DOC = T.doc;
mkdirSync(OUT, { recursive: true });
const INK = '#0a0a0c', PAPER = '#fafaf7', MUTED = 'rgba(10,10,12,0.6)';
const SANS = "Geist, -apple-system, system-ui, sans-serif", MONO = "'Geist Mono', ui-monospace, monospace", SERIF = "'Instrument Serif', Georgia, serif";
const text = (x, y, s, size, font, fill = INK, extra = '') => `<text x="${x}" y="${y}" font-family="${font}" font-size="${size}" fill="${fill}" ${extra}>${s}</text>`;
const head = (t, sub) => text(14, 15, t, 8, SERIF) + text(14, 21, sub, 3.2, SANS, MUTED);
const label = (x, y, t) => text(x, y, t.toUpperCase(), 2.6, MONO, MUTED, 'letter-spacing="0.3"');
const lines = (x, y, list, size = 3.1, fill = INK) => list.map((l, i) => text(x, y + i * size * 1.4, l, size, SANS, fill)).join('');
const sheet = (w, h, title, desc, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}mm" height="${h}mm" viewBox="0 0 ${w} ${h}" role="img"><title>${title}</title><desc>${desc}</desc><style>@import url('https://fonts.googleapis.com/css2?family=Instrument+Serif&amp;family=Geist:wght@400;700&amp;family=Geist+Mono&amp;display=swap');</style><rect width="${w}" height="${h}" fill="${PAPER}"/>${body}</svg>`;
const bubble = (x, y, w, h, who, list, dark) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="${dark ? INK : '#ebebe6'}"/>` +
  text(x + 4, y + 5.4, who.toUpperCase(), 2.4, MONO, dark ? 'rgba(250,250,247,0.7)' : MUTED) + lines(x + 4, y + 10.4, list, 3.1, dark ? PAPER : INK);

const page = (w, h, elements) => ({ size_mm: [w, h], corner_radius_mm: 4, cut_corner_mm: 10, thickness_mm: 2, elements, visual_layer: [] });
const doc = (pages) => ({ version: 1, module: 'art', language: 'it', braille_grade: 1, title: 'mockup', source: { kind: 'idea', text: '' }, review: { status: 'pending' }, print: { orientation: 'standing' }, pages });
const pic = (shape, x, y, w, h) => ({ type: 'shape', shape, src: 'shapes/' + core.SHAPE_PATHS[shape] + '.svg', x_mm: x, y_mm: y, w_mm: w, h_mm: h });
const br = (t, x, y, n) => ({ type: 'braille', text: t, x_mm: x, y_mm: y, line_widths: Array(n).fill(22) });

// Distance between two raised things, along their edges.
function gap(a, b) {
  const pts = (s) => s.flatMap(o => o.outer.flatMap((p, i) => { const q = o.outer[(i + 1) % o.outer.length], n = Math.ceil(Math.hypot(p[0] - q[0], p[1] - q[1]) / 0.5) || 1; return Array.from({ length: n }, (_, k) => [p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n]); }));
  const A = pts(a), B = pts(b); let m = Infinity;
  for (const p of A) for (const q of B) m = Math.min(m, Math.hypot(p[0] - q[0], p[1] - q[1]));
  return m;
}
async function draw(d, name, svgs = {}) {
  const reliefs = await DOC.resolveReliefs(d);
  for (const [key, [svg, z]] of Object.entries(svgs)) await new Promise(ok => T.reliefFromSvg(svg, r => { reliefs[key] = r.shapes; ok(); }, z));
  DOC.check(d, reliefs).forEach(p => console.log(`  ${name} ${p.page + 1}: ${p.text}`));
  d.pages.forEach((p, pi) => {
    const on = p.elements.map((e, ei) => [e, reliefs[pi + ':' + ei]]).filter(x => x[0].type === 'shape');
    if (p.elements[0].shape === 'work') on[0][1].forEach((r, i, all) => all.slice(i + 1).forEach(q => { const g = gap([r], [q]); if (g < 3) console.log(`  ${name} ${pi + 1}: two lines ${g.toFixed(1)} mm apart`); }));
    on.forEach(([e, r], i) => on.slice(i + 1).forEach(([f, s]) => { const g = gap(r, s); if (g < 4) console.log(`  ${name} ${pi + 1}: ${e.shape} and ${f.shape} ${g.toFixed(1)} mm apart`); }));
  });
  return d.pages.map((_, i) => DOC.toSVG(d, i, reliefs, { paper: '#f4f2ec' }));
}
const put = (svg, x, y, k) => svg.replace(/width="([\d.]+)mm" height="([\d.]+)mm"/, (_, w, h) => `x="${x}" y="${y}" width="${w * k}" height="${h * k}"`);

// ── Tactile art: the same picture, changed by speaking ───────────────────────
const sign = br('mare di notte, Anna', 8, 14, 1);
const waves = [8, 54, 100].map(x => pic('wave', x, 27, 41, 20));
const art = await draw(doc([
  page(150, 150, [...waves, pic('boat_sailboat', 51, 52, 48, 50), pic('moon', 108, 100, 26, 28), sign]),
  page(150, 150, [...waves, pic('boat_sailboat', 51, 52, 48, 50), pic('moon', 8, 84, 44, 56), sign]),
  page(150, 150, [...waves, pic('boat_sailboat', 72, 52, 54, 56), pic('moon', 8, 84, 44, 56), pic('star', 62, 116, 22, 22), pic('star', 104, 112, 22, 22), sign]),
]), 'art');
{
  const K = 0.56, W = 150 * K, X = [14, 14 + W + 8, 14 + 2 * (W + 8)];
  const said = [['«Una barca sul mare, di notte,', 'con la luna.»'], ['«La luna molto più grande,', 'e spostala a sinistra.»'], ['«Aggiungi due stelle. La barca', 'un po’ più grande e a destra.»']];
  const told = [
    ['Tre cose. In basso le onde, da un lato', 'all’altro. Sopra, al centro, la barca.', 'In alto a destra la luna, piccola.'],
    ['La luna ora è in alto a sinistra,', 'grande quasi il doppio.', 'Il resto non è cambiato.'],
    ['Due stelle in alto: una al centro,', 'una a destra. La barca è più grande', 'e verso destra. Onde e luna come prima.']];
  let b = head('Arte tattile, creata parlando', 'La persona descrive, tocca, chiede di cambiare. Tact dice a voce che cosa c’è e dove. Finisce quando decide la persona.');
  X.forEach((x, i) => {
    b += label(x, 31, ['prima proposta', 'prima modifica', 'seconda modifica'][i]);
    b += bubble(x, 34, W, 18, 'la persona', said[i], true);
    b += put(art[i], x, 56, K);
    b += bubble(x, 56 + W + 4, W, 23, 'tact, a voce', told[i], false);
  });
  b += lines(14, 180, [
    '• Tavola 150 × 150 mm, spessa 2 mm, stampata in piedi come le storie. L’angolo tagliato in alto a destra dice qual è l’alto.',
    '• Le cose restano staccate di almeno 4 mm, così il dito sente dove finisce una e comincia l’altra. Al massimo sei cose per tavola.',
    '• Ogni cosa è almeno 20 mm. Se una richiesta non ci sta, Tact lo dice e propone come farla stare: non cambia nulla di nascosto.',
    '• Titolo e nome di chi l’ha creata in braille, in basso a sinistra, sempre nello stesso punto.',
    '• Tutte le versioni restano: «torna a quella di prima» funziona, e ognuna si scarica per stampante 3D o carta a microcapsule.',
    '• Per toccarla subito, tra una modifica e l’altra, la carta a microcapsule è la strada veloce: pochi minuti invece di ore.',
  ], 3.2);
  writeFileSync(path.join(OUT, 'art.svg'), sheet(290, 212, 'Mockup TACT: arte tattile creata parlando', 'Tre versioni della stessa tavola in rilievo, cambiata a voce da chi la crea.', b));
}

// ── Exhibition: a line drawing in relief, and its caption ────────────────────
const flower = (x, y) => `<circle cx="${x}" cy="${y}" r="15"/><circle cx="${x}" cy="${y}" r="4" fill="#000" stroke="none"/>`;
const work = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><g fill="none" stroke="#000" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><path d="M2 196 H198"/><path d="M78 110 H122 M82 110 C84 130 64 140 64 160 C64 178 74 194 82 196 H118 C126 194 136 176 136 160 C136 140 116 130 118 110"/><path d="M100 110 V43"/><path d="M88 110 C86 86 72 74 56 67"/><path d="M112 110 C114 80 132 66 150 72 C162 76 164 86 164 99"/>${flower(100, 28)}${flower(45, 56)}${flower(164, 114)}</g></svg>`;
const ex = await draw(doc([
  page(150, 150, [{ type: 'shape', shape: 'work', x_mm: 10, y_mm: 10, w_mm: 130, h_mm: 130 }]),
  page(150, 110, [
    { type: 'print', text: 'Vaso con tre fiori', x_mm: 8, y_mm: 94, cap_mm: 7, align: 'left' },
    { type: 'print', text: 'Anna, 2026', x_mm: 8, y_mm: 82, cap_mm: 5, align: 'left' },
    br('Vaso con tre fiori', 8, 69, 1), br('Anna, 2026', 8, 59, 1),
    br('il vaso è in basso al centro. due fiori in alto, il terzo si piega a destra.', 8, 45, 4),
  ]),
]), 'exhibit', { '0:0': [work, { x: 10, y: 10, w: 130, h: 130 }] });
{
  const K = 0.8, X2 = 14 + 150 * K + 12;
  let b = head('Mostre: un disegno da toccare, con la sua didascalia', 'Da un disegno a linee e da un testo. Due pezzi separati, che si appoggiano uno accanto all’altro.');
  b += label(14, 31, 'l’opera in rilievo') + put(ex[0], 14, 34, K);
  b += label(X2, 31, 'la didascalia') + put(ex[1], X2, 34, K);
  b += lines(X2, 34 + 110 * K + 8, ['In alto titolo e autore in rilievo, per chi vede.', 'Sotto, gli stessi in braille.', 'Poi una frase che dice dove sono le cose:', 'aiuta a trovarle con le dita, non spiega l’opera.'], 3.2);
  b += lines(14, 34 + 150 * K + 10, [
    '• Si parte da un disegno a linee. Linee larghe almeno 2,5 mm e staccate di almeno 3: se sono più fitte, Tact lo segnala e non le unisce da solo.',
    '• Nessun braille dentro l’opera: la mano che esplora il disegno non incontra testo.',
    '• La frase della didascalia la scrive o la approva una persona. Tact può proporla, ma non la stampa senza un sì.',
    '• Prima di cominciare Tact chiede se l’autore è d’accordo a farne una copia in rilievo e a esporla. Senza un sì non crea i file.',
  ], 3.2);
  writeFileSync(path.join(OUT, 'exhibit.svg'), sheet(270, 188, 'Mockup TACT: pezzi per una mostra', 'Un disegno a linee in rilievo e la sua didascalia in stampa e in braille.', b));
}
console.log('ok', OUT);
