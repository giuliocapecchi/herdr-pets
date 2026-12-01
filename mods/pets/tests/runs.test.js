import { test } from "node:test";
import assert from "node:assert/strict";
import { toRuns } from "../runs.js";
import { compose, SPECIES } from "../sprites.js";

const empty = () => Array.from({ length: 24 }, () => Array(24).fill(null));

test("a row of one colour is one run", () => {
  const g = empty(); for (let x = 3; x < 9; x++) g[5][x] = "#ff0000";
  assert.deepEqual(toRuns(g), [{ x: 3, y: 5, w: 6, c: "#ff0000" }]);
});

test("a colour change splits the run; gaps split it too", () => {
  const g = empty(); g[0][0] = "#a"; g[0][1] = "#a"; g[0][2] = "#b"; g[0][4] = "#b";
  assert.deepEqual(toRuns(g), [{ x: 0, y: 0, w: 2, c: "#a" }, { x: 2, y: 0, w: 1, c: "#b" }, { x: 4, y: 0, w: 1, c: "#b" }]);
});

test("runs cover exactly the painted pixels of a real sprite, with far fewer elements", () => {
  const { grid } = compose({ species: "dragon", rarity: "legendary", eyes: "star", hat: "crown", shiny: true, name: "x", stats: [1, 1, 1, 1, 1], peak: 0, dump: 1 }, "done", 1);
  const runs = toRuns(grid);
  const painted = grid.flat().filter(Boolean).length;
  assert.equal(runs.reduce((n, r) => n + r.w, 0), painted);
  for (const r of runs) for (let i = 0; i < r.w; i++) assert.equal(grid[r.y][r.x + i], r.c);
  assert.ok(runs.length < painted, `${runs.length} runs for ${painted} pixels`);
});

test("every species, rarity, pose and frame stays within 260 runs (the per-frame element budget)", () => {
  for (const s of SPECIES) for (const rarity of ["common", "epic", "legendary"]) for (const pose of ["idle", "work", "blocked", "done"]) for (const f of [0, 1]) {
    const n = toRuns(compose({ species: s.id, rarity, eyes: "star", hat: rarity === "common" ? null : "crown", shiny: rarity === "legendary", name: "x", stats: [1, 1, 1, 1, 1], peak: 0, dump: 1 }, pose, f).grid).length;
    assert.ok(n <= 260, `${s.id} ${rarity} ${pose} ${f}: ${n}`);
  }
});

test("an empty grid has no runs", () => assert.deepEqual(toRuns(empty()), []));
