/* Trial lists. Everything random comes from a generator seeded by the participant
 * number, so any participant's exact sequence can be rebuilt. */
(function (root) {
  const TASKS = ["location", "color", "ownership"];
  // All six orders. Participants 1-6 get one each, then the cycle repeats.
  const ORDERS = [[0, 1, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0], [0, 2, 1], [1, 0, 2]];

  function makeRng(seed) {          // mulberry32
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const int = (rng, n) => Math.floor(rng() * n);
  function shuffle(rng, xs) {
    const a = xs.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = int(rng, i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  const seedFor = (num) => 20261216 + num * 7919;
  const taskOrder = (num) => ORDERS[(num - 1) % ORDERS.length].map((i) => TASKS[i]);

  /* Overlapping pairs, used by both the ownership task and its color control.
   * Item fields: cx, cy (center of the overlap), sx, sy (direction from shape a to b),
   * a, b (color names), front ("a" or "b"). */
  function pairDisplay(rng, cfg, n) {
    const { width, height } = cfg.canvas, cw = width / 3, ch = height / 2, j = cfg.pair.jitter;
    const cells = shuffle(rng, [0, 1, 2, 3, 4, 5]).slice(0, n);
    const names = shuffle(rng, Object.keys(cfg.colors));
    const items = cells.map((c, i) => ({
      cx: Math.round((c % 3 + 0.5) * cw + (rng() * 2 - 1) * j),
      cy: Math.round((Math.floor(c / 3) + 0.5) * ch + (rng() * 2 - 1) * j),
      sx: rng() < 0.5 ? -1 : 1, sy: rng() < 0.5 ? -1 : 1,
      a: names[2 * i], b: names[2 * i + 1], front: rng() < 0.5 ? "a" : "b",
    }));
    return { items, changeIndex: int(rng, n) };
  }

  const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  function squareDisplay(rng, cfg, n) {
    const { width, height } = cfg.canvas, s = cfg.square;
    const point = () => ({
      x: Math.round(s.margin + rng() * (width - 2 * s.margin)),
      y: Math.round(s.margin + rng() * (height - 2 * s.margin)),
    });
    for (;;) {
      const items = [];
      for (let k = 0; items.length < n && k < 500; k++) {
        const p = point();
        if (items.every((q) => dist(p, q) >= s.minSeparation)) items.push(p);
      }
      if (items.length < n) continue;
      const changeIndex = int(rng, n);
      for (let k = 0; k < 500; k++) {
        const p = point();
        // The new place must be clear of the other squares and far enough from the old one.
        if (dist(p, items[changeIndex]) >= s.minShift &&
            items.every((q, i) => i === changeIndex || dist(p, q) >= s.minSeparation))
          return { items, changeIndex, moved: p };
      }
    }
  }

  function cellsOf(cfg) {
    const out = [];
    for (const setSize of cfg.setSizes) for (const delayMs of cfg.delaysMs) for (const isChange of [0, 1])
      out.push({ setSize, delayMs, isChange });
    return out;
  }

  /* Split each cell's displays evenly over blocks, then shuffle within blocks. */
  function arrange(rng, cfg, byCell) {
    const perBlock = cfg.trialsPerCell / 2 / cfg.blocksPerTask;
    const pools = byCell.map((xs) => shuffle(rng, xs));
    return Array.from({ length: cfg.blocksPerTask }, (_, b) =>
      shuffle(rng, pools.flatMap((xs) => xs.slice(b * perBlock, (b + 1) * perBlock))));
  }

  function practiceList(rng, cfg, make) {
    const part = (p, label, memoryMs, delays) => shuffle(rng, Array.from({ length: p.trials }, (_, i) => {
      const setSize = p.setSizes[i % p.setSizes.length];
      return { phase: label, setSize, memoryMs, delayMs: delays[Math.floor(i / 2) % delays.length],
        isChange: Math.floor(i / p.setSizes.length) % 2, ...make(setSize) };
    }));
    const f = cfg.practiceFull, s = cfg.practiceSlow;
    return () => [...part(s, "practice_slow", s.memoryMs, [s.delayMs]), ...part(f, "practice", cfg.memoryMs, cfg.delaysMs)];
  }

  function buildSession(num, cfg) {
    const perBlock = cfg.trialsPerCell / 2 / cfg.blocksPerTask;
    if (!Number.isInteger(perBlock) || perBlock < 1)
      throw new Error("trialsPerCell must be a multiple of 2 x blocksPerTask");
    const seed = seedFor(num), rng = makeRng(seed), cells = cellsOf(cfg), half = cfg.trialsPerCell / 2;
    let k = 0;
    const base = (c, extra) => ({ phase: "main", memoryMs: cfg.memoryMs, ...c, ...extra });
    const fill = (make, tag) => cells.map((c) => Array.from({ length: half }, () =>
      base(c, { displayId: `${tag}${++k}`, ...make(c.setSize) })));
    const pairs = fill((n) => pairDisplay(rng, cfg, n), "pair");
    const squares = fill((n) => squareDisplay(rng, cfg, n), "loc");
    // The color control reuses the ownership displays, in a new order.
    const source = { location: squares, color: pairs, ownership: pairs };
    const make = { location: (n) => squareDisplay(rng, cfg, n), color: (n) => pairDisplay(rng, cfg, n), ownership: (n) => pairDisplay(rng, cfg, n) };
    const order = taskOrder(num);
    return { seed, order, tasks: order.map((task) => ({
      task, practice: practiceList(rng, cfg, make[task]), blocks: arrange(rng, cfg, source[task]),
    })) };
  }

  const DESIGN = { TASKS, ORDERS, makeRng, shuffle, seedFor, taskOrder, pairDisplay, squareDisplay, buildSession };
  if (typeof module !== "undefined" && module.exports) module.exports = DESIGN;
  else root.DESIGN = DESIGN;
})(typeof window !== "undefined" ? window : globalThis);
