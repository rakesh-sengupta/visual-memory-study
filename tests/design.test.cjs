/* Run with: node --test tests/design.test.cjs */
const test = require("node:test"), assert = require("node:assert/strict");
const CONFIG = require("../src/config.js"), D = require("../src/design.js"), S = require("../src/stimuli.js"), ST = require("../src/storage.js");
const count = (xs, f) => xs.reduce((m, x) => (m[f(x)] = (m[f(x)] || 0) + 1, m), {});
const sessions = Array.from({ length: 48 }, (_, i) => D.buildSession(i + 1, CONFIG));

test("every task has 30 trials per set size and delay, half with a change, balanced in each block", () => {
  for (const s of sessions) for (const t of s.tasks) {
    const all = t.blocks.flat();
    assert.equal(all.length, 180);
    const c = count(all, (x) => [x.setSize, x.delayMs, x.isChange].join());
    assert.equal(Object.keys(c).length, 12); assert.ok(Object.values(c).every((n) => n === 15));
    for (const b of t.blocks) assert.ok(Object.values(count(b, (x) => [x.setSize, x.delayMs, x.isChange].join())).every((n) => n === 5));
    assert.ok(all.every((x) => x.items.length === x.setSize && x.changeIndex < x.setSize));
  }
});
test("48 participants fill the six task orders equally, and each task is first 16 times", () => {
  assert.deepEqual(Object.values(count(sessions, (s) => s.order.join())), Array(6).fill(8));
  assert.deepEqual(Object.values(count(sessions, (s) => s.order[0])), [16, 16, 16]);
});
test("the color task uses the same displays as the ownership task", () => {
  for (const s of sessions) {
    const get = (k) => s.tasks.find((t) => t.task === k).blocks.flat().sort((a, b) => a.displayId.localeCompare(b.displayId));
    assert.deepEqual(get("color"), get("ownership"));
  }
});
test("a participant number always gives the same session, and different numbers give different ones", () => {
  const j = (n) => JSON.stringify(D.buildSession(n, CONFIG).tasks.map((t) => t.blocks));
  assert.equal(j(7), j(7)); assert.notEqual(j(7), j(8));
});
test("pairs never touch, stay on the canvas and use each color once", () => {
  for (const s of sessions.slice(0, 12)) for (const x of s.tasks.find((t) => t.task === "ownership").blocks.flat()) {
    const box = x.items.map((it) => { const g = S.pairGeometry(it, CONFIG); return [Math.min(g.a[0], g.b[0]), Math.min(g.a[1], g.b[1]), Math.max(g.a[0], g.b[0]) + g.a[2], Math.max(g.a[1], g.b[1]) + g.a[3]]; });
    for (const b of box) assert.ok(b[0] >= 0 && b[1] >= 0 && b[2] <= CONFIG.canvas.width && b[3] <= CONFIG.canvas.height);
    box.forEach((a, i) => box.slice(i + 1).forEach((b) => assert.ok(a[2] + 20 < b[0] || b[2] + 20 < a[0] || a[3] + 20 < b[1] || b[3] + 20 < a[1])));
    assert.equal(new Set(x.items.flatMap((i) => [i.a, i.b])).size, 2 * x.setSize);
    for (const it of x.items) assert.deepEqual(S.pairGeometry(it, CONFIG).patch.slice(2), [70, 60]);
  }
});
test("a moved square lands far from its old place and clear of the others", () => {
  const d = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
  for (const s of sessions.slice(0, 12)) for (const x of s.tasks.find((t) => t.task === "location").blocks.flat()) {
    assert.ok(d(x.moved, x.items[x.changeIndex]) >= CONFIG.square.minShift);
    x.items.forEach((q, i) => { if (i !== x.changeIndex) assert.ok(d(x.moved, q) >= CONFIG.square.minSeparation); });
  }
});
test("which shape is in front cannot be guessed from color, side or position", () => {
  const items = sessions.flatMap((s) => s.tasks.find((t) => t.task === "ownership").blocks.flat()).flatMap((x) => x.items);
  const share = (f) => items.filter(f).length / items.length;
  assert.ok(Math.abs(share((i) => i.front === "a") - 0.5) < 0.015);
  assert.ok(Math.abs(share((i) => (i.front === "a") === (i.sx > 0)) - 0.5) < 0.015);
  assert.ok(Math.abs(share((i) => (i.front === "a") === (i.sy > 0)) - 0.5) < 0.015);
});
test("practice has change and no-change trials in equal number and both delays", () => {
  const p = sessions[0].tasks[0].practice();
  assert.equal(p.length, 12);
  assert.equal(p.filter((x) => x.isChange).length, 6);
  assert.equal(new Set(p.filter((x) => x.phase === "practice").map((x) => x.delayMs)).size, 2);
});
test("CSV quotes cells that hold commas and quotes", () => {
  const line = ST.toCsv([{ participant_id: "P01", items: '{"a":[1,2]}' }]).split("\n")[1];
  assert.ok(line.startsWith("P01,") && line.endsWith('"{""a"":[1,2]}"'));
});
test("the session fits the time planned for the tasks (48 minutes)", () => {
  const c = CONFIG, ms = sessions[0].tasks.flatMap((t) => t.blocks.flat()).reduce((s, x) => s + c.fixationMs + x.memoryMs + x.delayMs + 1000 + c.blankAfterMs, 0);
  console.log(`main trials take about ${(ms / 60000).toFixed(0)} min with 1-s responses`);
  assert.ok(ms / 60000 < 36);
});
