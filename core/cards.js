// Collectible cards: a picture and a name on the front, three short facts in
// braille and the number in the series on the back.
//
// The card is the one in assets/mockups/collectible.svg: 70 x 100 mm on a 2 mm
// plate, the top-right corner cut (top left on the back) so it shows which way
// is up. Front: a picture as large as the card allows, the name in raised
// capitals and in braille at the bottom left. Back: up to 7 lines of 9 braille
// cells, 10 mm apart as on a story page, the number in raised print at the
// bottom left and in braille at the bottom right. It is printed standing up,
// because both faces are raised.
//
// A topic ("animali del bosco", "farm animals") picks a series, a list of
// pictures from the library. The facts are written here, short enough for the
// card, and are elementary; nobody has reviewed them yet, so a document starts
// with review: pending like every other. A topic with no series is refused with
// the list of series, so the interface can ask. A person, or a model the
// person then checks, can give other cards: build({ cards: [{ name, shape,
// facts }] }).
//
// Plain script, no build: needs SHAPE_PATHS (core/pictures.js), window.TACT
// (braille, lettering, doc, request, memory for the names). Runs in Node.
(function () {
  var T = window.TACT, WORDS = T.memory.WORDS;

  // Three facts for each picture: { it: [...], en: [...] }.
  var FACTS = {
    fox: { it: ['vive nel bosco', 'esce di notte', 'mangia frutti e topi'], en: ['lives in the woods', 'hunts at night', 'eats mice'] },
    owl: { it: ['vola senza rumore', 'caccia di notte', 'ha occhi grandi'], en: ['flies in silence', 'hunts at night', 'has big eyes'] },
    deer: { it: ['mangia foglie', 'corre e salta', 'il maschio ha corna'], en: ['eats leaves', 'runs and leaps', 'males have antlers'] },
    squirrel: { it: ['sta sugli alberi', 'mangia noci', 'ha la coda folta'], en: ['climbs trees', 'eats nuts', 'has a bushy tail'] },
    hedgehog: { it: ['ha aculei sul dorso', 'si chiude a palla', "d'inverno dorme"], en: ['has sharp spines', 'rolls into a ball', 'sleeps in winter'] },
    bear: { it: ['è grande e forte', 'mangia bacche e miele', "d'inverno dorme"], en: ['big and strong', 'eats berries and honey', 'sleeps in winter'] },
    wolf: { it: ['vive in branco', 'ulula di notte', 'caccia con gli altri'], en: ['lives in a pack', 'howls at night', 'hunts with others'] },

    cow: { it: ['mangia erba', 'ci dà il latte', 'dice muu'], en: ['eats grass', 'gives us milk', 'says moo'] },
    pig: { it: ['annusa col muso', 'ama il fango', 'dice oink'], en: ['sniffs with its snout', 'loves mud', 'says oink'] },
    sheep: { it: ['ha il pelo di lana', 'vive in gregge', 'dice bee'], en: ['has a wool coat', 'lives in a flock', 'says baa'] },
    horse: { it: ['corre al galoppo', 'mangia fieno', 'dorme in piedi'], en: ['gallops fast', 'eats hay', 'can sleep standing'] },
    duck: { it: ['nuota e vola', 'ha il becco largo', 'dice qua qua'], en: ['swims and flies', 'has a wide beak', 'says quack'] },
    dog_standing: { it: ['ha un gran fiuto', 'fa la guardia', 'dice bau'], en: ['has a great nose', 'guards the house', 'says woof'] },
    cat_sitting: { it: ['vede bene al buio', 'fa le fusa', 'si lava da solo'], en: ['sees well in the dark', 'purrs', 'washes itself'] },
    rabbit: { it: ['ha orecchie lunghe', 'scava tane', 'salta veloce'], en: ['has long ears', 'digs burrows', 'hops fast'] },
    mouse: { it: ['è piccolo e svelto', 'rosicchia semi', 'ha la coda lunga'], en: ['small and quick', 'gnaws seeds', 'has a long tail'] },

    fish: { it: ['vive in acqua', 'respira con le branchie', 'nuota con le pinne'], en: ['lives in water', 'breathes with gills', 'swims with fins'] },
    whale: { it: ['è un mammifero', 'respira aria', 'è enorme'], en: ['is a mammal', 'breathes air', 'is huge'] },
    turtle: { it: ['ha il guscio', 'cammina piano', 'vive a lungo'], en: ['has a hard shell', 'walks slowly', 'lives very long'] },
    penguin: { it: ['non sa volare', 'nuota benissimo', 'vive sulle coste'], en: ['cannot fly', 'swims very well', 'lives by the sea'] },

    butterfly: { it: ['nasce bruco', 'ha quattro ali', 'beve nettare'], en: ['has four wings', 'drinks nectar', 'tastes with its feet'] },
    bee: { it: ['fa il miele', 'vola di fiore in fiore', "vive in un'arnia"], en: ['makes honey', 'visits flowers', 'lives in a hive'] },
    ladybug: { it: ['è rossa a puntini', 'mangia afidi', 'ha sei zampe'], en: ['is red with spots', 'eats aphids', 'has six legs'] },
    snail: { it: ['porta la casa', 'striscia piano', 'esce con la pioggia'], en: ['carries its shell', 'moves slowly', 'comes out in rain'] },
    frog: { it: ['salta lontano', 'nasce girino', 'dice cra cra'], en: ['leaps far', 'starts as a tadpole', 'croaks'] },

    elephant: { it: ['usa il naso come una mano', 'ha grandi orecchie', 'mangia piante'], en: ['its nose works as a hand', 'has big ears', 'eats plants'] },
    lion: { it: ['ruggisce', 'il maschio ha la criniera', 'vive in branco'], en: ['roars', 'males have a mane', 'lives in a pride'] },
    monkey: { it: ['sale sugli alberi', 'ama la frutta', 'usa bene le mani'], en: ['climbs trees', 'likes fruit', 'has clever hands'] },
    snake: { it: ['non ha zampe', 'striscia', 'cambia la pelle'], en: ['has no legs', 'slides along', 'sheds its skin'] },
    bird_flying: { it: ['ha le ali', 'fa il nido', 'canta al mattino'], en: ['has wings', 'builds a nest', 'sings at dawn'] },
    dinosaur: { it: ['visse molto tempo fa', 'nasceva da un uovo', 'è estinto'], en: ['lived long ago', 'hatched from an egg', 'is extinct'] },

    apple: { it: ['ha la buccia liscia', 'è croccante', 'ha dentro i semi'], en: ['has smooth skin', 'is crunchy', 'has seeds inside'] },
    pear: { it: ['è stretta in alto', 'è dolce e succosa', 'ha il picciolo'], en: ['narrow at the top', 'sweet and juicy', 'has a stem'] },
    banana: { it: ['è lunga e curva', 'si sbuccia', 'dentro è morbida'], en: ['long and curved', 'has a thick peel', 'is soft inside'] },
    cherries: { it: ['stanno a coppie', 'sono piccole', 'hanno un nocciolo'], en: ['hang in pairs', 'small and round', 'have a stone'] },
    grapes: { it: ['cresce a grappoli', 'ha tanti acini', 'si fa il vino'], en: ['grow in bunches', 'small and juicy', 'make wine'] },
    strawberry: { it: ['profuma molto', 'ha i semi fuori', 'cresce in basso'], en: ['smells sweet', 'has seeds outside', 'grows low down'] },
    lemon: { it: ['è molto aspro', 'ha la buccia ruvida', 'profuma'], en: ['is very sour', 'has a rough peel', 'smells fresh'] },
    watermelon: { it: ['è grande e pesante', 'è piena di acqua', 'si mangia fresca'], en: ['big and heavy', 'full of water', 'eaten in summer'] },
    pineapple: { it: ['ha la buccia che punge', 'ha un ciuffo', 'è dolce e aspro'], en: ['has a spiky skin', 'has a leafy top', 'sweet and sour'] },

    sun: { it: ['è una stella', 'ci dà luce e calore', 'è enorme'], en: ['is a star', 'gives us light and heat', 'is huge'] },
    moon: { it: ['è un satellite', 'riflette il sole', 'si vede di notte'], en: ['goes around us', 'reflects the sun', 'seen at night'] },
    star: { it: ['è un sole lontano', 'fa luce da sola', 'si vede di notte'], en: ['is a far away sun', 'makes its own light', 'seen at night'] },
    cloud: { it: ['è fatta di gocce', 'porta la pioggia', 'va col vento'], en: ['is made of drops', 'brings rain', 'moves with the wind'] },
    rainbow: { it: ['nasce da sole e pioggia', 'è un arco', 'ha tanti colori'], en: ['comes from sun and rain', 'is an arc', 'has many colours'] },
    snowflake: { it: ['ha sei punte', 'è di ghiaccio', 'cade piano'], en: ['has six points', 'is made of ice', 'falls slowly'] },

    boat_sailboat: { it: ['sta a galla', 'porta persone', 'si ferma in porto'], en: ['floats on water', 'carries people', 'stops in a harbour'] },
    car_simple: { it: ['ha quattro ruote', 'ha il motore', 'suona il clacson'], en: ['has four wheels', 'has an engine', 'honks its horn'] },
    bicycle: { it: ['ha due ruote', 'si pedala', 'suona drin drin'], en: ['has two wheels', 'has pedals', 'rings its bell'] },
    airplane: { it: ['vola in alto', 'ha due ali', 'fa molto rumore'], en: ['flies very high', 'has two wings', 'is very loud'] },
    train_simple: { it: ['va sui binari', 'ha molti vagoni', 'fischia'], en: ['runs on rails', 'has many cars', 'blows a whistle'] },
    rocket: { it: ['va nello spazio', 'fa un gran rumore', 'è veloce'], en: ['goes to space', 'is very loud', 'is very fast'] },

    tree_simple: { it: ['ha le radici', 'ha la corteccia', 'fa ombra'], en: ['has roots', 'has rough bark', 'gives shade'] },
    flower_simple: { it: ['ha i petali', 'spesso profuma', 'piace alle api'], en: ['has petals', 'often smells sweet', 'bees love it'] },
    mountain: { it: ['è molto alta', 'in cima fa freddo', 'ha sentieri'], en: ['is very tall', 'is cold at the top', 'has steep paths'] },
    wave: { it: ['viene dal vento', 'si rompe a riva', 'fa rumore'], en: ['made by the wind', 'breaks on the shore', 'is noisy'] },
    leaf: { it: ['cresce sui rami', 'ha le nervature', 'secca fa crac'], en: ['grows on branches', 'has thin veins', 'dry ones crunch'] },
    mushroom: { it: ['ha un cappello', 'cresce nel bosco', 'può fare male'], en: ['has a cap', 'grows in the woods', 'can be harmful'] },
    pumpkin: { it: ['ha la buccia dura', 'è piena di semi', 'è grande e tonda'], en: ['has a hard skin', 'is full of seeds', 'big and round'] },
    swan: { it: ['ha il collo lungo', 'nuota sui laghi', 'ha grandi ali'], en: ['has a long neck', 'swims on lakes', 'has big wings'] },

    house_simple: { it: ['ha un tetto', 'ha porte e finestre', 'ci si abita'], en: ['has a roof', 'has doors and windows', 'keeps you warm'] },
    castle_tower: { it: ['ha mura spesse', 'ha le torri', 'è molto antico'], en: ['has thick walls', 'has towers', 'is very old'] },
    lighthouse: { it: ['sta sulla costa', 'guida le navi', 'è una torre'], en: ['stands by the sea', 'guides ships', 'is a tall tower'] },
    bridge: { it: ['passa sul fiume', 'unisce due rive', 'regge le auto'], en: ['crosses a river', 'joins two banks', 'holds up cars'] },

    dragon: { it: ['sputa fuoco', 'ha grandi ali', 'vive nelle fiabe'], en: ['breathes fire', 'has big wings', 'lives in tales'] },
    unicorn: { it: ['ha un corno', 'sembra un cavallo', 'vive nelle fiabe'], en: ['has one horn', 'looks like a horse', 'lives in tales'] },
    princess: { it: ['vive a palazzo', 'è figlia di un re', 'ha una corona'], en: ['lives in a palace', "is a king's child", 'wears a crown'] },
    king: { it: ['porta la corona', 'guida un regno', 'siede sul trono'], en: ['wears a crown', 'rules a kingdom', 'sits on a throne'] },
    queen: { it: ['porta la corona', 'guida un regno', 'vive a palazzo'], en: ['wears a crown', 'rules a kingdom', 'lives in a palace'] },
    witch: { it: ['usa una scopa', 'fa le pozioni', 'ha un cappello'], en: ['rides a broom', 'brews potions', 'has a pointed hat'] },
    fairy: { it: ['ha le ali', 'è piccolina', 'usa la bacchetta'], en: ['has wings', 'is very small', 'uses a wand'] },
    mermaid: { it: ['ha la coda', 'vive nel mare', 'canta molto bene'], en: ['has a fish tail', 'lives in the sea', 'sings very well'] },
    knight: { it: ['va a cavallo', 'ha la corazza', 'porta lo scudo'], en: ['rides a horse', 'wears armour', 'has a shield'] },
    wizard: { it: ['fa le magie', 'ha un bastone', 'legge libri antichi'], en: ['makes magic', 'has a staff', 'reads old books'] },
    ghost: { it: ['dice buuu', 'passa i muri', 'vive nelle fiabe'], en: ['says boo', 'walks through walls', 'lives in tales'] },
    crown: { it: ['sta sulla testa', 'la portano i re', 'ha le punte'], en: ['worn on the head', 'kings wear it', 'has points'] },
    magic_wand: { it: ['fa le magie', 'è un bastone', 'la usano le fate'], en: ['makes magic', 'is a thin stick', 'fairies use it'] },
    sword: { it: ['è lunga e dura', 'è di metallo', 'la usava il cavaliere'], en: ['long and hard', 'is made of metal', 'knights used it'] },
    treasure_chest: { it: ['sta in un baule', 'è ben nascosto', 'piace ai pirati'], en: ['kept in a chest', 'is well hidden', 'pirates want it'] },
    hat_pirate: { it: ['sta sulla testa', 'è da pirata', 'ripara dal sole'], en: ['worn on the head', 'is for pirates', 'keeps the sun off'] },

    book: { it: ['ha tante pagine', 'racconta storie', 'si può ascoltare'], en: ['has many pages', 'tells stories', 'can be read aloud'] },
    key: { it: ['apre le porte', 'è di metallo', 'gira nella toppa'], en: ['opens doors', 'is made of metal', 'turns in a lock'] },
    heart: { it: ['batte sempre', 'è nel petto', 'spinge il sangue'], en: ['is always beating', 'is in your chest', 'pumps blood'] },
    umbrella: { it: ['ferma la pioggia', 'si apre e chiude', 'ha un manico'], en: ['keeps rain off', 'opens and closes', 'has a handle'] },
    teddy_bear: { it: ['è morbido', 'si abbraccia', 'dorme con te'], en: ['is soft', 'loves a hug', 'sleeps with you'] },
    bell: { it: ['fa din don', 'è di metallo', 'sta sul campanile'], en: ['goes ding dong', 'is made of metal', 'hangs in a tower'] },
    lantern: { it: ['fa luce', 'ha un manico', 'si porta a mano'], en: ['gives light', 'has a handle', 'carried by hand'] },
    candle: { it: ['è di cera', 'la fiamma scotta', 'si scioglie'], en: ['is made of wax', 'its flame is hot', 'melts slowly'] },
    mirror: { it: ['è liscio', 'è di vetro', 'al tatto è freddo'], en: ['is smooth', 'is made of glass', 'feels cold'] },
    gift: { it: ['è una sorpresa', 'ha un fiocco', 'si scarta'], en: ['is a surprise', 'has a bow', 'you unwrap it'] },
    balloon: { it: ['è pieno di aria', 'è leggero', 'può scoppiare'], en: ['is full of air', 'is very light', 'can pop'] },
    ball: { it: ['è rotonda', 'rimbalza', 'si lancia'], en: ['is round', 'bounces', 'you throw it'] },
    kite: { it: ['vola col vento', 'ha un filo', 'è leggero'], en: ['flies in the wind', 'has a string', 'is very light'] },
    robot: { it: ['è una macchina', 'ha un motore', 'segue ordini'], en: ['is a machine', 'has a motor', 'follows orders'] },

    racket: { it: ['ha le corde', 'colpisce la palla', 'ha un manico'], en: ['has strings', 'hits the ball', 'has a handle'] },
    trophy: { it: ['la vince il primo', 'ha due manici', 'è di metallo'], en: ['is for the winner', 'has two handles', 'is made of metal'] },
    medal: { it: ['si porta al collo', 'è rotonda', 'premia chi vince'], en: ['hangs on a ribbon', 'is round', 'is for winners'] },
    whistle: { it: ['ci si soffia', 'è molto forte', "l'arbitro lo usa"], en: ['you blow into it', 'is very loud', 'referees use it'] },
    jersey: { it: ['ha un numero', 'ha due maniche', 'è della squadra'], en: ['has a number', 'has two sleeves', 'worn by a team'] },
    hoop: { it: ['ha una rete', 'sta in alto', 'ci entra la palla'], en: ['has a net', 'is up high', 'the ball goes in'] },
    bowling_pin: { it: ['sta in piedi', 'cade con la palla', 'fa rumore'], en: ['stands up', 'a ball knocks it', 'falls with a bang'] },
    roller_skate: { it: ['ha le rotelle', 'si mette ai piedi', 'corre veloce'], en: ['has wheels', 'worn on your foot', 'rolls fast'] },
    goal: { it: ['ha una rete', 'ha due pali', 'ci entra la palla'], en: ['has a net', 'has two posts', 'the ball goes in'] },
    sneaker: { it: ['ha la suola', 'si allaccia', 'serve per correre'], en: ['has a rubber sole', 'has laces', 'good for running'] },

    pencil: { it: ['è di legno', 'scrive e disegna', 'si tempera'], en: ['is made of wood', 'writes and draws', 'can be sharpened'] },
    scissors: { it: ['tagliano la carta', 'hanno due lame', 'fanno zac zac'], en: ['cut paper', 'have two blades', 'go snip snip'] },
    ruler: { it: ['serve a misurare', 'è dritto', 'ha le tacche'], en: ['measures things', 'is straight', 'has small marks'] },
    backpack: { it: ['sta sulle spalle', 'porta i libri', 'ha le tasche'], en: ['worn on the back', 'carries books', 'has pockets'] },
    notebook: { it: ['ha tanti fogli', 'ci si scrive', 'ha gli anelli'], en: ['has many sheets', 'you write in it', 'has rings'] },
    globe: { it: ['è tondo', 'gira', 'mostra la Terra'], en: ['is round', 'spins around', 'shows the Earth'] },
    clock: { it: ['fa tic tac', 'dice che ora è', 'ha due lancette'], en: ['goes tick tock', 'tells the time', 'has two hands'] },
    paintbrush: { it: ['ha le setole', 'serve a dipingere', 'ha un manico'], en: ['has soft bristles', 'is for painting', 'has a handle'] },
    calculator: { it: ['fa i conti', 'ha i tasti', 'alcune parlano'], en: ['does sums', 'has keys', 'some can talk'] },

    guitar: { it: ['ha sei corde', 'si pizzica', 'ha un manico'], en: ['has six strings', 'you pluck it', 'has a long neck'] },
    violin: { it: ['ha un arco', 'ha quattro corde', 'è di legno'], en: ['played with a bow', 'has four strings', 'is made of wood'] },
    piano: { it: ['ha molti tasti', 'ha i pedali', 'dentro ha le corde'], en: ['has many keys', 'has pedals', 'has strings inside'] },
    drum: { it: ['si batte', 'ha due bacchette', 'fa bum bum'], en: ['you hit it', 'has two sticks', 'goes boom boom'] },
    trumpet: { it: ['ci si soffia', 'è di ottone', 'è molto forte'], en: ['you blow into it', 'is made of brass', 'is very loud'] },
    flute: { it: ['ci si soffia', 'ha tanti buchi', 'ha un suono dolce'], en: ['you blow into it', 'has finger holes', 'sounds sweet'] },
    harp: { it: ['ha molte corde', 'si pizzica', 'è alta'], en: ['has many strings', 'you pluck it', 'is very tall'] },
    maracas: { it: ['si scuotono', 'hanno dentro i semi', 'vanno in coppia'], en: ['you shake them', 'have seeds inside', 'come in pairs'] },
    xylophone: { it: ['ha tante barre', 'si batte', 'è di legno'], en: ['has many bars', 'you tap it', 'is made of wood'] },
    music_note: { it: ['è un suono', 'si può cantare', 'ce ne sono sette'], en: ['is a sound', 'you can sing it', 'has seven names'] },
    triangle: { it: ['è di metallo', 'ha tre lati', 'fa din'], en: ['is made of metal', 'has three sides', 'goes ting'] },
    microphone: { it: ['alza la voce', 'ci si parla dentro', 'lo usa chi canta'], en: ['makes you louder', 'you speak into it', 'singers use it'] }
  };

  // Series, most specific first. stems: the start of the words that call it,
  // without accents, as in core/memory.js.
  var SERIES = [
    { id: 'forest', name: ['animali del bosco', 'forest animals'], stems: ['bosc', 'forest', 'selv', 'wood'],
      shapes: ['fox', 'owl', 'deer', 'squirrel', 'hedgehog', 'bear', 'wolf'] },
    { id: 'farm', name: ['animali della fattoria', 'farm animals'], stems: ['fattori', 'farm', 'campagn', 'stall', 'barn'],
      shapes: ['cow', 'pig', 'sheep', 'horse', 'duck', 'dog_standing', 'cat_sitting', 'rabbit', 'mouse'] },
    { id: 'sea', name: ['animali del mare', 'sea animals'], stems: ['mare', 'marin', 'ocean', 'sea', 'acqua'],
      shapes: ['fish', 'whale', 'turtle', 'penguin'] },
    { id: 'insects', name: ['insetti', 'insects'], stems: ['insett', 'insect', 'bug'],
      shapes: ['butterfly', 'bee', 'ladybug'] },
    { id: 'garden', name: ['animali del giardino', 'garden animals'], stems: ['giardin', 'prat', 'garden', 'meadow'],
      shapes: ['butterfly', 'bee', 'ladybug', 'snail', 'frog', 'hedgehog', 'bird_flying'] },
    { id: 'fruit', name: ['frutta', 'fruit'], stems: ['frutt', 'fruit'],
      shapes: ['apple', 'pear', 'banana', 'cherries', 'grapes', 'strawberry', 'lemon', 'watermelon', 'pineapple'] },
    { id: 'sport', name: ['sport', 'sport'], stems: ['sport', 'calci', 'tennis', 'basket', 'palestr', 'atlet', 'olimpi', 'football', 'soccer', 'gym'],
      shapes: ['ball', 'racket', 'whistle', 'jersey', 'goal', 'trophy', 'sneaker', 'hoop', 'medal', 'bowling_pin', 'roller_skate', 'bicycle'] },
    { id: 'school', name: ['scuola', 'school'], stems: ['scuol', 'scolast', 'cancelleri', 'school', 'classroom', 'stationer'],
      shapes: ['pencil', 'book', 'scissors', 'backpack', 'ruler', 'notebook', 'clock', 'globe', 'paintbrush', 'calculator'] },
    { id: 'music', name: ['musica', 'music'], stems: ['music', 'strument', 'orchestr', 'instrument', 'orchestra'],
      shapes: ['guitar', 'drum', 'trumpet', 'piano', 'violin', 'flute', 'maracas', 'xylophone', 'harp', 'triangle', 'bell', 'microphone', 'music_note'] },
    { id: 'vehicles', name: ['mezzi di trasporto', 'vehicles'], stems: ['mezz', 'trasport', 'veicol', 'vehicle', 'transport'],
      shapes: ['car_simple', 'bicycle', 'airplane', 'train_simple', 'rocket', 'boat_sailboat'] },
    { id: 'fairy', name: ['fiabe', 'fairy tales'], stems: ['fiab', 'favol', 'magi', 'castell', 'princip', 'fairy', 'tale', 'castle', 'princess'],
      shapes: ['dragon', 'unicorn', 'princess', 'king', 'queen', 'witch', 'fairy', 'knight', 'wizard', 'mermaid', 'castle_tower', 'ghost'] },
    { id: 'sky', name: ['cielo', 'sky'], stems: ['ciel', 'sky', 'meteo', 'weather'],
      shapes: ['sun', 'moon', 'star', 'cloud', 'rainbow', 'snowflake'] },
    { id: 'animals', name: ['animali', 'animals'], stems: ['animal', 'besti', 'zoo', 'savan'],
      shapes: ['elephant', 'lion', 'monkey', 'snake', 'penguin', 'bear', 'horse', 'whale', 'turtle', 'owl', 'dinosaur', 'cat_sitting',
        'dog_standing', 'rabbit', 'fox', 'frog', 'butterfly', 'duck', 'cow', 'sheep', 'pig', 'fish', 'bird_flying', 'squirrel', 'wolf'] }
  ];
  var DEFAULT_CARDS = 12;

  function topicWords(topic) { return T.request.plain(topic || '').split(/[^a-z]+/).filter(Boolean); }
  function findSeries(topic) {
    var words = topicWords(topic);
    for (var i = 0; i < SERIES.length; i++) {
      var s = SERIES[i];
      if (words.some(function (w) { return s.stems.some(function (st) { return w.indexOf(st) === 0; }); })) return s;
    }
    return null;
  }
  // "carte della volpe e del gufo": the pictures named in the topic, in order.
  function namedShapes(topic, li) {
    var out = [];
    topicWords(topic).forEach(function (w) {
      Object.keys(FACTS).forEach(function (shape) {
        if (T.request.plain(WORDS[shape][li]) === w && out.indexOf(shape) < 0) out.push(shape);
      });
    });
    return out;
  }

  // ── The card, as in the mockup (mm, origin bottom left of each face) ───────
  var W = 70, H = 100, RADIUS = 4, CUT = 7, THICK = 2.0, LINE = 10;
  var X = 8.8, BOTTOM = 9.8;                  // first dot of the last line, on both faces
  var NAME_CELLS = 10, NAME_CAP = 6, NAME_Y = 27, NAME_MAX_W = W - 12;
  var PIC = { x: 8, y: 37, w: 54, h: 56 };
  var FACT_CELLS = 9, FACT_LINES = 7, FACT_TOP = 84.2;   // bottom dot row of the first line
  var NUMBER_CAP = 5, NUMBER_Y = 9;

  var wrap = T.doc.wrapCells;
  // The facts that fit on the back as they are: whole words, seven lines in all.
  function fitFacts(facts, lang, grade) {
    var rows = 0;
    return facts.filter(function (f) {
      var lines = wrap(T.doc.translate(f, lang, grade || 1), FACT_CELLS);
      if (lines.some(function (l) { return l.indexOf(T.doc.HYPHEN) >= 0; }) || rows + lines.length > FACT_LINES) return false;
      rows += lines.length;
      return true;
    });
  }
  // A name that fits on a card: two lines of braille.
  function fitName(name, lang, grade) { return wrap(T.doc.translate(name, lang, grade || 1), NAME_CELLS).length <= 2; }
  // Lines as one braille element. The element is one cell wider than the text,
  // so the layout never wraps a line that is already cut to size.
  function braille(role, text, lines, y, max, room) {
    var cells = [];
    lines.forEach(function (l, i) { if (i) cells.push('BR'); cells = cells.concat(l); });
    var widths = [];
    for (var i = 0; i < Math.max(1, Math.min(lines.length, room)); i++) widths.push(max + 1);
    return { type: 'braille', role: role, text: text, cells: cells, x_mm: X, y_mm: y, line_widths: widths };
  }

  function card(c, number, lang, grade) {
    var name = wrap(T.doc.translate(c.name, lang, grade), NAME_CELLS), two = name.length > 1;
    // A name on two braille lines moves the print up 4 mm and the picture 3.
    var up = two ? 4 : 0, picUp = two ? 3 : 0;
    var cap = T.lettering.fitCap(c.name, NAME_CAP, PIC.y + picUp - NAME_Y - up - 1.5);
    cap = Math.min(cap, cap * NAME_MAX_W / T.lettering.measure(c.name, cap));
    var front = [];
    if (c.shape) front.push({ type: 'shape', shape: c.shape, src: 'shapes/' + SHAPE_PATHS[c.shape] + '.svg',
      x_mm: PIC.x, y_mm: PIC.y + picUp, w_mm: PIC.w, h_mm: PIC.h - picUp, height_mm: T.mesh.ILL_ABOVE });
    front.push({ type: 'print', text: c.name, x_mm: W / 2, y_mm: NAME_Y + up, cap_mm: cap, align: 'center' });
    front.push(braille('name', c.name, name, BOTTOM + (two ? LINE : 0), NAME_CELLS, 2));

    var back = [], row = 0;
    c.facts.forEach(function (fact) {
      var lines = wrap(T.doc.translate(fact, lang, grade), FACT_CELLS);
      back.push(braille('fact', fact, lines, FACT_TOP - row * LINE, FACT_CELLS, FACT_LINES - row));
      row += lines.length;
    });
    var num = T.doc.translate(String(number), lang, grade);
    back.push({ type: 'print', text: String(number), x_mm: 8.5, y_mm: NUMBER_Y, cap_mm: NUMBER_CAP, align: 'left' });
    // the last cell ends 8 mm from the edge, where a story page has its number
    back.push({ type: 'braille', role: 'number', cells: num, x_mm: W - 8 - 0.8 - 2.5 - (num.length - 1) * 6, y_mm: BOTTOM, line_widths: [num.length] });
    return {
      number: number, size_mm: [W, H], corner_radius_mm: RADIUS, cut_corner_mm: CUT, thickness_mm: THICK,
      elements: front, back: { elements: back }, visual_layer: []
    };
  }

  // opts: { topic, count, cards, title, language, grade, source }
  // → { ok: true, doc, series, count, asked } or { ok: false, reason, series }
  function build(opts) {
    var lang = opts.language === 'en' ? 'en' : 'it', li = lang === 'it' ? 0 : 1;
    var grade = lang === 'en' && opts.grade === 2 ? 2 : 1;
    var list, id = 'custom', title = opts.title || opts.topic || '';
    if (opts.cards && opts.cards.length) {
      list = opts.cards.map(function (c) {
        return { name: String(c.name || '').trim(), shape: SHAPE_PATHS[c.shape] ? c.shape : null,
          facts: (c.facts || []).map(function (f) { return String(f).trim(); }).filter(Boolean) };
      });
      if (list.some(function (c) { return !c.name; })) return { ok: false, reason: 'no_name', series: [] };
    } else {
      var s = opts.none ? null : findSeries(opts.topic), shapes = s ? s.shapes : opts.none ? [] : namedShapes(opts.topic, li);
      if (!shapes.length) {
        return { ok: false, reason: opts.topic ? 'unknown_topic' : 'no_topic', series: SERIES.map(function (x) { return x.name[li]; }) };
      }
      if (s) { id = s.id; title = s.name[li]; }
      list = shapes.slice(0, Math.max(1, opts.count || DEFAULT_CARDS)).map(function (shape) {
        return { name: WORDS[shape][li], shape: shape, facts: FACTS[shape][lang] };
      });
    }
    var doc = {
      version: T.doc.VERSION, module: 'cards', language: lang, braille_grade: grade,
      title: (lang === 'it' ? 'carte ' : 'cards ') + title,
      source: { kind: (opts.source && opts.source.kind) || 'idea', text: (opts.source && opts.source.text) || opts.topic || '' },
      review: { status: 'pending' },
      print: { orientation: 'standing' },
      series: { id: id, total: list.length },
      pages: list.map(function (c, i) { return card(c, i + 1, lang, grade); })
    };
    return { ok: true, doc: doc, series: id, count: list.length, asked: opts.count || null };
  }

  // From what TACT.request.read() returned.
  function fromRequest(req, opts) {
    opts = opts || {};
    return build({ topic: req.topic, cards: req.cards, none: req.none, count: req.count && req.count.n, language: req.language, grade: opts.grade,
      source: { kind: opts.sourceKind || 'idea', text: req.text } });
  }

  window.TACT.cards = { build: build, fitFacts: fitFacts, fitName: fitName, fromRequest: fromRequest, findSeries: findSeries, SERIES: SERIES, FACTS: FACTS,
    CARD: { width: W, height: H, thickness: THICK, name_cells: NAME_CELLS, fact_cells: FACT_CELLS, fact_lines: FACT_LINES } };
})();
