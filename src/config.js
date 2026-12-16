/* All settings of the study. Change values here, not in the other files.
 * Any change after data collection starts needs a new VERSION. */
(function (root) {
  const CONFIG = {
    VERSION: "1.0.0",

    // Design: every task uses the same set sizes, delays and trial numbers.
    setSizes: [2, 3, 4],
    delaysMs: [300, 900],
    trialsPerCell: 30,        // per task x set size x delay; half are change trials
    blocksPerTask: 3,         // each block contains every condition equally often

    // Timing (ms)
    fixationMs: 500,
    memoryMs: 500,
    responseLimitMs: 3000,
    blankAfterMs: 400,

    // Response keys
    keySame: "z",
    keyDifferent: "m",

    // Practice: slow trials first, then trials at full speed, with feedback
    practiceSlow: { trials: 4, memoryMs: 1500, delayMs: 300, setSizes: [2] },
    practiceFull: { trials: 8, setSizes: [2, 3] },

    // Display (CSS pixels)
    canvas: { width: 900, height: 600 },
    background: "#808080",
    pair: { width: 140, height: 110, shiftX: 70, shiftY: 50, gap: 8, jitter: 14 },
    square: { size: 50, minSeparation: 110, minShift: 130, margin: 60 },
    colors: {
      red: "#d11f2d", orange: "#ff8c1a", yellow: "#ffe119", green: "#0b8a3a",
      cyan: "#35d6e8", blue: "#1f3fd6", purple: "#7a1fa2", pink: "#ffb3d1",
    },

    // Optional: silent repetition of "the" to limit verbal coding.
    // Off by default because it is not in the approved protocol.
    articulatorySuppression: false,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = CONFIG;
  else root.CONFIG = CONFIG;
})(typeof window !== "undefined" ? window : globalThis);
