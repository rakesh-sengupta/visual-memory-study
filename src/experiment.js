/* Start page, timeline and finish page. */
(function () {
  const params = new URLSearchParams(location.search);
  const quick = params.get("quick") === "1", simulate = params.get("simulate");
  if (quick) { CONFIG.trialsPerCell = 2; CONFIG.blocksPerTask = 1; CONFIG.practiceSlow.trials = 2; CONFIG.practiceFull.trials = 2; }
  const K = { same: CONFIG.keySame.toUpperCase(), diff: CONFIG.keyDifferent.toUpperCase() };
  const $ = (id) => document.getElementById(id);

  // ---------------------------------------------------------------- start page (researcher)
  function listBackups() {
    const names = STORAGE.backups();
    $("backups").hidden = names.length === 0;
    $("backup-list").innerHTML = "";
    names.forEach((n) => {
      const li = document.createElement("li"), save = document.createElement("button"), del = document.createElement("button");
      li.append(n + " "); save.textContent = "Save file"; del.textContent = "Delete copy"; li.append(save, " ", del);
      save.onclick = () => STORAGE.download(n, STORAGE.readBackup(n));
      del.onclick = () => { if (del.dataset.sure) { STORAGE.removeBackup(n); listBackups(); } else { del.dataset.sure = 1; del.textContent = "Click again to delete"; } };
      $("backup-list").append(li);
    });
  }
  listBackups();
  if (quick || simulate) $("mode").textContent = (simulate ? "Simulated run. " : "") + (quick ? "Short demo. " : "") + "Do not use for real participants.";
  $("setup").addEventListener("submit", (e) => {
    e.preventDefault();
    const num = Number($("pnum").value);
    if (!Number.isInteger(num) || num < 1) return;
    $("start-page").remove();
    run(num);
  });

  // ---------------------------------------------------------------- the session
  const TEXT = {
    location: {
      title: "Squares", intro: "You will see a few white squares. Remember <b>where</b> each one is.",
      change: "Sometimes one square will have moved to a new place.", labels: ["First display", "One square has moved"],
    },
    ownership: {
      title: "Overlapping shapes", intro: "You will see a few pairs of overlapping shapes. In each pair, remember <b>which shape is in front</b>.",
      change: "Sometimes, in one pair, the shape that was behind will now be in front.", labels: ["First display", "The other shape is now in front"],
    },
    color: {
      title: "Separate pieces", intro: "You will see a few pairs of shapes with a small separate piece between them. Remember <b>the color of each small piece</b>.",
      change: "Sometimes one small piece will have changed color.", labels: ["First display", "The small piece has changed color"],
    },
  };
  // One simple example for each task, drawn at half size.
  const EXAMPLE = {
    location: { items: [{ x: 250, y: 200 }, { x: 620, y: 400 }], changeIndex: 1, moved: { x: 640, y: 160 } },
    ownership: { items: [{ cx: 450, cy: 300, sx: 1, sy: 1, a: "blue", b: "orange", front: "a" }], changeIndex: 0 },
  };
  EXAMPLE.color = EXAMPLE.ownership;

  function run(num) {
    const id = "P" + String(num).padStart(2, "0"), started = new Date().toISOString();
    const session = DESIGN.buildSession(num, CONFIG), rows = [];
    const file = `${simulate ? "SIM_" : quick ? "DEMO_" : ""}${id}_${started.slice(0, 19).replace(/[:T]/g, "-")}.csv`;
    let frameMs = 1000 / 60, leftWindow = 0, counter = 0, saved = true;
    document.addEventListener("visibilitychange", () => { if (document.hidden) leftWindow += 1; });
    window.addEventListener("blur", () => { leftWindow += 1; });
    const warn = (e) => { e.preventDefault(); e.returnValue = ""; };
    if (!simulate) window.addEventListener("beforeunload", warn);

    const jsPsych = initJsPsych({ on_finish: finish });
    const button = (stimulus, choices, extra = {}) => ({ type: jsPsychHtmlButtonResponse, stimulus: `<div class="page">${stimulus}</div>`, choices, ...extra });
    const keys = `<p class="keys"><kbd>${K.same}</kbd> nothing changed &nbsp;&nbsp; <kbd>${K.diff}</kbd> something changed</p>`;
    const suppress = CONFIG.articulatorySuppression ? "<p>While you do this task, keep saying “the, the, the” quietly to yourself.</p>" : "";

    const trial = (task, position, block, spec, feedback) => ({
      type: jsPsychChangeDetection, task, spec, feedback, frame_ms: () => frameMs,
      on_finish: (d) => {
        counter += 1;
        rows.push({
          participant_id: id, version: CONFIG.VERSION, simulated: simulate ? 1 : 0, started_at: started, seed: session.seed,
          task_order: session.order.join(">"), task_position: position, task, phase: spec.phase, block, trial: counter,
          display_id: spec.displayId || "", set_size: spec.setSize, delay_ms: spec.delayMs, is_change: spec.isChange, change_index: spec.changeIndex,
          response: d.response, key: d.key, rt_ms: d.rt_ms, correct: d.correct, memory_shown_ms: d.memory_shown_ms, delay_shown_ms: d.delay_shown_ms,
          refresh_hz: Math.round(10000 / frameMs) / 10, window_width: innerWidth, window_height: innerHeight, pixel_ratio: devicePixelRatio,
          left_window: leftWindow, items: JSON.stringify({ items: spec.items, ...(spec.moved ? { moved: spec.moved } : {}) }),
        });
        saved = STORAGE.backup(file, rows) && saved;
      },
    });

    const drawExample = (task) => () => [0, 1].forEach((c) => {
      if (!$("ex" + c)) return;               // no page is drawn in a data-only simulation
      const ctx = $("ex" + c).getContext("2d"), f = task === "location" ? 0.36 : 0.9;
      ctx.fillStyle = CONFIG.background; ctx.fillRect(0, 0, 324, 216);
      ctx.translate(162, 108); ctx.scale(f, f); ctx.translate(-450, -300);
      STIMULI.drawDisplay(ctx, task, EXAMPLE[task], c === 1, CONFIG);
    });

    function taskTimeline(part, t) {
      const x = TEXT[part.task], position = t + 1;
      const practice = () => part.practice().map((s) => trial(part.task, position, 0, s, true));
      const blocks = part.blocks.flatMap((b, i) => [
        ...b.map((s) => trial(part.task, position, i + 1, s, false)),
        ...(i < part.blocks.length - 1 ? [button(`<h1>Short break</h1><p>You have finished part ${i + 1} of ${part.blocks.length} of this task. Rest your eyes for as long as you like.</p>${keys}`, ["Continue"])] : []),
      ]);
      return [
        { type: jsPsychFullscreen, fullscreen_mode: true, message: `<div class="page"><h1>Task ${position} of 3</h1><p>The task will fill the screen.</p></div>`, button_label: "Continue" },
        button(`<h1>${x.title}</h1><p>${x.intro}</p><p>The display disappears quickly. After a short pause it comes back. ${x.change}</p>
          <div class="examples">${x.labels.map((l, c) => `<figure><canvas id="ex${c}" width="324" height="216"></canvas><figcaption>${l}</figcaption></figure>`).join("")}</div>`,
          ["Next"], { on_load: drawExample(part.task) }),
        button(`<h1>How to answer</h1>${keys}<p>Keep one finger on each key and look at the cross in the middle. If you are not sure, make your best guess. Being correct matters more than being fast, but you have only ${CONFIG.responseLimitMs / 1000} seconds.</p>${suppress}<p>First you will practice. The first few practice trials are slower.</p>`, ["Start practice"]),
        { timeline: practice() },
        { timeline: [button("<h1>Practice is over</h1><p>You can practice once more, or start the task. From now on you will not be told whether you were correct.</p>", ["Practice again", "Start the task"], { data: { again: true } })] },
        { timeline: practice(), conditional_function: () => jsPsych.data.get().filter({ again: true }).last(1).values()[0].response === 0 },
        ...blocks,
      ];
    }

    const timeline = [
      button("<h1>Welcome</h1><p>You will do three short visual memory tasks. Each one starts with practice, and there are breaks.</p><p>You may stop at any time. Just tell the researcher.</p>", ["Continue"]),
      { type: jsPsychCallFunction, async: true, func: (done) => { // measure the refresh rate
        const t = []; const f = (now) => { t.push(now); if (t.length < 61) requestAnimationFrame(f); else {
          const d = t.slice(1).map((x, i) => x - t[i]).sort((a, b) => a - b); frameMs = d[30]; done(); } }; requestAnimationFrame(f); } },
      ...session.tasks.flatMap((part, t) => [
        ...taskTimeline(part, t),
        ...(t < 2 ? [button("<h1>Task finished</h1><p>Take a few minutes to rest before the next task.</p>", ["Continue"])] : []),
      ]),
      { type: jsPsychFullscreen, fullscreen_mode: false, delay_after: 0 },
    ];

    function finish() {
      window.removeEventListener("beforeunload", warn);
      const csv = STORAGE.toCsv(rows);
      window.SESSION_CSV = csv;
      STORAGE.download(file, csv);
      document.body.innerHTML = `<div class="page center"><h1>Thank you</h1><p>The tasks are finished. Please tell the researcher.</p>
        <div class="researcher"><p>Researcher: check that <code>${file}</code> is in the Downloads folder (${rows.length} trials).${saved ? "" : " The backup copy in the browser could not be saved."}</p>
        <button id="again">Save the file again</button> <button id="wipe">File checked, delete the browser copy</button></div></div>`;
      $("again").onclick = () => STORAGE.download(file, csv);
      $("wipe").onclick = (e) => { STORAGE.removeBackup(file); e.target.textContent = "Browser copy deleted"; e.target.disabled = true; };
    }
    window.SESSION = session;
    if (simulate) jsPsych.simulate(timeline, simulate === "visual" ? "visual" : "data-only");
    else jsPsych.run(timeline);
  }
})();
