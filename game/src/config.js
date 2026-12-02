// NOVA DRIFT — tuning constants.
// Every number that sets the feel of the game lives in this one file: the
// arena size, the wave director's pacing, the ship's handling, each enemy
// kind's body and worth, the combo ladder, the shield and the overdrive.
// The loop, the entities and the renderer read these; nothing else in the
// game hard-codes a balance number.

export const ARENA = {
  width: 1280,
  height: 720,
};

export const WAVES = {
  baseCount: 6,
  perWave: 3,
  spawnInterval: 0.85,
  minSpawnInterval: 0.32,
  spawnSpeedup: 0.92,
  waveClearBonus: 250,
};

export const PLAYER = {
  radius: 14,
  accel: 1500,
  maxSpeed: 340,
  drag: 2.6,
  fireInterval: 0.16,
  overdriveFireInterval: 0.07,
  bulletSpeed: 640,
  bulletRadius: 4,
  startLives: 3,
  respawnGrace: 2.0,
  trailEvery: 0.03,
};

export const COMBO = {
  window: 3.0,
  step: 0.25,
  max: 3.5,
  dangerRadius: 130,
  dangerBonus: 0.5,
};

export const SHIELD = {
  rearmDelay: 18,
};

export const OVERDRIVE = {
  duration: 5.0,
  killsToCharge: 10,
};

export const ENEMIES = {
  drifter: { radius: 22, speed: 55, hp: 1, score: 100, color: '#ff2d78', wobble: 46 },
  darter: { radius: 16, speed: 95, hp: 1, score: 150, color: '#ffb020', chargeSpeed: 540, telegraph: 0.9, chargeTime: 0.45, recoverTime: 0.7 },
  splitter: { radius: 26, speed: 42, hp: 2, score: 200, color: '#b967ff', minis: 3 },
  orbiter: { radius: 18, speed: 120, hp: 1, score: 150, color: '#37e0ff', orbitRadius: 170 },
  mini: { radius: 9, speed: 215, hp: 1, score: 50, color: '#ff5d8f' },
};

// Enemies get a little faster every wave so the late game keeps pressing.
export const ENEMY_SPEED_PER_WAVE = 0.06;

export const COLORS = {
  background: '#04050e',
  grid: 'rgba(80, 120, 255, 0.07)',
  player: '#37ffc4',
  playerCore: '#eafff6',
  bullet: '#e8fff6',
  text: '#dfe9ff',
  dimText: '#7d8db3',
  popup: '#ffffff',
  danger: '#ff5d5d',
  gold: '#ffd166',
  shield: '#37e0ff',
};
