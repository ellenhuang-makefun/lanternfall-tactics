// Lanternfall Tactics — map, terrain and unit roster data.
// One night, one river village, five lantern keepers against the shadow pack.

const COLS = 12;
const ROWS = 9;
const TILE = 68;
const BOARD_X = 16;
const BOARD_Y = 76;

// Terrain legend: . grass  F forest  H hill  ~ river  s ford  = bridge  R road  V village house
const MAP = [
  '..F...H~.F..',
  '.F..F..s..F.',
  '...H..F~...H',
  'V.F..R.~F...',
  '..RRRRR=RR..',
  'V..F..H~.F..',
  '.F...F.~..H.',
  '..H.F..~F...',
  '...F..H~..F.',
];

const TERRAIN = {
  '.': { name: 'Meadow', cost: 1, defense: 0, evade: 0, passable: true, note: 'Open ground.' },
  R: { name: 'Old road', cost: 1, defense: 0, evade: 0, passable: true, note: 'Fast, but no cover.' },
  F: { name: 'Pine forest', cost: 2, defense: 2, evade: 15, passable: true, note: '+2 defense, 15% evade, slow.' },
  H: { name: 'Lantern hill', cost: 2, defense: 1, evade: 10, passable: true, note: '+1 defense; archers +1 range.' },
  '~': { name: 'River', cost: 99, defense: 0, evade: 0, passable: false, note: 'Too deep to cross.' },
  s: { name: 'Shallow ford', cost: 2, defense: 0, evade: 0, passable: true, note: 'Crossable, but exposed.' },
  '=': { name: 'Stone bridge', cost: 1, defense: 0, evade: 0, passable: true, note: 'The pack must come this way.' },
  V: { name: 'Village house', cost: 99, defense: 0, evade: 0, passable: false, note: 'Protect the village!' },
};

const CLASSES = {
  sword: {
    label: 'Swordkeeper', glyph: 'S', hp: 29, atk: 9, def: 3, move: 4, minR: 1, maxR: 1,
    color: '#e8b64c', cloak: '#8a5a1d', skill: 'Arc Slash', skillCd: 3,
    skillNote: 'Hit every adjacent enemy for 70% damage.',
  },
  archer: {
    label: 'Hill Archer', glyph: 'A', hp: 19, atk: 8, def: 1, move: 4, minR: 2, maxR: 3,
    color: '#7fd08a', cloak: '#2e6b3e', skill: 'Lantern Volley', skillCd: 3,
    skillNote: 'Rain arrows on a cross of tiles at range 2-4.',
  },
  mage: {
    label: 'Ember Mage', glyph: 'M', hp: 18, atk: 10, def: 1, move: 4, minR: 1, maxR: 2,
    color: '#ff8a5c', cloak: '#7a2e1d', skill: 'Fireball', skillCd: 3,
    skillNote: 'Explode a 3x3 area at range 1-3. Friendly fire!',
  },
  knight: {
    label: 'Bridge Knight', glyph: 'K', hp: 31, atk: 9, def: 4, move: 6, minR: 1, maxR: 1,
    color: '#8fc3ff', cloak: '#2c4a7a', skill: 'Piercing Charge', skillCd: 3,
    skillNote: 'Strike every enemy in a straight line of 3.',
  },
  cleric: {
    label: 'Lantern Cleric', glyph: 'C', hp: 20, atk: 5, def: 2, move: 4, minR: 1, maxR: 2,
    color: '#ffe9a8', cloak: '#8a7a2e', skill: 'Radiance', skillCd: 4,
    skillNote: 'Heal every ally within 2 tiles for 6 HP.',
  },
  wolf: {
    label: 'Shadow Wolf', glyph: 'W', hp: 15, atk: 6, def: 1, move: 5, minR: 1, maxR: 1,
    color: '#9a8fb8', cloak: '#332e4a', skill: 'Pounce', skillCd: 99, skillNote: 'Fast. Hunts the village.',
  },
  darkarcher: {
    label: 'Gloom Archer', glyph: 'G', hp: 16, atk: 7, def: 1, move: 4, minR: 2, maxR: 3,
    color: '#c48fd0', cloak: '#4a2e5a', skill: 'Gloom Shot', skillCd: 99, skillNote: 'Shoots over the river.',
  },
  brute: {
    label: 'Thorn Brute', glyph: 'B', hp: 30, atk: 10, def: 4, move: 3, minR: 1, maxR: 1,
    color: '#a8b87a', cloak: '#3e4a26', skill: 'Smash', skillCd: 99, skillNote: 'Slow wall of thorns.',
  },
  boss: {
    label: 'Varg the Hollow', glyph: 'V', hp: 42, atk: 10, def: 4, move: 4, minR: 1, maxR: 1,
    color: '#ff5c6e', cloak: '#4a1420', skill: 'Hollow Howl', skillCd: 99,
    skillNote: 'Howls at half health: pack +2 attack.',
  },
};

const ROSTER = [
  { side: 'player', cls: 'knight', name: 'Bram', x: 4, y: 4 },
  { side: 'player', cls: 'sword', name: 'Sella', x: 5, y: 3 },
  { side: 'player', cls: 'archer', name: 'Tilo', x: 3, y: 2 },
  { side: 'player', cls: 'mage', name: 'Emberlyn', x: 4, y: 5 },
  { side: 'player', cls: 'cleric', name: 'Mira', x: 2, y: 4 },
  { side: 'enemy', cls: 'wolf', name: 'Wolf', x: 9, y: 2 },
  { side: 'enemy', cls: 'wolf', name: 'Wolf', x: 10, y: 5 },
  { side: 'enemy', cls: 'wolf', name: 'Wolf', x: 9, y: 7 },
  { side: 'enemy', cls: 'darkarcher', name: 'Gloom Archer', x: 10, y: 1 },
  { side: 'enemy', cls: 'darkarcher', name: 'Gloom Archer', x: 11, y: 6 },
  { side: 'enemy', cls: 'brute', name: 'Thorn Brute', x: 9, y: 4 },
  { side: 'enemy', cls: 'wolf', name: 'Wolf', x: 10, y: 3 },
  { side: 'enemy', cls: 'boss', name: 'Varg the Hollow', x: 11, y: 4 },
];

const VILLAGE_HP = 30;
const MAX_ROUNDS = 14;
