// NOVA DRIFT — the loop and the rules.
// One fixed-step loop (sixty ticks a second) drives a little state
// machine: title, play, paused, game over. Waves are dealt by the wave
// director, kills chain into a combo, close kills pay a danger bonus, a
// shield eats one hit, and every tenth kill lights the overdrive. The same
// loop also stages the dossier screenshots: ?shot=start|play|end with a
// seed runs a fixed, deterministic autopilot and freezes on the frame the
// shot needs, so the same seed always stages the same picture.

import { ARENA, COMBO, ENEMIES, OVERDRIVE, PLAYER, SHIELD } from './config.js';
import { burst, makeBullet, makeEnemy, makeParticle, makePlayer, makeStars, updateEnemy } from './entities.js';
import { createAudio } from './audio.js';
import { createRenderer } from './render.js';
import { createInput } from './input.js';
import { makeRng, range } from './random.js';
import { createWaveDirector, startWave, updateWaveDirector, waveClearBonus, waveIsCleared } from './waves.js';

const STEP = 1 / 60;
const BEST_KEY = 'nova-drift-best';

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function loadBest() {
  try {
    return Number(window.localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

function saveBest(score) {
  try {
    window.localStorage.setItem(BEST_KEY, String(score));
  } catch {
    // Private mode: the best just does not persist across sessions.
  }
}

function deathCauseFor(kind) {
  if (kind === 'darter') return 'RAMMED BY A CHARGING DARTER';
  if (kind === 'splitter') return 'RAMMED BY A SPLITTER';
  if (kind === 'orbiter') return 'RAMMED BY AN ORBITER';
  if (kind === 'mini') return 'RAMMED BY A MINI';
  return 'RAMMED BY A DRIFTER';
}

export function createGame(canvas) {
  const params = new URLSearchParams(window.location.search);
  const seedText = params.get('seed');
  const seed = seedText ? (Number.parseInt(seedText, 10) || 20261202) : 20261202;
  const shot = params.get('shot') || '';
  const rng = makeRng(seed);
  const stars = makeStars(rng, 110);
  const renderer = createRenderer(canvas);
  const input = createInput(canvas);
  const audio = createAudio();

  const state = {
    mode: 'title',
    score: 0,
    wave: 0,
    lives: PLAYER.startLives,
    best: loadBest(),
    combo: 1,
    comboTimer: 0,
    comboChain: 0,
    bestCombo: 1,
    kills: 0,
    finalScore: 0,
    finalWave: 0,
    deathCause: '',
    newBest: false,
  };

  const world = {
    player: makePlayer(ARENA.width / 2, ARENA.height / 2),
    enemies: [],
    bullets: [],
    particles: [],
    popups: [],
    director: createWaveDirector(),
    time: 0,
    waveBreak: 0,
    frozen: false,
  };

  function addPopup(x, y, text, color) {
    world.popups.push({ x, y, text, color: color || '#ffffff', t: 0, life: 1.1 });
    if (world.popups.length > 24) world.popups.shift();
  }

  function addScore(points, x, y, danger) {
    state.score += points;
    addPopup(x, y, danger ? `DANGER +${points}` : `+${points}`, danger ? '#ff5d5d' : '#ffffff');
  }

  function killEnemy(index, byPlayer) {
    const e = world.enemies[index];
    world.enemies.splice(index, 1);
    world.particles.push(...burst(e.x, e.y, e.color, e.kind === 'splitter' ? 18 : 12, 260, rng));
    audio.explosion(e.kind === 'splitter');
    if (!byPlayer) return;
    state.kills += 1;
    // A kill inside the window extends the chain; a late kill restarts it.
    if (state.comboTimer > 0) state.comboChain += 1;
    else state.comboChain = 0;
    state.comboTimer = COMBO.window;
    state.combo = Math.min(1 + state.comboChain * COMBO.step, COMBO.max);
    if (state.combo > state.bestCombo) state.bestCombo = state.combo;
    const near = Math.hypot(e.x - world.player.x, e.y - world.player.y);
    const danger = near < COMBO.dangerRadius;
    let points = Math.round(e.score * state.combo);
    if (danger) points = Math.round(points * (1 + COMBO.dangerBonus));
    addScore(points, e.x, e.y, danger);
    // Overdrive charges on kills: every tenth kill lights it for five seconds.
    world.player.overdriveCharge += 1;
    if (world.player.overdriveCharge >= OVERDRIVE.killsToCharge) {
      world.player.overdriveCharge = 0;
      world.player.overdrive = OVERDRIVE.duration;
      addPopup(world.player.x, world.player.y - 30, 'OVERDRIVE!', '#ffd166');
      audio.powerup();
    }
    if (e.kind === 'splitter') {
      for (let i = 0; i < ENEMIES.splitter.minis; i++) {
        const mini = makeEnemy('mini', e.x + range(rng, -14, 14), e.y + range(rng, -14, 14), rng, state.wave);
        world.enemies.push(mini);
      }
    }
  }

  function hitPlayer(enemy) {
    const p = world.player;
    if (p.invulnerable > 0 || !p.alive) return;
    if (p.shieldReady) {
      // The shield eats the hit, then needs time to re-arm.
      p.shieldReady = false;
      p.shieldTimer = SHIELD.rearmDelay;
      p.invulnerable = PLAYER.respawnGrace;
      world.particles.push(...burst(p.x, p.y, '#37e0ff', 16, 300, rng));
      audio.shieldBreak();
      addPopup(p.x, p.y - 30, 'SHIELD DOWN', '#37e0ff');
      return;
    }
    state.lives -= 1;
    state.deathCause = deathCauseFor(enemy.kind);
    world.particles.push(...burst(p.x, p.y, '#37ffc4', 26, 340, rng));
    audio.playerHit();
    if (state.lives <= 0) {
      p.alive = false;
      endGame();
    } else {
      p.x = ARENA.width / 2;
      p.y = ARENA.height / 2;
      p.vx = 0;
      p.vy = 0;
      p.invulnerable = PLAYER.respawnGrace;
      p.shieldReady = true;
    }
  }

  function endGame() {
    state.mode = 'over';
    state.finalScore = state.score;
    state.finalWave = state.wave;
    state.newBest = state.score > state.best;
    if (state.newBest) {
      state.best = state.score;
      saveBest(state.score);
    }
    audio.gameOver();
    audio.stopMusic();
  }

  function startGame() {
    state.mode = 'play';
    state.score = 0;
    state.wave = 0;
    state.lives = PLAYER.startLives;
    state.combo = 1;
    state.comboTimer = 0;
    state.comboChain = 0;
    state.bestCombo = 1;
    state.kills = 0;
    state.finalScore = 0;
    state.finalWave = 0;
    state.deathCause = '';
    state.newBest = false;
    world.player = makePlayer(ARENA.width / 2, ARENA.height / 2);
    world.enemies = [];
    world.bullets = [];
    world.particles = [];
    world.popups = [];
    world.director = createWaveDirector();
    world.waveBreak = 0;
    startWave(world.director, 1, rng);
    state.wave = 1;
    audio.ensure();
    audio.startMusic();
  }

  function nextWave() {
    const bonus = waveClearBonus(state.wave);
    state.score += bonus;
    addPopup(ARENA.width / 2, ARENA.height / 2 - 60, `WAVE ${state.wave} CLEAR +${bonus}`, '#ffd166');
    audio.waveClear();
    // Clearing a wave re-arms the shield.
    world.player.shieldReady = true;
    world.waveBreak = 2.0;
  }

  // One fixed tick. `c` is the normalized controls for this tick, whether
  // they come from the keyboard and mouse or from the staging autopilot.
  function step(dt, c) {
    world.time += dt;
    const p = world.player;

    if (state.mode === 'play') {
      if (state.comboTimer > 0) {
        state.comboTimer -= dt;
        if (state.comboTimer <= 0) {
          state.combo = 1;
          state.comboChain = 0;
        }
      }
      if (p.shieldTimer > 0) {
        p.shieldTimer -= dt;
        if (p.shieldTimer <= 0 && !p.shieldReady) {
          p.shieldReady = true;
          audio.shieldReady();
        }
      }
      if (p.invulnerable > 0) p.invulnerable -= dt;
      if (p.overdrive > 0) p.overdrive -= dt;

      // Steering: thrust, drag, and a hard speed cap.
      let ax = 0;
      let ay = 0;
      if (c.up) ay -= 1;
      if (c.down) ay += 1;
      if (c.left) ax -= 1;
      if (c.right) ax += 1;
      const len = Math.hypot(ax, ay);
      if (len > 0) {
        ax /= len;
        ay /= len;
      }
      p.vx += ax * PLAYER.accel * dt;
      p.vy += ay * PLAYER.accel * dt;
      const drag = Math.max(0, 1 - PLAYER.drag * dt);
      p.vx *= drag;
      p.vy *= drag;
      const speed = Math.hypot(p.vx, p.vy);
      if (speed > PLAYER.maxSpeed) {
        p.vx = (p.vx / speed) * PLAYER.maxSpeed;
        p.vy = (p.vy / speed) * PLAYER.maxSpeed;
      }
      p.x = clamp(p.x + p.vx * dt, p.radius, ARENA.width - p.radius);
      p.y = clamp(p.y + p.vy * dt, p.radius, ARENA.height - p.radius);
      p.thrusting = len > 0;
      p.angle = Math.atan2(c.aimY - p.y, c.aimX - p.x);

      // Engine trail.
      p.trailTimer -= dt;
      if (p.thrusting && p.trailTimer <= 0) {
        p.trailTimer = PLAYER.trailEvery;
        const back = p.angle + Math.PI;
        world.particles.push(makeParticle(
          p.x + Math.cos(back) * p.radius,
          p.y + Math.sin(back) * p.radius,
          Math.cos(back) * 60 + range(rng, -20, 20),
          Math.sin(back) * 60 + range(rng, -20, 20),
          0.35, 2, '#37ffc4',
        ));
      }

      // Firing: overdrive nearly doubles the fire rate.
      p.fireTimer -= dt;
      const interval = p.overdrive > 0 ? PLAYER.overdriveFireInterval : PLAYER.fireInterval;
      if (c.firing && p.fireTimer <= 0) {
        p.fireTimer = interval;
        const nose = p.radius + 6;
        world.bullets.push(makeBullet(
          p.x + Math.cos(p.angle) * nose,
          p.y + Math.sin(p.angle) * nose,
          p.angle,
          PLAYER.bulletSpeed,
        ));
        audio.shoot();
      }

      // Waves: deal from the deck, then rest between waves.
      if (world.waveBreak > 0) {
        world.waveBreak -= dt;
        if (world.waveBreak <= 0) {
          state.wave += 1;
          startWave(world.director, state.wave, rng);
        }
      } else {
        const born = updateWaveDirector(world.director, rng, state.wave, dt);
        if (born) world.enemies.push(born);
        if (waveIsCleared(world.director, world.enemies.length)) nextWave();
      }

      for (const e of world.enemies) updateEnemy(e, p, dt);

      // Bullets: move, cull off-arena, test against enemies.
      for (let i = world.bullets.length - 1; i >= 0; i--) {
        const b = world.bullets[i];
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.t += dt;
        if (b.x < -40 || b.x > ARENA.width + 40 || b.y < -40 || b.y > ARENA.height + 40 || b.t > 3) {
          world.bullets.splice(i, 1);
          continue;
        }
        for (let j = world.enemies.length - 1; j >= 0; j--) {
          const e = world.enemies[j];
          if (Math.hypot(e.x - b.x, e.y - b.y) < e.radius + b.radius) {
            world.bullets.splice(i, 1);
            e.hp -= 1;
            e.flash = 0.08;
            world.particles.push(...burst(b.x, b.y, '#ffffff', 3, 120, rng));
            if (e.hp <= 0) killEnemy(j, true);
            break;
          }
        }
      }

      // Contact: an enemy that touches the ship spends itself on the hit.
      if (p.alive) {
        for (let j = world.enemies.length - 1; j >= 0; j--) {
          const e = world.enemies[j];
          if (Math.hypot(e.x - p.x, e.y - p.y) < e.radius + p.radius - 4) {
            world.enemies.splice(j, 1);
            world.particles.push(...burst(e.x, e.y, e.color, 10, 240, rng));
            hitPlayer(e);
            if (state.mode !== 'play') break;
          }
        }
      }
    }

    // Sparks and popups age in every mode, even on the title screen.
    for (let i = world.particles.length - 1; i >= 0; i--) {
      const pt = world.particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= 0.98;
      pt.vy *= 0.98;
      pt.life -= dt;
      if (pt.life <= 0) world.particles.splice(i, 1);
    }
    if (world.particles.length > 400) {
      world.particles.splice(0, world.particles.length - 400);
    }
    for (let i = world.popups.length - 1; i >= 0; i--) {
      const pop = world.popups[i];
      pop.t += dt;
      pop.y -= 34 * dt;
      if (pop.t >= pop.life) world.popups.splice(i, 1);
    }
  }

  function readControls() {
    return {
      up: input.isDown('w', 'arrowup'),
      down: input.isDown('s', 'arrowdown'),
      left: input.isDown('a', 'arrowleft'),
      right: input.isDown('d', 'arrowright'),
      aimX: input.mouse.x || ARENA.width / 2,
      aimY: input.mouse.y || ARENA.height / 2,
      firing: input.firing(),
    };
  }

  // Deterministic autopilot for the dossier screenshots: the same seed and
  // the same tick count always stage the same frame. It hunts the nearest
  // enemy and holds a standoff distance; the "end" staging stops firing
  // partway and flies into the nearest enemy until the ships are gone.
  function autopilot(suicidal) {
    const p = world.player;
    let nearest = null;
    let nearestD = Infinity;
    for (const e of world.enemies) {
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d < nearestD) {
        nearestD = d;
        nearest = e;
      }
    }
    if (!nearest) {
      return { up: false, down: false, left: false, right: false, aimX: p.x + 100, aimY: p.y, firing: false };
    }
    const dx = nearest.x - p.x;
    const dy = nearest.y - p.y;
    const dist = nearestD || 1;
    let mx = 0;
    let my = 0;
    if (suicidal) {
      mx = dx / dist;
      my = dy / dist;
    } else if (dist > 260) {
      mx = dx / dist;
      my = dy / dist;
    } else if (dist < 140) {
      mx = -dx / dist;
      my = -dy / dist;
    } else {
      mx = -dy / dist;
      my = dx / dist;
    }
    return {
      up: my < -0.3,
      down: my > 0.3,
      left: mx < -0.3,
      right: mx > 0.3,
      aimX: nearest.x,
      aimY: nearest.y,
      firing: !suicidal,
    };
  }

  function simulate(ticks, suicidalAfter) {
    for (let i = 0; i < ticks; i++) {
      if (state.mode !== 'play') break;
      const suicidal = suicidalAfter !== null && i >= suicidalAfter;
      step(STEP, autopilot(suicidal));
    }
  }

  // Stage the dossier screenshots before the first paint, then freeze on
  // the staged frame. Normal play (no ?shot=) is untouched by this.
  if (shot === 'play') {
    startGame();
    simulate(1500, null);
    world.frozen = true;
  } else if (shot === 'end') {
    startGame();
    simulate(7200, 1200);
    world.frozen = true;
  }

  function snapshot() {
    const p = world.player;
    return {
      mode: state.mode,
      time: world.time,
      stars,
      player: p,
      enemies: world.enemies,
      bullets: world.bullets,
      particles: world.particles,
      popups: world.popups,
      score: state.score,
      best: state.best,
      combo: state.combo,
      comboTimer: state.comboTimer,
      comboWindow: COMBO.window,
      wave: state.wave,
      lives: state.lives,
      shieldReady: p.shieldReady,
      shieldTimer: p.shieldTimer,
      overdrive: p.overdrive,
      finalScore: state.finalScore,
      finalWave: state.finalWave,
      kills: state.kills,
      bestCombo: state.bestCombo,
      deathCause: state.deathCause,
      newBest: state.newBest,
      muted: audio.isMuted(),
    };
  }

  let last = 0;
  let acc = 0;
  function frame(now) {
    window.requestAnimationFrame(frame);
    if (world.frozen) {
      // A staged game-over still lets the player relaunch with R.
      if (state.mode === 'over' && (input.wasPressed('r') || input.wasPressed('Enter'))) {
        world.frozen = false;
        startGame();
      }
      input.consumePresses();
      renderer.draw(snapshot());
      return;
    }
    if (!last) last = now;
    let elapsed = (now - last) / 1000;
    last = now;
    if (elapsed > 0.25) elapsed = 0.25;
    acc += elapsed;
    let guard = 0;
    while (acc >= STEP && guard < 8) {
      acc -= STEP;
      guard += 1;
      // Menu keys are consumed once per tick so a held key cannot repeat.
      if (state.mode === 'title' && (input.wasPressed('Enter', ' ') || input.wasPressed('click'))) {
        startGame();
      } else if (state.mode === 'play' && input.wasPressed('p')) {
        state.mode = 'paused';
        audio.stopMusic();
      } else if (state.mode === 'paused' && (input.wasPressed('p') || input.wasPressed('Enter'))) {
        state.mode = 'play';
        audio.startMusic();
      } else if (state.mode === 'over' && (input.wasPressed('r') || input.wasPressed('Enter'))) {
        startGame();
      }
      if (input.wasPressed('m')) audio.toggleMute();
      if (state.mode === 'play') step(STEP, readControls());
      else {
        step(STEP, {
          up: false, down: false, left: false, right: false,
          aimX: ARENA.width / 2, aimY: ARENA.height / 2, firing: false,
        });
      }
      input.consumePresses();
    }
    renderer.draw(snapshot());
  }

  window.requestAnimationFrame(frame);

  return { state, world };
}
