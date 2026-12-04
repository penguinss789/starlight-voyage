// Synthesised sounds only — no audio files. Every effect is a few WebAudio
// oscillators shaped by gain envelopes, created lazily on the first user
// gesture (browsers block audio before one). Mute is a toggle the HUD shows.

/** Short blip shapes: [frequency, seconds, kind, gain]. */
const SOUNDS = {
  scan: [[880, 0.09, 'sine', 0.16], [1320, 0.12, 'sine', 0.14]],
  collect: [[523, 0.1, 'triangle', 0.2], [659, 0.1, 'triangle', 0.2], [784, 0.16, 'triangle', 0.2]],
  dock: [[220, 0.18, 'sine', 0.14], [330, 0.22, 'sine', 0.12]],
  warning: [[440, 0.12, 'square', 0.07], [440, 0.12, 'square', 0.07]],
  wreck: [[196, 0.2, 'sine', 0.18], [147, 0.3, 'sine', 0.16]],
  fanfare: [[523, 0.14, 'triangle', 0.2], [659, 0.14, 'triangle', 0.2], [784, 0.14, 'triangle', 0.2], [1047, 0.3, 'triangle', 0.22]],
  stranded: [[110, 0.5, 'sawtooth', 0.1], [82, 0.7, 'sawtooth', 0.1]],
  click: [[660, 0.05, 'sine', 0.1]],
};

export function createAudio() {
  let context = null;
  let muted = false;
  let warned = false;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      context = null;
    }
    return context;
  }

  function tone(freq, seconds, kind, gain, when) {
    const ctx = ensure();
    if (!ctx || muted) return;
    try {
      const osc = ctx.createOscillator();
      const amp = ctx.createGain();
      osc.type = kind;
      osc.frequency.value = freq;
      amp.gain.setValueAtTime(0, ctx.currentTime + when);
      amp.gain.linearRampToValueAtTime(gain, ctx.currentTime + when + 0.01);
      amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + when + seconds);
      osc.connect(amp);
      amp.connect(ctx.destination);
      osc.start(ctx.currentTime + when);
      osc.stop(ctx.currentTime + when + seconds + 0.05);
    } catch {
      // Audio is decoration: a failure never stops the game.
    }
  }

  return {
    /** Call from any user gesture so the browser unlocks audio. */
    unlock() {
      const ctx = ensure();
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    play(name) {
      const notes = SOUNDS[name];
      if (!notes) return;
      let when = 0;
      for (const [freq, seconds, kind, gain] of notes) {
        tone(freq, seconds, kind, gain, when);
        when += seconds * 0.85;
      }
    },
    /** The low-fuel warning, at most once every few seconds. */
    warn() {
      if (warned) return;
      warned = true;
      this.play('warning');
      window.setTimeout(() => { warned = false; }, 4000);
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
