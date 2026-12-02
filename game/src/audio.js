// Synthesized sound, all WebAudio, no audio files: laser zaps, explosions,
// pickup arpeggios, wave fanfares and a quiet pulsing bass line that keeps
// the arcade cabinet humming. Created lazily on the first user gesture so
// autoplay rules never block it; M toggles mute.

export function createAudio() {
  let ctx = null;
  let muted = false;
  let musicTimer = null;
  let bassStep = 0;
  const bassLine = [55, 0, 55, 65.41, 55, 0, 49, 58.27]; // A1 C2 A1 G1, 8 steps

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    return ctx;
  }

  function unlock() {
    const c = ensure();
    if (c && c.state === 'suspended') void c.resume();
    startMusic();
  }

  function tone(freq, dur, type, vol, slideTo, delay = 0) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noise(dur, vol, filterFreq, delay = 0) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime + delay;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = c.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(gain).connect(c.destination);
    src.start(t0);
  }

  function startMusic() {
    if (musicTimer || !ctx) return;
    musicTimer = window.setInterval(() => {
      if (muted || !ctx) return;
      const freq = bassLine[bassStep % bassLine.length];
      bassStep++;
      if (freq > 0) tone(freq, 0.22, 'triangle', 0.05);
      if (bassStep % 8 === 4) tone(220, 0.1, 'sine', 0.02);
    }, 210);
  }

  return {
    unlock,
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() {
      return muted;
    },
    shoot() {
      tone(880, 0.09, 'square', 0.06, 220);
    },
    explosion(big = false) {
      noise(big ? 0.5 : 0.28, big ? 0.35 : 0.2, big ? 900 : 1400);
      tone(big ? 160 : 220, big ? 0.4 : 0.22, 'sawtooth', 0.12, 40);
    },
    hit() {
      noise(0.35, 0.3, 700);
      tone(140, 0.4, 'sawtooth', 0.18, 38);
    },
    pickup(kind) {
      if (kind === 'shard') {
        tone(1320, 0.08, 'sine', 0.08, 1760);
      } else if (kind === 'overdrive') {
        tone(523, 0.09, 'square', 0.09);
        tone(659, 0.09, 'square', 0.09, undefined, 0.07);
        tone(784, 0.14, 'square', 0.09, undefined, 0.14);
      } else if (kind === 'shield') {
        tone(392, 0.12, 'triangle', 0.1);
        tone(587, 0.16, 'triangle', 0.1, undefined, 0.09);
      } else {
        tone(440, 0.1, 'sine', 0.09);
        tone(880, 0.14, 'sine', 0.09, undefined, 0.08);
      }
    },
    waveClear() {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, 'triangle', 0.1, undefined, i * 0.08));
    },
    gameOver() {
      [392, 330, 262, 196].forEach((f, i) => tone(f, 0.32, 'sawtooth', 0.1, undefined, i * 0.16));
    },
    comboLost() {
      tone(330, 0.15, 'square', 0.06, 165);
    },
  };
}
