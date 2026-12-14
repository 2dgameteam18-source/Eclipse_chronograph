/**
 * game.js
 * Core game orchestrator for Eclipse Chronograph (G1116).
 * Integrates Canvas 2D rendering, pointer/touch/keyboard controls,
 * and the modular physics, relay, shadow, audio, level, and UI systems.
 */

window.EclipseGame = (() => {
  "use strict";

  class EclipseChronographGame {
    constructor() {
      this.canvas = document.getElementById("gameCanvas");
      this.ctx = this.canvas ? this.canvas.getContext("2d") : null;

      this.ui = new window.EclipseUI.UIManager();
      this.audio = new window.EclipseAudio.SoundManager(this.ui.progress.soundEnabled);

      this.state = "menu"; // 'menu' | 'levelSelect' | 'instructions' | 'playing' | 'paused' | 'gameover' | 'victory'
      this.currentLevelId = 1;
      this.levelConfig = null;
      this.elapsedTime = 0;
      this.failedAttempts = { 1: 0, 2: 0 };

      // Subsystems
      this.shadowSystem = null;
      this.relayManager = null;
      this.physics = null;

      // Canvas geometry
      this.width = 960;
      this.height = 600;
      this.dpr = 1;

      // Input state
      this.keys = { left: false, right: false };
      this.buttonTilt = 0; // -1 | 0 | 1 from on-screen beam buttons
      this.dragState = null; // { mode: 'relay'|'beam', relayIndex?, pointerId }
      this.beamDragInput = 0;

      // Visual ambiance & loop
      this.stars = [];
      this.gears = [];
      this.particles = [];
      this.bgTime = 0;
      this.lastFrameTime = 0;
      this.rafId = null;
      this.failTimer = 0;
      this.victoryTimer = 0;

      this._initStars();
      this._bindUI();
      this._bindInput();
      this.ui.updateSoundButtons(this.audio.enabled);
      this.ui.refreshLevelSelection();
      this.handleResize();
    }

    _initStars() {
      this.stars = Array.from({ length: 120 }, () => ({
        nx: Math.random(),
        ny: Math.random() * 0.85,
        size: 0.7 + Math.random() * 1.8,
        speed: 0.8 + Math.random() * 2.1,
        phase: Math.random() * Math.PI * 2,
        tint: Math.random() > 0.82 ? "#FFD166" : Math.random() > 0.65 ? "#55DFFF" : "#F4F7FF"
      }));
    }

    _buildGears(config) {
      const grand = config && config.chamberScale === "grand";
      this.gears = [
        { nx: 0.1, ny: 0.25, r: 40, teeth: 14, speed: 0.24, angle: 0 },
        { nx: 0.15, ny: 0.31, r: 26, teeth: 10, speed: -0.36, angle: 0.4 },
        { nx: 0.9, ny: 0.25, r: 40, teeth: 14, speed: -0.24, angle: 0.2 },
        { nx: 0.85, ny: 0.31, r: 26, teeth: 10, speed: 0.36, angle: 0.6 }
      ];
      if (grand) {
        this.gears.push(
          { nx: 0.33, ny: 0.2, r: 32, teeth: 12, speed: 0.32, angle: 0.1 },
          { nx: 0.67, ny: 0.2, r: 32, teeth: 12, speed: -0.32, angle: 0.5 }
        );
      }
    }

    handleResize() {
      if (!this.canvas || !this.ctx) return;
      const parent = this.canvas.parentElement;
      const w = parent ? parent.clientWidth || window.innerWidth : window.innerWidth;
      const h = parent ? parent.clientHeight || window.innerHeight : window.innerHeight;

      this.dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.width = Math.max(320, w);
      this.height = Math.max(240, h);

      this.canvas.width = Math.floor(this.width * this.dpr);
      this.canvas.height = Math.floor(this.height * this.dpr);
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      if (this.shadowSystem) this.shadowSystem.resize(this.width, this.height);
      if (this.relayManager) this.relayManager.resize(this.width, this.height);
      if (this.physics) this.physics.resize(this.width, this.height);
    }

    start() {
      this.ui.showScreen("menu");
    }
  }

  return {
    EclipseChronographGame
  };
})();
