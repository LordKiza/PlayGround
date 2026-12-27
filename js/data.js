// ---------------------------------------------------------------------------
// PALHAVEN — game data
// ---------------------------------------------------------------------------

export const WORLD = {
  TILE: 48,
  CHUNK: 16,
  DAY_LENGTH: 300, // real seconds for a full day/night cycle
  SEED_DEFAULT: 7741,
  SAVE_KEY: 'palhaven.save.v1',
};

export const RARITY = {
  common:   { label: 'Common',   color: '#b9c7bb', weight: 1.0,  capture: 0.0 },
  uncommon: { label: 'Uncommon', color: '#8fe07a', weight: 0.82, capture: -0.05 },
  rare:     { label: 'Rare',     color: '#7dd3fc', weight: 0.64, capture: -0.12 },
  epic:     { label: 'Epic',     color: '#d8a8ff', weight: 0.46, capture: -0.2 },
};

// ---------------------------------------------------------------------------
// Work skills
// ---------------------------------------------------------------------------
export const WORK = {
  kindling:     { name: 'Kindling',     color: '#ff9a45', desc: 'Lights campfires, roasts berries and burns charcoal.' },
  watering:     { name: 'Watering',     color: '#4fc3ff', desc: 'Keeps plantations lush so crops keep growing.' },
  planting:     { name: 'Planting',     color: '#77d86d', desc: 'Sows and tends berry plantations.' },
  generating:   { name: 'Generating',   color: '#ffe05a', desc: 'Charges the Arc Furnace to smelt metal ingots.' },
  handiwork:    { name: 'Handiwork',    color: '#c8a2ff', desc: 'Unlocks advanced gear and sphere crafting.' },
  cooling:      { name: 'Cooling',      color: '#a5ecff', desc: 'Coaxes frost shards and trail rations from the Cryo Well.' },
  mining:       { name: 'Mining',       color: '#d3bfa6', desc: 'Runs the quarry, yielding stone and iron ore.' },
  lumbering:    { name: 'Lumbering',    color: '#e0b077', desc: 'Operates the sawmill for planks and fiber.' },
  medicine:     { name: 'Medicine',     color: '#ff94b8', desc: 'Brews healing tonics at the Apothecary.' },
  farming:      { name: 'Farming',      color: '#b4dd70', desc: 'Raises pals at the Ranch and gathers pal essence.' },
  transporting: { name: 'Transporting', color: '#7fe1d2', desc: 'A natural hauler — and a blur on the battlefield.' },
};
export const WORK_ORDER = Object.keys(WORK);

// ---------------------------------------------------------------------------
// Species — every pal has a unique work skill and an active Partner Skill
// ---------------------------------------------------------------------------
export const SPECIES = {
  flarepup: {
    id: 'flarepup', name: 'Flarepup', epithet: 'The Ember Hound', rarity: 'common',
    work: ['kindling'], habitat: 'Meadows & Forests', biomeKeys: ['meadow', 'forest', 'highland'],
    flavor: 'A playful spark with a furnace for a heart. Its tail never stops crackling.',
    active: { name: 'Ember Dash', desc: 'Hurl three blazing foxfires toward your aim. Each bursts on impact.', cooldown: 8, icon: 'flame' },
    stats: { hp: 50, atk: 7, speed: 1.0, radius: 19 }, aggressive: true, ranged: false,
    colors: { main: '#f2883c', dark: '#a84124', belly: '#ffe3b5', accent: '#ffe06a' },
    killDrops: { coal: 1 },
  },
  aquafin: {
    id: 'aquafin', name: 'Aquafin', epithet: 'The Tide Otter', rarity: 'common',
    work: ['watering'], habitat: 'Shorelines & Swamps', biomeKeys: ['shore', 'swamp'],
    flavor: 'It wears a crown of river foam and waters whole fields with a single splash.',
    active: { name: 'Aqua Burst', desc: 'Unleash a crashing wave that damages, soaks and knocks back foes.', cooldown: 9, icon: 'drop' },
    stats: { hp: 48, atk: 6, speed: 1.08, radius: 18 }, aggressive: false, ranged: true,
    colors: { main: '#3aa7e8', dark: '#1d67a3', belly: '#d6f3ff', accent: '#ffd36b' },
    killDrops: { berry: 2 },
  },
  mossling: {
    id: 'mossling', name: 'Mossling', epithet: 'The Grove Shell', rarity: 'common',
    work: ['planting'], habitat: 'Meadows & Forests', biomeKeys: ['meadow', 'forest', 'swamp'],
    flavor: 'A walking garden. Flowers bloom wherever it naps, and it naps a lot.',
    active: { name: 'Bloom Ward', desc: 'Restore health and wrap yourself in a protective bloom shield.', cooldown: 14, icon: 'leaf' },
    stats: { hp: 62, atk: 5, speed: 0.82, radius: 20 }, aggressive: false, ranged: false,
    colors: { main: '#5fbb5c', dark: '#2e6f45', belly: '#e4f2a2', accent: '#ffa6c4' },
    killDrops: { fiber: 2 },
  },
  pebblit: {
    id: 'pebblit', name: 'Pebblit', epithet: 'The Grumpy Boulder', rarity: 'common',
    work: ['mining'], habitat: 'Highlands, Deserts & Caves', biomeKeys: ['highland', 'desert', 'ash', 'snow', 'meadow'],
    flavor: 'Grumpy, dense, and immensely proud of the moss growing on its shoulders.',
    active: { name: 'Rock Quake', desc: 'Slam the ground, damaging and stunning every foe around you.', cooldown: 11, icon: 'rock' },
    stats: { hp: 70, atk: 8, speed: 0.78, radius: 22 }, aggressive: true, ranged: false,
    colors: { main: '#9b8f82', dark: '#554c45', belly: '#e2d8c8', accent: '#ffb44a' },
    killDrops: { stone: 2 },
  },
  thornex: {
    id: 'thornex', name: 'Thornex', epithet: 'The Briar Boar', rarity: 'uncommon',
    work: ['lumbering'], habitat: 'Whisperwood Forests', biomeKeys: ['forest', 'meadow', 'swamp', 'highland'],
    flavor: 'Its thorny mane shreds fallen logs — and anything foolish enough to charge it.',
    active: { name: 'Vine Lash', desc: 'Whip a long line of razor vines through everything in front of you.', cooldown: 8, icon: 'vine' },
    stats: { hp: 72, atk: 10, speed: 0.95, radius: 22 }, aggressive: true, ranged: false,
    colors: { main: '#8d5a36', dark: '#4c2d1b', belly: '#e0b47c', accent: '#6bc45b' },
    killDrops: { wood: 3 },
  },
  sparkit: {
    id: 'sparkit', name: 'Sparkit', epithet: 'The Static Hare', rarity: 'uncommon',
    work: ['generating'], habitat: 'Sunscar Dunes & Cinder Wastes', biomeKeys: ['desert', 'ash', 'snow', 'highland'],
    flavor: 'It stores lightning in its cheeks. Do not poke its cheeks.',
    active: { name: 'Chain Lightning', desc: 'Arc lightning through up to four nearby foes, briefly stunning them.', cooldown: 10, icon: 'bolt' },
    stats: { hp: 48, atk: 9, speed: 1.2, radius: 17 }, aggressive: true, ranged: true,
    colors: { main: '#ffd640', dark: '#c38b14', belly: '#fff3b8', accent: '#67e7ff' },
    killDrops: { crystal: 1 },
  },
  frostwing: {
    id: 'frostwing', name: 'Frostwing', epithet: 'The Rime Owl', rarity: 'rare',
    work: ['cooling'], habitat: 'Frostveil Tundra', biomeKeys: ['snow'],
    flavor: 'Where it glides, rivers hold their breath and the air turns to glitter.',
    active: { name: 'Frost Nova', desc: 'Burst with freezing air, chilling and slowing all nearby foes. Frozen foes are easier to capture.', cooldown: 12, icon: 'snow' },
    stats: { hp: 60, atk: 10, speed: 1.12, radius: 21 }, aggressive: true, ranged: true,
    colors: { main: '#8fd8ef', dark: '#3d7da8', belly: '#f4fcff', accent: '#c693ff' },
    killDrops: { crystal: 2 },
  },
  lumibloom: {
    id: 'lumibloom', name: 'Lumibloom', epithet: 'The Glowcap Sprite', rarity: 'rare',
    work: ['medicine'], habitat: 'Misty Mires & Deep Woods', biomeKeys: ['swamp', 'forest'],
    flavor: 'Its cap glows brighter when someone nearby is hurt. It hums soothing little spores.',
    active: { name: 'Healing Pollen', desc: 'Release a cloud of restorative pollen that deeply heals your wounds.', cooldown: 15, icon: 'flower' },
    stats: { hp: 52, atk: 6, speed: 0.95, radius: 18 }, aggressive: false, ranged: true,
    colors: { main: '#d893ea', dark: '#7c4497', belly: '#fff0fb', accent: '#ffe27a' },
    killDrops: { berry: 2, fiber: 1 },
  },
  glimmer: {
    id: 'glimmer', name: 'Glimmer', epithet: 'The Prism Wisp', rarity: 'epic',
    work: ['handiwork'], habitat: 'Skyreach Highlands & Ancient Ruins', biomeKeys: ['highland', 'forest', 'snow', 'ash', 'desert'],
    flavor: 'A shard of living light. It mends what is broken and polishes ideas into inventions.',
    active: { name: 'Prism Lance', desc: 'Fire a piercing beam of hard light that also shatters resource nodes.', cooldown: 11, icon: 'prism' },
    stats: { hp: 54, atk: 11, speed: 1.05, radius: 18 }, aggressive: false, ranged: true, floating: true,
    colors: { main: '#a9c4ff', dark: '#5a70c9', belly: '#f4f7ff', accent: '#ffd76a' },
    killDrops: { crystal: 2 },
  },
  driftle: {
    id: 'driftle', name: 'Driftle', epithet: 'The Breeze Manta', rarity: 'common',
    work: ['transporting'], habitat: 'Open Skies (everywhere)', biomeKeys: ['meadow', 'shore', 'forest', 'desert', 'snow', 'swamp', 'ash', 'highland'],
    flavor: 'A living kite that carries supplies — and its friends — on the gentlest breeze.',
    active: { name: 'Gale Step', desc: 'Dash through danger on a gust of wind, slicing foes along your path.', cooldown: 7, icon: 'wind' },
    stats: { hp: 46, atk: 6, speed: 1.25, radius: 19 }, aggressive: false, ranged: false, floating: true,
    colors: { main: '#74d7ce', dark: '#318892', belly: '#e9fffb', accent: '#ffd27a' },
    killDrops: { fiber: 2 },
  },
  terrabok: {
    id: 'terrabok', name: 'Terrabok', epithet: 'The Tillersprout', rarity: 'uncommon',
    work: ['farming'], habitat: 'Meadows & Sunscar Dunes', biomeKeys: ['meadow', 'desert', 'forest', 'highland', 'snow'],
    flavor: 'Half mole, half gardener. It can smell a ripe berry from a mile away.',
    active: { name: 'Harvest Call', desc: 'Stomp the earth to damage and root foes. Nearby work stations instantly finish a cycle and you gather 2 berries.', cooldown: 14, icon: 'sprout' },
    stats: { hp: 64, atk: 8, speed: 0.85, radius: 21 }, aggressive: true, ranged: false,
    colors: { main: '#c68f50', dark: '#6b4526', belly: '#f6dba6', accent: '#7fd061' },
    killDrops: { berry: 2, fiber: 1 },
  },
};
export const SPECIES_ORDER = ['flarepup', 'aquafin', 'mossling', 'pebblit', 'thornex', 'sparkit', 'frostwing', 'lumibloom', 'glimmer', 'driftle', 'terrabok'];

// Spawn tables by region (weights)
export const SPAWN_POOLS = {
  meadow:   { flarepup: 24, mossling: 22, driftle: 14, thornex: 12, terrabok: 11, pebblit: 11, lumibloom: 4, glimmer: 2 },
  forest:   { thornex: 26, mossling: 18, lumibloom: 15, flarepup: 12, driftle: 12, terrabok: 11, glimmer: 6 },
  shore:    { aquafin: 46, driftle: 18, mossling: 14, flarepup: 14, pebblit: 8 },
  snow:     { frostwing: 42, pebblit: 22, sparkit: 14, glimmer: 12, terrabok: 10 },
  desert:   { pebblit: 34, sparkit: 22, driftle: 16, flarepup: 16, terrabok: 12 },
  swamp:    { lumibloom: 34, aquafin: 24, mossling: 18, thornex: 12, driftle: 12 },
  ash:      { sparkit: 34, pebblit: 28, flarepup: 22, glimmer: 16 },
  highland: { pebblit: 30, terrabok: 18, glimmer: 16, sparkit: 14, thornex: 12, driftle: 10 },
};

// ---------------------------------------------------------------------------
// Terrain
// ---------------------------------------------------------------------------
export const T = {
  DEEP: 0, WATER: 1, SAND: 2, GRASS: 3, FOREST: 4, SNOW: 5, DESERT: 6,
  ASH: 7, LAVA: 8, SWAMP: 9, HIGHLAND: 10,
};

export const TERRAIN = {
  [T.DEEP]:     { name: 'Deep Water', walkable: false, palettes: ['#155a86', '#145480', '#17608e'], region: 'water', mapColor: '#175e8c' },
  [T.WATER]:    { name: 'Water',      walkable: false, palettes: ['#207eac', '#2588b8', '#1d77a4'], region: 'water', mapColor: '#2a86b4' },
  [T.SAND]:     { name: 'Shore',      walkable: true,  palettes: ['#e6cf92', '#dec486', '#ecd79d'], region: 'shore', mapColor: '#e3cc8f' },
  [T.GRASS]:    { name: 'Meadow',     walkable: true,  palettes: ['#63a94c', '#6cb152', '#5ca147', '#70b357'], region: 'meadow', mapColor: '#68ad50' },
  [T.FOREST]:   { name: 'Forest',     walkable: true,  palettes: ['#3f8848', '#377f44', '#468f4c', '#3b8345'], region: 'forest', mapColor: '#3d8647' },
  [T.SNOW]:     { name: 'Tundra',     walkable: true,  palettes: ['#e3edf4', '#edf4f9', '#d7e5ee', '#e8f0f6'], region: 'snow', mapColor: '#e6eff5' },
  [T.DESERT]:   { name: 'Dunes',      walkable: true,  palettes: ['#e0b96e', '#d8ae62', '#e7c37b', '#d3a75c'], region: 'desert', mapColor: '#dcb56a' },
  [T.ASH]:      { name: 'Ashlands',   walkable: true,  palettes: ['#4f4549', '#594c50', '#463d41', '#5e5054'], region: 'ash', mapColor: '#52474b' },
  [T.LAVA]:     { name: 'Lava',       walkable: false, palettes: ['#e25a22', '#f07a28', '#d94a1d', '#f58f30'], region: 'ash', mapColor: '#ef6c26' },
  [T.SWAMP]:    { name: 'Mire',       walkable: true,  palettes: ['#5e7d58', '#54744f', '#668660', '#4f6e4b'], region: 'swamp', mapColor: '#5b7b57' },
  [T.HIGHLAND]: { name: 'Highlands',  walkable: true,  palettes: ['#7e9c66', '#87a56d', '#75945e', '#8dab73'], region: 'highland', mapColor: '#84a26b' },
};

export const REGIONS = {
  meadow:    { name: 'Verdant Meadows',  sub: 'Rolling grasslands hum with gentle pals.' },
  forest:    { name: 'Whisperwood',      sub: 'Old trees, deep shade, watchful eyes.' },
  shore:     { name: 'Sunlit Shore',     sub: 'Warm sand and a restless tide.' },
  snow:      { name: 'Frostveil Tundra', sub: 'The cold keeps ancient secrets.' },
  desert:    { name: 'Sunscar Dunes',    sub: 'Endless golden hills and crackling static.' },
  ash:       { name: 'Cinder Wastes',    sub: 'Embers drift on a scorched wind.' },
  swamp:     { name: 'Misty Mire',       sub: 'Glowing caps light the fog.' },
  highland:  { name: 'Skyreach Highlands', sub: 'Stone ribs of the world, touching the clouds.' },
  water:     { name: 'Open Water',       sub: 'The horizon never ends.' },
};

// ---------------------------------------------------------------------------
// Items
// ---------------------------------------------------------------------------
export const ITEMS = {
  wood:          { name: 'Wood', desc: 'Sturdy timber from trees. The backbone of any camp.', icon: 'wood', tier: 0 },
  stone:         { name: 'Stone', desc: 'Rough rock, handy for tools and foundations.', icon: 'stone', tier: 0 },
  fiber:         { name: 'Fiber', desc: 'Tough plant strands for binding and weaving.', icon: 'fiber', tier: 0 },
  berry:         { name: 'Berry', desc: 'Wild berries. Restores a little hunger and health.', icon: 'berry', tier: 0, food: { hunger: 12, heal: 4 } },
  pal_sphere:    { name: 'Pal Sphere', desc: 'A basic capture sphere. Weaken a pal before throwing for the best odds.', icon: 'sphere', tier: 0, sphere: { base: 0.28, color: '#ffd15c', dark: '#c98719' } },
  mega_sphere:   { name: 'Mega Sphere', desc: 'A reinforced sphere with a much higher capture rate.', icon: 'sphere_mega', tier: 1, sphere: { base: 0.43, color: '#7fe3ff', dark: '#2384b8' } },
  legend_sphere: { name: 'Legend Sphere', desc: 'A masterwork sphere that hums with pal essence.', icon: 'sphere_legend', tier: 2, sphere: { base: 0.6, color: '#ffb36b', dark: '#b34c5f' } },
  coal:          { name: 'Coal', desc: 'Black, brittle fuel. Campfires turn it to charcoal.', icon: 'coal', tier: 1 },
  ore:           { name: 'Iron Ore', desc: 'Raw ore flecked with metal. Smelt it into ingots.', icon: 'ore', tier: 1 },
  crystal:       { name: 'Crystal', desc: 'A humming shard prized by crafters and pals alike.', icon: 'crystal', tier: 2 },
  charcoal:      { name: 'Charcoal', desc: 'Slow-burning fuel made at a campfire.', icon: 'charcoal', tier: 1 },
  plank:         { name: 'Plank', desc: 'Clean-cut lumber from a sawmill.', icon: 'plank', tier: 1 },
  ingot:         { name: 'Metal Ingot', desc: 'A gleaming bar smelted in an Arc Furnace.', icon: 'ingot', tier: 2 },
  frost_shard:   { name: 'Frost Shard', desc: 'A splinter of everlasting ice drawn from a Cryo Well.', icon: 'frost_shard', tier: 2 },
  tonic:         { name: 'Tonic', desc: 'Restores a large amount of health when you are hurt.', icon: 'tonic', tier: 2, heal: 50 },
  essence:       { name: 'Pal Essence', desc: 'Warm, glowing motes gathered at a Ranch. Used in masterwork gear.', icon: 'essence', tier: 2 },
  ration:        { name: 'Trail Ration', desc: 'A hearty chilled meal. Restores lots of hunger and health.', icon: 'ration', tier: 2, food: { hunger: 42, heal: 22 } },
  roasted_berry: { name: 'Roasted Berry', desc: 'Warm, caramelized berries from a campfire.', icon: 'roasted_berry', tier: 1, food: { hunger: 32, heal: 12 } },
  bandage:       { name: 'Bandage', desc: 'Restores a moderate amount of health when you are hurt.', icon: 'bandage', tier: 1, heal: 25 },
  solar_core:    { name: 'Solar Core', desc: 'A blazing key to the Solar Spire. Crafted with Kindling and Generating.', icon: 'core_solar', tier: 3, key: true },
  verdant_core:  { name: 'Verdant Core', desc: 'A living key to the Verdant Spire. Crafted with Planting and Farming.', icon: 'core_verdant', tier: 3, key: true },
  tidal_core:    { name: 'Tidal Core', desc: 'A restless key to the Tidal Spire. Crafted with Cooling and Medicine.', icon: 'core_tidal', tier: 3, key: true },
};
export const ITEM_ORDER = ['wood', 'stone', 'fiber', 'berry', 'coal', 'ore', 'crystal', 'charcoal', 'plank', 'ingot', 'frost_shard', 'essence', 'roasted_berry', 'ration', 'tonic', 'bandage', 'pal_sphere', 'mega_sphere', 'legend_sphere', 'solar_core', 'verdant_core', 'tidal_core'];

// ---------------------------------------------------------------------------
// Weapons & gear
// ---------------------------------------------------------------------------
export const WEAPONS = [
  { id: 'hatchet', name: 'Hand Axe', dmg: 11, range: 66, speed: 0.36, ranged: false, desc: 'A trusty survival hatchet.' },
  { id: 'stone_club', name: 'Stone Club', dmg: 16, range: 74, speed: 0.41, ranged: false, desc: 'Heavier swings that break boulders faster.' },
  { id: 'iron_blade', name: 'Iron Blade', dmg: 23, range: 82, speed: 0.35, ranged: false, desc: 'A keen edge forged from smelted ingots.' },
  { id: 'crystal_staff', name: 'Crystal Staff', dmg: 28, range: 440, speed: 0.42, ranged: true, desc: 'Fires piercing crystal bolts from a distance.' },
];

export const ARMORS = [
  { name: 'Wanderer Garb', bonus: 0 },
  { name: 'Explorer Armor', bonus: 30 },
];

// ---------------------------------------------------------------------------
// Recipes (Craft tab)
// ---------------------------------------------------------------------------
export const RECIPES = [
  {
    id: 'pal_sphere', kind: 'item', result: 'pal_sphere', qty: 1, name: 'Pal Sphere',
    desc: 'Capture weakened wild pals. The heart of everything you build here.',
    cost: { wood: 2, stone: 2, fiber: 2 }, skills: [],
  },
  {
    id: 'bandage', kind: 'item', result: 'bandage', qty: 1, name: 'Bandage',
    desc: 'Clean strips of fiber for patching up wounds.',
    cost: { fiber: 3, berry: 1 }, skills: [],
  },
  {
    id: 'stone_club', kind: 'weapon', tier: 1, name: 'Stone Club', icon: 'club',
    desc: '+5 attack damage. Breaks stone and pal bones faster.',
    cost: { wood: 4, stone: 3 }, skills: [],
  },
  {
    id: 'mega_sphere', kind: 'item', result: 'mega_sphere', qty: 1, name: 'Mega Sphere',
    desc: 'A stronger capture sphere. Requires a pal with Handiwork.',
    cost: { ingot: 1, crystal: 2, fiber: 3 }, skills: ['handiwork'],
  },
  {
    id: 'explorer_armor', kind: 'armor', tier: 1, name: 'Explorer Armor', icon: 'armor',
    desc: '+30 maximum health. Requires Handiwork and Lumbering.',
    cost: { plank: 3, fiber: 5, essence: 1 }, skills: ['handiwork', 'lumbering'],
  },
  {
    id: 'iron_blade', kind: 'weapon', tier: 2, name: 'Iron Blade', icon: 'blade',
    desc: '+12 attack damage. Requires Handiwork and Lumbering.',
    cost: { ingot: 3, plank: 2, fiber: 2 }, skills: ['handiwork', 'lumbering'],
  },
  {
    id: 'crystal_staff', kind: 'weapon', tier: 3, name: 'Crystal Staff', icon: 'staff',
    desc: 'Ranged crystal bolts with +17 attack damage. Requires Handiwork and Generating.',
    cost: { crystal: 6, ingot: 2, essence: 2 }, skills: ['handiwork', 'generating'],
  },
  {
    id: 'legend_sphere', kind: 'item', result: 'legend_sphere', qty: 1, name: 'Legend Sphere',
    desc: 'The finest capture sphere. Requires Handiwork and Farming.',
    cost: { ingot: 2, essence: 2, crystal: 3 }, skills: ['handiwork', 'farming'],
  },
  {
    id: 'solar_core', kind: 'item', result: 'solar_core', qty: 1, name: 'Solar Core',
    desc: 'Key to the Solar Spire. Requires Kindling and Generating.',
    cost: { charcoal: 3, crystal: 3, ingot: 2 }, skills: ['kindling', 'generating'], key: true,
  },
  {
    id: 'verdant_core', kind: 'item', result: 'verdant_core', qty: 1, name: 'Verdant Core',
    desc: 'Key to the Verdant Spire. Requires Planting and Farming.',
    cost: { plank: 4, ration: 2, essence: 2 }, skills: ['planting', 'farming'], key: true,
  },
  {
    id: 'tidal_core', kind: 'item', result: 'tidal_core', qty: 1, name: 'Tidal Core',
    desc: 'Key to the Tidal Spire. Requires Cooling and Medicine.',
    cost: { frost_shard: 3, tonic: 2, ingot: 2 }, skills: ['cooling', 'medicine'], key: true,
  },
];

// ---------------------------------------------------------------------------
// Structures (Build tab) — each one needs a captured pal's work skill
// ---------------------------------------------------------------------------
export const STRUCTURES = {
  campfire: {
    id: 'campfire', name: 'Campfire', desc: 'Roasts berries and burns charcoal. A warm light in the dark.', icon: 'campfire',
    cost: { stone: 8, wood: 6 }, skills: ['kindling'], cycle: 16, output: { charcoal: 1, roasted_berry: 1 }, cap: 5, solid: 24,
  },
  plantation: {
    id: 'plantation', name: 'Berry Plantation', desc: 'A tidy plot that keeps producing berries.', icon: 'plantation',
    cost: { wood: 8, fiber: 6, berry: 2 }, skills: ['planting', 'watering'], cycle: 18, output: { berry: 2 }, cap: 6, solid: 30,
  },
  quarry: {
    id: 'quarry', name: 'Stone Quarry', desc: 'Chisels out stone and iron ore, cycle after cycle.', icon: 'quarry',
    cost: { stone: 12, wood: 10 }, skills: ['mining'], cycle: 20, output: { stone: 2, ore: 1 }, cap: 5, solid: 30,
  },
  sawmill: {
    id: 'sawmill', name: 'Sawmill', desc: 'Saws logs into planks and spare fiber.', icon: 'sawmill',
    cost: { wood: 14, stone: 6 }, skills: ['lumbering'], cycle: 20, output: { plank: 1, fiber: 2 }, cap: 5, solid: 30,
  },
  arc_furnace: {
    id: 'arc_furnace', name: 'Arc Furnace', desc: 'Smelts ore into gleaming metal ingots.', icon: 'arc_furnace',
    cost: { stone: 14, coal: 3, wood: 8 }, skills: ['generating'], cycle: 24, output: { ingot: 1 }, cap: 5, solid: 28,
  },
  cryo_well: {
    id: 'cryo_well', name: 'Cryo Well', desc: 'Draws frost shards and trail rations from icy depths.', icon: 'cryo_well',
    cost: { stone: 10, wood: 10, crystal: 2 }, skills: ['cooling'], cycle: 24, output: { frost_shard: 1, ration: 1 }, cap: 5, solid: 26,
  },
  apothecary: {
    id: 'apothecary', name: 'Apothecary', desc: 'Brews restorative tonics from herbs and berries.', icon: 'apothecary',
    cost: { wood: 10, fiber: 8, berry: 5 }, skills: ['medicine'], cycle: 22, output: { tonic: 1 }, cap: 5, solid: 26,
  },
  ranch: {
    id: 'ranch', name: 'Pal Ranch', desc: 'A cozy home that raises pals and gathers pal essence.', icon: 'ranch',
    cost: { wood: 14, fiber: 10, stone: 6, berry: 4 }, skills: ['farming'], cycle: 26, output: { essence: 1 }, cap: 5, solid: 32,
  },
};
export const STRUCTURE_ORDER = ['campfire', 'plantation', 'quarry', 'sawmill', 'arc_furnace', 'cryo_well', 'apothecary', 'ranch'];

// ---------------------------------------------------------------------------
// Resource nodes
// ---------------------------------------------------------------------------
export const NODE_DEFS = {
  tree:    { name: 'Tree',        hp: 34, radius: 17, solid: true,  hit: { wood: 1 },               break: { wood: 2, fiber: 2 }, xp: 4, shake: 5 },
  rock:    { name: 'Rock',        hp: 40, radius: 19, solid: true,  hit: { stone: 1 },              break: { stone: 2 },          xp: 4, shake: 3 },
  ore:     { name: 'Iron Vein',   hp: 46, radius: 20, solid: true,  hit: { ore: 1 },                break: { ore: 2, stone: 1 },  xp: 6, shake: 3 },
  coal:    { name: 'Coal Seam',   hp: 42, radius: 19, solid: true,  hit: { coal: 1 },               break: { coal: 2 },           xp: 6, shake: 3 },
  crystal: { name: 'Crystal Node',hp: 50, radius: 19, solid: true,  hit: { crystal: 1 },            break: { crystal: 2 },        xp: 9, shake: 4 },
  fiber:   { name: 'Fiber Grass', hp: 10, radius: 14, solid: false, hit: {},                         break: { fiber: 3 },          xp: 3, shake: 5 },
  berry:   { name: 'Berry Bush',  hp: 10, radius: 14, solid: false, hit: {},                         break: { berry: 2, fiber: 1 },xp: 3, shake: 5 },
  chest:   { name: 'Supply Chest',hp: Infinity, radius: 20, solid: true, hit: {}, break: {}, xp: 0, shake: 0 },
};

// ---------------------------------------------------------------------------
// World landmarks — three Ancient Spires guarded by Alpha pals
// ---------------------------------------------------------------------------
export const BEACON_DEFS = [
  {
    id: 'solar', name: 'Solar Spire', core: 'solar_core', color: '#ff9a3c', rune: '#ffd76a',
    alpha: { species: 'flarepup', name: 'Blazemane', level: 12 },
    angle: -0.62, dist: 1700, blurb: 'A Sun-baked obelisk guarded by the Alpha Flarepup, Blazemane.',
  },
  {
    id: 'verdant', name: 'Verdant Spire', core: 'verdant_core', color: '#8fe05a', rune: '#d6ff8a',
    alpha: { species: 'terrabok', name: 'Terraking', level: 16 },
    angle: 2.15, dist: 2300, blurb: 'A vine-wrapped monolith guarded by the Alpha Terrabok, Terraking.',
  },
  {
    id: 'tidal', name: 'Tidal Spire', core: 'tidal_core', color: '#5fd4ff', rune: '#b8f1ff',
    alpha: { species: 'aquafin', name: 'Tidemaw', level: 20 },
    angle: 4.2, dist: 2800, blurb: 'A wave-worn pillar guarded by the Alpha Aquafin, Tidemaw.',
  },
];

// ---------------------------------------------------------------------------
// Quest chain — computed from live state
// ---------------------------------------------------------------------------
export const QUESTS = [
  {
    id: 'supplies', title: 'Stranded No More', intro: 'Gather what you need to survive. Swing your axe at trees, rocks and bushes.',
    steps: [
      { text: 'Gather Wood', target: 4, get: s => s.stats.gathered.wood || 0 },
      { text: 'Gather Stone', target: 4, get: s => s.stats.gathered.stone || 0 },
      { text: 'Gather Fiber', target: 4, get: s => s.stats.gathered.fiber || 0 },
    ],
    reward: { items: { pal_sphere: 2 }, xp: 40 },
    tip: 'Hold Left Click or press J to swing. Bushes give fiber, trees give wood, rocks give stone.',
  },
  {
    id: 'first_bond', title: 'First Bond', intro: 'Weaken a wild pal, then throw a Pal Sphere to capture it. Captured pals power your camp!',
    steps: [
      { text: 'Capture a wild pal', target: 1, get: s => s.stats.captures },
    ],
    reward: { items: { pal_sphere: 2, bandage: 1 }, xp: 60 },
    tip: 'Aim at a pal and press Q / Right Click to throw. Lower health and status effects improve the odds. Press X to switch spheres.',
  },
  {
    id: 'home', title: 'A Place to Call Home', intro: 'Flarepup\'s Kindling can light a campfire. Open Build (C) and place one.',
    steps: [
      { text: 'Build a Campfire', target: 1, get: s => s.structures.some(x => x.type === 'campfire') ? 1 : 0 },
    ],
    reward: { items: { roasted_berry: 2 }, xp: 80 },
    tip: 'Campfires roast berries and burn charcoal. Collect from them with E once they finish a cycle.',
  },
  {
    id: 'work_together', title: 'Working Together', intro: 'Every pal has a work skill. Build three different work stations and let your team do the heavy lifting.',
    steps: [
      { text: 'Build 3 different work stations', target: 3, get: s => new Set(s.structures.map(x => x.type)).size },
    ],
    reward: { items: { mega_sphere: 1, crystal: 2 }, xp: 100 },
    tip: 'Each structure requires specific work skills. Check the Craft menu — captured pals anywhere in your Palbox count.',
  },
  {
    id: 'iron_steam', title: 'Iron & Sparks', intro: 'Sparkit\'s Generating charges the Arc Furnace. Build one and collect 3 Metal Ingots.',
    steps: [
      { text: 'Build an Arc Furnace', target: 1, get: s => s.structures.some(x => x.type === 'arc_furnace') ? 1 : 0 },
      { text: 'Collect Metal Ingots', target: 3, get: s => s.stats.ingots || 0 },
    ],
    reward: { items: { mega_sphere: 2, essence: 1 }, xp: 150 },
    tip: 'Arc Furnaces need 3 Coal, 14 Stone and 8 Wood. Use E on the furnace to collect ingots.',
  },
  {
    id: 'cores', title: 'Cores of Creation', intro: 'Forge the three elemental cores at your workbench (C). Each demands a different pair of pal skills.',
    steps: [
      { text: 'Craft Solar Core', target: 1, get: s => (s.stats.coresCrafted && s.stats.coresCrafted.solar) ? 1 : 0 },
      { text: 'Craft Verdant Core', target: 1, get: s => (s.stats.coresCrafted && s.stats.coresCrafted.verdant) ? 1 : 0 },
      { text: 'Craft Tidal Core', target: 1, get: s => (s.stats.coresCrafted && s.stats.coresCrafted.tidal) ? 1 : 0 },
    ],
    reward: { items: { legend_sphere: 1, tonic: 2 }, xp: 300 },
    tip: 'Solar: Kindling + Generating. Verdant: Planting + Farming. Tidal: Cooling + Medicine. Refined goods come from your work stations.',
  },
  {
    id: 'spires', title: 'Awaken the Spires', intro: 'Carry each core to its Ancient Spire and offer it at the monolith. Follow the diamond markers on your compass.',
    steps: [
      { text: 'Awaken the Solar Spire', target: 1, get: s => s.beaconsActive[0] ? 1 : 0 },
      { text: 'Awaken the Verdant Spire', target: 1, get: s => s.beaconsActive[1] ? 1 : 0 },
      { text: 'Awaken the Tidal Spire', target: 1, get: s => s.beaconsActive[2] ? 1 : 0 },
    ],
    reward: { items: {}, xp: 500 },
    tip: 'Spires stand to the north-east, south-west and west of the landing site. Press M to open the world map.',
  },
];

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------
export function xpToNext(level) {
  return 70 + (level - 1) * 55;
}

export function fmtTime(hours) {
  const h = Math.floor(hours) % 24;
  const m = Math.floor((hours % 1) * 60);
  const ampm = h >= 12 ? 'PM' : 'AM';
  const hh = h % 12 === 0 ? 12 : h % 12;
  return `${hh}:${String(m).padStart(2, '0')} ${ampm}`;
}

export const STATION_TYPES = STRUCTURE_ORDER;
