// audio.js — Procedural Web Audio Sound Effects for Sindirim Sistemi 3D

const SoundFX = (() => {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (muted) return null;
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) ctx = new AC();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, dur, type = 'sine', gain = 0.08, delay = 0, freqEnd = null) {
    const c = ensure();
    if (!c) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + dur);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gain, now + Math.min(0.018, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  return {
    isMuted: () => muted,
    toggleMute: () => {
      muted = !muted;
      return muted;
    },
    click: () => tone(620, 0.06, 'sine', 0.05, 0, 740),
    selectOrgan: () => {
      tone(440, 0.11, 'triangle', 0.06, 0, 587);
      tone(660, 0.14, 'sine', 0.045, 0.05, 880);
    },
    stepNext: () => {
      tone(523.25, 0.09, 'sine', 0.055, 0);
      tone(659.25, 0.12, 'sine', 0.055, 0.06);
    },
    enzymeSparkle: () => {
      tone(880, 0.09, 'sine', 0.04, 0, 1175);
      tone(1175, 0.11, 'sine', 0.035, 0.06, 1568);
    },
    dropLiquid: () => {
      tone(320, 0.09, 'sine', 0.06, 0, 680);
    },
    correct: () => {
      tone(523.25, 0.11, 'triangle', 0.07, 0);
      tone(659.25, 0.11, 'triangle', 0.07, 0.08);
      tone(783.99, 0.18, 'triangle', 0.075, 0.16);
    },
    wrong: () => {
      tone(240, 0.14, 'sawtooth', 0.045, 0, 190);
      tone(195, 0.18, 'sawtooth', 0.04, 0.11, 155);
    },
    fanfare: () => {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, i) => tone(n, 0.22, 'triangle', 0.07, i * 0.09));
    },
  };
})();
