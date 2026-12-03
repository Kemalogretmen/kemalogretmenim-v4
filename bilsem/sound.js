(function (root) {
  'use strict';

  const PREF_KEY = 'kemal-bilsem-audio-v2';
  let prefs = { sfx: true, voice: true };
  try {
    const saved = JSON.parse(localStorage.getItem(PREF_KEY));
    if (saved && typeof saved === 'object') {
      prefs.sfx = saved.sfx !== false;
      prefs.voice = saved.voice !== false;
    }
  } catch {}

  let audioCtx = null;

  function savePrefs() {
    try { localStorage.setItem(PREF_KEY, JSON.stringify(prefs)); } catch {}
  }

  function ensureAudio() {
    if (!prefs.sfx) return null;
    try {
      const Ctx = root.AudioContext || root.webkitAudioContext;
      if (!Ctx) return null;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      return audioCtx;
    } catch {
      return null;
    }
  }

  function tone(freq, duration, type = 'sine', gainVal = 0.08, delay = 0) {
    const ctx = ensureAudio();
    if (!ctx) return;
    try {
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(gainVal, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {}
  }

  const sfx = {
    select() {
      tone(587.33, 0.08, 'triangle', 0.07, 0);
      tone(880, 0.1, 'sine', 0.055, 0.045);
    },
    next() {
      tone(523.25, 0.07, 'sine', 0.06, 0);
      tone(659.25, 0.09, 'sine', 0.06, 0.05);
    },
    start() {
      tone(440, 0.1, 'sine', 0.07, 0);
      tone(554.37, 0.1, 'sine', 0.07, 0.09);
      tone(659.25, 0.16, 'triangle', 0.08, 0.18);
    },
    tick() {
      tone(740, 0.045, 'sine', 0.045, 0);
    },
    memoryHide() {
      tone(660, 0.09, 'triangle', 0.07, 0);
      tone(493.88, 0.14, 'sine', 0.07, 0.08);
    },
    finish() {
      tone(523.25, 0.11, 'triangle', 0.08, 0);
      tone(659.25, 0.11, 'triangle', 0.08, 0.1);
      tone(783.99, 0.12, 'triangle', 0.08, 0.2);
      tone(1046.5, 0.28, 'sine', 0.09, 0.31);
    }
  };

  function stopVoice() {
    try {
      if (root.speechSynthesis) root.speechSynthesis.cancel();
    } catch {}
  }

  function pickTurkishVoice() {
    try {
      const voices = root.speechSynthesis?.getVoices?.() || [];
      return voices.find(v => /^tr[-_]/i.test(v.lang)) || voices.find(v => /turk/i.test(v.name)) || null;
    } catch {
      return null;
    }
  }

  function speak(text, force = false) {
    if (!text) return;
    if (!force && !prefs.voice) return;
    try {
      if (!root.speechSynthesis || typeof root.SpeechSynthesisUtterance !== 'function') return;
      root.speechSynthesis.cancel();
      const clean = String(text).replace(/\(\?\)/g, 'soru işareti').replace(/\?/g, '');
      const u = new root.SpeechSynthesisUtterance(clean);
      u.lang = 'tr-TR';
      u.rate = 0.94;
      u.pitch = 1.04;
      const trVoice = pickTurkishVoice();
      if (trVoice) u.voice = trVoice;
      root.speechSynthesis.speak(u);
    } catch {}
  }

  const api = {
    sfx,
    speak,
    stopVoice,
    isSfxEnabled: () => prefs.sfx,
    isVoiceEnabled: () => prefs.voice,
    setSfx(enabled) {
      prefs.sfx = !!enabled;
      savePrefs();
    },
    setVoice(enabled) {
      prefs.voice = !!enabled;
      if (!prefs.voice) stopVoice();
      savePrefs();
    }
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BilsemSound = api;
})(globalThis);
