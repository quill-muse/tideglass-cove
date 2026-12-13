// Tideglass Cove — the living water: seeded RNG, the swimming school,
// surface ripples and the marina's daily order.

import { SPECIES, WATER_Y, ZONES, speciesById } from './species.js';

export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randRange(rng, lo, hi) {
  return lo + rng() * (hi - lo);
}

export function pickWeighted(rng, items, weightOf) {
  let total = 0;
  for (const item of items) total += Math.max(0, weightOf(item));
  if (total <= 0) return null;
  let roll = rng() * total;
  for (const item of items) {
    roll -= Math.max(0, weightOf(item));
    if (roll <= 0) return item;
  }
  return items[items.length - 1];
}

export function eligibleSpecies(spotId, zoneId, period) {
  return SPECIES.filter(
    (s) => s.spots.includes(spotId) && s.zones.includes(zoneId) && s.periods.includes(period),
  );
}

export function rollWeight(rng, species) {
  const [lo, hi] = species.kg;
  // Skew toward the small end; big ones should feel earned.
  const t = Math.pow(rng(), 1.45);
  return lo + (hi - lo) * t;
}

let fishSeq = 0;

export function makeFish(rng, species, spotId) {
  const zoneIds = species.zones;
  const zoneId = zoneIds[Math.floor(rng() * zoneIds.length)];
  const zone = ZONES.find((z) => z.id === zoneId) || ZONES[1];
  const x = randRange(rng, zone.x0 + 30, zone.x1 - 30);
  const depthFrac = Math.min(0.96, Math.max(0.08, species.depth + randRange(rng, -0.14, 0.14)));
  const y = WATER_Y + 46 + depthFrac * 330;
  fishSeq += 1;
  return {
    id: fishSeq,
    speciesId: species.id,
    spotId,
    x,
    y,
    homeY: y,
    dir: rng() < 0.5 ? -1 : 1,
    speed: randRange(rng, 14, 34) * (0.7 + species.strength),
    scale: 0.55 + Math.min(1.15, (species.kg[1] / 6)) + rng() * 0.25,
    phase: rng() * Math.PI * 2,
    state: 'swim',
    targetX: x,
    targetY: y,
    fleeT: 0,
    kg: rollWeight(rng, species),
  };
}

export function spawnSchool(rng, spotId, period, count = 16) {
  // The King never joins the ambient school; he is an encounter, not scenery.
  const pool = SPECIES.filter(
    (s) => s.id !== 'king' && s.spots.includes(spotId) && s.periods.includes(period),
  );
  const fallback = SPECIES.filter((s) => s.id !== 'king' && s.spots.includes(spotId));
  const use = pool.length >= 3 ? pool : fallback;
  const school = [];
  for (let i = 0; i < count; i += 1) {
    const species = pickWeighted(rng, use, (s) => s.weight);
    if (species) school.push(makeFish(rng, species, spotId));
  }
  return school;
}

export function topUpSchool(rng, school, spotId, period, target = 16) {
  let guard = 0;
  while (school.length < target && guard < 24) {
    guard += 1;
    const extra = spawnSchool(rng, spotId, period, 1);
    if (extra.length) {
      const fish = extra[0];
      fish.x = fish.dir > 0 ? 300 : 1240;
      school.push(fish);
    }
  }
}

const SWIM_LEFT = 296;
const SWIM_RIGHT = 1246;

export function updateSchool(school, dt, t) {
  for (const fish of school) {
    const species = speciesById(fish.speciesId);
    if (fish.state === 'swim') {
      fish.x += fish.dir * fish.speed * dt;
      fish.y = fish.homeY + Math.sin(t * 0.9 + fish.phase) * 9;
      if (fish.x < SWIM_LEFT + 24 && fish.dir < 0) fish.dir = 1;
      if (fish.x > SWIM_RIGHT - 24 && fish.dir > 0) fish.dir = -1;
      // Occasionally drift to a new depth band.
      if (Math.sin(t * 0.13 + fish.phase * 3.1) > 0.998) {
        fish.homeY = Math.min(660, Math.max(WATER_Y + 56, fish.homeY + (fish.dir * 40)));
      }
    } else if (fish.state === 'approach' || fish.state === 'inspect') {
      const dx = fish.targetX - fish.x;
      const dy = fish.targetY - fish.y;
      const dist = Math.hypot(dx, dy);
      const pace = fish.state === 'approach' ? 96 + species.strength * 60 : 34;
      if (dist > 4) {
        fish.x += (dx / dist) * Math.min(dist, pace * dt);
        fish.y += (dy / dist) * Math.min(dist, pace * dt);
        if (Math.abs(dx) > 6) fish.dir = dx > 0 ? 1 : -1;
      } else if (fish.state === 'inspect') {
        // Hover and nose at the bait.
        fish.x += Math.sin(t * 2.2 + fish.phase) * 12 * dt;
        fish.y += Math.cos(t * 1.7 + fish.phase) * 8 * dt;
      }
    } else if (fish.state === 'flee') {
      fish.fleeT -= dt;
      fish.x += fish.dir * 240 * dt;
      fish.y += Math.sin(t * 6 + fish.phase) * 26 * dt;
      if (fish.fleeT <= 0) {
        fish.state = 'swim';
        fish.homeY = Math.min(650, Math.max(WATER_Y + 60, fish.y));
      }
      if (fish.x < SWIM_LEFT) { fish.x = SWIM_LEFT; fish.dir = 1; }
      if (fish.x > SWIM_RIGHT) { fish.x = SWIM_RIGHT; fish.dir = -1; }
    } else if (fish.state === 'hooked') {
      // Position is driven by the fight logic in main.js.
      fish.phase += dt * 9;
    }
  }
}

export function addRipple(ripples, x, big = false) {
  ripples.push({ x, r: big ? 8 : 4, max: big ? 74 : 38, alpha: big ? 0.85 : 0.55, big });
  if (ripples.length > 40) ripples.splice(0, ripples.length - 40);
}

export function updateRipples(ripples, dt) {
  for (let i = ripples.length - 1; i >= 0; i -= 1) {
    const ripple = ripples[i];
    ripple.r += (ripple.big ? 66 : 42) * dt;
    ripple.alpha *= Math.pow(0.22, dt);
    if (ripple.r > ripple.max || ripple.alpha < 0.02) ripples.splice(i, 1);
  }
}

export function makeOrder(rng, day, unlockedSpotIds) {
  const pool = SPECIES.filter(
    (s) => s.id !== 'king' && s.spots.some((spot) => unlockedSpotIds.includes(spot)),
  );
  const species = pickWeighted(rng, pool, (s) => Math.sqrt(s.weight));
  const need = species.pricePerKg >= 80 ? 2 : 3 + Math.floor(rng() * 3);
  return {
    day,
    speciesId: species.id,
    need,
    have: 0,
    reward: Math.round(species.pricePerKg * 0.9 * need + 40),
    done: false,
  };
}

export function interestWeight(species, baitId, lureDepth, lanternBonus) {
  let weight = species.weight;
  if (species.bait === baitId) weight *= 3;
  const depthGap = Math.abs(species.depth - lureDepth);
  weight *= Math.max(0.25, 1 - depthGap * 0.9);
  if (lanternBonus) weight *= 1.5;
  return weight;
}
