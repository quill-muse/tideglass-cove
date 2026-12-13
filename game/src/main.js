// Tideglass Cove — game state and rules: cast, nibble, bite, fight,
// shop, travel and the passing day. Drawing lives in render.js.

import {
  W, H, WATER_Y, SPOTS, BAITS, DAY_START, DAY_END,
  speciesById, baitById, periodAt, PERIOD_NAMES, zoneAtX, priceFor,
  creelCapacity,
} from './species.js';
import {
  makeRng, randRange, pickWeighted, eligibleSpecies, spawnSchool, makeFish,
  topUpSchool, updateSchool, addRipple, updateRipples, makeOrder,
  interestWeight,
} from './world.js';
import { Input } from './input.js';
import { Sfx } from './audio.js';
import { draw, shopRows, rodTip } from './render.js';
import { stageShot } from './shots.js';

const SAVE_KEY = 'tideglass-cove-v1';
const params = new URLSearchParams(window.location.search);
const seedParam = params.get('seed');
const shotParam = params.get('shot');
const rng = makeRng(seedParam ? Number(seedParam) || 1 : (Date.now() % 2147483647));

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = new Input(canvas);
const sfx = new Sfx();

function freshState() {
  return {
    mode: 'title',
    phase: 'idle',
    panel: null,
    paused: false,
    muted: false,
    frozen: false,
    timeMin: DAY_START + 20,
    day: 1,
    dayCaught: 0,
    coins: 90,
    spotIdx: 0,
    unlocked: [true, false, false, false],
    baitId: 'worm',
    baitCounts: { worm: 12, shrimp: 0, spoon: 0, glow: 0 },
    gear: [],
    creel: [],
    log: {},
    order: null,
    stats: { caught: 0, earned: 0, casts: 0 },
    school: [],
    ripples: [],
    particles: [],
    lure: { active: false, x: 640, y: WATER_Y + 180, depth: 0.42, jiggle: 0, zoneId: 'mid' },
    bobberDip: 0,
    charge: 0,
    chargeDir: 1,
    predictX: 760,
    castAnim: null,
    encounter: null,
    fight: null,
    biteWindow: 0.95,
    nextBiteT: 3,
    jiggleBoostT: 0,
    toast: null,
    caught: null,
    caughtAt: 0,
    shopSel: 0,
    lastPeriod: periodAt(DAY_START + 20),
  };
}

const state = freshState();

function unlockedSpotIds() {
  return SPOTS.filter((_, i) => state.unlocked[i]).map((s) => s.id);
}

function save() {
  if (state.frozen || seedParam) return;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      day: state.day,
      timeMin: state.timeMin,
      coins: state.coins,
      spotIdx: state.spotIdx,
      unlocked: state.unlocked,
      baitId: state.baitId,
      baitCounts: state.baitCounts,
      gear: state.gear,
      creel: state.creel,
      log: state.log,
      order: state.order,
      stats: state.stats,
      muted: state.muted,
    }));
  } catch (err) {
    // Storage may be unavailable (private mode); the game still plays.
    void err;
  }
}

function load() {
  if (seedParam || shotParam) return;
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return;
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object') return;
    state.day = data.day || 1;
    state.timeMin = Math.min(DAY_END - 5, Math.max(DAY_START, data.timeMin || DAY_START + 20));
    state.coins = data.coins ?? 90;
    state.spotIdx = data.spotIdx || 0;
    state.unlocked = Array.isArray(data.unlocked) ? data.unlocked : state.unlocked;
    state.baitId = data.baitId || 'worm';
    state.baitCounts = { ...state.baitCounts, ...(data.baitCounts || {}) };
    state.gear = Array.isArray(data.gear) ? data.gear : [];
    state.creel = Array.isArray(data.creel) ? data.creel : [];
    state.log = data.log || {};
    state.order = data.order || null;
    state.stats = { ...state.stats, ...(data.stats || {}) };
    state.muted = Boolean(data.muted);
    sfx.setMuted(state.muted);
    if (!state.unlocked[state.spotIdx]) state.spotIdx = 0;
  } catch (err) {
    void err;
  }
}

function toast(text, seconds = 2.6) {
  state.toast = { text, t: seconds };
}

function splashParticles(x, count = 14, spread = 70) {
  for (let i = 0; i < count; i += 1) {
    state.particles.push({
      x: x + (rng() - 0.5) * spread,
      y: WATER_Y - rng() * 8,
      vx: (rng() - 0.5) * 130,
      vy: -(50 + rng() * 150),
      r: 1.6 + rng() * 3,
      life: 0.9,
    });
  }
}

function currentPeriod() {
  return periodAt(state.timeMin);
}

function refreshSchool(full = false) {
  const spot = SPOTS[state.spotIdx];
  if (full) {
    state.school = spawnSchool(rng, spot.id, currentPeriod(), 16);
  } else {
    topUpSchool(rng, state.school, spot.id, currentPeriod(), 16);
  }
}

function lureYForDepth(depth) {
  const zone = zoneAtX(state.lure.x);
  const maxDepth = zone.id === 'shallows' ? 0.72 : zone.id === 'mid' ? 0.92 : 1;
  const clamped = Math.min(depth, maxDepth);
  return WATER_Y + 42 + clamped * 318;
}

function consumeBait() {
  // Spoons are reusable-ish: two times in three you keep the lure.
  if (state.baitId === 'spoon' && rng() < 0.66) return;
  state.baitCounts[state.baitId] = Math.max(0, (state.baitCounts[state.baitId] || 0) - 1);
}

function endEncounter(fishState) {
  if (state.encounter && state.encounter.fish) {
    const fish = state.encounter.fish;
    if (fishState === 'flee') {
      fish.state = 'flee';
      fish.fleeT = 1.1;
      fish.dir = fish.x < state.lure.x ? -1 : 1;
    } else if (fish.state !== 'hooked') {
      fish.state = 'swim';
    }
  }
  state.encounter = null;
}

function scheduleNextBite(sooner = false) {
  const period = currentPeriod();
  let wait = randRange(rng, 2.4, 5.6);
  if (state.gear.includes('lantern') && (period === 'dusk' || period === 'night')) wait *= 0.62;
  if (state.jiggleBoostT > 0) wait *= 0.75;
  if (sooner) wait *= 0.55;
  state.nextBiteT = wait;
}

function startEncounter() {
  const spot = SPOTS[state.spotIdx];
  const zone = zoneAtX(state.lure.x);
  const period = currentPeriod();
  const eligible = eligibleSpecies(spot.id, zone.id, period);
  if (!eligible.length) {
    toast('Nothing feeds here at this hour. Try another zone or time.');
    scheduleNextBite();
    state.nextBiteT += 3;
    return;
  }
  const lanternBonus = state.gear.includes('lantern') && (period === 'dusk' || period === 'night');
  // Species first (bait triples interest), then an individual of it.
  const chosen = pickWeighted(rng, eligible, (s) => (
    interestWeight(s, state.baitId, state.lure.depth, lanternBonus)
  ));
  if (!chosen) {
    scheduleNextBite();
    return;
  }
  let fish = pickWeighted(
    rng,
    state.school.filter((f) => f.state === 'swim' && f.speciesId === chosen.id),
    (candidate) => Math.max(0.3, 1.35 - Math.abs(candidate.x - state.lure.x) / 700),
  );
  if (!fish) {
    fish = makeFish(rng, chosen, spot.id);
    fish.x = Math.max(320, Math.min(1230, state.lure.x + (rng() < 0.5 ? -280 : 280)));
    fish.y = state.lure.y + randRange(rng, -50, 50);
    fish.homeY = fish.y;
    state.school.push(fish);
  }
  const sign = state.lure.x >= fish.x ? 1 : -1;
  fish.state = 'approach';
  fish.targetX = state.lure.x - sign * 40 * fish.scale;
  fish.targetY = state.lure.y;
  const species = speciesById(fish.speciesId);
  const nibbleRoll = rng();
  const nibblesLeft = species.id === 'king' ? 1
    : nibbleRoll < 0.22 ? 0 : nibbleRoll < 0.58 ? 1 : nibbleRoll < 0.86 ? 2 : 3;
  state.encounter = {
    fish,
    stage: 'approach',
    timer: randRange(rng, 5.5, 7.5),
    nibblesLeft,
    speciesId: species.id,
  };
  state.phase = 'waiting';
}

function beginBite() {
  const species = speciesById(state.encounter.speciesId);
  state.phase = 'bite';
  state.encounter.stage = 'bite';
  state.biteWindow = species.id === 'king' ? 0.82 : 0.95;
  state.encounter.timer = state.biteWindow;
  state.bobberDip = 15;
  addRipple(state.ripples, state.lure.x, true);
  splashParticles(state.lure.x, 10, 46);
  sfx.bite();
}

function scareFish(message) {
  endEncounter('flee');
  state.phase = 'waiting';
  state.bobberDip = 0;
  toast(message);
  sfx.escape();
  scheduleNextBite();
  state.nextBiteT += 1.6;
}

function startFight() {
  const fish = state.encounter.fish;
  const species = speciesById(fish.speciesId);
  fish.state = 'hooked';
  const dist = Math.max(7.5, (state.lure.x - 262) / 22);
  state.fight = {
    fish,
    speciesId: species.id,
    kg: fish.kg,
    dist,
    maxDist: dist,
    tension: 44,
    slack: 0,
    stamina: species.stamina * (0.72 + 0.5 * (fish.kg / species.kg[1])),
    maxStamina: species.stamina,
    surgeT: randRange(rng, 1.6, 3.2),
    surging: 0,
    redT: 0,
    fishTilt: 0,
  };
  state.encounter = null;
  state.phase = 'fight';
  state.bobberDip = 0;
  sfx.hook();
  splashParticles(fish.x, 18, 80);
  addRipple(state.ripples, fish.x, true);
  toast(species.id === 'king' ? 'THE TIDEGLASS KING!' : `Hooked — ${species.name}!`, 2);
}

function finishFight(outcome) {
  const fight = state.fight;
  if (!fight) return;
  const species = speciesById(fight.speciesId);
  consumeBait();
  state.lure.active = false;
  state.fight = null;
  if (outcome === 'caught') {
    const price = priceFor(species, fight.kg);
    const entry = state.log[species.id] || { count: 0, best: 0 };
    const isNew = entry.count === 0;
    const isBest = fight.kg > entry.best;
    entry.count += 1;
    entry.best = Math.max(entry.best, fight.kg);
    state.log[species.id] = entry;
    state.creel.push({ speciesId: species.id, kg: fight.kg, price });
    state.stats.caught += 1;
    state.dayCaught += 1;
    state.school = state.school.filter((fish) => fish !== fight.fish);
    if (state.order && !state.order.done && state.order.speciesId === species.id) {
      state.order.have += 1;
      if (state.order.have >= state.order.need) {
        state.order.done = true;
        state.coins += state.order.reward;
        state.stats.earned += state.order.reward;
        setTimeout(() => toast(`Marina order filled! +${state.order.reward}c bonus`, 3.4), 600);
      }
    }
    state.caught = { speciesId: species.id, kg: fight.kg, price, isNew, isBest };
    state.caughtAt = performance.now();
    state.phase = 'caught';
    sfx.catchJingle(species.id === 'king' || species.pricePerKg >= 80);
    refreshSchool(false);
  } else if (outcome === 'snap') {
    fight.fish.state = 'flee';
    fight.fish.fleeT = 1.4;
    fight.fish.dir = 1;
    state.phase = 'idle';
    toast('The line snapped! Ease off in the red.');
    sfx.snap();
  } else {
    fight.fish.state = 'flee';
    fight.fish.fleeT = 1.4;
    fight.fish.dir = 1;
    state.phase = 'idle';
    toast('It shook free in the slack…');
    sfx.escape();
  }
  save();
}

function reelIn(message) {
  endEncounter('swim');
  state.lure.active = false;
  state.phase = 'idle';
  state.bobberDip = 0;
  if (message) toast(message);
}

function travelTo(index) {
  if (index === state.spotIdx) return;
  if (!state.unlocked[index]) {
    const spot = SPOTS[index];
    if (state.coins >= spot.unlockCost) {
      state.coins -= spot.unlockCost;
      state.unlocked[index] = true;
      sfx.unlock();
      toast(`Unlocked ${spot.name}!`, 3);
    } else {
      toast(`${spot.name} is locked — ${spot.unlockCost}c at the Chandlery (you have ${state.coins}c).`, 3.2);
      sfx.error();
      return;
    }
  }
  reelIn(null);
  state.spotIdx = index;
  state.timeMin = Math.min(DAY_END - 1, state.timeMin + 18);
  refreshSchool(true);
  toast(`${SPOTS[index].name} — ${SPOTS[index].blurb}`, 3);
  save();
}

function nextDay() {
  state.day += 1;
  state.dayCaught = 0;
  state.timeMin = DAY_START;
  state.phase = 'idle';
  state.panel = null;
  state.lure.active = false;
  state.encounter = null;
  state.fight = null;
  state.order = makeOrder(rng, state.day, unlockedSpotIds());
  refreshSchool(true);
  const orderSpecies = speciesById(state.order.speciesId);
  toast(`Day ${state.day} dawns. Marina wants ${state.order.need}× ${orderSpecies.name}.`, 4);
  save();
}

function buyRow(row) {
  if (!row || row.disabled) {
    if (row) sfx.error();
    return;
  }
  if (row.kind === 'close') {
    state.panel = null;
    sfx.ui();
    return;
  }
  if (row.kind === 'sell') {
    const total = state.creel.reduce((sum, item) => sum + item.price, 0);
    state.coins += total;
    state.stats.earned += total;
    state.creel = [];
    sfx.coin();
    toast(`Sold the creel for ${total}c.`, 2.4);
  } else if (row.kind === 'bait') {
    const bait = baitById(row.baitId);
    state.coins -= bait.price;
    state.baitCounts[bait.id] = (state.baitCounts[bait.id] || 0) + bait.pack;
    state.baitId = bait.id;
    sfx.coin();
    toast(`${bait.name} stocked (×${state.baitCounts[bait.id]}).`, 2.2);
  } else if (row.kind === 'gear') {
    state.coins -= row.price;
    state.gear.push(row.gearId);
    sfx.unlock();
    toast(`${row.label} is yours.`, 2.6);
  } else if (row.kind === 'spot') {
    state.coins -= row.price;
    state.unlocked[row.spotIdx] = true;
    sfx.unlock();
    toast(`${SPOTS[row.spotIdx].name} unlocked — press ${row.spotIdx + 1} to travel.`, 3.2);
  }
  const rows = shopRows(state);
  state.shopSel = Math.min(state.shopSel, rows.length - 1);
  save();
}

function handlePanelInput() {
  if (input.wasPressed('Escape')) {
    state.panel = null;
    sfx.ui();
    return true;
  }
  if (state.panel === 'shop') {
    const rows = shopRows(state);
    if (input.wasPressed('ArrowDown') || input.wasPressed('KeyS')) {
      state.shopSel = (state.shopSel + 1) % rows.length;
      sfx.ui();
    }
    if (input.wasPressed('ArrowUp') || input.wasPressed('KeyW')) {
      state.shopSel = (state.shopSel - 1 + rows.length) % rows.length;
      sfx.ui();
    }
    if (input.wasPressed('Enter') || input.wasPressed('Space')) {
      buyRow(rows[state.shopSel]);
    }
    for (const click of input.clicks) {
      const index = rows.findIndex((row) => (
        click.x >= row.x && click.x <= row.x + row.w
        && click.y >= row.y && click.y <= row.y + row.h
      ));
      if (index >= 0) {
        state.shopSel = index;
        buyRow(rows[index]);
      }
    }
  }
  return true;
}

function switchBait(step) {
  const index = BAITS.findIndex((b) => b.id === state.baitId);
  const next = BAITS[(index + step + BAITS.length) % BAITS.length];
  state.baitId = next.id;
  sfx.ui();
  toast(`Bait: ${next.name} ×${state.baitCounts[next.id] || 0} — ${next.blurb}`, 2.2);
}

function tryStartCharge() {
  if ((state.baitCounts[state.baitId] || 0) <= 0) {
    toast(`No ${baitById(state.baitId).name} left — buy bait at the Chandlery (B).`, 3);
    sfx.error();
    return;
  }
  if (state.creel.length >= creelCapacity(state.gear)) {
    toast('The creel is full — sell at the Chandlery (B) first.', 3);
    sfx.error();
    return;
  }
  state.phase = 'charging';
  state.charge = 0;
  state.chargeDir = 1;
}

function releaseCast(t) {
  const tip = rodTip(state, t);
  const landingX = state.predictX;
  state.phase = 'casting';
  state.stats.casts += 1;
  state.castAnim = {
    t: 0,
    dur: 0.62 + (landingX - tip.x) / 1500,
    x0: tip.x,
    y0: tip.y,
    x1: landingX,
    y1: WATER_Y,
    x: tip.x,
    y: tip.y,
  };
  sfx.cast();
}

function updateEncounter(dt) {
  const encounter = state.encounter;
  if (!encounter) {
    if (state.phase === 'waiting') {
      state.nextBiteT -= dt;
      if (state.nextBiteT <= 0) startEncounter();
    }
    return;
  }
  const fish = encounter.fish;
  encounter.timer -= dt;
  if (encounter.stage === 'approach') {
    const dist = Math.hypot(fish.x - fish.targetX, fish.y - fish.targetY);
    if (dist < 30 || encounter.timer <= 0) {
      encounter.stage = 'inspect';
      encounter.timer = randRange(rng, 0.8, 1.7);
      fish.state = 'inspect';
    }
  } else if (encounter.stage === 'inspect') {
    fish.targetX = state.lure.x - (fish.x < state.lure.x ? -1 : 1) * -34 * fish.scale;
    fish.targetY = state.lure.y;
    if (encounter.timer <= 0) {
      if (encounter.nibblesLeft > 0) {
        encounter.stage = 'nibble';
        encounter.timer = randRange(rng, 0.65, 1.25);
        state.phase = 'nibble';
        state.bobberDip = 7;
        addRipple(state.ripples, state.lure.x, false);
        sfx.nibble();
      } else {
        beginBite();
      }
    }
  } else if (encounter.stage === 'nibble') {
    if (encounter.timer <= 0) {
      encounter.nibblesLeft -= 1;
      if (encounter.nibblesLeft > 0) {
        encounter.stage = 'inspect';
        encounter.timer = randRange(rng, 0.55, 1.1);
        state.phase = 'waiting';
        state.bobberDip = 0;
      } else {
        beginBite();
      }
    }
  } else if (encounter.stage === 'bite') {
    state.bobberDip = 15 + Math.sin(performance.now() * 0.03) * 3;
    if (encounter.timer <= 0) {
      consumeBait();
      scareFish('Too late — it spat the bait and vanished.');
      if ((state.baitCounts[state.baitId] || 0) <= 0) {
        reelIn(`Out of ${baitById(state.baitId).name}. The Chandlery (B) sells more.`);
      }
    }
  }
}

function updateFight(dt, t) {
  const fight = state.fight;
  const species = speciesById(fight.speciesId);
  const holding = input.actionHeld();
  const tired = fight.stamina <= 0;
  fight.surgeT -= dt;
  if (fight.surgeT <= 0 && !tired) {
    fight.surging = randRange(rng, 0.85, 1.5);
    fight.surgeT = randRange(rng, 2.4, 4.6) / (0.6 + species.strength);
    sfx.surge();
    if (fight.fish.y < WATER_Y + 90) splashParticles(fight.fish.x, 12, 70);
    addRipple(state.ripples, fight.fish.x, true);
  }
  fight.surging = Math.max(0, fight.surging - dt);
  const surging = fight.surging > 0;

  if (holding) {
    const reelRate = (2.7 + (state.gear.includes('reel') ? 1.15 : 0))
      * (1.18 - species.strength * 0.48)
      * (tired ? 1.45 : 1)
      * (surging ? 0.35 : 1);
    fight.dist -= reelRate * dt;
    fight.tension += (15 + species.strength * 26 + (surging ? 34 : 0)) * dt;
    fight.stamina -= dt * (0.5 + species.strength * 0.55);
    sfx.reelTick();
  } else {
    fight.dist += (surging ? 0.9 + species.strength * 2.4 : 0.32) * dt;
    fight.tension -= 38 * dt;
    fight.stamina -= dt * 0.1;
  }
  fight.tension += Math.sin(t * 2.3 + fight.fish.phase) * 3.2 * dt;
  fight.tension = Math.max(0, Math.min(100, fight.tension));
  fight.stamina = Math.max(0, fight.stamina);

  if (fight.tension >= 96) fight.redT += dt;
  else fight.redT = Math.max(0, fight.redT - dt * 2);
  if (fight.tension < 15 && !holding) fight.slack += dt / 1.7;
  else fight.slack = Math.max(0, fight.slack - dt * 1.4);

  // Fish position follows the line.
  const frac = Math.max(0, Math.min(1, fight.dist / fight.maxDist));
  fight.fish.x = 302 + fight.dist * 22;
  const depthY = WATER_Y + 54 + state.lure.depth * 250 * frac;
  const leap = surging && fight.dist < 11 ? Math.sin((1.5 - fight.surging) * Math.PI) * 66 : 0;
  fight.fish.y = Math.max(WATER_Y - 30, depthY + Math.sin(t * 5.2) * 12 - leap);
  fight.fish.dir = surging ? 1 : -1;
  fight.fishTilt = surging ? 0.22 : Math.sin(t * 4) * 0.12;
  if (rng() < dt * 2.2) addRipple(state.ripples, fight.fish.x, false);

  if (fight.redT > 0.55) finishFight('snap');
  else if (fight.slack >= 1) finishFight('escape');
  else if (fight.dist <= 1.2) finishFight('caught');
}

function update(dt, t) {
  if (state.toast) {
    state.toast.t -= dt;
    if (state.toast.t <= 0) state.toast = null;
  }
  if (state.frozen) return;

  // Particles + ripples always animate.
  for (let i = state.particles.length - 1; i >= 0; i -= 1) {
    const p = state.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 420 * dt;
    p.life -= dt * 1.1;
    if (p.life <= 0 || p.y > WATER_Y + 6) state.particles.splice(i, 1);
  }
  updateRipples(state.ripples, dt);
  if (state.mode === 'title') {
    updateSchool(state.school, dt, t);
    return;
  }
  if (state.paused) return;

  // The day clock (panels and the catch card hold time).
  if (!state.panel && state.phase !== 'caught' && state.phase !== 'dayend') {
    const rate = state.phase === 'waiting' || state.phase === 'fight' ? 1.7 : 1.05;
    state.timeMin += rate * dt;
    const period = currentPeriod();
    if (period !== state.lastPeriod) {
      state.lastPeriod = period;
      toast(`${PERIOD_NAMES[period]} over the cove.`, 2.4);
      if (!state.encounter && !state.fight) refreshSchool(true);
      else refreshSchool(false);
    }
    if (state.timeMin >= DAY_END && state.phase !== 'fight' && state.phase !== 'bite') {
      state.timeMin = DAY_END;
      reelIn(null);
      state.phase = 'dayend';
      sfx.dayEnd();
      save();
      return;
    }
  }

  updateSchool(state.school, dt, t);
  state.jiggleBoostT = Math.max(0, state.jiggleBoostT - dt);
  if (state.phase !== 'bite' && state.phase !== 'nibble') {
    state.bobberDip *= Math.pow(0.02, dt);
  }

  // Aim prediction: full charge lands on the mouse marker.
  const aimX = Math.max(326, Math.min(1244, input.mouse.x));
  const chargeFrac = state.phase === 'charging' ? 0.18 + state.charge * 0.82 : 1;
  state.predictX = 326 + (aimX - 326) * chargeFrac;

  if (state.phase === 'charging') {
    const speed = state.gear.includes('rod') ? 0.72 : 0.88;
    state.charge += state.chargeDir * speed * dt;
    if (state.charge >= 1) { state.charge = 1; state.chargeDir = -1; }
    if (state.charge <= 0) { state.charge = 0; state.chargeDir = 1; }
  } else if (state.phase === 'casting' && state.castAnim) {
    const anim = state.castAnim;
    anim.t += dt / anim.dur;
    const f = Math.min(1, anim.t);
    anim.x = anim.x0 + (anim.x1 - anim.x0) * f;
    anim.y = anim.y0 + (anim.y1 - anim.y0) * f - Math.sin(f * Math.PI) * 118;
    if (f >= 1) {
      state.lure.active = true;
      state.lure.x = anim.x1;
      state.lure.zoneId = zoneAtX(anim.x1).id;
      state.lure.depth = 0.42;
      state.lure.y = lureYForDepth(state.lure.depth);
      state.castAnim = null;
      state.phase = 'waiting';
      addRipple(state.ripples, state.lure.x, true);
      splashParticles(state.lure.x, 16, 54);
      sfx.splash(false);
      const zone = zoneAtX(state.lure.x);
      toast(`${zone.name} — ${zone.blurb}. W/S depth, A/D jiggle.`, 2.6);
      scheduleNextBite();
    }
  } else if (state.phase === 'waiting' || state.phase === 'nibble' || state.phase === 'bite') {
    if (input.isDown('KeyW')) state.lure.depth = Math.max(0.06, state.lure.depth - 0.55 * dt);
    if (input.isDown('KeyS')) state.lure.depth = Math.min(1, state.lure.depth + 0.55 * dt);
    let jiggleTarget = 0;
    if (input.isDown('KeyA')) jiggleTarget = -1;
    if (input.isDown('KeyD')) jiggleTarget = 1;
    if (jiggleTarget !== 0) state.jiggleBoostT = 2.5;
    state.lure.jiggle += (jiggleTarget - state.lure.jiggle) * Math.min(1, dt * 9);
    state.lure.y = lureYForDepth(state.lure.depth)
      + Math.sin(t * 1.9) * 5 + Math.abs(state.lure.jiggle) * -14;
    if (state.encounter && state.encounter.stage !== 'bite') {
      state.encounter.fish.targetY = state.lure.y;
    }
    updateEncounter(dt);
  } else if (state.phase === 'fight') {
    updateFight(dt, t);
  }
}

function handleInput(t) {
  if (input.anyGesture) sfx.ensure();
  if (input.wasPressed('KeyM')) {
    state.muted = !state.muted;
    sfx.setMuted(state.muted);
    toast(state.muted ? 'Muted.' : 'Sound on.', 1.6);
    save();
  }
  if (state.mode === 'title') {
    if (input.actionPressed()) {
      state.mode = 'play';
      sfx.ui();
      const orderSpecies = speciesById(state.order.speciesId);
      toast(`Day ${state.day} at ${SPOTS[state.spotIdx].name}. Marina wants ${state.order.need}× ${orderSpecies.name}.`, 3.6);
    }
    return;
  }
  if (state.phase === 'dayend') {
    if (input.actionPressed()) nextDay();
    return;
  }
  if (input.wasPressed('KeyP')) {
    state.paused = !state.paused;
    sfx.ui();
    return;
  }
  if (state.paused) return;

  if (state.panel) {
    if (input.wasPressed('KeyB') && state.panel === 'shop') { state.panel = null; return; }
    if (input.wasPressed('KeyL') && state.panel === 'log') { state.panel = null; return; }
    if (input.wasPressed('KeyH') && state.panel === 'help') { state.panel = null; return; }
    handlePanelInput();
    return;
  }

  if (state.phase === 'caught') {
    if (input.actionPressed() && performance.now() - state.caughtAt > 450) {
      state.caught = null;
      state.phase = state.timeMin >= DAY_END - 1 ? 'dayend' : 'idle';
      sfx.ui();
    }
    return;
  }

  const canOpenPanels = state.phase === 'idle' || state.phase === 'waiting' || state.phase === 'nibble';
  if (canOpenPanels && input.wasPressed('KeyB')) {
    state.panel = 'shop';
    state.shopSel = 0;
    sfx.ui();
    return;
  }
  if (canOpenPanels && input.wasPressed('KeyL')) { state.panel = 'log'; sfx.ui(); return; }
  if (canOpenPanels && input.wasPressed('KeyH')) { state.panel = 'help'; sfx.ui(); return; }

  if (state.phase === 'idle' || state.phase === 'waiting') {
    const spotKeys = ['Digit1', 'Digit2', 'Digit3', 'Digit4'];
    for (let i = 0; i < spotKeys.length; i += 1) {
      if (input.wasPressed(spotKeys[i])) travelTo(i);
    }
    if (input.wasPressed('KeyQ')) switchBait(-1);
    if (input.wasPressed('KeyE')) switchBait(1);
  }

  if (state.phase === 'idle') {
    if (input.actionPressed()) tryStartCharge();
  } else if (state.phase === 'charging') {
    if (input.actionReleased()) releaseCast(t);
  } else if (state.phase === 'waiting' || state.phase === 'nibble') {
    if (input.wasPressed('KeyR')) {
      reelIn('Reeled in.');
      sfx.ui();
    } else if (input.actionPressed()) {
      if (state.encounter && (state.encounter.stage === 'inspect' || state.encounter.stage === 'nibble')) {
        scareFish('Too soon — that was only a nibble. It is gone.');
      } else if (state.encounter && state.encounter.stage === 'approach') {
        toast('Something is coming closer… wait for the bite.', 1.8);
        state.lure.jiggle = 1;
        state.jiggleBoostT = 2;
      } else {
        state.lure.jiggle = state.lure.jiggle > 0 ? -1 : 1;
        state.jiggleBoostT = 2.5;
        addRipple(state.ripples, state.lure.x, false);
      }
    }
  } else if (state.phase === 'bite') {
    if (input.actionPressed()) startFight();
  }
}

// Boot.
load();
if (!state.order || state.order.day !== state.day) {
  state.order = makeOrder(rng, state.day, unlockedSpotIds());
}
refreshSchool(true);
state.lastPeriod = currentPeriod();
if (shotParam && stageShot(state, shotParam, rng)) {
  state.frozen = true;
}

let lastNow = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastNow) / 1000);
  lastNow = now;
  const t = now / 1000;
  if (!state.frozen) {
    handleInput(t);
    update(dt, t);
  }
  draw(ctx, state, t);
  input.clearFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Keep the stage crisp and letterboxed at any window size.
function fitCanvas() {
  const scale = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();
