/**
 * ui.js
 * Manages UI screens, HUD telemetry, Level 1/2 unlocking, Score calculation,
 * and localStorage persistence for Eclipse Chronograph.
 */

window.EclipseUI = (() => {
  "use strict";

  const STORAGE_KEY = "eclipse_chronograph_g1116_v1";

  class UIManager {
    constructor() {
      this.screens = {
        menu: document.getElementById("screen-menu"),
        levelSelect: document.getElementById("screen-level-select"),
        instructions: document.getElementById("screen-instructions"),
        gameplay: document.getElementById("screen-gameplay"),
        pause: document.getElementById("screen-pause"),
        gameover: document.getElementById("screen-gameover"),
        victory: document.getElementById("screen-victory")
      };

      this.progress = this._loadProgress();
      this.relayCards = [];
    }

    _defaultProgress() {
      return {
        unlockedLevel: 1,
        completedLevels: [],
        bestScores: { 1: 0, 2: 0 },
        bestTimes: { 1: null, 2: null },
        soundEnabled: true
      };
    }

    _loadProgress() {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (!raw) return this._defaultProgress();
        const parsed = JSON.parse(raw);
        return {
          unlockedLevel: parsed.unlockedLevel === 2 ? 2 : 1,
          completedLevels: Array.isArray(parsed.completedLevels)
            ? parsed.completedLevels.filter((n) => n === 1 || n === 2)
            : [],
          bestScores: {
            1: Number(parsed.bestScores && parsed.bestScores[1]) || 0,
            2: Number(parsed.bestScores && parsed.bestScores[2]) || 0
          },
          bestTimes: {
            1: parsed.bestTimes && typeof parsed.bestTimes[1] === "number" ? parsed.bestTimes[1] : null,
            2: parsed.bestTimes && typeof parsed.bestTimes[2] === "number" ? parsed.bestTimes[2] : null
          },
          soundEnabled: typeof parsed.soundEnabled === "boolean" ? parsed.soundEnabled : true
        };
      } catch (err) {
        return this._defaultProgress();
      }
    }

    saveProgress() {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.progress));
      } catch (err) {
        // Ignore storage errors in restricted contexts
      }
    }

    showScreen(name) {
      Object.entries(this.screens).forEach(([key, el]) => {
        if (!el) return;
        el.classList.toggle("active", key === name);
      });
    }

    updateSoundButtons(enabled) {
      this.progress.soundEnabled = Boolean(enabled);
      this.saveProgress();

      const label = `Sound: ${enabled ? "On" : "Off"}`;
      ["btn-sound-toggle", "btn-hud-sound"].forEach((id) => {
        const btn = document.getElementById(id);
        if (btn) {
          btn.textContent = label;
          btn.setAttribute("aria-pressed", String(enabled));
        }
      });
    }

    refreshLevelSelection() {
      const l2Unlocked = this.progress.unlockedLevel >= 2 || this.progress.completedLevels.includes(1);

      const card2 = document.getElementById("level-card-2");
      const badge2 = document.getElementById("level-2-badge");
      const btn2 = document.getElementById("btn-start-level-2");

      if (card2 && badge2 && btn2) {
        card2.classList.toggle("unlocked", l2Unlocked);
        card2.classList.toggle("locked", !l2Unlocked);
        badge2.textContent = l2Unlocked ? "Unlocked" : "Locked";
        badge2.className = l2Unlocked ? "status-pill status-unlocked" : "status-pill status-locked";
        btn2.disabled = !l2Unlocked;
        btn2.textContent = l2Unlocked ? "Start Level 2" : "Locked — Complete Level 1";
      }

      [1, 2].forEach((lvl) => {
        const bestEl = document.getElementById(`level-${lvl}-best`);
        if (!bestEl) return;
        const score = this.progress.bestScores[lvl];
        const time = this.progress.bestTimes[lvl];
        bestEl.textContent =
          score > 0 && time !== null
            ? `Best Score: ${score} (${this.formatTime(time)})`
            : "Best Score: —";
      });
    }
  }

  return {
    UIManager
  };
})();
