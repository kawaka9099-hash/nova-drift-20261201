// Bootstrap: size the canvas to the arena, letterbox it into the window so
// the game never stretches, then hand the canvas to the game.

import { ARENA } from './config.js';
import { createGame } from './game.js';

const canvas = document.getElementById('game');
canvas.width = ARENA.width;
canvas.height = ARENA.height;

function fit() {
  const scale = Math.min(window.innerWidth / ARENA.width, window.innerHeight / ARENA.height);
  canvas.style.width = `${Math.floor(ARENA.width * scale)}px`;
  canvas.style.height = `${Math.floor(ARENA.height * scale)}px`;
}

window.addEventListener('resize', fit);
fit();

const game = createGame(canvas);

// The status line mirrors the game for screen readers, updated twice a second.
const status = document.getElementById('status');
window.setInterval(() => {
  const s = game.state;
  const modeText = s.mode === 'title'
    ? 'Nova Drift title screen. Press Enter to launch.'
    : s.mode === 'over'
      ? `Game over. Final score ${s.finalScore}, wave ${s.finalWave}. Press R to play again.`
      : s.mode === 'paused'
        ? 'Paused.'
        : `Score ${s.score}, wave ${s.wave}, ${s.lives} ships left.`;
  status.textContent = modeText;
}, 500);
