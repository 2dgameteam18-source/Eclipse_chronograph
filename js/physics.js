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

    /**
     * Updates beam angular dynamics & crystal collision/sliding using delta time (seconds).
     * @param {number} dt
     * @param {number} playerInput (-1 left/CCW, +1 right/CW, 0 none)
     * @param {number} shadowDisturbance (-1..1 directional shadow gust)
     * @param {number} syncRatio (0..1 fraction of synchronized relays assisting equilibrium)
     */
    update(dt, playerInput, shadowDisturbance = 0, syncRatio = 0) {
      this._pulseTime += dt;

      if (!this.isAttached) {
        // Free-fall crystal after leaving the beam
        this.fallVy += 680 * dt;
        this.crystalWorldX += this.fallVx * dt;
        this.crystalWorldY += this.fallVy * dt;
        this.fallRot += 4.2 * dt;
        this.stabilityPct = 0;
        return;
      }

      const offsetNorm = this.crystalOffset / this.halfLength;

      // 1. Compute torques on beam
      const crystalTorque = this.config.crystalMassTorque * offsetNorm * Math.cos(this.angle);
      const controlTorque = playerInput * this.config.controlTorque;
      const gustTorque = shadowDisturbance * this.config.shadowGustStrength;
      const restoringTorque = -this.angle * (0.35 + syncRatio * this.config.equilibriumAssist);
      const dampingTorque = -this.config.damping * this.angularVelocity;

      this.angularAcceleration =
        crystalTorque + controlTorque + gustTorque + restoringTorque + dampingTorque;

      this.angularVelocity += this.angularAcceleration * dt;
      this.angle += this.angularVelocity * dt;

      // 2. Crystal sliding physics along the tilted beam surface
      const slideAccel =
        this.config.gravity * Math.sin(this.angle) -
        this.config.friction * this.crystalVel +
        shadowDisturbance * 22;

      this.crystalVel += slideAccel * dt;
      this.crystalOffset += this.crystalVel * dt;

      this._syncCrystalWorldPos();

      // 3. Telemetry & warning calculation
      const angleDeg = Math.abs(this.getAngleDegrees());
      this.peakAngleDeg = Math.max(this.peakAngleDeg, angleDeg);

      const posDanger = Math.min(1, Math.abs(this.crystalOffset) / (this.halfLength - 10));
      const tiltDanger = Math.min(1, angleDeg / this.config.criticalAngleDeg);
      const worstDanger = Math.max(posDanger, tiltDanger);

      this.stabilityPct = Math.max(0, Math.round((1 - worstDanger) * 100));
      this._stabilitySum += this.stabilityPct;
      this._stabilitySamples += 1;

      this.inWarning =
        posDanger >= 0.7 || angleDeg >= this.config.maxSafeAngleDeg * 0.8;

      // 4. Collision / Loss Condition check
      if (Math.abs(this.crystalOffset) > this.halfLength - 6) {
        this._detachCrystal("The fragile crystal slid off the edge of the tilting beam.");
      } else if (angleDeg > this.config.criticalAngleDeg) {
        this._detachCrystal("The beam tilted past its critical safety angle.");
      }
    }

    _detachCrystal(reason) {
      this.isAttached = false;
      this.failureReason = reason;
      this.fallVx = Math.cos(this.angle) * this.crystalVel + Math.sign(this.angle || 1) * 45;
      this.fallVy = Math.sin(this.angle) * this.crystalVel - 35;
    }
  }

  return {
    BalancePhysics
  };
})();
