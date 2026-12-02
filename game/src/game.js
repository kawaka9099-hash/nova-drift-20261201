// NOVA DRIFT — the game itself: modes (title / playing / paused / over),
// the update loop, collisions, scoring with combos and danger bonuses,
// lives, waves and the staged screenshot states (?shot=start|play|end).

import { ARENA, PICKUPS, SCORING, SHIP, WAVES } from './config.js';
import { makeRng, range } from './random.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import {
  burst,
  distTo,
  makeBullet,
  makeEnemy,
  makeFloatText,
  makePickup,
  makePlayer,
  maybeDropPickup,
  splitMinis,
  updateBullet,
  updateEnemy,
  updateFloatText,
  updateParticle,
  updatePickup,
  updatePlayer,
} from './entities.js';
import {
  createWaveDirector,
  startWave,
  updateWaveDirector,
  waveClearBonus,
  waveIsCleared,
} from './waves.js';
import {
  drawBackground,
  drawBullet,
  drawEnemy,
  drawFloatText,
  drawGameOver,
  drawHUD,
  drawParticle,
  drawPaused,
  drawPickup,
  drawPlayer,
  drawTitle,
  makeStarfield,
} from './render.js';

const HI_KEY = 'nova-drift-best';

export function loadBest() {
  try {
    return Number(window.localStorage.getItem(HI_KEY)) || 0;
  } catch {
    return 0;
  }
}

export function saveBest(score) {
  try {
    window.localStorage.setItem(HI_KEY, String(score));
  } catch {
    // Storage may be unavailable (private mode, hosted sandbox): the
    // session's best score still shows, it just does not persist.
  }
}

export function createGame(canvas) {
  const ctx = canvas.getContext('2d');
  const audio = createAudio();
  const input = createInput(canvas);

  const state = {
    mode: 'title',
    time: 0,
    rng: makeRng(20261201),
    stars: [],
    player: makePlayer(ARENA.width / 2, ARENA.height / 2 + 80),
    bullets: [],
    enemies: [],
    pickups: [],
    particles: [],
    texts: [],
    director: createWaveDirector(),
    score: 0,
    hiScore: loadBest(),
    wave: 0,
    lives: SHIP.startLives,
    combo: 0,
    comboTimer: 0,
    comboMult: 1,
    bestCombo: 1,
    kills: 0,
    shake: 0,
    waveBanner: 0,
    waveBannerText: '',
    breather: 0,
    finalScore: 0,
    finalWave: 0,
    finalKills: 0,
    newBest: false,
    deathCause: '',
    shotMode: null,
    frozen: false,
  };
  state.stars = makeStarfield(state.rng);

  // --- scoring ---------------------------------------------------------------

  function registerKill(enemy, x, y) {
    state.kills++;
    state.combo++;
    state.comboTimer = SCORING.comboWindow;
    state.comboMult = Math.min(SCORING.comboCap, 1 + (state.combo - 1) * SCORING.comboStep);
    if (state.comboMult > state.bestCombo) state.bestCombo = state.comboMult;
    const close = distTo(state.player, enemy) < SCORING.closeRange;
    let value = Math.round(enemy.score * state.comboMult);
    if (close) value = Math.round(value * (1 + SCORING.dangerBonus / 100));
    state.score += value;
    state.texts.push(makeFloatText(
      x, y - 10,
      close ? `DANGER +${value}` : `+${value}`,
      close ? '#ff5d5d' : '#ffe45e',
      close ? 19 : 16,
    ));
    audio.explosion(enemy.kind === 'splitter' || enemy.kind === 'orbiter');
    burst(state.particles, x, y, enemy.color, enemy.kind === 'mini' ? 8 : 18, 260);
    const drop = maybeDropPickup(state.rng, x, y);
    if (drop) state.pickups.push(drop);
    if (enemy.kind === 'splitter') {
      for (const mini of splitMinis(state.rng, x, y, state.wave)) state.enemies.push(mini);
    }
  }

  function applyPickup(p) {
    if (p.pickupKind === 'shard') {
      state.score += SCORING.shardValue;
      state.texts.push(makeFloatText(p.x, p.y, `+${SCORING.shardValue}`, '#ffe45e', 14));
      audio.pickup('shard');
    } else if (p.pickupKind === 'overdrive') {
      state.player.overdrive = PICKUPS.overdriveSeconds;
      state.texts.push(makeFloatText(p.x, p.y, 'OVERDRIVE!', '#ff5d5d', 18));
      audio.pickup('overdrive');
    } else if (p.pickupKind === 'shield') {
      state.player.shield = true;
      state.texts.push(makeFloatText(p.x, p.y, 'SHIELD UP', '#3dffb8', 18));
      audio.pickup('shield');
    } else if (p.pickupKind === 'magnet') {
      state.player.magnet = PICKUPS.magnetSeconds;
      state.texts.push(makeFloatText(p.x, p.y, 'MAGNET', '#ff8ef5', 18));
      audio.pickup('magnet');
    }
  }

  // --- lives and death ---------------------------------------------------------

  function loseShip(cause) {
    const p = state.player;
    if (p.invulnerable > 0) return;
    state.deathCause = cause;
    if (p.shield) {
      p.shield = false;
      p.invulnerable = 1.2;
      burst(state.particles, p.x, p.y, '#3dffb8', 24, 300);
      state.texts.push(makeFloatText(p.x, p.y - 24, 'SHIELD DOWN', '#3dffb8', 18));
      audio.hit();
      state.shake = 10;
      return;
    }
    state.lives--;
    state.combo = 0;
    state.comboMult = 1;
    state.comboTimer = 0;
    audio.hit();
    audio.comboLost();
    state.shake = 16;
    burst(state.particles, p.x, p.y, '#3dffb8', 40, 380, 0.9, 4);
    burst(state.particles, p.x, p.y, '#ff5d5d', 20, 260, 0.7, 3);
    state.texts.push(makeFloatText(p.x, p.y - 28, 'SHIP LOST', '#ff4d6d', 20));
    if (state.lives <= 0) {
      endGame();
    } else {
      p.invulnerable = SHIP.invulnerableSeconds;
      p.vx = 0;
      p.vy = 0;
    }
  }

  function endGame() {
    state.mode = 'over';
    state.waveBanner = 0; // the wave banner must not bleed onto the game-over screen
    state.finalScore = state.score;
    state.finalWave = state.wave;
    state.finalKills = state.kills;
    state.newBest = state.score > state.hiScore;
    if (state.newBest) {
      state.hiScore = state.score;
      saveBest(state.score);
    }
    audio.gameOver();
  }

  // --- flow --------------------------------------------------------------------

  function startGame() {
    state.mode = 'playing';
    state.score = 0;
    state.wave = 1;
    state.lives = SHIP.startLives;
    state.combo = 0;
    state.comboTimer = 0;
    state.comboMult = 1;
    state.bestCombo = 1;
    state.kills = 0;
    state.bullets = [];
    state.enemies = [];
    state.pickups = [];
    state.particles = [];
    state.texts = [];
    state.shake = 0;
    state.player = makePlayer(ARENA.width / 2, ARENA.height / 2 + 80);
    state.player.invulnerable = 1;
    state.director = createWaveDirector();
    startWave(state.director, 1, state.rng);
    state.waveBanner = 2.2;
    state.waveBannerText = 'DRIFTERS INCOMING — HOLD THE RING';
    state.breather = 0;
    state.deathCause = '';
    audio.unlock();
  }

  function nextWave() {
    state.wave++;
    startWave(state.director, state.wave, state.rng);
    state.waveBanner = 2.2;
    state.waveBannerText = state.wave >= 5
      ? 'ALL FOUR KINDS IN PLAY — STAY SHARP'
      : state.wave >= 3
        ? 'SPLITTERS INBOUND — THEY BREAK APART'
        : state.wave >= 2
          ? 'DARTERS INBOUND — WATCH THE WIND-UP'
          : 'DRIFTERS INCOMING — HOLD THE RING';
    audio.waveClear();
  }

  // --- update --------------------------------------------------------------------

  function update(dt) {
    state.time += dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 30);
    if (state.waveBanner > 0) state.waveBanner -= dt;

    if (state.mode === 'title') {
      // A few drifters wander the menu so the title never sits on a dead frame.
      if (state.enemies.length < 5 && Math.random() < dt * 0.5) {
        const pos = { x: range(state.rng, 60, ARENA.width - 60), y: range(state.rng, 120, ARENA.height - 80) };
        state.enemies.push(makeEnemy('drifter', pos.x, pos.y, state.rng, 1));
      }
      for (const e of state.enemies) updateEnemy(e, state.player, dt);
      updateParticles(dt);
      if (input.wasPressed('Enter', 'click', ' ')) {
        audio.unlock();
        startGame();
      }
      input.consumePresses();
      return;
    }

    if (state.mode === 'over') {
      updateParticles(dt);
      updateTexts(dt);
      if (input.wasPressed('r', 'R', 'Enter', 'click')) {
        audio.unlock();
        startGame();
      }
      input.consumePresses();
      return;
    }

    if (state.mode === 'paused') {
      if (input.wasPressed('p', 'P', 'Escape')) state.mode = 'playing';
      input.consumePresses();
      return;
    }

    // Playing.
    if (input.wasPressed('p', 'P', 'Escape')) {
      state.mode = 'paused';
      input.consumePresses();
      return;
    }
    if (input.wasPressed('m', 'M')) audio.toggleMute();

    const p = state.player;
    updatePlayer(p, input, dt);

    // Firing: hold click or Space; overdrive triples the rate.
    p.fireTimer -= dt;
    if (input.firing() && p.fireTimer <= 0) {
      p.fireTimer = p.overdrive > 0 ? SHIP.overdriveInterval : SHIP.fireInterval;
      const spread = p.overdrive > 0 ? 0.09 : 0;
      const a = p.angle;
      state.bullets.push(makeBullet(p.x + Math.cos(a) * 18, p.y + Math.sin(a) * 18, a));
      if (p.overdrive > 0) {
        state.bullets.push(makeBullet(p.x + Math.cos(a) * 18, p.y + Math.sin(a) * 18, a - spread));
        state.bullets.push(makeBullet(p.x + Math.cos(a) * 18, p.y + Math.sin(a) * 18, a + spread));
      }
      audio.shoot();
    }

    // Wave director deals enemies from the deck.
    const spawned = updateWaveDirector(state.director, state.rng, state.wave, dt);
    if (spawned) state.enemies.push(spawned);

    // Bullets.
    state.bullets = state.bullets.filter((b) => updateBullet(b, dt));

    // Enemies.
    for (const e of state.enemies) updateEnemy(e, p, dt);

    // Bullets vs enemies.
    for (let bi = state.bullets.length - 1; bi >= 0; bi--) {
      const b = state.bullets[bi];
      let hit = false;
      for (let ei = state.enemies.length - 1; ei >= 0; ei--) {
        const e = state.enemies[ei];
        if (e.spawnScale < 0.6) continue; // spawning enemies cannot be hit yet
        if (distTo(b, e) < b.radius + e.radius * e.spawnScale) {
          e.hp--;
          e.hitFlash = 0.12;
          burst(state.particles, b.x, b.y, e.color, 4, 140, 0.3, 2);
          state.bullets.splice(bi, 1);
          hit = true;
          if (e.hp <= 0) {
            state.enemies.splice(ei, 1);
            registerKill(e, e.x, e.y);
          }
          break;
        }
      }
      if (hit) continue;
    }

    // Enemies vs player.
    if (p.invulnerable <= 0) {
      for (let ei = state.enemies.length - 1; ei >= 0; ei--) {
        const e = state.enemies[ei];
        if (e.spawnScale < 0.6) continue;
        if (distTo(p, e) < p.radius + e.radius * e.spawnScale - 2) {
          const cause = e.kind === 'darter' && e.state === 'charge'
            ? 'RAMMED BY A CHARGING DARTER'
            : e.kind === 'orbiter'
              ? 'CUT OFF BY AN ORBITER'
              : e.kind === 'splitter'
                ? 'CAUGHT BY A SPLITTER'
                : e.kind === 'mini'
                  ? 'SWARMED BY A MINI'
                  : 'RAMMED BY A DRIFTER';
          // The enemy dies with the player: the cause is always visible.
          state.enemies.splice(ei, 1);
          burst(state.particles, e.x, e.y, e.color, 16, 240);
          loseShip(cause);
          break;
        }
      }
    }

    // Pickups.
    state.pickups = state.pickups.filter((pk) => updatePickup(pk, p, dt));
    for (let i = state.pickups.length - 1; i >= 0; i--) {
      const pk = state.pickups[i];
      if (distTo(p, pk) < p.radius + pk.radius + 4) {
        state.pickups.splice(i, 1);
        applyPickup(pk);
      }
    }

    // Combo decay.
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) {
        state.combo = 0;
        state.comboMult = 1;
      }
    }

    updateParticles(dt);
    updateTexts(dt);

    // Wave clear: deck empty, arena empty, breather, next wave.
    if (state.mode === 'playing' && waveIsCleared(state.director, state.enemies.length)) {
      if (state.breather <= 0) {
        const bonus = waveClearBonus(state.wave);
        state.score += bonus;
        state.texts.push(makeFloatText(ARENA.width / 2, ARENA.height / 2 + 60, `WAVE ${state.wave} CLEAR +${bonus}`, '#3dffb8', 20));
        state.breather = WAVES.breatherSeconds;
      }
      state.breather -= dt;
      if (state.breather <= 0) nextWave();
    }

    input.consumePresses();
  }

  function updateParticles(dt) {
    state.particles = state.particles.filter((pt) => updateParticle(pt, dt));
  }

  function updateTexts(dt) {
    state.texts = state.texts.filter((t) => updateFloatText(t, dt));
  }

  // --- render ----------------------------------------------------------------------

  function render() {
    ctx.save();
    if (state.shake > 0) {
      ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
    }
    drawBackground(ctx, state.stars, state.time);
    for (const pk of state.pickups) drawPickup(ctx, pk, state.time);
    for (const e of state.enemies) drawEnemy(ctx, e);
    for (const b of state.bullets) drawBullet(ctx, b);
    for (const pt of state.particles) drawParticle(ctx, pt);
    if (state.mode === 'playing' || state.mode === 'paused') drawPlayer(ctx, state.player, state.time);
    for (const t of state.texts) drawFloatText(ctx, t);
    ctx.restore();
    if (state.mode === 'title') {
      drawTitle(ctx, state, state.time);
    } else {
      drawHUD(ctx, state);
      if (state.mode === 'over') drawGameOver(ctx, state, state.time);
      if (state.mode === 'paused') drawPaused(ctx);
    }
  }

  // --- staged screenshots -------------------------------------------------------------

  // ?shot=start|play|end&seed=N stages a real game state with a seeded RNG,
  // advances it a fixed number of frames, then freezes on one rendered frame
  // so a screenshot captures the game at its best.
  function stageShot(shot, seed) {
    const rng = makeRng(seed);
    state.rng = rng;
    state.stars = makeStarfield(rng);
    if (shot === 'start') {
      state.mode = 'title';
      for (let i = 0; i < 5; i++) {
        const e = makeEnemy('drifter', 120 + i * 170, 480 + (i % 2) * 60, rng, 1);
        e.angle = i;
        state.enemies.push(e);
      }
    } else if (shot === 'play') {
      startGame();
      // Two layouts, picked by the seed's parity, so two play screenshots
      // never show the same arena: a wave-3 hold on even seeds, a wave-5
      // last-ship stand on odd ones.
      const layoutB = seed % 2 === 1;
      if (!layoutB) {
        state.score = 2840;
        state.wave = 3;
        state.combo = 6;
        state.comboMult = 2.25;
        state.comboTimer = 2.4;
        state.lives = 2;
        state.player.x = 300;
        state.player.y = 380;
        state.player.angle = 0.15;
        state.player.overdrive = 5;
        state.player.shield = true;
        // A busy mid-wave arena: drifters, a darter winding up, a splitter,
        // an orbiter circling, minis swarming, bullets in flight, a pickup.
        const places = [
          ['drifter', 640, 220], ['drifter', 760, 420], ['drifter', 560, 520],
          ['darter', 700, 300], ['splitter', 820, 180], ['orbiter', 620, 480],
          ['mini', 520, 300], ['mini', 500, 340], ['mini', 540, 260],
        ];
        for (const [kind, x, y] of places) {
          const e = makeEnemy(kind, x, y, rng, 3);
          if (kind === 'darter') { e.state = 'aim'; e.stateTimer = 0.4; }
          state.enemies.push(e);
        }
        state.bullets.push(makeBullet(330, 380, 0.15));
        state.bullets.push(makeBullet(420, 392, 0.1));
        state.bullets.push(makeBullet(500, 400, 0.05));
        state.pickups.push(makePickup('shard', 430, 300));
        state.pickups.push(makePickup('overdrive', 380, 470));
        burst(state.particles, 640, 220, '#ff5da2', 10, 200);
      } else {
        state.score = 7310;
        state.wave = 5;
        state.combo = 10;
        state.comboMult = 3.25;
        state.comboTimer = 2.6;
        state.lives = 1;
        state.player.x = 660;
        state.player.y = 300;
        state.player.angle = Math.PI - 0.2;
        state.player.magnet = 6;
        state.player.invulnerable = 0;
        const places = [
          ['orbiter', 380, 180], ['orbiter', 300, 460], ['darter', 420, 300],
          ['splitter', 220, 220], ['splitter', 480, 520], ['drifter', 180, 380],
          ['drifter', 340, 560], ['mini', 420, 220], ['mini', 380, 260], ['mini', 440, 340],
        ];
        for (const [kind, x, y] of places) {
          const e = makeEnemy(kind, x, y, rng, 5);
          if (kind === 'darter') { e.state = 'charge'; e.stateTimer = 0.4; e.vx = -300; e.vy = -40; }
          state.enemies.push(e);
        }
        state.bullets.push(makeBullet(630, 296, Math.PI - 0.2));
        state.bullets.push(makeBullet(560, 288, Math.PI - 0.15));
        state.bullets.push(makeBullet(490, 280, Math.PI - 0.1));
        state.pickups.push(makePickup('shard', 560, 200));
        state.pickups.push(makePickup('shard', 600, 230));
        state.pickups.push(makePickup('shield', 720, 420));
        burst(state.particles, 420, 300, '#ff9f1c', 12, 220);
      }
      state.waveBanner = 0;
      // Advance 40 frames so bullets fly, enemies drift and particles bloom.
      for (let i = 0; i < 40; i++) update(1 / 60);
      // Fresh floating text, added after the advance so it reads at full strength.
      const anchor = state.enemies[0];
      if (anchor) {
        state.texts.push(makeFloatText(anchor.x, anchor.y - 30, layoutB ? 'DANGER +625' : 'DANGER +450', '#ff5d5d', 19));
      }
      state.frozen = true;
    } else if (shot === 'end') {
      startGame();
      state.score = 4720;
      state.wave = 4;
      state.kills = 63;
      state.bestCombo = 3.5;
      state.lives = 0;
      state.deathCause = 'RAMMED BY A CHARGING DARTER';
      endGame();
      burst(state.particles, ARENA.width / 2, ARENA.height / 2 + 80, '#3dffb8', 30, 300, 0.9, 4);
      for (let i = 0; i < 30; i++) update(1 / 60);
      state.frozen = true;
    }
    render();
  }

  // --- main loop -----------------------------------------------------------------------

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!state.frozen) {
      update(dt);
      render();
    }
    requestAnimationFrame(frame);
  }

  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seed = Number(params.get('seed') || '1');
  if (shot) {
    state.shotMode = shot;
    stageShot(shot, seed);
    // Keep rendering the frozen frame so the page stays a live game page.
    requestAnimationFrame(function frozenFrame() {
      render();
      requestAnimationFrame(frozenFrame);
    });
  } else {
    requestAnimationFrame(frame);
  }

  // A tiny test hook, only when the page is loaded for testing or staging:
  // play-tests read score, lives and mode through it and drive the game.
  if (params.has('debug') || params.has('shot')) {
    window.__nova = {
      state,
      start: startGame,
      loseShip,
      endGame,
    };
  }

  return { state, startGame, update, render, stageShot };
}
