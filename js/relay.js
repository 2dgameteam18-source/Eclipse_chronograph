/**
 * relay.js
 * Manages the Master Chronograph beat and interconnected Relay Stations.
 * - Mouse/Touch drag rotates each relay's timing dial.
 * - Green / Yellow / Red status indicates alignment against the Master Beat.
 * - Penumbra introduces timing drift & slower charge; Umbra temporarily blocks relays.
 * - When all relays reach 100% sync, the Final Observatory Mechanism becomes ready.
 */

window.EclipseRelay = (() => {
  "use strict";

  function wrapSigned(turns) {
    let v = ((turns + 0.5) % 1 + 1) % 1 - 0.5;
    if (v === -0.5) v = 0.5;
    return v;
  }

  class RelayManager {
    constructor(levelConfig, width, height) {
      this.config = levelConfig;
      this.width = width;
      this.height = height;

      this.beatDuration = levelConfig.masterClock.beatDuration;
      this.masterPhase = 0; // 0..1
      this.beatCount = 0;
      this.beatPulse = 0;
      this.beatTriggeredThisFrame = false;

      this.selectedIndex = 0;
      this.justSyncedEvents = [];
      this.mechanismReady = false;
      this.mechanismActivated = false;
      this.activationFlash = 0;
      this.totalAccuracySum = 0;
      this.lockedCountTotal = 0;

      this.masterClockPos = { x: width * 0.5, y: height * 0.21, radius: 52 };

      this.relays = levelConfig.relays.map((r, index) => ({
        index,
        id: r.id,
        name: r.name,
        nx: r.nx,
        ny: r.ny,
        x: 0,
        y: 0,
        radius: 34,
        cadence: r.cadence || 1,
        staggerOffset: r.initialDialOffset || 0,
        dialOffset: 0, // Player-adjusted rotation in turns (-0.5..0.5)
        greenTolerance: r.greenTolerance,
        yellowTolerance: r.yellowTolerance,
        chargeRate: r.chargeRate,
        drainRate: r.drainRate,
        phaseError: r.initialDialOffset || 0,
        pulsePhase: 0,
        resonance: 0, // 0..1
        synchronized: false,
        syncAccuracy: 0,
        statusColor: "red", // 'green' | 'yellow' | 'red'
        shadowState: "clear", // 'clear' | 'penumbra' | 'umbra'
        blockedByUmbra: false,
        pulseFlash: 0
      }));

      this.resize(width, height);
      this._recomputeRelayStates();
    }

    resize(width, height) {
      this.width = Math.max(320, width);
      this.height = Math.max(240, height);
      const base = Math.min(this.width, this.height);

      this.masterClockPos = {
        x: this.config.masterClock.nx * this.width,
        y: this.config.masterClock.ny * this.height,
        radius: Math.max(40, Math.min(62, base * 0.088))
      };

      const relayRadius = Math.max(26, Math.min(38, base * 0.056));
      this.relays.forEach((relay) => {
        relay.x = relay.nx * this.width;
        relay.y = relay.ny * this.height;
        relay.radius = relayRadius;
      });
    }

    _recomputeRelayStates() {
      this.relays.forEach((relay) => {
        relay.phaseError = wrapSigned(relay.staggerOffset + relay.dialOffset);
        relay.pulsePhase = ((this.masterPhase * relay.cadence + relay.phaseError) % 1 + 1) % 1;

        if (relay.synchronized) {
          relay.statusColor = "green";
          return;
        }

        if (relay.blockedByUmbra) {
          relay.statusColor = "red";
          return;
        }

        const absErr = Math.abs(relay.phaseError);
        if (absErr <= relay.greenTolerance) {
          relay.statusColor = "green";
        } else if (absErr <= relay.yellowTolerance) {
          relay.statusColor = "yellow";
        } else {
          relay.statusColor = "red";
        }
      });
    }
  }

  return {
    RelayManager
  };
})();
