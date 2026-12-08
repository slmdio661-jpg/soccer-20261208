/**
 * Procedural Web Audio synthesizer for night-cage 5-a-side sound effects.
 * Zero external audio files; gracefully no-ops when muted or before user gesture.
 */

export function createAudioEngine() {
  let ctx = null;
  let noiseBuffer = null;
  let muted = false;

  function ensureContext() {
    if (muted) return null;
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    if (!ctx) {
      try {
        ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    if (!noiseBuffer && ctx) {
      const length = Math.floor(ctx.sampleRate * 0.6);
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      // Deterministic LCG noise for clean procedural percussion/crowd hiss.
      let seed = 1337;
      for (let i = 0; i < length; i += 1) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        data[i] = (seed / 4294967296) * 2 - 1;
      }
      noiseBuffer = buffer;
    }
    return ctx;
  }

  function unlock() {
    ensureContext();
  }

  function playKick(power = 0.7, isCurled = false) {
    const audio = ensureContext();
    if (!audio) return;
    const now = audio.currentTime;
    const strength = Math.max(0.25, Math.min(1, power));

    // Low leather thump
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(165 + strength * 75, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.12);
    gain.gain.setValueAtTime(0.28 * strength, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + 0.15);

    // Crisp instep snap
    if (noiseBuffer) {
      const src = audio.createBufferSource();
      src.buffer = noiseBuffer;
      const filter = audio.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(isCurled ? 1900 : 1200, now);
      filter.Q.setValueAtTime(1.6, now);
      const nGain = audio.createGain();
      nGain.gain.setValueAtTime(0.14 * strength, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      src.connect(filter);
      filter.connect(nGain);
      nGain.connect(audio.destination);
      src.start(now);
      src.stop(now + 0.09);
    }
  }

  function playPass(isThrough = false) {
    const audio = ensureContext();
    if (!audio) return;
    const now = audio.currentTime;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isThrough ? 240 : 195, now);
    osc.frequency.exponentialRampToValueAtTime(64, now + 0.075);
    gain.gain.setValueAtTime(0.17, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  function playBounce(intensity = 0.5) {
    const audio = ensureContext();
    if (!audio) return;
    const now = audio.currentTime;
    const amp = Math.max(0.08, Math.min(0.9, intensity));
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(125 + amp * 40, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.07);
    gain.gain.setValueAtTime(0.11 * amp, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  function playCageHit(intensity = 0.6) {
    const audio = ensureContext();
    if (!audio || !noiseBuffer) return;
    const now = audio.currentTime;
    const amp = Math.max(0.15, Math.min(1, intensity));

    // Metallic chain-link rattle
    const src = audio.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = audio.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2400, now);
    filter.Q.setValueAtTime(3.2, now);
    const gain = audio.createGain();
    gain.gain.setValueAtTime(0.15 * amp, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(audio.destination);
    src.start(now);
    src.stop(now + 0.18);
  }

  function playPostClang(intensity = 0.8) {
    const audio = ensureContext();
    if (!audio) return;
    const now = audio.currentTime;
    const amp = Math.max(0.25, Math.min(1, intensity));

    for (const [freq, dur, vol] of [
      [540, 0.36, 0.2],
      [818, 0.28, 0.14],
      [1340, 0.2, 0.08],
    ]) {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(vol * amp, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    }
  }

  function playTackle() {
    const audio = ensureContext();
    if (!audio || !noiseBuffer) return;
    const now = audio.currentTime;
    const src = audio.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = audio.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(950, now);
    filter.frequency.exponentialRampToValueAtTime(260, now + 0.14);
    const gain = audio.createGain();
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(audio.destination);
    src.start(now);
    src.stop(now + 0.16);
  }

  function playSave() {
    const audio = ensureContext();
    if (!audio) return;
    const now = audio.currentTime;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.11);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  function playWhistle(kind = 'kickoff') {
    const audio = ensureContext();
    if (!audio) return;
    const now = audio.currentTime;
    const blasts =
      kind === 'fulltime'
        ? [
            [0, 0.18],
            [0.24, 0.18],
            [0.48, 0.44],
          ]
        : kind === 'halftime'
          ? [
              [0, 0.22],
              [0.3, 0.34],
            ]
          : [[0, 0.26]];

    for (const [offset, dur] of blasts) {
      const start = now + offset;
      const osc = audio.createOscillator();
      const lfo = audio.createOscillator();
      const lfoGain = audio.createGain();
      const gain = audio.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(2780, start);
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(34, start);
      lfoGain.gain.setValueAtTime(115, start);

      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.11, start + 0.025);
      gain.gain.setValueAtTime(0.1, start + Math.max(0.04, dur - 0.05));
      gain.gain.exponentialRampToValueAtTime(0.001, start + dur);

      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start(start);
      lfo.start(start);
      osc.stop(start + dur + 0.02);
      lfo.stop(start + dur + 0.02);
    }
  }

  function playGoalCheer() {
    const audio = ensureContext();
    if (!audio) return;
    const now = audio.currentTime;

    // Street-cage crowd surge
    if (noiseBuffer) {
      const src = audio.createBufferSource();
      src.buffer = noiseBuffer;
      const filter = audio.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(750, now);
      filter.frequency.linearRampToValueAtTime(1350, now + 0.32);
      filter.Q.setValueAtTime(1.1, now);
      const gain = audio.createGain();
      gain.gain.setValueAtTime(0.01, now);
      gain.gain.linearRampToValueAtTime(0.18, now + 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(audio.destination);
      src.start(now);
      src.stop(now + 0.6);
    }

    // Short celebratory horn triad
    for (const [freq, delay] of [
      [392, 0.02],
      [493.88, 0.1],
      [587.33, 0.18],
    ]) {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = 'sawtooth';
      const lp = audio.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1400, now + delay);
      osc.frequency.setValueAtTime(freq, now + delay);
      gain.gain.setValueAtTime(0.001, now + delay);
      gain.gain.linearRampToValueAtTime(0.06, now + delay + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.36);
      osc.connect(lp);
      lp.connect(gain);
      gain.connect(audio.destination);
      osc.start(now + delay);
      osc.stop(now + delay + 0.38);
    }
  }

  return {
    unlock,
    playKick,
    playPass,
    playBounce,
    playCageHit,
    playPostClang,
    playTackle,
    playSave,
    playWhistle,
    playGoalCheer,
    setMuted(value) {
      muted = Boolean(value);
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
  };
}
