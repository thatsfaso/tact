// Tact as a set of tools for a model: an MCP server over standard input and
// output, with nothing to install. The model understands and writes; these
// tools know what fits under a finger, and refuse what does not.
//
//   node tools/tact.mjs mcp [folder for the files]
import readline from 'node:readline';
import * as M from './make.mjs';

const INSTRUCTIONS = `Tact makes things to touch for blind people: braille stories with raised pictures, memory games, labels, collectible cards, tactile pictures a person makes by speaking, sheets to look things up in.
How to work:
1. Choose what to make from what the person needs, then make it. Use find_pictures before naming a picture: only library pictures exist. A wrong picture is worse than none.
2. Read the notes and the cost in the answer. Notes say what did not fit: change your words and make it again. Plastic is slow (hours a piece), so keep it for what will be touched many times or must last. Long text belongs in the braille file (brf), for an embosser or a braille display.
3. Look at it with preview, then tell the person what you made, in words, what you left out and why, and what it takes to print.
4. A tactile picture belongs to the person who makes it: put in only what they ask, change only what they name, and tell them \"said\", which is measured on the board. They decide when it is finished.
5. Use save only after the person says yes. You never print: a person always checks first.
Write for fingers: short plain words, touch and sound rather than colours. Never invent facts, quantities or names that are not in what you were given: say what is missing.`;

const lang = { type: 'string', enum: ['it', 'en'], description: 'language of the text' };
const grade = { type: 'integer', enum: [1, 2], description: '1 is uncontracted (default); 2 is contracted, English only' };
const title = { type: 'string', description: 'two to four words; it names the files' };
const obj = (properties, required) => ({ type: 'object', properties, required, additionalProperties: false });
const place = { type: 'string', enum: M.TACT.art.PLACES }, size = { type: 'string', enum: ['small', 'medium', 'large', 'huge'] };
export const TOOLS = [
  { name: 'find_pictures', description: 'Search the library of raised pictures by words, in Italian or English. Without a query it lists them all.', inputSchema: obj({ query: { type: 'string' } }, []), run: (a) => ({ pictures: M.findPictures(a.query).slice(0, a.query ? 20 : 200) }) },
  { name: 'make_story', description: 'Lays out a story you wrote on 150 x 150 mm braille cards with a picture in the corner. Two full cards are about 66 words in Italian, 70 in English (88 in contracted braille).', inputSchema: obj({ text: { type: 'string', description: 'the whole story, plain prose' }, language: lang, title, picture: { type: 'string', description: 'picture id; left out, Tact picks from the text' }, grade }, ['text', 'language', 'title']), make: M.makeStory },
  { name: 'make_labels', description: 'One label per word or short phrase, in raised letters and braille, with slots for an elastic band.', inputSchema: obj({ items: { type: 'array', items: { type: 'string' }, minItems: 1, maxItems: 40 }, language: lang, title, grade }, ['items', 'language', 'title']), make: M.makeLabels },
  { name: 'make_memory', description: 'A memory game: two equal 70 x 70 mm cards for each entry, with a picture and its name.', inputSchema: obj({ title, language: lang, cards: { type: 'array', minItems: 2, maxItems: 22, items: obj({ picture: { type: 'string' }, name: { type: 'string', description: 'one everyday word; left out, the usual one' } }, ['picture']) }, grade }, ['title', 'language', 'cards']), make: M.makeMemory },
  { name: 'make_cards', description: 'Collectible or learning cards, 70 x 100 mm: picture and name in front, up to three short facts in braille on the back (7 lines of 9 cells in all, no word over 9 letters). Without facts, the ones already written for that picture are used.', inputSchema: obj({ title, language: lang, cards: { type: 'array', minItems: 1, maxItems: 20, items: obj({ name: { type: 'string' }, picture: { type: 'string' }, facts: { type: 'array', items: { type: 'string' }, maxItems: 3 } }, ['name']) }, grade }, ['title', 'language', 'cards']), make: M.makeCards },
  { name: 'make_sheet', description: 'Braille to look things up in: a recipe, a list, instructions. One thing a line, first line the title, an empty line before each part. "paper" is for an embosser or swell paper and can be long; "card" is a small plastic card for the few lines touched many times, at most 13 braille lines of 22 cells, better under 8.', inputSchema: obj({ text: { type: 'string' }, on: { type: 'string', enum: ['paper', 'card'] }, language: lang, title, grade }, ['text', 'on', 'language', 'title']), make: M.makeSheet },
  { name: 'make_art', description: 'A tactile picture, 150 x 150 mm: up to six library pictures arranged on a board, at least 4 mm apart, title and author in braille. The answer says in words what is where ("said") and numbers the things ("board") for change_art.', inputSchema: obj({ things: { type: 'array', minItems: 1, maxItems: 6, items: obj({ picture: { type: 'string' }, place, size, on: { type: 'string', description: 'picture id of another thing it stands on' }, row: { type: 'boolean', description: 'runs from side to side, like the sea or a line of trees' } }, ['picture']) }, language: lang, title, author: { type: 'string', description: 'who made it, if they want their name on it' }, grade }, ['things', 'language', 'title']), make: M.makeArt },
  { name: 'change_art', description: 'Changes a tactile picture made with make_art. Everything not named stays exactly where it was. A change that does not fit is refused, with the steps that would fit: ask the person before using them. The picture before keeps its id, so going back is using that id.', inputSchema: obj({ id: { type: 'string' }, steps: { type: 'array', minItems: 1, maxItems: 8, items: obj({ do: { type: 'string', enum: ['add', 'remove', 'size', 'move', 'title'] }, thing: { type: 'integer', description: 'its number on the board' }, picture: { type: 'string' }, place, size, row: { type: 'boolean' }, count: { type: 'integer', minimum: 1 }, by: { type: 'string', enum: [...M.TACT.art.BY, 'left', 'right', 'up', 'down'], description: 'for size or for move' }, bit: { type: 'boolean', description: 'move only a little' }, to: { type: ['string', 'number'], description: 'a place for move; mm of the longest side for size' }, spot: { type: 'array', items: { type: 'number' } }, text: { type: 'string', description: 'the new title' } }, ['do']) } }, ['id', 'steps']) },
  { name: 'preview', description: 'A picture of one piece as it will be printed, to look at before showing it to the person.', inputSchema: obj({ id: { type: 'string' }, piece: { type: 'integer', minimum: 1 }, face: { type: 'string', enum: ['front', 'back'] } }, ['id']) },
  { name: 'save', description: 'Writes the files: stl for a 3D printer, pdf for swell paper, brf for an embosser or a braille display. Only after the person has said yes.', inputSchema: obj({ id: { type: 'string' }, formats: { type: 'array', items: { type: 'string', enum: ['stl', 'pdf', 'brf'] } } }, ['id', 'formats']) },
];

const text = (v) => ({ type: 'text', text: typeof v === 'string' ? v : JSON.stringify(v, null, 1) });
// The arguments a model gives are checked against the schema it was shown.
function check(s, v, at = 'arguments') {
  const no = (m) => { throw new M.Refused(`${at}: ${m}`); };
  if (s.type === 'object') {
    if (!v || typeof v !== 'object' || Array.isArray(v)) no('must be an object');
    (s.required || []).forEach(k => { if (v[k] === undefined) no(`"${k}" is missing`); });
    Object.keys(v).forEach(k => { if (!s.properties[k]) no(`"${k}" is not known; use ${Object.keys(s.properties).join(', ')}`); check(s.properties[k], v[k], k); });
  } else if (s.type === 'array') {
    if (!Array.isArray(v)) no('must be a list');
    if (v.length < (s.minItems || 0) || v.length > (s.maxItems || Infinity)) no(`must have ${s.minItems || 0} to ${s.maxItems || 'any number of'} entries`);
    v.forEach((x, i) => check(s.items, x, `${at} ${i + 1}`));
  } else if (s.type === 'integer' ? !Number.isInteger(v) || v < (s.minimum ?? -Infinity) : ![].concat(s.type).includes(typeof v)) no(`must be ${s.type === 'integer' ? 'a whole number' : s.type === 'string' ? 'text' : [].concat(s.type).join(' or ')}`);
  else if (s.type === 'string' && v.length > 6000) no('is too long');
  if (s.enum && !s.enum.includes(v)) no(`must be one of ${s.enum.join(', ')}`);
}

export function server(dir) {
  const made = new Map(); let n = 0;
  async function call(name, args = {}) {
    const tool = TOOLS.find(t => t.name === name);
    if (!tool) throw new M.Refused(`there is no tool "${name}"`);
    check(tool.inputSchema, args);
    if (tool.run) return [text(tool.run(args))];
    const keep = (m) => {
      const id = `${m.doc.module}-${++n}`;
      made.set(id, m); if (made.size > 50) made.delete(made.keys().next().value);
      return [text({ id, ...M.summary(m) })];
    };
    if (tool.make) return keep(await tool.make(args));
    const m = made.get(args.id) || (() => { throw new M.Refused(`there is no "${args.id}": make it first (${[...made.keys()].join(', ') || 'nothing made yet'})`); })();
    if (name === 'change_art') return keep(await M.changeArt(m, args.steps));
    if (name === 'preview') return [{ type: 'image', data: M.preview(m, args.piece, args.face).toString('base64'), mimeType: 'image/png' }];
    return [text({ saved: M.save(m, args.formats, dir), next: 'Tell the person where the files are. Pieces are already standing for the printer: 8 mm brim, no supports.' })];
  }
  // One JSON-RPC message in, one answer out (null for a notification).
  return async function handle(msg) {
    const reply = (result) => ({ jsonrpc: '2.0', id: msg.id, result }), fail = (code, message) => ({ jsonrpc: '2.0', id: msg.id ?? null, error: { code, message } });
    if (!msg || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') return fail(-32600, 'not a request');
    if (msg.id === undefined) return null;
    if (msg.method === 'initialize') return reply({ protocolVersion: (msg.params && msg.params.protocolVersion) || '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'tact', version: '1.0.0' }, instructions: INSTRUCTIONS });
    if (msg.method === 'ping') return reply({});
    if (msg.method === 'tools/list') return reply({ tools: TOOLS.map(({ name, description, inputSchema }) => ({ name, description, inputSchema })) });
    if (msg.method === 'tools/call') {
      try { return reply({ content: await call(msg.params && msg.params.name, msg.params && msg.params.arguments) }); }
      catch (e) {
        if (!(e instanceof M.Refused)) process.stderr.write(String(e && e.stack) + '\n');
        return reply({ isError: true, content: [text(e instanceof M.Refused ? e.message : 'Tact could not do it: ' + e.message)] });
      }
    }
    return fail(-32601, 'unknown method ' + msg.method);
  };
}
export async function serve(dir) {
  const handle = server(dir);
  for await (const line of readline.createInterface({ input: process.stdin })) {
    if (!line.trim()) continue;
    let msg; try { msg = JSON.parse(line); } catch { process.stdout.write('{"jsonrpc":"2.0","id":null,"error":{"code":-32700,"message":"not JSON"}}\n'); continue; }
    const out = await handle(msg);
    if (out) process.stdout.write(JSON.stringify(out) + '\n');
  }
}
