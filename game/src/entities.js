// Everything that moves in the arena: the player's dart, its bullets, the
// four enemy kinds, pickups, particles and floating score text. Factories
// make plain objects; the update functions move them; render.js draws them.

import { ARENA, ENEMIES, PALETTE, PICKUPS, SCORING, SHIP } from './config.js';
import { chance, range } from './random.js';

export function makePlayer(x, y) {
  return {
    kind: 'player',
    x, y,
    vx: 0, vy: 0,
    angle: -Math.PI / 2,
    radius: SHIP.radius,
    fireTimer: 0,
    invulnerable: 0,
    shield: false,
    overdrive: 0,
    magnet: 0,
    thrust: 0,
  };
}

export function makeBullet(x, y, angle) {
  return {
    kind: 'bullet',
    x, y,
    vx: Math.cos(angle) * SHIP.bulletSpeed,
    vy: Math.sin(angle) * SHIP.bulletSpeed,
    radius: 4,
    life: 1.1,
  };
}

export function makeEnemy(kind, x, y, rng, wave) {
  const def = ENEMIES[kind];
  const speedBoost = 1 + Math.min(0.6, (wave - 1) * 0.06);
  return {
    kind,
    x, y,
    vx: 0, vy: 0,
    radius: def.radius,
    hp: def.hp,
    maxHp: def.hp,
    speed: def.speed * speedBoost,
    score: def.score,
    color: def.color,
    angle: rng() * Math.PI * 2,
    spin: range(rng, -1.6, 1.6),
    state: 'drift', // darter charge state: drift -> aim -> charge
    stateTimer: range(rng, 0.8, 2.2),
    orbitAngle: rng() * Math.PI * 2, // orbiter state
    hitFlash: 0,
    spawnScale: 0, // grows in over 0.25s so spawns read clearly
  };
}

export function spawnEdgePosition(rng) {
  // Just outside one of the four edges, so enemies drift in from off-screen.
  const side = Math.floor(rng() * 4);
  const m = 30;
  if (side === 0) return { x: range(rng, 0, ARENA.width), y: -m };
  if (side === 1) return { x: ARENA.width + m, y: range(rng, 0, ARENA.height) };
  if (side === 2) return { x: range(rng, 0, ARENA.width), y: ARENA.height + m };
  return { x: -m, y: range(rng, 0, ARENA.height) };
}

export function makePickup(kind, x, y) {
  return {
    kind: 'pickup',
    pickupKind: kind,
    x, y,
    vx: (Math.random() * 2 - 1) * 20,
    vy: (Math.random() * 2 - 1) * 20,
    radius: 12,
    life: 9, // seconds before it fades out
    bob: Math.random() * Math.PI * 2,
  };
}

export function makeParticle(x, y, color, speed, life, size) {
  const a = Math.random() * Math.PI * 2;
  return {
    kind: 'particle',
    x, y,
    vx: Math.cos(a) * speed,
    vy: Math.sin(a) * speed,
    radius: size,
    color,
    life,
    maxLife: life,
  };
}

export function burst(particles, x, y, color, count, speed, life = 0.6, size = 3) {
  for (let i = 0; i < count; i++) {
    particles.push(makeParticle(
      x, y, color,
      speed * (0.3 + Math.random() * 0.7),
      life * (0.6 + Math.random() * 0.6),
      size * (0.6 + Math.random() * 0.8),
    ));
  }
}

export function makeFloatText(x, y, text, color, size = 16) {
  return { kind: 'floatText', x, y, text, color, size, life: 1.1, maxLife: 1.1 };
}

// --- movement ---------------------------------------------------------------

export function updatePlayer(player, input, dt) {
  let ax = 0;
  let ay = 0;
  if (input.isDown('w', 'ArrowUp')) ay -= 1;
  if (input.isDown('s', 'ArrowDown')) ay += 1;
  if (input.isDown('a', 'ArrowLeft')) ax -= 1;
  if (input.isDown('d', 'ArrowRight')) ax += 1;
  if (ax !== 0 || ay !== 0) {
    const len = Math.hypot(ax, ay);
    player.vx += (ax / len) * SHIP.accel * dt;
    player.vy += (ay / len) * SHIP.accel * dt;
    player.thrust = 1;
  } else {
    player.thrust = 0;
  }
  const drag = Math.pow(SHIP.drag, dt * 60);
  player.vx *= drag;
  player.vy *= drag;
  const speed = Math.hypot(player.vx, player.vy);
  if (speed > SHIP.maxSpeed) {
    player.vx = (player.vx / speed) * SHIP.maxSpeed;
    player.vy = (player.vy / speed) * SHIP.maxSpeed;
  }
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  // Soft walls: the arena holds the ship, with a little bounce.
  const r = player.radius;
  if (player.x < r) { player.x = r; player.vx = Math.abs(player.vx) * 0.4; }
  if (player.x > ARENA.width - r) { player.x = ARENA.width - r; player.vx = -Math.abs(player.vx) * 0.4; }
  if (player.y < r + 44) { player.y = r + 44; player.vy = Math.abs(player.vy) * 0.4; }
  if (player.y > ARENA.height - r) { player.y = ARENA.height - r; player.vy = -Math.abs(player.vy) * 0.4; }
  // Aim at the mouse; turn smoothly so the nose never snaps.
  const target = Math.atan2(input.mouse.y - player.y, input.mouse.x - player.x);
  let diff = target - player.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const step = SHIP.turnRate * dt;
  player.angle += Math.max(-step, Math.min(step, diff));
  if (player.invulnerable > 0) player.invulnerable -= dt;
  if (player.overdrive > 0) player.overdrive -= dt;
  if (player.magnet > 0) player.magnet -= dt;
}

export function updateBullet(b, dt) {
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.life -= dt;
  return b.life > 0 && b.x > -20 && b.x < ARENA.width + 20 && b.y > -20 && b.y < ARENA.height + 20;
}

export function updateEnemy(e, player, dt) {
  if (e.spawnScale < 1) e.spawnScale = Math.min(1, e.spawnScale + dt / 0.25);
  if (e.hitFlash > 0) e.hitFlash -= dt;
  const dx = player.x - e.x;
  const dy = player.y - e.y;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = dx / dist;
  const ny = dy / dist;

  if (e.kind === 'drifter' || e.kind === 'mini') {
    // Wobble toward the player: a slow, readable approach.
    e.angle += e.spin * dt * 0.4;
    e.vx += (nx * e.speed + Math.cos(e.angle) * 24 - e.vx) * dt * 1.5;
    e.vy += (ny * e.speed + Math.sin(e.angle) * 24 - e.vy) * dt * 1.5;
  } else if (e.kind === 'splitter') {
    e.vx += (nx * e.speed - e.vx) * dt * 1.2;
    e.vy += (ny * e.speed - e.vy) * dt * 1.2;
    e.angle += e.spin * dt;
  } else if (e.kind === 'darter') {
    e.stateTimer -= dt;
    if (e.state === 'drift') {
      e.vx += (nx * e.speed - e.vx) * dt * 1.4;
      e.vy += (ny * e.speed - e.vy) * dt * 1.4;
      if (e.stateTimer <= 0 && dist < 420) {
        e.state = 'aim';
        e.stateTimer = 0.45;
      } else if (e.stateTimer <= 0) {
        e.stateTimer = 0.6 + Math.random() * 0.8;
      }
    } else if (e.state === 'aim') {
      // Freeze in place and telegraph the charge with the nose on the player.
      e.vx *= Math.pow(0.02, dt);
      e.vy *= Math.pow(0.02, dt);
      e.angle = Math.atan2(dy, dx);
      if (e.stateTimer <= 0) {
        e.state = 'charge';
        e.stateTimer = 0.55;
        e.vx = nx * ENEMIES.darter.chargeSpeed;
        e.vy = ny * ENEMIES.darter.chargeSpeed;
      }
    } else if (e.stateTimer <= 0) {
      e.state = 'drift';
      e.stateTimer = 1.0 + Math.random();
    }
  } else if (e.kind === 'orbiter') {
    // Circle the player at a fixed radius, then cut across when close to its mark.
    e.orbitAngle += dt * 1.1;
    const tx = player.x + Math.cos(e.orbitAngle) * ENEMIES.orbiter.orbitRadius;
    const ty = player.y + Math.sin(e.orbitAngle) * ENEMIES.orbiter.orbitRadius;
    const ox = tx - e.x;
    const oy = ty - e.y;
    const od = Math.hypot(ox, oy) || 1;
    e.vx += ((ox / od) * e.speed - e.vx) * dt * 2;
    e.vy += ((oy / od) * e.speed - e.vy) * dt * 2;
    e.angle += dt * 2;
  }

  e.x += e.vx * dt;
  e.y += e.vy * dt;
  // Enemies stay in the arena: they bounce off the walls instead of leaving.
  const r = e.radius;
  if (e.x < r) { e.x = r; e.vx = Math.abs(e.vx); }
  if (e.x > ARENA.width - r) { e.x = ARENA.width - r; e.vx = -Math.abs(e.vx); }
  if (e.y < r + 44) { e.y = r + 44; e.vy = Math.abs(e.vy); }
  if (e.y > ARENA.height - r) { e.y = ARENA.height - r; e.vy = -Math.abs(e.vy); }
}

export function updatePickup(p, player, dt) {
  p.bob += dt * 3;
  p.life -= dt;
  // Magnet pulls shards and cells toward the ship.
  if (player.magnet > 0) {
    const dx = player.x - p.x;
    const dy = player.y - p.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < PICKUPS.magnetRadius) {
      p.vx += (dx / d) * 900 * dt;
      p.vy += (dy / d) * 900 * dt;
    }
  }
  p.vx *= Math.pow(0.9, dt * 60);
  p.vy *= Math.pow(0.9, dt * 60);
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  return p.life > 0;
}

export function updateParticle(p, dt) {
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.vx *= Math.pow(0.92, dt * 60);
  p.vy *= Math.pow(0.92, dt * 60);
  p.life -= dt;
  return p.life > 0;
}

export function updateFloatText(t, dt) {
  t.y -= 34 * dt;
  t.life -= dt;
  return t.life > 0;
}

// --- helpers ----------------------------------------------------------------

export function distTo(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function maybeDropPickup(rng, x, y) {
  if (!chance(rng, SCORING.pickupDropChance)) return null;
  const roll = rng();
  if (roll < 0.55) return makePickup('shard', x, y);
  if (roll < 0.75) return makePickup('overdrive', x, y);
  if (roll < 0.9) return makePickup('shield', x, y);
  return makePickup('magnet', x, y);
}

export function splitMinis(rng, x, y, wave) {
  const minis = [];
  for (let i = 0; i < 3; i++) {
    const m = makeEnemy('mini', x + range(rng, -14, 14), y + range(rng, -14, 14), rng, wave);
    const a = (i / 3) * Math.PI * 2 + rng();
    m.vx = Math.cos(a) * 220;
    m.vy = Math.sin(a) * 220;
    minis.push(m);
  }
  return minis;
}

export { PALETTE };
