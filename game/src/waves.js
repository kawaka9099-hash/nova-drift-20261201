// Wave director: what spawns, in what order, and how fast. Each wave is a
// shuffled deck of enemy kinds dealt from the edges; later waves deal more
// cards, faster, and unlock the nastier kinds. A wave ends when the deck is
// empty and the arena is clear, and pays a clear bonus.

import { WAVES } from './config.js';
import { makeEnemy, spawnEdgePosition } from './entities.js';

const UNLOCKS = [
  { wave: 1, kinds: ['drifter'] },
  { wave: 2, kinds: ['drifter', 'darter'] },
  { wave: 3, kinds: ['drifter', 'darter', 'splitter'] },
  { wave: 5, kinds: ['drifter', 'darter', 'splitter', 'orbiter'] },
];

export function kindsForWave(wave) {
  let kinds = UNLOCKS[0].kinds;
  for (const u of UNLOCKS) if (wave >= u.wave) kinds = u.kinds;
  return kinds;
}

export function waveSize(wave) {
  return WAVES.baseCount + (wave - 1) * WAVES.perWave;
}

export function spawnIntervalForWave(wave) {
  return Math.max(
    WAVES.minSpawnInterval,
    WAVES.spawnInterval * Math.pow(WAVES.spawnSpeedup, wave - 1),
  );
}

export function waveClearBonus(wave) {
  return WAVES.waveClearBonus + wave * 100;
}

// Build the wave's deck: a shuffled list of enemy kinds, weighted so the
// early waves teach one kind at a time and later waves mix them all.
export function buildDeck(wave, rng) {
  const kinds = kindsForWave(wave);
  const size = waveSize(wave);
  const weights = { drifter: 4, darter: 3, splitter: 2, orbiter: 2 };
  const deck = [];
  for (let i = 0; i < size; i++) {
    let total = 0;
    for (const k of kinds) total += weights[k];
    let roll = rng() * total;
    let chosen = kinds[0];
    for (const k of kinds) {
      roll -= weights[k];
      if (roll <= 0) { chosen = k; break; }
    }
    deck.push(chosen);
  }
  // Shuffle so the wave never deals the same kind twice in a row for long.
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function createWaveDirector() {
  return {
    wave: 0,
    deck: [],
    spawnTimer: 0,
    breather: 0,
    active: false,
  };
}

export function startWave(director, wave, rng) {
  director.wave = wave;
  director.deck = buildDeck(wave, rng);
  director.spawnTimer = 0.4;
  director.breather = 0;
  director.active = true;
}

// Deal one enemy per tick of the spawn timer. Returns the enemy, or null.
export function updateWaveDirector(director, rng, wave, dt) {
  if (!director.active || director.deck.length === 0) return null;
  director.spawnTimer -= dt;
  if (director.spawnTimer > 0) return null;
  director.spawnTimer = spawnIntervalForWave(wave);
  const kind = director.deck.shift();
  const pos = spawnEdgePosition(rng);
  return makeEnemy(kind, pos.x, pos.y, rng, wave);
}

export function waveIsCleared(director, enemyCount) {
  return director.active && director.deck.length === 0 && enemyCount === 0;
}
