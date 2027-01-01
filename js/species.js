// Species field guide. Dimensions are in metres at scale 1.0; animals face +Z.
export const SPECIES = {
  muleDeer: {
    id: 'muleDeer', name: 'Mule Deer', sci: 'Odocoileus hemionus', category: 'Big Game', builder: 'quad', shape: 'deer',
    points: 240, health: 105, weights: [62, 128], sight: 82, hearing: 72, smell: 74, walk: 1.35, run: 9.8, turn: 3.2, flighty: 0.72,
    sexes: ['Buck', 'Doe'], maleAntlers: [0.86, 1.06], lure: true, homeRange: 42,
    colors: { main: '#8a6745', belly: '#e3d6bd', dark: '#4d3828', leg: '#725a41', rump: '#efe3cc', nose: '#1c1713', hoof: '#221c17', antler: '#cdb88e' },
    dims: { legLen: 0.72, bodyL: 1.34, bodyH: 0.62, girthW: 0.52, legR: 0.062, neck: { rise: 0.4, forward: 0.3, r: 0.115 }, head: { l: 0.4, h: 0.245, w: 0.225 } },
    desc: 'Alert, long-eared deer of the mountain foothills. A heavy-antlered buck carrying a classic forked rack is the prize of the ridge.',
    hint: 'Approach from downwind, stay low in the golden grass, and answer a buck grunt with your call.'
  },
  elk: {
    id: 'elk', name: 'Rocky Mountain Elk', sci: 'Cervus canadensis', category: 'Big Game', builder: 'quad', shape: 'elk',
    points: 430, health: 155, weights: [260, 410], sight: 90, hearing: 70, smell: 78, walk: 1.5, run: 8.6, turn: 2.7, flighty: 0.62,
    sexes: ['Bull', 'Cow'], maleAntlers: [0.95, 1.2], lure: true, homeRange: 48,
    colors: { main: '#b18754', belly: '#dbc59e', dark: '#4b3120', leg: '#6e553b', rump: '#efe2c4', nose: '#1e1814', hoof: '#241c16', antler: '#cdb686' },
    dims: { legLen: 0.98, bodyL: 1.84, bodyH: 0.86, girthW: 0.72, legR: 0.092, neck: { rise: 0.62, forward: 0.44, r: 0.185 }, head: { l: 0.5, h: 0.31, w: 0.27 } },
    desc: 'Monarch of the high meadow. A mature bull carries six sweeping tines per beam and a dark, shaggy neck ruff.',
    hint: 'Elk have keen noses. Let the wind carry your scent away and use the timberline for cover.'
  },
  moose: {
    id: 'moose', name: 'Moose', sci: 'Alces alces', category: 'Big Game', builder: 'quad', shape: 'moose',
    points: 650, health: 200, weights: [420, 640], sight: 74, hearing: 66, smell: 82, walk: 1.3, run: 7.6, turn: 2.1, flighty: 0.5,
    sexes: ['Bull', 'Cow'], maleAntlers: [0.95, 1.1], lure: true, homeRange: 34,
    colors: { main: '#3d2e24', belly: '#544236', dark: '#241a14', leg: '#81786c', rump: '#3b2c22', nose: '#1b1512', hoof: '#211b16', antler: '#b8a37c' },
    dims: { legLen: 1.16, bodyL: 1.92, bodyH: 0.92, girthW: 0.8, legR: 0.105, neck: { rise: 0.32, forward: 0.4, r: 0.24 }, head: { l: 0.6, h: 0.34, w: 0.29 } },
    desc: 'The towering giant of the north shore. Shovel-palmed antlers, a long bulbous muzzle and a dewlap bell set the bull apart.',
    hint: 'A moose shrugs off light rounds. Carry the .375 and place the shot behind the shoulder.'
  },
  bison: {
    id: 'bison', name: 'American Bison', sci: 'Bison bison', category: 'Big Game', builder: 'quad', shape: 'bison',
    points: 560, health: 235, weights: [650, 1050], sight: 68, hearing: 64, smell: 80, walk: 1.15, run: 8.3, turn: 1.8, flighty: 0.42,
    sexes: ['Bull', 'Cow'], maleAntlers: [0.9, 1.05], lure: false, homeRange: 32, aggression: 0.35, aggroRadius: 13, attackRange: 2.5, attackDamage: 26,
    colors: { main: '#3c2a1e', belly: '#4a3424', dark: '#261a12', leg: '#2d2018', rump: '#5d422c', nose: '#181310', hoof: '#1d1713', horn: '#4a4138' },
    dims: { legLen: 0.82, bodyL: 2.08, bodyH: 1.02, girthW: 0.96, legR: 0.125, neck: { rise: 0.06, forward: 0.3, r: 0.36 }, head: { l: 0.54, h: 0.38, w: 0.37 } },
    desc: 'A shaggy prairie tank with a towering shoulder hump and a temper when cornered. The bulls thunder across the plain in autumn.',
    hint: 'Aim for the heart low behind the shoulder. Give a wounded bull plenty of room.'
  },
  bighorn: {
    id: 'bighorn', name: 'Bighorn Sheep', sci: 'Ovis canadensis', category: 'Big Game', builder: 'quad', shape: 'sheep',
    points: 380, health: 100, weights: [72, 135], sight: 104, hearing: 78, smell: 76, walk: 1.2, run: 8.8, turn: 3.3, flighty: 0.8,
    sexes: ['Ram', 'Ewe'], maleAntlers: [0.95, 1.15], lure: false, homeRange: 30,
    colors: { main: '#96836a', belly: '#e1d5bf', dark: '#554434', leg: '#7c6a55', rump: '#f1e8d8', nose: '#1e1915', hoof: '#2a231d', antler: '#b8a06d' },
    dims: { legLen: 0.66, bodyL: 1.25, bodyH: 0.58, girthW: 0.52, legR: 0.066, neck: { rise: 0.32, forward: 0.26, r: 0.135 }, head: { l: 0.36, h: 0.24, w: 0.22 } },
    desc: 'Cliff-dwelling acrobat of the eastern rimrocks. A mature ram wears full-curl horns prized by every mountain hunter.',
    hint: 'Their eyesight is extraordinary. Stay below the skyline and glass the rock outcrops from a distance.'
  },
  pronghorn: {
    id: 'pronghorn', name: 'Pronghorn', sci: 'Antilocapra americana', category: 'Big Game', builder: 'quad', shape: 'pronghorn',
    points: 310, health: 86, weights: [42, 64], sight: 118, hearing: 84, smell: 80, walk: 1.6, run: 13.2, turn: 3.6, flighty: 0.86,
    sexes: ['Buck', 'Doe'], maleAntlers: [0.95, 1.2], lure: true, homeRange: 48,
    colors: { main: '#b57a45', belly: '#f2e8d6', dark: '#392a20', leg: '#d9c6a8', rump: '#f6efe1', nose: '#1b1613', hoof: '#251e19', antler: '#2a231f' },
    dims: { legLen: 0.74, bodyL: 1.15, bodyH: 0.54, girthW: 0.42, legR: 0.048, neck: { rise: 0.38, forward: 0.27, r: 0.1 }, head: { l: 0.34, h: 0.2, w: 0.19 } },
    desc: 'The fastest land animal in North America, with prismatic horns and snow-white rump flashes. Its eyes miss nothing.',
    hint: 'Use terrain folds and long-range patience. A pronghorn spooks long before a deer would.'
  },
  wildBoar: {
    id: 'wildBoar', name: 'Wild Boar', sci: 'Sus scrofa', category: 'Big Game', builder: 'quad', shape: 'boar',
    points: 290, health: 132, weights: [75, 165], sight: 62, hearing: 78, smell: 90, walk: 1.1, run: 9.2, turn: 3.1, flighty: 0.5,
    sexes: ['Boar', 'Sow'], maleAntlers: [0.95, 1.15], lure: false, homeRange: 34, aggression: 0.42, aggroRadius: 14, attackRange: 2.2, attackDamage: 22,
    colors: { main: '#382c23', belly: '#4d3e32', dark: '#1f1813', leg: '#2b211b', rump: '#33271f', nose: '#5d443d', hoof: '#1b1612', antler: '#e4dac2' },
    dims: { legLen: 0.46, bodyL: 1.25, bodyH: 0.66, girthW: 0.6, legR: 0.082, neck: { rise: 0.02, forward: 0.26, r: 0.255 }, head: { l: 0.46, h: 0.32, w: 0.29 } },
    desc: 'A bristle-backed, sharp-tusked scrapper of the pine thickets. Boars root through the forest floor in noisy family groups.',
    hint: 'Take a quartering shot to the shoulder. Wounded boars are quick to charge.'
  },
  brownBear: {
    id: 'brownBear', name: 'Grizzly Bear', sci: 'Ursus arctos horribilis', category: 'Predator', builder: 'quad', shape: 'bear',
    points: 850, health: 235, weights: [240, 480], sight: 66, hearing: 72, smell: 100, walk: 1.35, run: 9.8, turn: 2.5, flighty: 0.32,
    sexes: ['Boar', 'Sow'], maleAntlers: null, lure: false, homeRange: 42, aggression: 0.82, aggroRadius: 30, attackRange: 2.8, attackDamage: 34, predator: true,
    colors: { main: '#4b3424', belly: '#5b4130', dark: '#302117', leg: '#3b291d', rump: '#493223', nose: '#1a1411', hoof: '#211812', antler: '#d9c9aa' },
    dims: { legLen: 0.68, bodyL: 1.75, bodyH: 0.88, girthW: 0.86, legR: 0.135, neck: { rise: 0.16, forward: 0.32, r: 0.265 }, head: { l: 0.52, h: 0.34, w: 0.35 } },
    desc: 'Apex omnivore of the north timber. The dished face, shoulder hump and silver-tipped coat belong to the grizzly. He fears nothing.',
    hint: 'Never let a grizzly close the distance. The .375 through both lungs is the humane, safe answer.'
  },
  grayWolf: {
    id: 'grayWolf', name: 'Gray Wolf', sci: 'Canis lupus', category: 'Predator', builder: 'quad', shape: 'wolf',
    points: 440, health: 88, weights: [36, 68], sight: 86, hearing: 96, smell: 94, walk: 1.6, run: 11.2, turn: 3.8, flighty: 0.42,
    sexes: ['Male', 'Female'], maleAntlers: null, lure: false, homeRange: 46, aggression: 0.72, aggroRadius: 34, attackRange: 2.2, attackDamage: 18, predator: true,
    colors: { main: '#77736c', belly: '#b7b1a6', dark: '#484541', leg: '#625e58', rump: '#5c5852', nose: '#151311', hoof: '#2b2824', antler: '#d9ceb9' },
    dims: { legLen: 0.62, bodyL: 1.3, bodyH: 0.5, girthW: 0.43, legR: 0.068, neck: { rise: 0.22, forward: 0.27, r: 0.155 }, head: { l: 0.38, h: 0.22, w: 0.21 } },
    desc: 'A gray ghost that works the forest edge in pairs. Keen-nosed, tireless and bold enough to test an armed hunter.',
    hint: 'Break a charging wolf with a quick shoulder shot and keep your back to open ground.'
  },
  cougar: {
    id: 'cougar', name: 'Cougar', sci: 'Puma concolor', category: 'Predator', builder: 'quad', shape: 'cougar',
    points: 500, health: 102, weights: [48, 88], sight: 92, hearing: 88, smell: 78, walk: 1.2, run: 12.4, turn: 4.0, flighty: 0.38,
    sexes: ['Tom', 'Queen'], maleAntlers: null, lure: false, homeRange: 44, aggression: 0.78, aggroRadius: 24, attackRange: 2.1, attackDamage: 25, predator: true,
    colors: { main: '#b18b60', belly: '#e7d8c1', dark: '#3b2d21', leg: '#a17d56', rump: '#a9845b', nose: '#2b211a', hoof: '#3d3026', antler: '#d9c9aa' },
    dims: { legLen: 0.54, bodyL: 1.35, bodyH: 0.5, girthW: 0.46, legR: 0.088, neck: { rise: 0.16, forward: 0.23, r: 0.155 }, head: { l: 0.34, h: 0.24, w: 0.23 } },
    desc: 'A silent ambush predator of the rimrocks. Tawny coat, black-tipped ears and a long heavy tail distinguish the cougar.',
    hint: 'Cougars stalk from behind cover. Check ledges and shadows often, and keep a round chambered.'
  },
  redFox: {
    id: 'redFox', name: 'Red Fox', sci: 'Vulpes vulpes', category: 'Furbearer', builder: 'quad', shape: 'fox',
    points: 150, health: 38, weights: [4.5, 9.5], sight: 86, hearing: 96, smell: 92, walk: 1.0, run: 10.6, turn: 4.6, flighty: 0.86,
    sexes: ['Dog', 'Vixen'], maleAntlers: null, lure: true, homeRange: 34,
    colors: { main: '#c05e26', belly: '#f2e9d9', dark: '#2a1e19', leg: '#2b201a', rump: '#efdcc2', nose: '#14110f', hoof: '#1b1512', antler: '#d9c9aa' },
    dims: { legLen: 0.3, bodyL: 0.82, bodyH: 0.32, girthW: 0.29, legR: 0.037, neck: { rise: 0.17, forward: 0.18, r: 0.09 }, head: { l: 0.27, h: 0.16, w: 0.16 } },
    desc: 'A copper-colored trickster with black stockings and a white-tipped brush. Quick, curious and always scanning the grass.',
    hint: 'A light, fast round or the shotgun is ideal. Foxes rarely stand still for long.'
  },
  snowshoeHare: {
    id: 'snowshoeHare', name: 'Snowshoe Hare', sci: 'Lepus americanus', category: 'Small Game', builder: 'quad', shape: 'hare',
    points: 80, health: 22, weights: [1.2, 2.2], sight: 72, hearing: 94, smell: 64, walk: 0.6, run: 8.4, turn: 5.0, flighty: 0.92,
    sexes: ['Buck', 'Doe'], maleAntlers: null, lure: false, homeRange: 22, hop: true,
    colors: { main: '#9d8a72', belly: '#eee4d3', dark: '#3a2e25', leg: '#b4a187', rump: '#f4ede2', nose: '#3a2c24', hoof: '#5b4a3c', antler: '#d9c9aa' },
    dims: { legLen: 0.2, bodyL: 0.5, bodyH: 0.3, girthW: 0.29, legR: 0.045, neck: { rise: 0.12, forward: 0.1, r: 0.095 }, head: { l: 0.2, h: 0.16, w: 0.17 } },
    desc: 'A big-footed, big-eared cottontail of the brushy edges. Sits tight until you are nearly on top of it, then explodes sideways.',
    hint: 'Look for the dark ear tips in tall grass. The shotgun or bow keeps meat in the pot.'
  },
  wildTurkey: {
    id: 'wildTurkey', name: 'Wild Turkey', sci: 'Meleagris gallopavo', category: 'Upland Bird', builder: 'bird', shape: 'turkey',
    points: 190, health: 26, weights: [6, 11], sight: 92, hearing: 82, smell: 56, walk: 1.0, run: 4.8, flySpeed: 8.6, turn: 3.2, flighty: 0.76,
    sexes: ['Gobbler', 'Hen'], lure: true, homeRange: 26, upland: true,
    colors: { main: '#3f2e22', belly: '#2c231d', dark: '#1f1712', wing: '#5e4632', wingTip: '#241a14', head: '#6983a4', wattle: '#b8382d', beak: '#c7a466', leg: '#5e4c3a', tail: '#6f4b2c', tailTip: '#231811' },
    dims: { bodyL: 0.64, bodyH: 0.42, bodyW: 0.38, legLen: 0.34, neckLen: 0.32, neckR: 0.052, headR: 0.072, wingSpan: 1.18, chord: 0.42 }
  },
  ringPheasant: {
    id: 'ringPheasant', name: 'Ring-necked Pheasant', sci: 'Phasianus colchicus', category: 'Upland Bird', builder: 'bird', shape: 'pheasant',
    points: 160, health: 20, weights: [1.0, 1.8], sight: 88, hearing: 80, smell: 54, walk: 0.9, run: 5.6, flySpeed: 9.8, turn: 3.8, flighty: 0.92,
    sexes: ['Rooster', 'Hen'], lure: true, homeRange: 24, upland: true,
    colors: { main: '#a3552b', belly: '#3a2a20', dark: '#231914', wing: '#856443', wingTip: '#3c2b20', head: '#235b42', wattle: '#b33a2d', beak: '#d3c39e', leg: '#7a6a52', tail: '#8a6a45', tailTip: '#33251a' },
    dims: { bodyL: 0.5, bodyH: 0.26, bodyW: 0.22, legLen: 0.2, neckLen: 0.17, neckR: 0.032, headR: 0.048, wingSpan: 0.82, chord: 0.28 }
  },
  canadaGoose: {
    id: 'canadaGoose', name: 'Canada Goose', sci: 'Branta canadensis', category: 'Waterfowl', builder: 'bird', shape: 'goose',
    points: 170, health: 24, weights: [3.2, 6.2], sight: 96, hearing: 84, smell: 58, walk: 0.85, run: 3.6, flySpeed: 12.4, turn: 2.8, flighty: 0.82,
    sexes: ['Gander', 'Goose'], lure: true, homeRange: 50, water: true,
    colors: { main: '#84705a', belly: '#c7b79f', dark: '#1d1b19', wing: '#6f5f4d', wingTip: '#2a2520', head: '#1c1b19', wattle: '#f1ece0', beak: '#24211d', leg: '#2a2520', tail: '#2a2420', tailTip: '#e9e2d5' },
    dims: { bodyL: 0.68, bodyH: 0.29, bodyW: 0.31, legLen: 0.15, neckLen: 0.44, neckR: 0.046, headR: 0.062, wingSpan: 1.55, chord: 0.45 }
  },
  mallard: {
    id: 'mallard', name: 'Mallard', sci: 'Anas platyrhynchos', category: 'Waterfowl', builder: 'bird', shape: 'mallard',
    points: 130, health: 18, weights: [0.9, 1.6], sight: 92, hearing: 82, smell: 54, walk: 0.6, run: 2.4, flySpeed: 11.6, turn: 3.0, flighty: 0.88,
    sexes: ['Drake', 'Hen'], lure: true, homeRange: 50, water: true,
    colors: { main: '#c9bca6', belly: '#d9cdb9', dark: '#2a2520', wing: '#b3a48c', wingTip: '#3a322b', head: '#1c6a4a', wattle: '#f2eee4', beak: '#d6ac3c', leg: '#c26a2f', tail: '#231f1c', tailTip: '#f1ede4' },
    dims: { bodyL: 0.44, bodyH: 0.2, bodyW: 0.23, legLen: 0.07, neckLen: 0.15, neckR: 0.038, headR: 0.055, wingSpan: 0.86, chord: 0.29 }
  }
};

export const SPECIES_LIST = Object.values(SPECIES);
export const CATEGORY_COLORS = {
  'Big Game': '#e7b15a', 'Predator': '#e2664e', 'Furbearer': '#d69355',
  'Small Game': '#b6c27e', 'Upland Bird': '#8fc7c0', 'Waterfowl': '#7fb2df'
};
