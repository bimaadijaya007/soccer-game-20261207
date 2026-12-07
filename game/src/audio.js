// Every sound is synthesised with WebAudio at play time: no audio files are
// shipped, so the game loads nothing over the network and stays silent until
// the first gesture creates the audio context.

export function createAudio() {
  let context = null;
  let muted = false;
  let cheerGain = null;

  function ensure() {
    if (context) {
      if (context.state === 'suspended') void context.resume();
      return context;
    }
    const AudioContext = window.AudioContext ?? window.webkitAudioContext;
    if (!AudioContext) return null;
    context = new AudioContext();
    return context;
  }

  /** Short noise burst through a band-pass filter (a kick thump, a crowd swell). */
  function noiseBurst(ctx, { duration, frequency, gain, type = 'bandpass', when = 0 }) {
    const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    const amp = ctx.createGain();
    const start = ctx.currentTime + when;
    amp.gain.setValueAtTime(gain, start);
    amp.gain.exponentialRampToValueAtTime(0.001, start + duration);
    source.connect(filter).connect(amp).connect(ctx.destination);
    source.start(start);
    source.stop(start + duration);
  }

  /** A sine tone with a pitch slide (whistle, horn, UI blip). */
  function tone(ctx, { from, to, duration, gain, type = 'sine', when = 0 }) {
    const osc = ctx.createOscillator();
    osc.type = type;
    const start = ctx.currentTime + when;
    osc.frequency.setValueAtTime(from, start);
    if (to !== from) osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), start + duration);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(gain, start);
    amp.gain.exponentialRampToValueAtTime(0.001, start + duration);
    osc.connect(amp).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration);
  }

  return {
    /** Call from the first user gesture so later sounds are allowed to play. */
    unlock() {
      ensure();
    },
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (muted && cheerGain) {
        try {
          cheerGain.gain.setTargetAtTime(0, context.currentTime, 0.05);
        } catch {
          // The crowd loop was never started.
        }
      }
      return muted;
    },
    click() {
      if (muted) return;
      const ctx = ensure();
      if (!ctx) return;
      tone(ctx, { from: 660, to: 520, duration: 0.07, gain: 0.12, type: 'triangle' });
    },
    kick(power = 1) {
      if (muted) return;
      const ctx = ensure();
      if (!ctx) return;
      noiseBurst(ctx, { duration: 0.09, frequency: 320, gain: 0.5 * power, type: 'lowpass' });
      tone(ctx, { from: 150, to: 60, duration: 0.1, gain: 0.4 * power });
    },
    bounce() {
      if (muted) return;
      const ctx = ensure();
      if (!ctx) return;
      tone(ctx, { from: 220, to: 140, duration: 0.06, gain: 0.12 });
    },
    whistle(blasts = 1) {
      if (muted) return;
      const ctx = ensure();
      if (!ctx) return;
      for (let i = 0; i < blasts; i += 1) {
        const when = i * 0.35;
        tone(ctx, { from: 2350, to: 2250, duration: 0.28, gain: 0.16, type: 'square', when });
      }
      if (blasts > 1) tone(ctx, { from: 2350, to: 2100, duration: 0.55, gain: 0.18, type: 'square', when: blasts * 0.35 });
    },
    goalCheer() {
      if (muted) return;
      const ctx = ensure();
      if (!ctx) return;
      // The crowd: a rising wash of noise, then a low horn chord for the goal.
      noiseBurst(ctx, { duration: 1.6, frequency: 900, gain: 0.32 });
      noiseBurst(ctx, { duration: 1.2, frequency: 1600, gain: 0.18, when: 0.15 });
      tone(ctx, { from: 196, to: 196, duration: 0.7, gain: 0.14, type: 'sawtooth' });
      tone(ctx, { from: 294, to: 294, duration: 0.7, gain: 0.12, type: 'sawtooth' });
      tone(ctx, { from: 392, to: 392, duration: 0.7, gain: 0.1, type: 'sawtooth' });
    },
    save() {
      if (muted) return;
      const ctx = ensure();
      if (!ctx) return;
      noiseBurst(ctx, { duration: 0.5, frequency: 700, gain: 0.2 });
      tone(ctx, { from: 520, to: 780, duration: 0.18, gain: 0.12, type: 'triangle' });
    },
  };
}
