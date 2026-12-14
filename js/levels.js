/**
 * levels.js
 * Defines the EXACTLY TWO playable levels for Eclipse Chronograph (G1116).
 * All coordinates are normalized (0..1) relative to canvas dimensions.
 */

window.EclipseLevels = (() => {
  "use strict";

  const LEVELS = Object.freeze({
    1: {
      id: 1,
      code: "LEVEL 1",
      name: "The First Eclipse",
      fullTitle: "Level 1 – The First Eclipse",
      difficulty: "Medium – Beginner Introduction",
      chamberScale: "compact",
      parTimeSeconds: 55,
      masterClock: {
        nx: 0.5,
        ny: 0.21,
        beatDuration: 2.5 // seconds per master beat cycle
      },
      beam: {
        cx: 0.5,
        cy: 0.74,
        lengthRatio: 0.36,
        maxSafeAngleDeg: 24,
        criticalAngleDeg: 32,
        gravity: 215,
        controlTorque: 3.1,
        damping: 3.2,
        crystalMassTorque: 1.45,
        friction: 0.55,
        shadowGustStrength: 0.22,
        equilibriumAssist: 0.55
      },
      balconies: [
        { nx: 0.24, ny: 0.48, widthRatio: 0.2 },
        { nx: 0.76, ny: 0.48, widthRatio: 0.2 }
      ],
      relays: [
        {
          id: "R1",
          name: "West Relay",
          nx: 0.24,
          ny: 0.43,
          cadence: 1,
          initialDialOffset: 0.34,
          greenTolerance: 0.1,
          yellowTolerance: 0.22,
          chargeRate: 0.52,
          drainRate: 0.14
        },
        {
          id: "R2",
          name: "East Relay",
          nx: 0.76,
          ny: 0.43,
          cadence: 1,
          initialDialOffset: -0.38,
          greenTolerance: 0.1,
          yellowTolerance: 0.22,
          chargeRate: 0.52,
          drainRate: 0.14
        }
      ],
      // Mechanical pathways linking Relay 1 -> Relay 2 -> Master Clock
      connections: [
        { from: 0, to: "clock" },
        { from: 1, to: "clock" },
        { from: 0, to: 1 }
      ],
      shadow: {
        centerX: 0.5,
        centerY: 0.43,
        rx: 0.33,
        ry: 0.1,
        speed: 0.3,
        umbraRadiusRatio: 0.068,
        penumbraRadiusRatio: 0.16,
        figureEight: false,
        initialAngle: -Math.PI * 0.75,
        penumbraDriftRate: 0.045
      }
    },

  });

  function getLevel(levelId) {
    return LEVELS[levelId === 2 ? 2 : 1];
  }

  function getTotalLevels() {
    return 2;
  }

  return {
    getLevel,
    getTotalLevels
  };
})();
