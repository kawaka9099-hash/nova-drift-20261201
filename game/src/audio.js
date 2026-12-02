// NOVA DRIFT — sound, synthesized, no audio files.
// Every effect is an oscillator or a burst of filtered noise shaped by a
// gain envelope; the music is a sixteen-step loop of a bass line and a
// sparse sparkle line. Nothing here throws when there is no audio device:
// if the browser has no AudioContext, or the player has not interacted
// yet, every call is a silent no-op and the game carries on.

const BASS_LINE = [55, 0, 55, 65.41, 0, 49, 0, 58.27, 55, 0, 55, 65.41, 82.41, 0, 73.42, 0];
const SPARK_LINE = [440, 0, 523.25, 0, 659.25, 0, 523.25, 0, 440, 0, 587.33, 0, 659.25, 0, 783.99, 0];

export function createAudio() {
  let ctx = null;
  let master = null;
  let musicBus = null;
  let muted = false;
  let musicTimer = null;
  let step = 0;

  function ensure() {
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return false;
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = muted ? 0 : 0.5;
        master.connect(ctx.destination);
        musicBus = ctx.createGain();
        musicBus.gain.value = 0.14;
        musicBus.connect(master);
      } catch {
        ctx = null;
        return false;
      }
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return true;
  }

  function tone(freq, freqEnd, dur, type, vol, bus) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (freqEnd && freqEnd !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(freqEnd, 1), t0 + dur);
    }
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(bus || master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, cutoff) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
  }

  function playStep() {
    if (!ctx || muted) return;
    const bass = BASS_LINE[step % BASS_LINE.length];
    if (bass) tone(bass, bass, 0.16, 'triangle', 0.5, musicBus);
    const spark = SPARK_LINE[step % SPARK_LINE.length];
    if (spark && step % 2 === 0) tone(spark, spark, 0.1, 'sine', 0.2, musicBus);
    step += 1;
  }

  return {
    ensure,
    isMuted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    shoot() {
      tone(920, 240, 0.08, 'square', 0.1);
    },
    explosion(big) {
      noise(big ? 0.5 : 0.25, big ? 0.5 : 0.3, big ? 900 : 1400);
      tone(170, 42, big ? 0.4 : 0.25, 'sine', 0.4);
    },
    playerHit() {
      noise(0.4, 0.5, 700);
      tone(220, 55, 0.4, 'sawtooth', 0.3);
    },
    shieldBreak() {
      tone(1200, 300, 0.25, 'triangle', 0.3);
      noise(0.2, 0.25, 2400);
    },
    shieldReady() {
      tone(660, 990, 0.14, 'sine', 0.2);
    },
    powerup() {
      tone(523.25, 523.25, 0.09, 'square', 0.14);
      setTimeout(() => tone(783.99, 783.99, 0.12, 'square', 0.14), 90);
    },
    waveClear() {
      tone(392, 392, 0.1, 'triangle', 0.2);
      setTimeout(() => tone(523.25, 523.25, 0.1, 'triangle', 0.2), 100);
      setTimeout(() => tone(659.25, 659.25, 0.16, 'triangle', 0.2), 200);
    },
    gameOver() {
      tone(392, 392, 0.22, 'sawtooth', 0.2);
      setTimeout(() => tone(311, 311, 0.22, 'sawtooth', 0.2), 220);
      setTimeout(() => tone(233, 116, 0.5, 'sawtooth', 0.22), 440);
    },
    startMusic() {
      if (!ctx || musicTimer !== null) return;
      step = 0;
      musicTimer = window.setInterval(playStep, 150);
    },
    stopMusic() {
      if (musicTimer !== null) {
        window.clearInterval(musicTimer);
        musicTimer = null;
      }
    },
  };
}
