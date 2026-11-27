// Sound made from oscillators alone: an engine hum that follows the
// throttle, a two-note chime for a ring, a low thud for a crash.
// Everything is guarded — a browser that refuses audio never breaks the game.

export function createAudio() {
  let ctx = null;
  let engine = null;
  let engineGain = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      engine = ctx.createOscillator();
      engine.type = 'sawtooth';
      engine.frequency.value = 62;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engine.connect(filter).connect(engineGain).connect(ctx.destination);
      engine.start();
      return true;
    } catch {
      return false;
    }
  }

  return {
    unlock() { ensure(); if (ctx && ctx.state === 'suspended') ctx.resume(); },
    setMuted(m) { muted = m; if (engineGain) engineGain.gain.value = 0; },
    engine(throttle, flying) {
      if (!ctx || !engine || muted) return;
      const target = flying ? 0.028 + throttle * 0.05 : 0;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.12);
      engine.frequency.setTargetAtTime(55 + throttle * 65, ctx.currentTime, 0.12);
    },
    chime() {
      if (!ensure() || muted) return;
      const t = ctx.currentTime;
      for (const [freq, at] of [[880, 0], [1318, 0.09]]) {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        o.frequency.value = freq;
        g.gain.setValueAtTime(0.12, t + at);
        g.gain.exponentialRampToValueAtTime(0.001, t + at + 0.34);
        o.connect(g).connect(ctx.destination);
        o.start(t + at);
        o.stop(t + at + 0.36);
      }
    },
    thud() {
      if (!ensure() || muted) return;
      const t = ctx.currentTime;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(120, t);
      o.frequency.exponentialRampToValueAtTime(34, t + 0.3);
      g.gain.setValueAtTime(0.22, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + 0.36);
    },
  };
}
