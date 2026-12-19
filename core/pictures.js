// Tact pictures: the shape library's file paths, the word tables, and the
// picker that chooses a page's picture from the reader's idea and the story.
// Checked by tests/pictures. Top-level declarations are shared with the app.
// ─── Shape → file path lookup ─────────────────────────────────────────────────
const SHAPE_PATHS = {
  cat_sitting:'animals/cat_sitting', cat_standing:'animals/cat_standing',
  dog_sitting:'animals/dog_sitting', dog_standing:'animals/dog_standing',
  bird_flying:'animals/bird_flying', bird_perched:'animals/bird_perched',
  fish:'animals/fish', butterfly:'animals/butterfly', rabbit:'animals/rabbit',
  elephant:'animals/elephant', bear:'animals/bear', lion:'animals/lion',
  owl:'animals/owl', horse:'animals/horse', duck:'animals/duck',
  frog:'animals/frog', turtle:'animals/turtle',
  boat_small:'vehicles/boat_small', boat_sailboat:'vehicles/boat_sailboat',
  car_simple:'vehicles/car_simple', bicycle:'vehicles/bicycle',
  airplane:'vehicles/airplane', train_simple:'vehicles/train_simple', rocket:'vehicles/rocket',
  tree_simple:'nature/tree_simple', flower_simple:'nature/flower_simple',
  sun:'nature/sun', moon:'nature/moon', star:'nature/star',
  cloud:'nature/cloud', mountain:'nature/mountain', wave:'nature/wave', leaf:'nature/leaf',
  house_simple:'buildings/house_simple', castle_tower:'buildings/castle_tower',
  lighthouse:'buildings/lighthouse',
  person_standing:'people/person_standing', person_child:'people/person_child',
  person_waving:'people/person_waving',
  book:'objects/book', hat_pirate:'objects/hat_pirate', crown:'objects/crown',
  key:'objects/key', heart:'objects/heart', apple:'objects/apple', umbrella:'objects/umbrella',
  // ── fairy-tale / bedtime additions ──
  wolf:'animals/wolf', fox:'animals/fox', pig:'animals/pig', mouse:'animals/mouse',
  sheep:'animals/sheep', bee:'animals/bee', ladybug:'animals/ladybug', snail:'animals/snail',
  dragon:'animals/dragon', unicorn:'animals/unicorn',
  princess:'people/princess', king:'people/king', queen:'people/queen',
  witch:'people/witch', fairy:'people/fairy', mermaid:'people/mermaid',
  magic_wand:'objects/magic_wand', sword:'objects/sword', treasure_chest:'objects/treasure_chest',
  pumpkin:'objects/pumpkin', mushroom:'objects/mushroom', teddy_bear:'objects/teddy_bear',
  rainbow:'nature/rainbow',
  // ── batch 2 ──
  swan:'animals/swan', deer:'animals/deer', squirrel:'animals/squirrel', hedgehog:'animals/hedgehog',
  snake:'animals/snake', monkey:'animals/monkey', cow:'animals/cow',
  knight:'people/knight', wizard:'people/wizard', ghost:'people/ghost',
  bell:'objects/bell', lantern:'objects/lantern', candle:'objects/candle', mirror:'objects/mirror',
  gift:'objects/gift', balloon:'objects/balloon', ball:'objects/ball', kite:'objects/kite',
  snowflake:'nature/snowflake', bridge:'buildings/bridge',
  // ── batch 3: high-frequency story subjects that had no shape ──
  whale:'animals/whale', penguin:'animals/penguin',
  dinosaur:'animals/dinosaur', robot:'objects/robot',
  // Fruit, drawn for the memory game. No story keywords yet, so picking a
  // picture for a story is unchanged.
  pear:'food/pear', banana:'food/banana', cherries:'food/cherries', grapes:'food/grapes',
  strawberry:'food/strawberry', lemon:'food/lemon', watermelon:'food/watermelon', pineapple:'food/pineapple',
  // Sport, school and music, for games and cards. No story keywords either.
  bowling_pin:'sport/bowling_pin', goal:'sport/goal', hoop:'sport/hoop', jersey:'sport/jersey',
  medal:'sport/medal', racket:'sport/racket', roller_skate:'sport/roller_skate', sneaker:'sport/sneaker',
  trophy:'sport/trophy', whistle:'sport/whistle', backpack:'school/backpack', calculator:'school/calculator',
  clock:'school/clock', globe:'school/globe', notebook:'school/notebook', paintbrush:'school/paintbrush',
  pencil:'school/pencil', ruler:'school/ruler', scissors:'school/scissors', drum:'music/drum',
  flute:'music/flute', guitar:'music/guitar', harp:'music/harp', maracas:'music/maracas',
  microphone:'music/microphone', music_note:'music/music_note', piano:'music/piano', triangle:'music/triangle',
  trumpet:'music/trumpet', violin:'music/violin', xylophone:'music/xylophone',
};

// ─── Fallback helpers (no WebGPU path) ─────────────────────────────────────────
// Shape keyword tables (module scope so shapeLabel can reuse them). Ordered
// most-specific to most-general; whole-word match, so "mare"/sea never matches
// "re"/king. The FIRST keyword of each list doubles as the shape's human name,
// which is how a screen reader is told which picture was chosen. Plurals and
// diminutives are listed (barchetta, volpacchiotto, kittens), and no word may
// belong to two shapes; tests/pictures checks both. Words that stories mostly
// use for something else stay out: "chest" is nearly always a body part
// ("his tiny chest"), and "amici"/"friends" would take the picture away from
// whatever the friends are doing.
const SHAPE_KEYWORDS = {
  it: {
    teddy_bear:['orsacchiotto','orsacchiotti','peluche'],
    unicorn:['unicorno','unicorni'], dragon:['drago','draghi','draghetto','draghetta','draghetti'],
    mermaid:['sirena','sirene','sirenetta'], fairy:['fata','fate','fatina'],
    witch:['strega','streghe','befana','streghetta'], wizard:['mago','maghi','stregone','maghetto'],
    knight:['cavaliere','cavalieri'], ghost:['fantasma','fantasmi','spettro','fantasmino','spettri'],
    princess:['principessa','principesse','principessina'],
    queen:['regina','regine'], king:['re','sovrano','regno','reame'],
    wolf:['lupo','lupi','lupetto','lupa','lupacchiotto','lupetti'], fox:['volpe','volpi','volpina','volpacchiotto','volpacchiotta','volpetta'],
    swan:['cigno','cigni','cignetto'], deer:['cervo','cervi','cerbiatto','cerbiatti','cerva','renna','renne'],
    squirrel:['scoiattolo','scoiattoli','scoiattolino','scoiattolina'], hedgehog:['riccio','ricci','porcospino','riccetto','porcospini'],
    snake:['serpente','serpenti','serpe','biscia','serpentello','serpi'], monkey:['scimmia','scimmie','scimmietta','scimmiette','scimpanzé'],
    cow:['mucca','mucche','vacca','mucchina','vitello','vitellino'],
    pig:['maiale','maiali','maialino','porcellino','maialini','porcellini'], mouse:['topo','topi','topolino','topolina','topolini','topino'],
    sheep:['pecora','pecore','pecorella','agnello','pecorelle','agnellino','agnelli'], bee:['ape','api','apetta','apina','apine','apette'],
    ladybug:['coccinella','coccinelle','coccinellina'], snail:['lumaca','lumache','chiocciola','lumachina','lumachine','chiocciole'],
    rabbit:['coniglio','conigli','coniglietto','lepre','coniglietta','coniglietti','leprotto','lepri'],
    cat_sitting:['gatto','gatti','gattino','micio','micia','gatta','gattina','gattini','gattine','micetto','micetti','gattone'],
    dog_sitting:['cane','cani','cagnolino','cucciolo','cagnolina','cagnolini','cagnetto','cucciola','cuccioli'], owl:['gufo','gufi','civetta','gufetto','civette','barbagianni'],
    horse:['cavallo','cavalli','cavallino','pony','puledro','cavallina','cavallini','puledri','puledrino'],
    duck:['anatra','anatre','anatroccolo','papera','anatroccoli','paperella','paperelle','papere'], frog:['rana','rane','ranocchio','rospo','ranocchia','ranocchie','ranocchietto','ranocchi','rospi'],
    turtle:['tartaruga','tartarughe','tartarughina','tartarughine'], elephant:['elefante','elefanti','elefantino','elefantina','elefantini'],
    whale:['balena','balene','balenottera','balenina','balenotto'], penguin:['pinguino','pinguini','pinguinetto'],
    dinosaur:['dinosauro','dinosauri','dino','tirannosauro','brontosauro','dinosaurino','dinosaurini','triceratopo','stegosauro'],
    robot:['robot','robottino','automa','robottini'],
    lion:['leone','leoni','leoncino','leonessa','leoncini'], bear:['orso','orsi','orsetto','orsa','orsetta','orsetti'],
    bird_flying:['uccello','uccelli','uccellino','passero','colomba','uccellini','passerotto','passerotti','pettirosso','rondine','rondini','gabbiano','gabbiani','colombe'],
    butterfly:['farfalla','farfalle','farfallina','farfalline'], fish:['pesce','pesci','pesciolino','pesciolini','pescetto'],
    magic_wand:['bacchetta','bacchette'], sword:['spada','spade'],
    treasure_chest:['tesoro','forziere','scrigno','oro','tesori','forzieri','scrigni'], pumpkin:['zucca','zucche'],
    mushroom:['fungo','funghi','funghetto','funghetti'], crown:['corona','corone','coroncina'], key:['chiave','chiavi','chiavetta'],
    apple:['mela','mele'], book:['libro','libri','libretto','libricino'], heart:['cuore','cuori'],
    umbrella:['ombrello','ombrelli','ombrellino'], hat_pirate:['pirata','pirati'], rainbow:['arcobaleno'],
    bell:['campana','campanella','campane','campanelle','campanellino'], lantern:['lanterna','lanterne','lanternina'], candle:['candela','candele','candelina','candeline'],
    mirror:['specchio','specchi','specchietto'], gift:['regalo','regali','dono','regalino','pacchetto','doni'], balloon:['palloncino','palloncini','mongolfiera'],
    ball:['palla','palle','pallone','pallina','palline'], kite:['aquilone','aquiloni'], snowflake:['fiocco','neve','fiocchi'],
    bridge:['ponte','ponti'],
    moon:['luna','lune'], sun:['sole'], star:['stella','stelle','stellina','stelline'],
    cloud:['nuvola','nuvole','nube','nuvoletta','nuvolette'], rocket:['razzo','razzi','astronave','astronavi','navicella'],
    boat_sailboat:['barca','barche','nave','navi','vela','veliero','barchetta','barchette','velieri','canoa','zattera'],
    car_simple:['auto','macchina','automobile','macchinina','automobili'], train_simple:['treno','treni','trenino'],
    airplane:['aereo','aerei','aeroplano','aeroplanino','aeroplani'], bicycle:['bicicletta','bici','biciclette'],
    tree_simple:['albero','alberi','bosco','foresta','alberello','alberelli','quercia','abete'],
    flower_simple:['fiore','fiori','rosa','margherita','giardino','fiorellino','fiorellini','tulipano','girasole'],
    mountain:['montagna','montagne','monte','collina','colline','monti'], wave:['onda','onde','mare','oceano'],
    leaf:['foglia','foglie','fogliolina','foglioline'], house_simple:['casa','case','casetta','capanna','casette','casina'],
    castle_tower:['castello','castelli','palazzo','torre','torri'], lighthouse:['faro','fari'],
    person_child:['bambino','bambina','bimbo','bimba','bambini','bambine','bimbi','bimbe','ragazzino','ragazzina'],
    person_standing:['persona','uomo','donna','amico','amica']
  },
  en: {
    teddy_bear:['teddy'], unicorn:['unicorn','unicorns'], dragon:['dragon','dragons'],
    mermaid:['mermaid','mermaids'], fairy:['fairy','fairies','pixie','pixies'],
    witch:['witch','witches'], wizard:['wizard','wizards','sorcerer','magician','magicians'],
    knight:['knight','knights'], ghost:['ghost','ghosts'],
    princess:['princess','princesses'],
    queen:['queen','queens'], king:['king','kings','kingdom'],
    wolf:['wolf','wolves'], fox:['fox','foxes','vixen'], pig:['pig','pigs','piglet','hog','piglets','piggy','hogs'],
    mouse:['mouse','mice'], sheep:['sheep','lamb','lambs','ewe'], bee:['bee','bees','bumblebee','bumblebees','honeybee'],
    ladybug:['ladybug','ladybird','ladybugs','ladybirds'], snail:['snail','snails'],
    swan:['swan','swans','cygnet'], deer:['deer','fawn','fawns','reindeer','doe','stag'], squirrel:['squirrel','squirrels'],
    hedgehog:['hedgehog','hedgehogs'], snake:['snake','snakes','serpent','serpents'],
    monkey:['monkey','monkeys','chimp','chimpanzee'], cow:['cow','cows','calf','calves'],
    rabbit:['rabbit','rabbits','bunny','bunnies','hare'],
    cat_sitting:['cat','cats','kitten','kitty','kittens','kitties'], dog_sitting:['dog','dogs','puppy','pup','puppies','pups','doggy','hound'],
    owl:['owl','owls','owlet'], horse:['horse','horses','pony','foal','ponies','foals'], duck:['duck','ducks','duckling','ducklings'],
    frog:['frog','frogs','toad','toads'], turtle:['turtle','turtles','tortoise','tortoises'],
    elephant:['elephant','elephants'], lion:['lion','lions','lioness'], bear:['bear','bears'],
    whale:['whale','whales'], penguin:['penguin','penguins'],
    dinosaur:['dinosaur','dinosaurs','dino','trex','rex','dinos','triceratops','stegosaurus'], robot:['robot','robots'],
    bird_flying:['bird','birds','sparrow','robin','pigeon','birdie','gull','gulls','seagull','seagulls','robins','sparrows','pigeons','doves'],
    butterfly:['butterfly','butterflies','moth'], fish:['fish','fishes','goldfish'],
    magic_wand:['wand','wands'], sword:['sword','swords'],
    treasure_chest:['treasure','gold','jewels'], pumpkin:['pumpkin','pumpkins'],
    mushroom:['mushroom','mushrooms','toadstool'], crown:['crown','crowns'], key:['key','keys'],
    apple:['apple','apples'], book:['book','books'], heart:['heart','hearts'],
    umbrella:['umbrella','umbrellas'], hat_pirate:['pirate','pirates'], rainbow:['rainbow','rainbows'],
    bell:['bell','bells'], lantern:['lantern','lanterns'], candle:['candle','candles'],
    mirror:['mirror','mirrors'], gift:['gift','gifts','present','presents'], balloon:['balloon','balloons'],
    ball:['ball','balls'], kite:['kite','kites'], snowflake:['snowflake','snow','snowy','snowflakes'],
    bridge:['bridge','bridges'],
    moon:['moon','moonlight'], sun:['sun','sunny','sunshine','sunbeam'], star:['star','stars','wish'],
    cloud:['cloud','clouds'], rocket:['rocket','spaceship','rockets','spaceships'],
    boat_sailboat:['boat','boats','ship','sail','sailboat','ships','canoe','raft'], car_simple:['car','cars'],
    train_simple:['train','trains'], airplane:['airplane','plane','jet','airplanes','planes','aeroplane'],
    bicycle:['bicycle','bike','bicycles','bikes'], tree_simple:['tree','trees','forest','woods','oak','oaks'],
    flower_simple:['flower','flowers','rose','daisy','garden','tulip','sunflower','blossom','daisies','roses'],
    mountain:['mountain','mountains','hill','hills'], wave:['wave','waves','sea','ocean'],
    leaf:['leaf','leaves'], house_simple:['house','home','cottage','houses','cabin','hut'],
    castle_tower:['castle','castles','palace','tower'], lighthouse:['lighthouse','lighthouses'],
    person_child:['child','girl','boy','kid','girls','boys','kids','children'], person_standing:['person','man','woman','friend']
  }
};

// Shapes whose words are mostly figures of speech or a detail of someone else
// ("her heart beating", "eyes like stars", "a pirate cat"). They still win
// when nothing else is named.
const WEAK_SHAPES = new Set(['heart', 'star', 'hat_pirate']);

// A shape that is a particular kind of another one. When the reader's idea
// names the particular one, the story's plain word for the general one means
// it too: asked for "a teddy bear", a story that only ever says "the bear"
// still shows the teddy bear.
const SHAPE_REFINES = { teddy_bear: 'bear' };

const wordsOf = (text) => (text || '').toLowerCase().split(/[^a-zàèéìòù]+/).filter(Boolean);

// Picks the picture for a page. The first matching shape in table order used to
// win, so "two friends and a paper boat" got a heart because the story said
// "her heart beating" and heart comes before boat in the table. Now every named
// shape is scored: what the reader asked for (idea) counts most, then how often
// the page and the whole story mention it; figure-of-speech shapes count less,
// and an earlier mention breaks ties. Within the idea, the first thing named is
// usually the main character ("a fox who guards a castle"), so it counts more.
function pickShapeFromText(text, lang, idea = '', story = '') {
  const keywords = SHAPE_KEYWORDS[lang === 'it' ? 'it' : 'en'];
  const page = wordsOf(text), ideaW = wordsOf(idea), all = wordsOf(story);
  let best = null, bestScore = 0, bestPos = Infinity;
  const named = (shape) => keywords[shape] && ideaW.some(w => keywords[shape].includes(w));
  const refined = {};   // general shape → the particular one the idea names
  for (const [special, general] of Object.entries(SHAPE_REFINES)) if (named(special)) refined[general] = special;
  for (const [shape, keys] of Object.entries(keywords)) {
    if (refined[shape]) continue;
    const general = SHAPE_REFINES[shape];
    const ks = new Set(general && refined[general] === shape ? keys.concat(keywords[general] || []) : keys);
    const onPage = page.filter(w => ks.has(w)).length;
    const ideaPos = ideaW.findIndex(w => ks.has(w));
    const inStory = all.filter(w => ks.has(w)).length;
    let score = (ideaPos < 0 ? 0 : Math.max(10, 20 - 2 * ideaPos)) + onPage * 2 + inStory;
    if (!score) continue;
    if (WEAK_SHAPES.has(shape)) score *= 0.3;
    const pos = page.findIndex(w => ks.has(w));
    const at = pos < 0 ? Infinity : pos;
    if (score > bestScore || (score === bestScore && at < bestPos)) { best = shape; bestScore = score; bestPos = at; }
  }
  return best || 'star';
}

// Human-readable name of a shape in the given language, for screen-reader
// announcements. Uses the first keyword (the canonical word) and falls back to
// the shape id with suffixes stripped if a shape has no keyword list.
function shapeLabel(shape, lang) {
  const table = SHAPE_KEYWORDS[lang === 'it' ? 'it' : 'en'];
  if (table[shape] && table[shape][0]) return table[shape][0];
  const star = lang === 'it' ? 'stella' : 'star';
  if (!shape || shape === 'star') return star;
  return shape.replace(/_(sitting|standing|simple|flying|perched|small|sailboat)$/,'').replace(/_/g,' ');
}
