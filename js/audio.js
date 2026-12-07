// Zero-cost Web Audio API sound effects (no external audio files required)
(function (global) {
  let ctx = null;
  let muted = false;

  function ensureCtx() {
    if (muted) return null;
    if (!ctx && (global.AudioContext || global.webkitAudioContext)) {
      const Ctx = global.AudioContext || global.webkitAudioContext;
      ctx = new Ctx();
    }
    if (ctx && ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, duration, type = "sine", delay = 0, gainVal = 0.12) {
    const audio = ensureCtx();
    if (!audio) return;
    const now = audio.currentTime + delay;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  global.FFK_AUDIO = {
    isMuted: () => muted,
    toggleMute: () => { muted = !muted; return muted; },
    playCorrect: () => { tone(523.25, 0.12, "triangle", 0); tone(659.25, 0.18, "triangle", 0.1); },
    playWrong: () => { tone(220, 0.18, "sawtooth", 0, 0.08); tone(165, 0.25, "sawtooth", 0.14, 0.08); },
    playCoin: () => { tone(987.77, 0.08, "sine", 0); tone(1318.51, 0.2, "sine", 0.08); },
    playStep: () => { tone(440, 0.05, "sine", 0, 0.06); },
    playFanfare: () => {
      tone(523.25, 0.12, "triangle", 0);
      tone(659.25, 0.12, "triangle", 0.12);
      tone(783.99, 0.15, "triangle", 0.24);
      tone(1046.5, 0.3, "triangle", 0.38);
    }
  };
})(window);
