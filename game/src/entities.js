// NOVA DRIFT — the things that fly.
// Factories for the player ship, the five enemy kinds, bullets, sparks and
// the starfield, plus the steering that gives each enemy kind its tell:
// drifters wobble in, darters telegraph and then charge, splitters pop
// into minis, orbiters circle the ship. Nothing here knows about score or
// waves; it just moves shapes around the arena.

import { ARENA, ENEMIES, PLAYER, ENEMY_SPEED_PER_WAVE } from './config.js';
import { range } from './random.js';

export function makePlayer(x, y) {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    radius: PLAYER.radius,
    fireTimer: 0,
    shieldReady: true,
    shieldTimer: 0,
    invulnerable: 0,
    overdrive: 0,
    overdriveCharge: 0,
    thrusting: false,
    trailTimer: 0,
    alive: true,
  };
}

export function makeEnemy(kind, x, y, rng, wave) {
  const spec = ENEMIES[kind];
  const speedScale = 1 + ENEMY_SPEED_PER_WAVE * (wave - 1);
  const enemy = {
    kind,
    x,
    y,
    vx: 0,
    vy: 0,
    angle: rng() * Math.PI * 2,
    spin: range(rng, -1.2, 1.2),
    radius: spec.radius,
    hp: spec.hp,
    maxHp: spec.hp,
    score: spec.score,
    color: spec.color,
    speed: spec.speed * speedScale,
    t: 0,
    phase: rng() * Math.PI * 2,
    mode: 'hunt',
    modeT: 0,
    aimX: x,
    aimY: y,
    orbitAngle: rng() * Math.PI * 2,
    orbitRadius: spec.orbitRadius || 0,
    flash: 0,
  };
  // Minis are born already moving; the rest start drifting toward the arena.
  if (kind === 'mini') {
    const a = rng() * Math.PI * 2;
    enemy.vx = Math.cos(a) * enemy.speed;
    enemy.vy = Math.sin(a) * enemy.speed;
  }
  return enemy;
}

export function makeBullet(x, y, angle, speed) {
  return {
    x,
    y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    radius: PLAYER.bulletRadius,
    t: 0,
  };
}

export function makeParticle(x, y, vx, vy, life, size, color) {
  return { x, y, vx, vy, life, maxLife: life, size, color };
}

export function burst(x, y, color, count, speed, rng) {
  const parts = [];
  for (let i = 0; i < count; i++) {
    const a = rng() * Math.PI * 2;
    const s = range(rng, speed * 0.3, speed);
    parts.push(makeParticle(
      x, y,
      Math.cos(a) * s, Math.sin(a) * s,
      range(rng, 0.35, 0.8),
      range(rng, 1.5, 3.5),
      color,
    ));
  }
  return parts;
}

export function spawnEdgePosition(rng) {
  const edge = Math.floor(rng() * 4);
  const m = 36;
  if (edge === 0) return { x: range(rng, m, ARENA.width - m), y: -m };
  if (edge === 1) return { x: ARENA.width + m, y: range(rng, m, ARENA.height - m) };
  if (edge === 2) return { x: range(rng, m, ARENA.width - m), y: ARENA.height + m };
  return { x: -m, y: range(rng, m, ARENA.height - m) };
}

export function makeStars(rng, count) {
  const stars = [];
  for (let i = 0; i < count; i++) {
    stars.push({
      x: rng() * ARENA.width,
      y: rng() * ARENA.height,
      size: range(rng, 0.6, 2.2),
      phase: rng() * Math.PI * 2,
      speed: range(rng, 0.4, 1.6),
    });
  }
  return stars;
}

// Steer one enemy for a tick. The player is passed in because every kind
// hunts it in its own way. Enemies are mutated in place; the game reads
// them back after this runs.
export function updateEnemy(e, player, dt) {
  e.t += dt;
  if (e.flash > 0) e.flash -= dt;
  const dx = player.x - e.x;
  const dy = player.y - e.y;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = dx / dist;
  const ny = dy / dist;

  if (e.kind === 'drifter') {
    // Wobble in: mostly straight at the ship, swaying side to side.
    const sway = Math.sin(e.t * 2.4 + e.phase) * ENEMIES.drifter.wobble;
    e.vx = nx * e.speed + -ny * sway;
    e.vy = ny * e.speed + nx * sway;
    e.angle += e.spin * dt;
  } else if (e.kind === 'darter') {
    e.modeT -= dt;
    if (e.mode === 'hunt') {
      e.vx = nx * e.speed;
      e.vy = ny * e.speed;
      e.angle = Math.atan2(dy, dx);
      if (e.modeT <= 0 && dist < 420) {
        e.mode = 'telegraph';
        e.modeT = ENEMIES.darter.telegraph;
      }
    } else if (e.mode === 'telegraph') {
      // The tell: the darter brakes, flashes, and locks its line.
      e.vx *= 0.86;
      e.vy *= 0.86;
      e.flash = 0.12;
      e.aimX = player.x;
      e.aimY = player.y;
      e.angle = Math.atan2(e.aimY - e.y, e.aimX - e.x);
      if (e.modeT <= 0) {
        e.mode = 'charge';
        e.modeT = ENEMIES.darter.chargeTime;
        const ax = e.aimX - e.x;
        const ay = e.aimY - e.y;
        const ad = Math.hypot(ax, ay) || 1;
        e.vx = (ax / ad) * ENEMIES.darter.chargeSpeed;
        e.vy = (ay / ad) * ENEMIES.darter.chargeSpeed;
      }
    } else if (e.mode === 'charge') {
      if (e.modeT <= 0) {
        e.mode = 'recover';
        e.modeT = ENEMIES.darter.recoverTime;
      }
    } else {
      e.vx *= 0.94;
      e.vy *= 0.94;
      if (e.modeT <= 0) {
        e.mode = 'hunt';
        e.modeT = 0;
      }
    }
  } else if (e.kind === 'splitter') {
    e.vx = nx * e.speed;
    e.vy = ny * e.speed;
    e.angle += e.spin * dt * 0.5;
  } else if (e.kind === 'orbiter') {
    // Circle the ship at a fixed radius, drifting slowly inward.
    e.orbitAngle += (e.speed / Math.max(e.orbitRadius, 60)) * dt;
    const wantX = player.x + Math.cos(e.orbitAngle) * e.orbitRadius;
    const wantY = player.y + Math.sin(e.orbitAngle) * e.orbitRadius;
    e.vx = (wantX - e.x) * 3.2;
    e.vy = (wantY - e.y) * 3.2;
    e.angle += e.spin * dt;
  } else {
    // Mini: a fast, slightly wobbly chase.
    const sway = Math.sin(e.t * 5 + e.phase) * 40;
    e.vx = nx * e.speed + -ny * sway;
    e.vy = ny * e.speed + nx * sway;
    e.angle += e.spin * dt * 2;
  }

  e.x += e.vx * dt;
  e.y += e.vy * dt;
}
