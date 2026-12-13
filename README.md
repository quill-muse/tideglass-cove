# tideglass-cove
[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/quill-muse/tideglass-cove/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/quill-muse/tideglass-cove/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

**Tideglass Cove** — a fishing day in a small lantern-lit cove, played
side-on so you see the whole story: sky, pier, line, and the fish's world
under the surface. Cast into the shallows, mid-water or the drop-off —
each zone, spot and hour holds different fish, and the right bait triples
a species' interest. A nibble is a lie and a bite is a promise: set the
hook in the window, then fight on line tension — hold to reel, ease off
in the red, never give slack, and mind the surge. Sell the creel at the
Chandlery, fill the marina's daily order, buy bait and gear that change
the cast, unlock the Reed Marsh, Rocky Point and the Deep Buoy, and fill
the log with all twelve species — up to the Tideglass King, who only
rises at dawn. Days run 5:30 to 22:00; dawn, day, dusk and night each
feed a different cove.

## Play

Serve the `game/` folder with any static file server and open it in a
browser — no build step, no network, no external assets, every sound
synthesised with WebAudio:

```sh
python3 -m http.server --directory game 8080
```

Then visit `http://localhost:8080`.

Controls: mouse aims, hold Space / mouse to charge a cast and release to
throw; W/S sets lure depth, A/D jiggles, Q/E switches bait, R reels in.
On the bite, Space / click sets the hook; hold to reel, release to give
line. B opens the shop, L the log, H help, 1–4 travel between spots,
P pauses, M mutes. Progress saves in the browser.

## Layout

- `game/index.html` — page shell; loads `game/src/main.js` as a module.
- `game/src/species.js` — the catalogue: 12 species, 4 spots, baits, gear.
- `game/src/world.js` — seeded RNG, the swimming school, ripples, orders.
- `game/src/render.js` — all canvas drawing: sky, water, fish, HUD, panels.
- `game/src/input.js` — keyboard + mouse, normalised to game coordinates.
- `game/src/audio.js` — WebAudio water, splashes, bites and jingles.
- `game/src/shots.js` — staged scenes for the entry screenshots.
- `game/src/main.js` — game state and rules: cast, bite, fight, shop, day.
- `screenshots/` — the fight, the bite, and the Chandlery.
- `main.ts` — make.fun hand-in program (see below).
- `vendor/makefun-game.ts` — vendored make.fun library, copied unchanged.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This copies `game/` and `screenshots/` into `out/` and writes
`out/dossier.json`. (`MAKEFUN_OUTPUT_DIR` stands in for `/output` outside
the grader's container.)
