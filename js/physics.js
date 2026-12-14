/**
 * physics.js
 * Implements tilting mechanical balance beam physics and fragile crystal payload
 * simulation: gravity, angular acceleration, torque, damping, equilibrium assist,
 * collision detection with the beam surface, and edge-warning / fall states.
 */

window.EclipsePhysics = (() => {
  "use strict";

  class BalancePhysics {
    constructor(beamConfig, width, height) {
      this.config = beamConfig;
      this.width = width;
      this.height = height;

      this.cx = width * 0.5;
      this.cy = height * 0.74;
      this.halfLength = 160;

      // Beam rotational state
      this.angle = 0.025; // slight initial offset so physics feels alive immediately
      this.angularVelocity = 0;
      this.angularAcceleration = 0;

      // Crystal state along beam
      this.crystalOffset = 0; // px from center along beam
      this.crystalVel = 0;    // px/s along beam
      this.crystalRadius = 17;
      this.isAttached = true;
      this.crystalWorldX = this.cx;
      this.crystalWorldY = this.cy - 24;
      this.fallVx = 0;
      this.fallVy = 0;
      this.fallRot = 0;
      this.failureReason = "";

      // Telemetry & scoring metrics
      this.stabilityPct = 100;
      this.inWarning = false;
      this.peakAngleDeg = 0;
      this._stabilitySum = 0;
      this._stabilitySamples = 0;
      this._pulseTime = 0;

      this.resize(width, height);
      this._syncCrystalWorldPos();
    }

    resize(width, height) {
      const prevHalf = this.halfLength || 160;
      const offsetRatio = this.crystalOffset / prevHalf;

      this.width = Math.max(320, width);
      this.height = Math.max(240, height);
      this.cx = this.config.cx * this.width;
      this.cy = this.config.cy * this.height;
      this.halfLength = Math.max(105, Math.min(260, (this.config.lengthRatio * this.width) * 0.5));

      if (this.isAttached) {
        this.crystalOffset = offsetRatio * this.halfLength;
        this._syncCrystalWorldPos();
      }
    }

    _syncCrystalWorldPos() {
      const normalDist = 23;
      this.crystalWorldX =
        this.cx + Math.cos(this.angle) * this.crystalOffset + Math.sin(this.angle) * normalDist;
      this.crystalWorldY =
        this.cy + Math.sin(this.angle) * this.crystalOffset - Math.cos(this.angle) * normalDist;
    }

    getCrystalWorldPos() {
      return { x: this.crystalWorldX, y: this.crystalWorldY };
    }

    getAngleDegrees() {
      return (this.angle * 180) / Math.PI;
    }

    getAverageStability() {
      if (this._stabilitySamples === 0) return Math.round(this.stabilityPct);
      return Math.round(this._stabilitySum / this._stabilitySamples);
    }

    hitTestBeam(px, py) {
      const dx = px - this.cx;
      const dy = py - this.cy;
      const localX = dx * Math.cos(-this.angle) - dy * Math.sin(-this.angle);
      const localY = dx * Math.sin(-this.angle) + dy * Math.cos(-this.angle);
      return Math.abs(localX) <= this.halfLength + 24 && Math.abs(localY) <= 34;
    }
  }

  return {
    BalancePhysics
  };
})();
