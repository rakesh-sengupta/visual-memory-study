/* Drawing. All coordinates are whole pixels so edges are sharp and displays compare exactly. */
(function (root) {
  function clear(ctx, cfg) {
    ctx.fillStyle = cfg.background;
    ctx.fillRect(0, 0, cfg.canvas.width, cfg.canvas.height);
  }
  function fixation(ctx, cfg) {
    const x = cfg.canvas.width / 2, y = cfg.canvas.height / 2;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(x - 10, y - 1, 20, 3);
    ctx.fillRect(x - 1, y - 10, 3, 20);
  }

  function pairGeometry(it, cfg) {
    const { width: w, height: h, shiftX, shiftY } = cfg.pair;
    const rect = (s) => [it.cx + (s * it.sx * shiftX) / 2 - w / 2, it.cy + (s * it.sy * shiftY) / 2 - h / 2, w, h].map(Math.round);
    const a = rect(-1), b = rect(1);
    const x = Math.max(a[0], b[0]), y = Math.max(a[1], b[1]);
    return { a, b, patch: [x, y, Math.min(a[0], b[0]) + w - x, Math.min(a[1], b[1]) + h - y] };
  }

  /* Reversing the depth order of the pair recolors exactly the overlap patch.
   * With gap > 0 the same patch is cut free, so the same recoloring changes no depth order. */
  function drawPair(ctx, it, front, gap, cfg) {
    const g = pairGeometry(it, cfg), [x, y, w, h] = g.patch, back = front === "a" ? "b" : "a";
    ctx.fillStyle = cfg.colors[it[back]]; ctx.fillRect(...g[back]);
    ctx.fillStyle = cfg.colors[it[front]]; ctx.fillRect(...g[front]);
    if (gap) {
      ctx.fillStyle = cfg.background; ctx.fillRect(x - gap, y - gap, w + 2 * gap, h + 2 * gap);
      ctx.fillStyle = cfg.colors[it[front]]; ctx.fillRect(x, y, w, h);
    }
  }

  /* changed = true draws the test display of a change trial. */
  function drawDisplay(ctx, task, trial, changed, cfg) {
    trial.items.forEach((it, i) => {
      const hit = changed && i === trial.changeIndex;
      if (task === "location") {
        const p = hit ? trial.moved : it, s = cfg.square.size;
        ctx.fillStyle = "#ffffff"; ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
      } else {
        const front = hit ? (it.front === "a" ? "b" : "a") : it.front;
        drawPair(ctx, it, front, task === "color" ? cfg.pair.gap : 0, cfg);
      }
    });
  }

  const STIMULI = { clear, fixation, pairGeometry, drawPair, drawDisplay };
  if (typeof module !== "undefined" && module.exports) module.exports = STIMULI;
  else root.STIMULI = STIMULI;
})(typeof window !== "undefined" ? window : globalThis);
