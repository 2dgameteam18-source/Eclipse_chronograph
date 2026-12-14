/**
 * audio.js
 * Procedural Web Audio API sound synthesizer for Eclipse Chronograph.
 * Requires no external audio files and fails gracefully if blocked.
 */

window.EclipseAudio = (() => {
  "use strict";

  class SoundManager {
    constructor(initialEnabled = true) {
      this.enabled = Boolean(initialEnabled);
      this.ctx = null;
      this.lastWarningTime = 0;
    }

    _ensureContext() {
      if (!this.enabled) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    setEnabled(value) {
      this.enabled = Boolean(value);
      return this.enabled;
    }

    toggle() {
      this.enabled = !this.enabled;
      return this.enabled;
    }

    playTick(isAccent = false) {
      const ctx = this._ensureContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(isAccent ? 640 : 480, now);
      osc.frequency.exponentialRampToValueAtTime(210, now + 0.055);
      gain.gain.setValueAtTime(isAccent ? 0.065 : 0.04, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.07);
    }
  }

  return {
    SoundManager
  };
})();
