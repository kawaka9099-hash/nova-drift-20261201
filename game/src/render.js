// NOVA DRIFT — everything the eye sees, drawn on one canvas.
// Neon shapes with glow, a twinkling starfield, the HUD (ships, a
// six-digit score, the combo, the wave, the shield, the overdrive),
// floating score popups, and the three screens: title, pause, game over.
// The renderer keeps no state of its own; each frame it is handed a
// snapshot and draws exactly that.

import { ARENA, COLORS } from './config.js';

const TAU = Math.PI * 2;
const FONT = '"Courier New", ui-monospace, monospace';

function fmtScore(n) {
  return String(Math.max(0, Math.floor(n))).padStart(6, '0');
}

function hexPoints(r, n, rot) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * TAU;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return pts;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function trace(points) {
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
    ctx.closePath();
  }

  function drawStars(stars, time) {
    for (const s of stars) {
      const tw = 0.45 + 0.55 * Math.abs(Math.sin(time * s.speed + s.phase));
      ctx.globalAlpha = tw * 0.8;
      ctx.fillStyle = '#cfe0ff';
      ctx.fillRect(s.x, s.y, s.size, s.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawGrid() {
    ctx.strokeStyle = COLORS.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= ARENA.width; x += 80) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, ARENA.height);
    }
    for (let y = 0; y <= ARENA.height; y += 80) {
      ctx.moveTo(0, y);
      ctx.lineTo(ARENA.width, y);
    }
    ctx.stroke();
  }

  function drawShipIcon(x, y, size, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 8;
    trace([[size, 0], [-size * 0.7, -size * 0.6], [-size * 0.4, 0], [-size * 0.7, size * 0.6]]);
    ctx.fill();
    ctx.restore();
  }

  function drawPlayer(p, time) {
    if (!p.alive) return;
    // Blink while the respawn grace is running.
    if (p.invulnerable > 0 && Math.floor(time * 12) % 2 === 0) return;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.shadowColor = COLORS.player;
    ctx.shadowBlur = 18;
    ctx.fillStyle = COLORS.player;
    trace([[20, 0], [-14, -12], [-8, 0], [-14, 12]]);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = COLORS.playerCore;
    trace([[10, 0], [-6, -5], [-3, 0], [-6, 5]]);
    ctx.fill();
    if (p.thrusting) {
      const flick = 10 + Math.sin(time * 40) * 4;
      ctx.fillStyle = '#ffb020';
      ctx.shadowColor = '#ffb020';
      ctx.shadowBlur = 12;
      trace([[-12, -5], [-12 - flick, 0], [-12, 5]]);
      ctx.fill();
    }
    ctx.restore();
    if (p.shieldReady) {
      ctx.save();
      ctx.strokeStyle = COLORS.shield;
      ctx.lineWidth = 2;
      ctx.shadowColor = COLORS.shield;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius + 10, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawEnemy(e, time) {
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.shadowColor = e.color;
    ctx.shadowBlur = e.flash > 0 ? 26 : 16;
    ctx.strokeStyle = e.color;
    ctx.fillStyle = e.color;
    ctx.lineWidth = 2;
    if (e.kind === 'drifter') {
      ctx.rotate(e.angle);
      trace(hexPoints(e.radius, 6, 0));
      ctx.globalAlpha = 0.9;
      ctx.stroke();
      ctx.globalAlpha = 0.25;
      ctx.fill();
    } else if (e.kind === 'darter') {
      ctx.rotate(e.angle);
      if (e.mode === 'telegraph') {
        // The tell: a flashing arrow and a dashed aim line.
        ctx.globalAlpha = 0.5 + 0.5 * Math.sin(time * 30);
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(260, 0);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.globalAlpha = 1;
      }
      trace([
        [e.radius + 6, 0],
        [-e.radius, -e.radius * 0.8],
        [-e.radius * 0.4, 0],
        [-e.radius, e.radius * 0.8],
      ]);
      ctx.globalAlpha = 0.9;
      ctx.stroke();
      ctx.globalAlpha = 0.3;
      ctx.fill();
    } else if (e.kind === 'splitter') {
      ctx.rotate(e.angle);
      const r = e.radius;
      ctx.globalAlpha = 0.9;
      ctx.strokeRect(-r, -r, r * 2, r * 2);
      ctx.globalAlpha = 0.25;
      ctx.fillRect(-r, -r, r * 2, r * 2);
      // A hurt splitter shows a smaller, cracked core.
      const inner = r * (e.hp === 1 ? 0.35 : 0.55);
      ctx.globalAlpha = 0.85;
      ctx.strokeRect(-inner, -inner, inner * 2, inner * 2);
    } else if (e.kind === 'orbiter') {
      ctx.globalAlpha = 0.9;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius, 0, TAU);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, e.radius * 0.45, 0, TAU);
      ctx.fill();
      ctx.rotate(e.angle);
      ctx.beginPath();
      ctx.arc(e.radius + 6, 0, 3, 0, TAU);
      ctx.fill();
    } else {
      // Mini: a small fast diamond.
      ctx.rotate(e.angle);
      const r = e.radius;
      trace([[r, 0], [0, r * 0.8], [-r, 0], [0, -r * 0.8]]);
      ctx.globalAlpha = 0.95;
      ctx.stroke();
      ctx.globalAlpha = 0.35;
      ctx.fill();
    }
    ctx.restore();
  }

  function drawBullet(b) {
    ctx.save();
    ctx.strokeStyle = COLORS.bullet;
    ctx.lineWidth = 3;
    ctx.shadowColor = COLORS.bullet;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.moveTo(b.x - b.vx * 0.02, b.y - b.vy * 0.02);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.restore();
  }

  function drawParticles(particles) {
    for (const pt of particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawPopups(popups) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = `bold 20px ${FONT}`;
    for (const pop of popups) {
      ctx.globalAlpha = Math.max(0, 1 - pop.t / pop.life);
      ctx.fillStyle = pop.color;
      ctx.shadowColor = pop.color;
      ctx.shadowBlur = 8;
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.restore();
  }

  function drawHud(s) {
    ctx.save();
    // Ships, top left, with the shield state under them.
    for (let i = 0; i < s.lives; i++) {
      drawShipIcon(28 + i * 30, 30, 12, COLORS.player);
    }
    ctx.textAlign = 'left';
    ctx.font = `bold 15px ${FONT}`;
    if (s.shieldReady) {
      ctx.fillStyle = COLORS.shield;
      ctx.fillText('SHIELD READY', 16, 62);
    } else {
      ctx.fillStyle = COLORS.dimText;
      ctx.fillText(`SHIELD ${Math.ceil(s.shieldTimer)}s`, 16, 62);
    }
    // Score, top centre, six digits, with the combo under it.
    ctx.textAlign = 'center';
    ctx.font = `bold 34px ${FONT}`;
    ctx.fillStyle = COLORS.text;
    ctx.shadowColor = '#7dd8ff';
    ctx.shadowBlur = 10;
    ctx.fillText(fmtScore(s.score), ARENA.width / 2, 40);
    ctx.shadowBlur = 0;
    if (s.combo > 1) {
      ctx.font = `bold 19px ${FONT}`;
      ctx.fillStyle = COLORS.gold;
      ctx.fillText(`COMBO x${s.combo.toFixed(2)}`, ARENA.width / 2, 66);
      const frac = Math.max(0, s.comboTimer / s.comboWindow);
      ctx.fillStyle = 'rgba(255, 209, 102, 0.25)';
      ctx.fillRect(ARENA.width / 2 - 50, 74, 100, 5);
      ctx.fillStyle = COLORS.gold;
      ctx.fillRect(ARENA.width / 2 - 50, 74, 100 * frac, 5);
    }
    // Wave and best, top right.
    ctx.textAlign = 'right';
    ctx.font = `bold 22px ${FONT}`;
    ctx.fillStyle = COLORS.text;
    ctx.fillText(`WAVE ${s.wave}`, ARENA.width - 16, 34);
    ctx.font = `15px ${FONT}`;
    ctx.fillStyle = COLORS.dimText;
    ctx.fillText(`BEST ${fmtScore(s.best)}`, ARENA.width - 16, 58);
    // Overdrive, bottom left, with its countdown.
    if (s.overdrive > 0) {
      ctx.textAlign = 'left';
      ctx.font = `bold 18px ${FONT}`;
      ctx.fillStyle = COLORS.gold;
      ctx.shadowColor = COLORS.gold;
      ctx.shadowBlur = 8;
      ctx.fillText(`OVERDRIVE ${Math.ceil(s.overdrive)}s`, 16, ARENA.height - 18);
      ctx.shadowBlur = 0;
    }
    if (s.muted) {
      ctx.textAlign = 'right';
      ctx.font = `15px ${FONT}`;
      ctx.fillStyle = COLORS.dimText;
      ctx.fillText('MUTED — M TO UNMUTE', ARENA.width - 16, ARENA.height - 18);
    }
    ctx.restore();
  }

  function drawTitle(s) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.text;
    ctx.shadowColor = COLORS.player;
    ctx.shadowBlur = 26;
    ctx.font = `bold 92px ${FONT}`;
    ctx.fillText('NOVA DRIFT', ARENA.width / 2, 250);
    ctx.shadowBlur = 0;
    ctx.font = `22px ${FONT}`;
    ctx.fillStyle = COLORS.dimText;
    ctx.fillText('A NEON ARCADE DEFENDER', ARENA.width / 2, 292);
    ctx.font = `18px ${FONT}`;
    ctx.fillStyle = COLORS.text;
    ctx.fillText('WASD / ARROWS — FLY      MOUSE — AIM      CLICK / SPACE — FIRE', ARENA.width / 2, 380);
    ctx.fillText('P — PAUSE      M — MUTE      R — RELAUNCH AFTER GAME OVER', ARENA.width / 2, 412);
    ctx.font = `bold 24px ${FONT}`;
    ctx.fillStyle = COLORS.gold;
    ctx.shadowColor = COLORS.gold;
    ctx.shadowBlur = 12;
    ctx.fillText('PRESS ENTER OR CLICK TO LAUNCH', ARENA.width / 2, 500);
    ctx.shadowBlur = 0;
    if (s.best > 0) {
      ctx.font = `18px ${FONT}`;
      ctx.fillStyle = COLORS.dimText;
      ctx.fillText(`BEST ${fmtScore(s.best)}`, ARENA.width / 2, 548);
    }
    ctx.restore();
  }

  function drawPaused() {
    ctx.save();
    ctx.fillStyle = 'rgba(3, 4, 12, 0.72)';
    ctx.fillRect(0, 0, ARENA.width, ARENA.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.text;
    ctx.font = `bold 56px ${FONT}`;
    ctx.fillText('PAUSED', ARENA.width / 2, ARENA.height / 2 - 10);
    ctx.font = `20px ${FONT}`;
    ctx.fillStyle = COLORS.dimText;
    ctx.fillText('PRESS P TO RESUME', ARENA.width / 2, ARENA.height / 2 + 34);
    ctx.restore();
  }

  function drawGameOver(s) {
    ctx.save();
    ctx.fillStyle = 'rgba(3, 4, 12, 0.78)';
    ctx.fillRect(0, 0, ARENA.width, ARENA.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff5d7a';
    ctx.shadowColor = '#ff5d7a';
    ctx.shadowBlur = 22;
    ctx.font = `bold 72px ${FONT}`;
    ctx.fillText('GAME OVER', ARENA.width / 2, 220);
    ctx.shadowBlur = 0;
    ctx.font = `bold 24px ${FONT}`;
    ctx.fillStyle = COLORS.text;
    ctx.fillText(s.deathCause, ARENA.width / 2, 272);
    ctx.font = `30px ${FONT}`;
    ctx.fillText(`FINAL SCORE  ${fmtScore(s.finalScore)}`, ARENA.width / 2, 340);
    ctx.font = `22px ${FONT}`;
    ctx.fillStyle = COLORS.dimText;
    ctx.fillText(`WAVE ${s.finalWave}      KILLS ${s.kills}      BEST COMBO x${s.bestCombo.toFixed(2)}`, ARENA.width / 2, 384);
    if (s.newBest) {
      ctx.font = `bold 26px ${FONT}`;
      ctx.fillStyle = COLORS.gold;
      ctx.shadowColor = COLORS.gold;
      ctx.shadowBlur = 12;
      ctx.fillText('NEW BEST!', ARENA.width / 2, 436);
      ctx.shadowBlur = 0;
    }
    ctx.font = `bold 24px ${FONT}`;
    ctx.fillStyle = COLORS.text;
    ctx.fillText('PRESS R TO FLY AGAIN', ARENA.width / 2, 500);
    ctx.restore();
  }

  return {
    draw(s) {
      ctx.save();
      ctx.fillStyle = COLORS.background;
      ctx.fillRect(0, 0, ARENA.width, ARENA.height);
      drawStars(s.stars, s.time);
      drawGrid();
      if (s.mode === 'title') {
        drawTitle(s);
      } else {
        for (const b of s.bullets) drawBullet(b);
        for (const e of s.enemies) drawEnemy(e, s.time);
        drawPlayer(s.player, s.time);
        drawParticles(s.particles);
        drawPopups(s.popups);
        drawHud(s);
        if (s.mode === 'paused') drawPaused();
        if (s.mode === 'over') drawGameOver(s);
      }
      ctx.restore();
    },
  };
}
