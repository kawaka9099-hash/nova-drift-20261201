// Everything the player sees: the neon starfield, the arena grid, every
// ship and shape, the HUD (score top centre, lives top left, wave top
// right) and the title, pause and game-over screens. All sprites are drawn
// in code — no image files.

import { ARENA, PALETTE, SCORING, TEXT } from './config.js';

const FONT = '"Courier New", ui-monospace, monospace';

export function makeStarfield(rng, count = 110) {
  const stars = [];
  for (let i = 0; i < count; i++) {
    stars.push({
      x: rng() * ARENA.width,
      y: rng() * ARENA.height,
      r: 0.5 + rng() * 1.6,
      phase: rng() * Math.PI * 2,
      speed: 0.4 + rng() * 1.4,
    });
  }
  return stars;
}

function neon(ctx, color, blur) {
  ctx.shadowColor = color;
  ctx.shadowBlur = blur;
}

export function drawBackground(ctx, stars, time) {
  const g = ctx.createLinearGradient(0, 0, 0, ARENA.height);
  g.addColorStop(0, '#070a1c');
  g.addColorStop(0.55, '#05060f');
  g.addColorStop(1, '#0d0518');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);

  // Faint arena grid.
  ctx.strokeStyle = PALETTE.grid;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 80; x < ARENA.width; x += 80) { ctx.moveTo(x, 44); ctx.lineTo(x, ARENA.height); }
  for (let y = 124; y < ARENA.height; y += 80) { ctx.moveTo(0, y); ctx.lineTo(ARENA.width, y); }
  ctx.stroke();

  // Twinkling stars.
  for (const s of stars) {
    const a = 0.25 + 0.55 * Math.abs(Math.sin(time * s.speed + s.phase));
    ctx.globalAlpha = a;
    ctx.fillStyle = PALETTE.star;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawShipShape(ctx, x, y, angle, radius, color, glow) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  neon(ctx, glow, 14);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(radius + 4, 0);
  ctx.lineTo(-radius * 0.8, radius * 0.75);
  ctx.lineTo(-radius * 0.35, 0);
  ctx.lineTo(-radius * 0.8, -radius * 0.75);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#06281c';
  ctx.beginPath();
  ctx.arc(radius * 0.15, 0, radius * 0.26, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawPlayer(ctx, p, time) {
  if (p.invulnerable > 0 && Math.floor(time * 14) % 2 === 0) return; // blink while invulnerable
  drawShipShape(ctx, p.x, p.y, p.angle, p.radius, PALETTE.player, PALETTE.playerGlow);
  // Engine flame while thrusting.
  if (p.thrust > 0) {
    const bx = p.x - Math.cos(p.angle) * (p.radius + 2);
    const by = p.y - Math.sin(p.angle) * (p.radius + 2);
    const len = 10 + Math.random() * 8;
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(p.angle);
    neon(ctx, '#ff9f1c', 10);
    ctx.fillStyle = '#ffb347';
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.lineTo(-len, 0);
    ctx.lineTo(0, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  // Shield ring.
  if (p.shield) {
    ctx.save();
    neon(ctx, PALETTE.shield, 12);
    ctx.strokeStyle = PALETTE.shield;
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.7 + 0.3 * Math.sin(time * 5);
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius + 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  // Overdrive aura.
  if (p.overdrive > 0) {
    ctx.save();
    ctx.globalAlpha = 0.35 + 0.15 * Math.sin(time * 12);
    ctx.strokeStyle = PALETTE.overdrive;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.radius + 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

export function drawBullet(ctx, b) {
  ctx.save();
  neon(ctx, PALETTE.bullet, 8);
  ctx.strokeStyle = PALETTE.bullet;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(b.x - b.vx * 0.02, b.y - b.vy * 0.02);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.restore();
}

function poly(ctx, x, y, radius, sides, angle) {
  ctx.beginPath();
  for (let i = 0; i < sides; i++) {
    const a = angle + (i / sides) * Math.PI * 2;
    const px = x + Math.cos(a) * radius;
    const py = y + Math.sin(a) * radius;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

export function drawEnemy(ctx, e) {
  const r = e.radius * e.spawnScale;
  if (r < 1) return;
  ctx.save();
  ctx.translate(e.x, e.y);
  const flash = e.hitFlash > 0;
  const color = flash ? '#ffffff' : e.color;
  neon(ctx, e.color, 12);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  if (e.kind === 'drifter') {
    // Pink diamond with a dark core.
    ctx.rotate(e.angle);
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.8, 0);
    ctx.lineTo(0, r);
    ctx.lineTo(-r * 0.8, 0);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#2b0218';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.kind === 'darter') {
    // Orange arrowhead; glows hotter while aiming.
    ctx.rotate(e.angle);
    if (e.state === 'aim') {
      ctx.globalAlpha = 0.6 + 0.4 * Math.sin(performance.now() / 40);
      neon(ctx, '#ff2d55', 18);
    }
    ctx.beginPath();
    ctx.moveTo(r + 4, 0);
    ctx.lineTo(-r * 0.7, r * 0.8);
    ctx.lineTo(-r * 0.3, 0);
    ctx.lineTo(-r * 0.7, -r * 0.8);
    ctx.closePath();
    ctx.fill();
  } else if (e.kind === 'splitter') {
    // Cyan hexagon, cracked when hurt.
    poly(ctx, 0, 0, r, 6, e.angle);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#062a33';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-r * 0.5, -r * 0.4);
    ctx.lineTo(0, 0);
    ctx.lineTo(r * 0.4, r * 0.5);
    ctx.stroke();
    if (e.hp < e.maxHp) {
      ctx.strokeStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(-r * 0.6, r * 0.3);
      ctx.lineTo(r * 0.5, -r * 0.5);
      ctx.stroke();
    }
  } else if (e.kind === 'mini') {
    poly(ctx, 0, 0, r, 3, e.angle);
    ctx.fill();
  } else if (e.kind === 'orbiter') {
    // Purple square with an orbiting dot.
    ctx.rotate(e.angle);
    ctx.fillRect(-r * 0.8, -r * 0.8, r * 1.6, r * 1.6);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#1d0533';
    ctx.fillRect(-r * 0.35, -r * 0.35, r * 0.7, r * 0.7);
    ctx.fillStyle = e.color;
    ctx.beginPath();
    ctx.arc(Math.cos(e.orbitAngle * 2) * r * 1.5, Math.sin(e.orbitAngle * 2) * r * 1.5, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // HP pips for two-hit enemies.
  if (e.maxHp > 1 && e.hp < e.maxHp) {
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(e.x - 10, e.y - e.radius - 12, 20 * (e.hp / e.maxHp), 3);
    ctx.restore();
  }
}

export function drawPickup(ctx, p, time) {
  const bobY = Math.sin(p.bob) * 3;
  const blink = p.life < 2.5 ? (Math.floor(time * 8) % 2 === 0 ? 0.25 : 1) : 1;
  ctx.save();
  ctx.globalAlpha = blink;
  ctx.translate(p.x, p.y + bobY);
  if (p.pickupKind === 'shard') {
    neon(ctx, PALETTE.shard, 10);
    ctx.fillStyle = PALETTE.shard;
    ctx.rotate(time * 2);
    ctx.fillRect(-5, -5, 10, 10);
  } else {
    const color = p.pickupKind === 'overdrive' ? PALETTE.overdrive
      : p.pickupKind === 'shield' ? PALETTE.shield : PALETTE.magnet;
    neon(ctx, color, 14);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const label = p.pickupKind === 'overdrive' ? '×2' : p.pickupKind === 'shield' ? 'S' : 'M';
    ctx.fillText(label, 0, 0.5);
  }
  ctx.restore();
}

export function drawParticle(ctx, p) {
  ctx.save();
  ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
  ctx.fillStyle = p.color;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawFloatText(ctx, t) {
  ctx.save();
  ctx.globalAlpha = Math.max(0, t.life / t.maxLife);
  ctx.font = `bold ${t.size}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = t.color;
  neon(ctx, t.color, 8);
  ctx.fillText(t.text, t.x, t.y);
  ctx.restore();
}

// --- HUD ----------------------------------------------------------------------

function drawLives(ctx, lives, y) {
  for (let i = 0; i < lives; i++) {
    drawShipShape(ctx, 26 + i * 26, y, -Math.PI / 2, 9, PALETTE.player, PALETTE.playerGlow);
  }
}

export function drawHUD(ctx, s) {
  // Top bar.
  ctx.save();
  ctx.fillStyle = 'rgba(5, 6, 15, 0.55)';
  ctx.fillRect(0, 0, ARENA.width, 44);
  ctx.strokeStyle = 'rgba(64, 224, 255, 0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 44.5);
  ctx.lineTo(ARENA.width, 44.5);
  ctx.stroke();

  // Lives, top left.
  ctx.fillStyle = PALETTE.dim;
  ctx.font = `bold 11px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('SHIPS', 14, 12);
  drawLives(ctx, s.lives, 30);

  // Score, top centre — the biggest number on screen.
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.dim;
  ctx.font = `bold 11px ${FONT}`;
  ctx.fillText('SCORE', ARENA.width / 2, 12);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 26px ${FONT}`;
  neon(ctx, '#40e0ff', 8);
  ctx.fillText(String(s.score).padStart(6, '0'), ARENA.width / 2, 30);
  ctx.shadowBlur = 0;

  // Combo meter under the score.
  if (s.combo > 1) {
    const w = 120;
    const frac = Math.max(0, s.comboTimer / SCORING.comboWindow);
    ctx.fillStyle = 'rgba(255, 228, 94, 0.25)';
    ctx.fillRect(ARENA.width / 2 - w / 2, 44, w, 4);
    ctx.fillStyle = PALETTE.bullet;
    ctx.fillRect(ARENA.width / 2 - w / 2, 44, w * frac, 4);
    ctx.fillStyle = PALETTE.bullet;
    ctx.font = `bold 12px ${FONT}`;
    ctx.fillText(`COMBO ×${s.comboMult.toFixed(2)}`, ARENA.width / 2, 58);
  }

  // Wave and best score, top right.
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.dim;
  ctx.font = `bold 11px ${FONT}`;
  ctx.fillText('WAVE', ARENA.width - 14, 12);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 20px ${FONT}`;
  ctx.fillText(String(s.wave), ARENA.width - 14, 30);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = `bold 11px ${FONT}`;
  ctx.fillText(`BEST ${String(s.hiScore).padStart(6, '0')}`, ARENA.width - 96, 12);

  // Active power timers, bottom left.
  let ty = ARENA.height - 16;
  ctx.textAlign = 'left';
  ctx.font = `bold 12px ${FONT}`;
  if (s.player.overdrive > 0) {
    ctx.fillStyle = PALETTE.overdrive;
    ctx.fillText(`OVERDRIVE ${Math.ceil(s.player.overdrive)}s`, 14, ty);
    ty -= 18;
  }
  if (s.player.magnet > 0) {
    ctx.fillStyle = PALETTE.magnet;
    ctx.fillText(`MAGNET ${Math.ceil(s.player.magnet)}s`, 14, ty);
    ty -= 18;
  }
  if (s.player.shield) {
    ctx.fillStyle = PALETTE.shield;
    ctx.fillText('SHIELD READY', 14, ty);
  }

  // Wave banner.
  if (s.waveBanner > 0) {
    const a = Math.min(1, s.waveBanner * 2);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 40px ${FONT}`;
    neon(ctx, '#40e0ff', 16);
    ctx.fillText(`WAVE ${s.wave}`, ARENA.width / 2, ARENA.height / 2 - 30);
    ctx.font = `bold 15px ${FONT}`;
    ctx.fillStyle = PALETTE.dim;
    ctx.shadowBlur = 0;
    ctx.fillText(s.waveBannerText, ARENA.width / 2, ARENA.height / 2 + 6);
    ctx.restore();
  }

  // Mute hint, bottom right.
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(143, 168, 200, 0.6)';
  ctx.font = `11px ${FONT}`;
  ctx.fillText('M MUTE · P PAUSE', ARENA.width - 14, ARENA.height - 16);
  ctx.restore();
}

// --- screens ------------------------------------------------------------------

function dim(ctx, alpha) {
  ctx.fillStyle = `rgba(3, 4, 12, ${alpha})`;
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);
}

export function drawTitle(ctx, s, time) {
  dim(ctx, 0.55);
  // A few drifting shapes behind the title so the menu feels alive.
  for (const e of s.enemies) drawEnemy(ctx, e);
  ctx.save();
  ctx.textAlign = 'center';
  const pulse = 1 + 0.02 * Math.sin(time * 3);
  ctx.translate(ARENA.width / 2, 150);
  ctx.scale(pulse, pulse);
  ctx.font = `bold 64px ${FONT}`;
  ctx.fillStyle = '#3dffb8';
  neon(ctx, '#00ff9d', 24);
  ctx.fillText(TEXT.title, 0, 0);
  ctx.restore();
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = `bold 16px ${FONT}`;
  ctx.fillStyle = PALETTE.bullet;
  ctx.fillText(TEXT.tagline, ARENA.width / 2, 196);
  ctx.font = `15px ${FONT}`;
  ctx.fillStyle = PALETTE.text;
  TEXT.howTo.forEach((line, i) => {
    ctx.fillText(line, ARENA.width / 2, 250 + i * 26);
  });
  ctx.font = `bold 18px ${FONT}`;
  ctx.fillStyle = Math.floor(time * 2) % 2 === 0 ? PALETTE.text : PALETTE.dim;
  ctx.fillText(TEXT.startPrompt, ARENA.width / 2, 420);
  if (s.hiScore > 0) {
    ctx.font = `bold 14px ${FONT}`;
    ctx.fillStyle = PALETTE.dim;
    ctx.fillText(`BEST SCORE ${s.hiScore}`, ARENA.width / 2, 458);
  }
  ctx.restore();
}

export function drawGameOver(ctx, s, time) {
  dim(ctx, 0.62);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.danger;
  ctx.font = `bold 52px ${FONT}`;
  neon(ctx, PALETTE.danger, 20);
  ctx.fillText(TEXT.gameOver, ARENA.width / 2, 190);
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.dim;
  ctx.font = `bold 13px ${FONT}`;
  ctx.fillText('FINAL SCORE', ARENA.width / 2, 240);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 56px ${FONT}`;
  neon(ctx, '#40e0ff', 14);
  ctx.fillText(String(s.finalScore).padStart(6, '0'), ARENA.width / 2, 300);
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.text;
  ctx.font = `18px ${FONT}`;
  ctx.fillText(`WAVE ${s.finalWave}  ·  ${s.finalKills} KILLS  ·  BEST COMBO ×${s.bestCombo.toFixed(2)}`, ARENA.width / 2, 352);
  if (s.deathCause) {
    ctx.fillStyle = PALETTE.danger;
    ctx.font = `bold 14px ${FONT}`;
    ctx.fillText(s.deathCause, ARENA.width / 2, 382);
  }
  if (s.newBest) {
    ctx.fillStyle = PALETTE.bullet;
    ctx.font = `bold 18px ${FONT}`;
    ctx.fillText('★ NEW BEST SCORE ★', ARENA.width / 2, s.deathCause ? 414 : 388);
  }
  ctx.fillStyle = Math.floor(time * 2) % 2 === 0 ? PALETTE.text : PALETTE.dim;
  ctx.font = `bold 17px ${FONT}`;
  ctx.fillText(TEXT.restartPrompt, ARENA.width / 2, 448);
  ctx.restore();
}

export function drawPaused(ctx) {
  dim(ctx, 0.5);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = `bold 34px ${FONT}`;
  neon(ctx, '#40e0ff', 12);
  ctx.fillText(TEXT.paused, ARENA.width / 2, ARENA.height / 2);
  ctx.restore();
}
