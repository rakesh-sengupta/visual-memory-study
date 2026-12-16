/* One whole-display change detection trial: fixation, memory display, delay, test, response.
 * Display changes are locked to the screen refresh, and the durations shown are recorded. */
var jsPsychChangeDetection = (function (jspsych) {
  "use strict";
  const T = jspsych.ParameterType;
  const info = {
    name: "change-detection",
    version: "1.0.0",
    parameters: {
      task: { type: T.STRING, default: undefined },
      spec: { type: T.OBJECT, default: undefined },
      feedback: { type: T.BOOL, default: false },
      frame_ms: { type: T.FLOAT, default: 1000 / 60 },
    },
    data: {
      response: { type: T.STRING }, key: { type: T.STRING }, rt_ms: { type: T.FLOAT }, correct: { type: T.INT },
      memory_shown_ms: { type: T.FLOAT }, delay_shown_ms: { type: T.FLOAT },
    },
  };

  class ChangeDetectionPlugin {
    constructor(jsPsych) { this.jsPsych = jsPsych; }

    trial(display, trial) {
      const cfg = CONFIG, api = this.jsPsych.pluginAPI, spec = trial.spec;
      display.innerHTML = `<canvas id="cd" width="${cfg.canvas.width}" height="${cfg.canvas.height}"></canvas>`;
      const ctx = display.querySelector("canvas").getContext("2d", { alpha: false });
      const paint = {
        fixation: () => { STIMULI.clear(ctx, cfg); STIMULI.fixation(ctx, cfg); },
        memory: () => { STIMULI.clear(ctx, cfg); STIMULI.fixation(ctx, cfg); STIMULI.drawDisplay(ctx, trial.task, spec, false, cfg); },
        delay: () => { STIMULI.clear(ctx, cfg); STIMULI.fixation(ctx, cfg); },
        test: () => { STIMULI.clear(ctx, cfg); STIMULI.fixation(ctx, cfg); STIMULI.drawDisplay(ctx, trial.task, spec, spec.isChange === 1, cfg); },
        blank: () => STIMULI.clear(ctx, cfg),
      };
      const steps = [["fixation", cfg.fixationMs], ["memory", spec.memoryMs], ["delay", spec.delayMs], ["test", Infinity]];
      const onset = {};
      let i = -1, until = -Infinity;

      const tick = (now) => {
        // Switch on the refresh closest to the planned time.
        if (now >= until - trial.frame_ms / 2) {
          i += 1;
          paint[steps[i][0]]();
          onset[steps[i][0]] = now;
          until = now + steps[i][1];
          if (steps[i][0] === "test") return respond();
        }
        requestAnimationFrame(tick);
      };

      const respond = () => {
        display.dataset.stage = "test";
        let timer = null;
        const listener = api.getKeyboardResponse({
          callback_function: (r) => finish(r.key),
          valid_responses: [cfg.keySame, cfg.keyDifferent],
          rt_method: "performance", persist: false, allow_held_key: false,
        });
        const finish = (key) => {
          const rt = key ? performance.now() - onset.test : null;
          clearTimeout(timer);
          api.cancelKeyboardResponse(listener);
          delete display.dataset.stage;
          const said = key ? (api.compareKeys(key, cfg.keyDifferent) ? "different" : "same") : "none";
          const correct = key ? Number((said === "different") === (spec.isChange === 1)) : 0;
          paint.blank();
          if (trial.feedback) {
            ctx.fillStyle = "#ffffff"; ctx.font = "28px sans-serif"; ctx.textAlign = "center";
            const text = !key ? "Too slow" : correct ? "Correct" : spec.isChange ? "Not quite: one thing changed" : "Not quite: nothing changed";
            ctx.fillText(text, cfg.canvas.width / 2, cfg.canvas.height / 2);
          }
          setTimeout(() => this.jsPsych.finishTrial({
            response: said, key: key || "", rt_ms: rt === null ? "" : Math.round(rt * 10) / 10, correct,
            memory_shown_ms: Math.round((onset.delay - onset.memory) * 10) / 10,
            delay_shown_ms: Math.round((onset.test - onset.delay) * 10) / 10,
          }), trial.feedback ? 1000 : cfg.blankAfterMs);
        };
        timer = setTimeout(() => finish(null), cfg.responseLimitMs);
      };
      requestAnimationFrame(tick);
    }

    // Used only by ?simulate=1. Accuracy is arbitrary; it exists to test the pipeline.
    simulate(trial, mode, options, load_callback) {
      load_callback();
      const s = trial.spec, right = Math.random() < 0.9 - 0.08 * s.setSize, diff = (s.isChange === 1) === right;
      const data = { response: diff ? "different" : "same", key: diff ? CONFIG.keyDifferent : CONFIG.keySame,
        rt_ms: 500 + Math.round(Math.random() * 600), correct: Number(right), memory_shown_ms: s.memoryMs, delay_shown_ms: s.delayMs };
      if (mode === "data-only") return this.jsPsych.finishTrial(data);
      this.trial(this.jsPsych.getDisplayElement(), trial);
      const wait = setInterval(() => {
        if (this.jsPsych.getDisplayElement().dataset.stage === "test") { clearInterval(wait); this.jsPsych.pluginAPI.pressKey(data.key, 50); }
      }, 10);
    }
  }
  ChangeDetectionPlugin.info = info;
  return ChangeDetectionPlugin;
})(jsPsychModule);
