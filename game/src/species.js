// Tideglass Cove — catalogue data: spots, zones, baits, gear, species.
// Pure data plus tiny lookup helpers; no game state lives here.

export const W = 1280;
export const H = 720;
export const WATER_Y = 302;
export const PIER_END_X = 268;
export const ANGLER_X = 214;
export const ANGLER_Y = WATER_Y - 64;
export const DAY_START = 5 * 60 + 30;
export const DAY_END = 22 * 60;

export const ZONES = [
  { id: 'shallows', name: 'Shallows', x0: 292, x1: 566, depth: 0.34, blurb: 'Warm sand, small fry' },
  { id: 'mid', name: 'Mid-water', x0: 566, x1: 918, depth: 0.62, blurb: 'The cove proper' },
  { id: 'drop', name: 'Drop-off', x0: 918, x1: 1252, depth: 0.92, blurb: 'Cold and deep' },
];

export function zoneAtX(x) {
  for (const zone of ZONES) {
    if (x >= zone.x0 && x < zone.x1) return zone;
  }
  return x < ZONES[0].x0 ? ZONES[0] : ZONES[ZONES.length - 1];
}

export const SPOTS = [
  {
    id: 'pier',
    name: 'Lantern Pier',
    unlockCost: 0,
    skyline: 'village',
    waterTint: '#1d6f7a',
    deepTint: '#0b3548',
    blurb: 'Home water under the harbour lanterns.',
  },
  {
    id: 'marsh',
    name: 'Reed Marsh',
    unlockCost: 140,
    skyline: 'reeds',
    waterTint: '#2a7a63',
    deepTint: '#0d3d33',
    blurb: 'Slow green water, carp country.',
  },
  {
    id: 'rocky',
    name: 'Rocky Point',
    unlockCost: 380,
    skyline: 'rocks',
    waterTint: '#1b5f86',
    deepTint: '#082c47',
    blurb: 'Wrasse and bream around the boulders.',
  },
  {
    id: 'buoy',
    name: 'Deep Buoy',
    unlockCost: 850,
    skyline: 'open',
    waterTint: '#155e7d',
    deepTint: '#041e36',
    blurb: 'A dinghy, a bell buoy, and the deep.',
  },
];

export const BAITS = [
  { id: 'worm', name: 'Worms', price: 6, pack: 5, color: '#c96f4a', blurb: 'Honest. Everything nibbles.' },
  { id: 'shrimp', name: 'Shrimp', price: 14, pack: 5, color: '#f2a65a', blurb: 'Rocky fish cannot resist.' },
  { id: 'spoon', name: 'Spoon Lure', price: 22, pack: 3, color: '#d9d9d9', blurb: 'Flash for hunters. Reusable-ish.' },
  { id: 'glow', name: 'Glow Grubs', price: 18, pack: 5, color: '#b8f26d', blurb: 'They shine after dark.' },
];

export const GEAR = [
  { id: 'rod', name: 'Long Cast Rod', price: 220, blurb: 'Casts land further, zones are easier to pick.' },
  { id: 'line', name: 'Braided Line', price: 260, blurb: 'Wider safe tension band before it snaps.' },
  { id: 'reel', name: 'Fast Reel', price: 300, blurb: 'Gain line quicker while holding.' },
  { id: 'lantern', name: 'Cove Lantern', price: 180, blurb: 'Fish gather faster at dusk and night.' },
  { id: 'creel', name: 'Big Creel', price: 160, blurb: 'Carry 12 fish instead of 7.' },
];

export function baitById(id) {
  return BAITS.find((b) => b.id === id) || BAITS[0];
}

export function gearById(id) {
  return GEAR.find((g) => g.id === id) || null;
}

export function spotById(id) {
  return SPOTS.find((s) => s.id === id) || SPOTS[0];
}

export function periodAt(minutes) {
  if (minutes < 7 * 60 + 30) return 'dawn';
  if (minutes < 17 * 60 + 30) return 'day';
  if (minutes < 19 * 60 + 45) return 'dusk';
  return 'night';
}

export const PERIOD_NAMES = {
  dawn: 'Dawn',
  day: 'Day',
  dusk: 'Dusk',
  night: 'Night',
};

export function formatTime(minutes) {
  const m = Math.max(0, Math.min(24 * 60 - 1, Math.floor(minutes)));
  const hh = Math.floor(m / 60);
  const mm = m % 60;
  return `${hh}:${String(mm).padStart(2, '0')}`;
}

// depth: preferred lure depth 0 (just under surface) .. 1 (near seabed)
// weight: relative encounter weight before bait/spot multipliers
// strength: fight pull 0..1, stamina: seconds of fight it can sustain
export const SPECIES = [
  {
    id: 'sprat', name: 'Silver Sprat', color: '#c8d6da', belly: '#eef4f2', fin: '#8fb3ba',
    pattern: 'plain', kg: [0.08, 0.35], pricePerKg: 26, weight: 30, strength: 0.12, stamina: 4,
    spots: ['pier', 'marsh', 'rocky', 'buoy'], zones: ['shallows', 'mid'],
    periods: ['dawn', 'day', 'dusk'], bait: 'worm', depth: 0.25,
    desc: 'A flash of tin in the shallows. Chips love them.',
  },
  {
    id: 'perch', name: 'Harbour Perch', color: '#7fae56', belly: '#e8e3b8', fin: '#d97b3f',
    pattern: 'stripes', kg: [0.3, 1.4], pricePerKg: 38, weight: 24, strength: 0.3, stamina: 7,
    spots: ['pier', 'marsh'], zones: ['shallows', 'mid'],
    periods: ['dawn', 'day', 'dusk'], bait: 'worm', depth: 0.45,
    desc: 'Striped, bold, and first to any worm.',
  },
  {
    id: 'carp', name: 'Reed Carp', color: '#b98a3e', belly: '#e5cf9a', fin: '#8a5f24',
    pattern: 'scales', kg: [0.8, 4.2], pricePerKg: 34, weight: 15, strength: 0.48, stamina: 12,
    spots: ['marsh', 'pier'], zones: ['shallows', 'mid'],
    periods: ['day', 'dusk'], bait: 'worm', depth: 0.7,
    desc: 'Slow gold among the reed roots.',
  },
  {
    id: 'eel', name: 'Marsh Eel', color: '#4c5b46', belly: '#a9b39a', fin: '#33402f',
    pattern: 'plain', kg: [0.5, 2.6], pricePerKg: 52, weight: 11, strength: 0.55, stamina: 11,
    spots: ['marsh'], zones: ['mid', 'drop'],
    periods: ['dusk', 'night'], bait: 'glow', depth: 0.85,
    desc: 'It ties itself in knots and grins about it.',
  },
  {
    id: 'wrasse', name: 'Rocky Wrasse', color: '#3f7f9e', belly: '#bfe0d8', fin: '#e08a3c',
    pattern: 'spots', kg: [0.4, 1.9], pricePerKg: 58, weight: 16, strength: 0.42, stamina: 9,
    spots: ['rocky', 'pier'], zones: ['shallows', 'mid'],
    periods: ['day', 'dusk'], bait: 'shrimp', depth: 0.55,
    desc: 'Painted like a harbour flag, fights like one too.',
  },
  {
    id: 'bream', name: 'Copper Bream', color: '#c47b4a', belly: '#f0d3ac', fin: '#96502a',
    pattern: 'scales', kg: [0.7, 3.4], pricePerKg: 64, weight: 13, strength: 0.52, stamina: 12,
    spots: ['rocky', 'buoy'], zones: ['mid', 'drop'],
    periods: ['dawn', 'day'], bait: 'shrimp', depth: 0.75,
    desc: 'Deep-bodied and stubborn around the rocks.',
  },
  {
    id: 'mackerel', name: 'Dusk Mackerel', color: '#2e6f8e', belly: '#dcebe8', fin: '#1d4a63',
    pattern: 'stripes', kg: [0.35, 1.6], pricePerKg: 70, weight: 14, strength: 0.58, stamina: 9,
    spots: ['pier', 'rocky', 'buoy'], zones: ['mid', 'drop'],
    periods: ['dawn', 'dusk'], bait: 'spoon', depth: 0.35,
    desc: 'Runs in silver schools when the light goes.',
  },
  {
    id: 'catfish', name: 'Night Catfish', color: '#5a4a68', belly: '#c9bcd4', fin: '#3c3049',
    pattern: 'plain', kg: [1.2, 6.5], pricePerKg: 62, weight: 9, strength: 0.68, stamina: 16,
    spots: ['marsh', 'pier'], zones: ['mid', 'drop'],
    periods: ['night'], bait: 'glow', depth: 0.9,
    desc: 'Whiskers first, questions later.',
  },
  {
    id: 'goby', name: 'Moon Goby', color: '#8d9fc4', belly: '#e6ebf7', fin: '#5d6f9e',
    pattern: 'spots', kg: [0.15, 0.7], pricePerKg: 95, weight: 10, strength: 0.25, stamina: 6,
    spots: ['pier', 'rocky'], zones: ['shallows'],
    periods: ['night', 'dawn'], bait: 'glow', depth: 0.3,
    desc: 'Pale as a dropped coin on the night sand.',
  },
  {
    id: 'pike', name: 'Glass Pike', color: '#6fae9e', belly: '#e2f2ec', fin: '#3f7a6a',
    pattern: 'plain', kg: [1.0, 5.2], pricePerKg: 88, weight: 8, strength: 0.74, stamina: 14,
    spots: ['marsh', 'buoy'], zones: ['mid', 'drop'],
    periods: ['dawn', 'day', 'dusk'], bait: 'spoon', depth: 0.5,
    desc: 'You see through it a half-second too late.',
  },
  {
    id: 'lanternfish', name: 'Deep Lanternfish', color: '#2c3e6e', belly: '#7d94c9', fin: '#1a2749',
    pattern: 'glow', kg: [0.6, 3.0], pricePerKg: 130, weight: 7, strength: 0.62, stamina: 13,
    spots: ['buoy'], zones: ['drop'],
    periods: ['day', 'dusk', 'night'], bait: 'glow', depth: 0.95,
    desc: 'Carries its own harbour light into the deep.',
  },
  {
    id: 'king', name: 'Tideglass King', color: '#7fd4c9', belly: '#f2fbf6', fin: '#e8b84b',
    pattern: 'crown', kg: [3.5, 9.5], pricePerKg: 320, weight: 1.4, strength: 0.92, stamina: 24,
    spots: ['pier', 'marsh', 'rocky', 'buoy'], zones: ['drop'],
    periods: ['dawn'], bait: 'spoon', depth: 0.65,
    desc: 'Only at dawn, only in the drop-off. A crown of glass.',
  },
];

export function speciesById(id) {
  return SPECIES.find((s) => s.id === id) || SPECIES[0];
}

export function priceFor(species, kg) {
  return Math.max(2, Math.round(species.pricePerKg * kg));
}

export function creelCapacity(gearOwned) {
  return gearOwned.includes('creel') ? 12 : 7;
}
