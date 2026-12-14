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

    _bindUI() {
      const bind = (id, fn) => {
        const el = document.getElementById(id);
        if (el) el.addEventListener("click", fn);
      };

      // Main Menu
      bind("btn-play", () => {
        const startLvl = this.ui.progress.unlockedLevel >= 2 ? 1 : 1;
        this.startLevel(startLvl);
      });
      bind("btn-level-select", () => {
        this.ui.refreshLevelSelection();
        this.state = "levelSelect";
        this.ui.showScreen("levelSelect");
      });
      bind("btn-how-to-play", () => {
        this.state = "instructions";
        this.ui.showScreen("instructions");
      });

      const toggleSound = () => {
        const enabled = this.audio.toggle();
        this.ui.updateSoundButtons(enabled);
      };
      bind("btn-sound-toggle", toggleSound);
      bind("btn-hud-sound", toggleSound);

      // Level Selection
      bind("btn-start-level-1", () => this.startLevel(1));
      bind("btn-start-level-2", () => {
        if (this.ui.progress.unlockedLevel >= 2 || this.ui.progress.completedLevels.includes(1)) {
          this.startLevel(2);
        }
      });
      bind("btn-level-select-back", () => this.goToMenu());

      // Instructions
      bind("btn-instructions-back", () => this.goToMenu());

      // Gameplay HUD
      bind("btn-pause", () => this.pauseGame());
      bind("btn-restart", () => this.restartLevel());
      bind("btn-activate-mechanism", () => this.triggerFinalMechanism());

      // On-screen Beam Tilt Hold Buttons (Mouse + Touch)
      const bindHold = (id, dir) => {
        const el = document.getElementById(id);
        if (!el) return;
        const startHold = (e) => {
          e.preventDefault();
          this.buttonTilt = dir;
        };
        const endHold = () => {
          if (this.buttonTilt === dir) this.buttonTilt = 0;
        };
        el.addEventListener("pointerdown", startHold);
        el.addEventListener("pointerup", endHold);
        el.addEventListener("pointercancel", endHold);
        el.addEventListener("pointerleave", endHold);
      };
      bindHold("btn-tilt-left", -1);
      bindHold("btn-tilt-right", 1);

      // Pause Screen
      bind("btn-resume", () => this.resumeGame());
      bind("btn-pause-restart", () => this.restartLevel());
      bind("btn-pause-menu", () => this.goToMenu());

      // Game Over Screen
      bind("btn-try-again", () => this.restartLevel());
      bind("btn-gameover-menu", () => this.goToMenu());

      // Victory Screen
      bind("btn-next-level", () => this.startLevel(2));
      bind("btn-play-again", () => this.startLevel(1));
      bind("btn-victory-menu", () => this.goToMenu());
    }

    _bindInput() {
      window.addEventListener("resize", () => this.handleResize());

      // Keyboard Controls
      window.addEventListener("keydown", (e) => {
        const key = e.key.toLowerCase();

        if (["arrowleft", "arrowright", " "].includes(key) || e.code === "Space") {
          if (this.state === "playing") e.preventDefault();
        }

        if (e.key === "ArrowLeft" || key === "a") this.keys.left = true;
        if (e.key === "ArrowRight" || key === "d") this.keys.right = true;

        if (e.repeat) return;

        if (e.key === "Escape") {
          if (this.state === "playing") this.pauseGame();
          else if (this.state === "paused") this.resumeGame();
          else if (this.state === "instructions" || this.state === "levelSelect") this.goToMenu();
        } else if (key === "r") {
          if (this.state === "playing" || this.state === "paused" || this.state === "gameover") {
            this.restartLevel();
          }
        } else if (e.code === "Space" && this.state === "playing") {
          this.triggerFinalMechanism();
        }
      });

      window.addEventListener("keyup", (e) => {
        const key = e.key.toLowerCase();
        if (e.key === "ArrowLeft" || key === "a") this.keys.left = false;
        if (e.key === "ArrowRight" || key === "d") this.keys.right = false;
      });

      window.addEventListener("blur", () => {
        this.keys.left = false;
        this.keys.right = false;
        this.buttonTilt = 0;
        this.dragState = null;
        this.beamDragInput = 0;
      });

      // Mouse & Touch Canvas Pointer Interactions
      if (!this.canvas) return;

      const getCanvasPos = (e) => {
        const rect = this.canvas.getBoundingClientRect();
        return {
          x: e.clientX - rect.left,
          y: e.clientY - rect.top
        };
      };

      this.canvas.addEventListener("pointerdown", (e) => {
        if (this.state !== "playing" || !this.relayManager || !this.physics) return;
        const pos = getCanvasPos(e);

        // 1. Click Master Clock if mechanism is ready
        if (this.relayManager.mechanismReady && this.relayManager.hitTestMasterClock(pos.x, pos.y)) {
          this.triggerFinalMechanism();
          return;
        }

        // 2. Click & drag a Relay Station timing dial
        const relayIdx = this.relayManager.hitTestRelay(pos.x, pos.y);
        if (relayIdx !== -1) {
          this.relayManager.selectRelay(relayIdx);
          const relay = this.relayManager.relays[relayIdx];
          const angle = Math.atan2(pos.y - relay.y, pos.x - relay.x);
          if (this.relayManager.setRelayDialFromAngle(relayIdx, angle)) {
            this.audio.playRelayActivate();
          }
          this.dragState = { mode: "relay", relayIndex: relayIdx, pointerId: e.pointerId };
          this.canvas.setPointerCapture(e.pointerId);
          return;
        }

        // 3. Drag the Tilting Beam directly
        if (this.physics.hitTestBeam(pos.x, pos.y)) {
          this.dragState = { mode: "beam", pointerId: e.pointerId };
          this.beamDragInput = this._computeBeamDragInput(pos.x, pos.y);
          this.canvas.setPointerCapture(e.pointerId);
        }
      });

      this.canvas.addEventListener("pointermove", (e) => {
        if (this.state !== "playing" || !this.relayManager || !this.physics) return;
        const pos = getCanvasPos(e);

        if (this.dragState && this.dragState.pointerId === e.pointerId) {
          if (this.dragState.mode === "relay") {
            const relay = this.relayManager.relays[this.dragState.relayIndex];
            if (relay) {
              const angle = Math.atan2(pos.y - relay.y, pos.x - relay.x);
              this.relayManager.setRelayDialFromAngle(this.dragState.relayIndex, angle);
            }
          } else if (this.dragState.mode === "beam") {
            this.beamDragInput = this._computeBeamDragInput(pos.x, pos.y);
          }
          return;
        }

        // Hover cursor hint
        const overRelay = this.relayManager.hitTestRelay(pos.x, pos.y) !== -1;
        const overClock =
          this.relayManager.mechanismReady && this.relayManager.hitTestMasterClock(pos.x, pos.y);
        const overBeam = this.physics.hitTestBeam(pos.x, pos.y);
        this.canvas.style.cursor = overRelay || overClock || overBeam ? "pointer" : "default";
      });

      const endDrag = (e) => {
        if (this.dragState && this.dragState.pointerId === e.pointerId) {
          this.dragState = null;
          this.beamDragInput = 0;
        }
      };

      this.canvas.addEventListener("pointerup", endDrag);
      this.canvas.addEventListener("pointercancel", endDrag);
    }

    _computeBeamDragInput(px, py) {
      if (!this.physics) return 0;
      const dx = px - this.physics.cx;
      const dy = py - this.physics.cy;
      // Pushing down on right side tilts CW (+1), pushing down on left tilts CCW (-1)
      if (Math.abs(dx) < 15) return 0;
      const side = Math.sign(dx);
      const verticalPush = Math.max(-1, Math.min(1, dy / 40));
      return side * (verticalPush >= -0.2 ? 1 : -1) * 0.9;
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
  }

  return {
    EclipseChronographGame
  };
})();
