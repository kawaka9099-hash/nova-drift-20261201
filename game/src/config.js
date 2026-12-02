// NOVA DRIFT — every number a designer would tune, in one place.
// Arena size, ship feel, enemy stats, wave growth, scoring and pickups.
// Change a value here and the whole game follows; nothing else hard-codes
// a tuning number.

export const ARENA = { width: 960, height: 640 };

export const PALETTE = {
  background: '#05060f',
  grid: 'rgba(64, 224, 255, 0.07)',
  star: '#cfe9ff',
  player: '#3dffb8',
  playerGlow: '#00ff9d',
  bullet: '#ffe45e',
  drifter: '#ff5da2',
  darter: '#ff9f1c',
  splitter: '#37c8ff',
  mini: '#7de3ff',
  orbiter: '#c77dff',
  shard: '#ffe45e',
  overdrive: '#ff5d5d',
  shield: '#3dffb8',
  magnet: '#ff8ef5',
  text: '#eaf6ff',
  dim: '#8fa8c8',
  danger: '#ff4d6d',
};

export const SHIP = {
  radius: 14,
  accel: 1500,
  maxSpeed: 340,
  drag: 0.9, // velocity kept per frame at 60fps, applied as drag^(dt*60)
  turnRate: 9, // radians per second the nose swings toward the mouse
  fireInterval: 0.13,
  overdriveInterval: 0.06,
  bulletSpeed: 700,
  invulnerableSeconds: 2.5,
  startLives: 3,
};

export const ENEMIES = {
  drifter: { radius: 20, hp: 1, speed: 55, score: 100, color: PALETTE.drifter },
  darter: { radius: 15, hp: 1, speed: 95, chargeSpeed: 330, score: 150, color: PALETTE.darter },
  splitter: { radius: 26, hp: 2, speed: 45, score: 200, color: PALETTE.splitter },
  mini: { radius: 10, hp: 1, speed: 150, score: 50, color: PALETTE.mini },
  orbiter: { radius: 17, hp: 2, speed: 120, orbitRadius: 170, score: 250, color: PALETTE.orbiter },
};

export const WAVES = {
  baseCount: 6, // enemies dealt in wave 1
  perWave: 3, // extra enemies each later wave
  spawnInterval: 0.7, // seconds between spawns in wave 1
  minSpawnInterval: 0.28,
  spawnSpeedup: 0.94, // spawn interval multiplier per wave
  waveClearBonus: 500, // plus 100 per wave number
  breatherSeconds: 2.2, // pause between clearing a wave and the next one
};

export const SCORING = {
  closeRange: 130, // px: a kill closer than this pays the danger bonus
  dangerBonus: 50, // percent extra on a close-range kill
  comboWindow: 3.0, // seconds a kill chain stays alive
  comboStep: 0.25, // multiplier grows 0.25 per chained kill
  comboCap: 4.0,
  shardValue: 25,
  pickupDropChance: 0.16,
};

export const PICKUPS = {
  overdriveSeconds: 8,
  magnetRadius: 260,
  magnetSeconds: 10,
};

export const TEXT = {
  title: 'NOVA DRIFT',
  tagline: 'HOLD THE RING. RIDE THE DRIFT.',
  howTo: [
    'WASD / ARROWS — fly your dart',
    'MOUSE — aim      CLICK / SPACE — fire',
    'Kills close up pay DANGER BONUS · chain kills to raise the COMBO',
    'Grab shards and power cells · 3 ships · no second chances',
  ],
  startPrompt: 'CLICK OR PRESS ENTER TO LAUNCH',
  gameOver: 'GAME OVER',
  restartPrompt: 'PRESS R OR ENTER — INSTANT RELAUNCH',
  paused: 'PAUSED — P TO RESUME',
};
