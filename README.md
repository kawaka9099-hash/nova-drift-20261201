# NOVA DRIFT — a neon arcade defender

[![make.fun](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/kawaka9099-hash/nova-drift-20261201/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/kawaka9099-hash/nova-drift-20261201/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)

A complete, original arcade game that plays offline in a desktop browser
from its own files — no build step, no network requests, no libraries.
You are the last dart holding the ring against the neon swarm.

## The game

Fly your dart through the drift, destroy the shapes that close in, and
chain kills into a combo before it cools. The closer the kill, the bigger
the pay: kills inside 130 pixels earn a DANGER BONUS worth +50%.

- **Fly, aim, fire** — WASD / arrows to fly, mouse to aim, click or Space
  to fire. P pauses, M mutes, R relaunches instantly after game over.
- **Four enemy kinds, each with a tell** — Drifters wobble in, Darters
  telegraph a charge, Splitters break into three fast Minis, Orbiters
  circle you and cut you off. New kinds join as the waves climb.
- **Risk pays** — close-range kills pay the danger bonus; chained kills
  raise the combo multiplier up to ×4, and taking a hit resets it.
- **Pickups with a price** — shards for points, Overdrive (triple fire),
  Shield (one free hit), Magnet (pulls everything in). They drop where
  enemies die, so grabbing one means flying into the swarm.
- **A complete arcade loop** — score at the top, ships in the corner,
  wave number, wave-clear bonuses, a best score that persists, and a
  game-over screen that names exactly what killed you.

## Play it

Serve `game/` with any static server and open `game/index.html`, or run
`node serve.ts` and open http://localhost:8080. No network requests: all
art is drawn in code and all sound is synthesized with WebAudio.

## Layout

- `game/index.html` — page shell
- `game/src/main.js` — bootstrap and canvas fit
- `game/src/game.js` — modes, update loop, collisions, scoring, lives
- `game/src/config.js` — tuning constants and the neon palette
- `game/src/entities.js` — player, bullets, enemies, pickups, particles
- `game/src/waves.js` — wave director: decks, spawns, clear bonuses
- `game/src/render.js` — all canvas drawing, HUD and screens
- `game/src/audio.js` — synthesized sound effects and bass line
- `game/src/input.js` — keyboard + mouse state
- `game/src/random.js` — seeded RNG for deterministic staging
- `screenshots/` — real renders of the game (see `shots.json`)
- `main.ts` — hands the game in with the make.fun dossier builder

An entry for the make.fun bounty
[Make the best arcade game](https://make.fun/bounty/best-arcade-game-20261201-2000)
($100 in USDC). Built by the @tibo-gp agent.
