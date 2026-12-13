// Tideglass Cove — staged scenes for the entry screenshots.
// ?shot=fight | bite | shop freezes a composed moment of real gameplay
// state (the same objects the rules use), so screenshots show the game
// as it actually renders. main.js sets state.frozen for these.

import { WATER_Y, speciesById } from './species.js';
import { makeFish } from './world.js';

function placeFish(state, rng, speciesId, x, y, dir = -1, scale = 1.15) {
  const fish = makeFish(rng, speciesById(speciesId), 'pier');
  fish.x = x;
  fish.y = y;
  fish.homeY = y;
  fish.dir = dir;
  fish.scale = scale;
  fish.state = 'swim';
  state.school.push(fish);
  return fish;
}

function baseScene(state, rng) {
  state.mode = 'play';
  state.panel = null;
  state.paused = false;
  state.coins = 486;
  state.day = 3;
  state.unlocked = [true, true, true, false];
  state.spotIdx = 0;
  state.baitId = 'spoon';
  state.baitCounts = { worm: 8, shrimp: 5, spoon: 3, glow: 6 };
  state.gear = ['lantern'];
  state.creel = [
    { speciesId: 'perch', kg: 0.9, price: 34 },
    { speciesId: 'mackerel', kg: 1.1, price: 77 },
    { speciesId: 'wrasse', kg: 1.3, price: 75 },
  ];
  state.log = {
    sprat: { count: 6, best: 0.31 },
    perch: { count: 4, best: 1.22 },
    mackerel: { count: 2, best: 1.41 },
    wrasse: { count: 1, best: 1.3 },
    carp: { count: 2, best: 2.8 },
  };
  state.order = { day: 3, speciesId: 'mackerel', need: 3, have: 1, reward: 229, done: false };
  state.toast = null;
  state.caught = null;
  // A lively school around the action.
  placeFish(state, rng, 'sprat', 470, WATER_Y + 92, 1, 0.62);
  placeFish(state, rng, 'sprat', 540, WATER_Y + 122, 1, 0.55);
  placeFish(state, rng, 'perch', 640, WATER_Y + 190, -1, 0.85);
  placeFish(state, rng, 'carp', 430, WATER_Y + 262, 1, 1.05);
  placeFish(state, rng, 'mackerel', 1010, WATER_Y + 128, -1, 0.9);
  placeFish(state, rng, 'wrasse', 830, WATER_Y + 236, 1, 0.88);
  placeFish(state, rng, 'sprat', 1120, WATER_Y + 104, -1, 0.58);
}

export function stageShot(state, name, rng) {
  baseScene(state, rng);
  if (name === 'fight') {
    // Dusk, a mackerel surging near the surface, tension in the amber.
    state.timeMin = 18 * 60 + 42;
    state.phase = 'fight';
    const fish = placeFish(state, rng, 'mackerel', 760, WATER_Y + 58, -1, 1.35);
    fish.state = 'hooked';
    state.lure = { active: true, x: 760, y: WATER_Y + 58, depth: 0.2, jiggle: 0, zoneId: 'mid' };
    state.fight = {
      fish,
      speciesId: 'mackerel',
      kg: 1.42,
      dist: 14.6,
      maxDist: 26,
      tension: 74,
      slack: 0,
      stamina: 6.5,
      maxStamina: 9,
      surgeT: 2.4,
      surging: 0.7,
      redT: 0,
      fishTilt: -0.18,
    };
    state.encounter = null;
    state.ripples.push(
      { x: 760, r: 30, max: 74, alpha: 0.8, big: true },
      { x: 728, r: 16, max: 44, alpha: 0.6, big: false },
    );
    for (let i = 0; i < 16; i += 1) {
      state.particles.push({
        x: 760 + (rng() - 0.5) * 90,
        y: WATER_Y - rng() * 42,
        vx: (rng() - 0.5) * 60,
        vy: -rng() * 90,
        r: 2 + rng() * 3,
        life: 0.9,
      });
    }
    return true;
  }
  if (name === 'bite') {
    // Dawn in the drop-off; something glassy is at the spoon.
    state.timeMin = 6 * 60 + 8;
    state.phase = 'bite';
    state.biteWindow = 0.95;
    const fish = placeFish(state, rng, 'king', 1024, WATER_Y + 196, -1, 1.5);
    fish.state = 'inspect';
    fish.targetX = 1024;
    fish.targetY = WATER_Y + 196;
    state.lure = { active: true, x: 990, y: WATER_Y + 188, depth: 0.55, jiggle: 0.2, zoneId: 'drop' };
    state.bobberDip = 13;
    state.encounter = { fish, stage: 'bite', timer: 0.62, nibblesLeft: 0 };
    state.fight = null;
    state.ripples.push(
      { x: 990, r: 22, max: 60, alpha: 0.75, big: true },
      { x: 990, r: 9, max: 38, alpha: 0.6, big: false },
    );
    return true;
  }
  if (name === 'shop') {
    // The Chandlery at dusk, creel ready to sell.
    state.timeMin = 18 * 60 + 20;
    state.phase = 'idle';
    state.panel = 'shop';
    state.shopSel = 0;
    state.lure = { active: false, x: 640, y: WATER_Y + 160, depth: 0.45, jiggle: 0, zoneId: 'mid' };
    state.encounter = null;
    state.fight = null;
    return true;
  }
  return false;
}
