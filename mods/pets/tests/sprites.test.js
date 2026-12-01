// Run with: node --test mods/pets/tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { SPECIES, RARITIES, HATS, EYES, STATS, compose } from "../sprites.js";

const INK = "#1b1d2a";
const POSES = ["idle", "work", "blocked", "done"];
const pet = (over = {}) => ({ species: "cat", rarity: "common", eyes: "dot", hat: null, shiny: false, name: "Tofu", stats: [5, 5, 5, 5, 5], peak: 0, dump: 1, ...over });
const colors = (grid) => new Set(grid.flat().filter(Boolean));

test("18 species, ids match the spec", () => {
  assert.deepEqual(SPECIES.map((s) => s.id), ["duck", "goose", "blob", "cat", "dragon", "octopus", "owl", "penguin", "turtle", "snail", "ghost", "axolotl", "capybara", "cactus", "robot", "rabbit", "mushroom", "chonk"]);
});

test("tables match the spec", () => {
  assert.deepEqual(RARITIES.map((r) => [r.id, r.weight, r.floor, r.stars]), [["common", 60, 5, 1], ["uncommon", 25, 15, 2], ["rare", 10, 25, 3], ["epic", 4, 35, 4], ["legendary", 1, 50, 5]]);
  assert.deepEqual(Object.keys(HATS), ["crown", "tophat", "propeller", "halo", "wizard", "beanie", "tinyduck"]);
  assert.deepEqual(Object.keys(EYES), ["dot", "star", "cross", "ring", "swirl", "round"]);
  assert.deepEqual(STATS, ["DEBUGGING", "PATIENCE", "CHAOS", "WISDOM", "SNARK"]);
});

test("every species × hat × eyes × pose × frame composes inside 24×24", () => {
  for (const s of SPECIES) for (const hat of [null, ...Object.keys(HATS)]) for (const eyes of Object.keys(EYES))
    for (const pose of POSES) for (const frame of [0, 1]) for (const rarity of ["common", "legendary"]) {
      const { grid, dy } = compose(pet({ species: s.id, hat, eyes, rarity, shiny: rarity === "legendary" }), pose, frame);
      assert.equal(grid.length, 24);
      for (const row of grid) assert.equal(row.length, 24);
      assert.ok(dy === 0 || dy === -1);
    }
});

test("idle sleeps: closed eyes whatever the eye style, and a Z above the head", () => {
  for (const eyes of Object.keys(EYES)) {
    const { grid } = compose(pet({ eyes }), "idle", 0);
    const cat = SPECIES.find((s) => s.id === "cat");
    for (const [ex, ey] of cat.eyes) {
      assert.deepEqual([grid[ey][ex - 1], grid[ey][ex], grid[ey][ex + 1]], [INK, INK, INK], `${eyes}: a shut lid`);
      assert.notEqual(grid[ey - 1][ex], INK, `${eyes}: nothing above the lid`);
      assert.notEqual(grid[ey + 1][ex], INK, `${eyes}: nothing below the lid`);
    }
  }
  const { grid } = compose(pet(), "idle", 0);
  assert.ok(grid.slice(0, 8).some((row) => row.some((c) => c === "#9fb4d8")), "a Z in the top rows");
});

test("idle is still: frame 1 equals frame 0", () => {
  assert.deepEqual(compose(pet(), "idle", 1).grid, compose(pet(), "idle", 0).grid);
});

test("blocked: the red ! bobs one pixel between frames, without changing colour", () => {
  const a = compose(pet(), "blocked", 0).grid, b = compose(pet(), "blocked", 1).grid;
  const bang = (g) => g.map((row, y) => [y, row[21]]).filter(([, c]) => c === "#ff4d4d").map(([y]) => y);
  assert.ok(bang(a).length > 0);
  assert.deepEqual(bang(b), bang(a).map((y) => y + 1));
  for (const g of [a, b]) assert.ok(!g.some((row) => row.includes("#ff8a3d")), "no orange frame");
});

test("work frame 0 hops up one pixel, frame 1 stays down", () => {
  assert.equal(compose(pet(), "work", 0).dy, -1);
  assert.equal(compose(pet(), "work", 1).dy, 0);
});

test("blocked draws a ! in columns 21-22", () => {
  const { grid } = compose(pet(), "blocked", 0);
  assert.ok(grid[2][21] && grid[2][22]);
  assert.equal(compose(pet(), "work", 1).grid[2][21], null);
});

test("rare and up tint the outline; common keeps ink", () => {
  assert.ok(colors(compose(pet(), "idle", 0).grid).has(INK));
  const rare = RARITIES.find((r) => r.id === "rare");
  assert.ok(colors(compose(pet({ rarity: "rare" }), "idle", 0).grid).has(rare.outline));
});

test("epic and legendary have an aura; uncommon has none", () => {
  const hasAura = (r) => [...colors(compose(pet({ rarity: r }), "idle", 0).grid)].some((c) => c.length === 9);
  assert.equal(hasAura("uncommon"), false);
  assert.equal(hasAura("epic"), true);
  assert.equal(hasAura("legendary"), true);
});

test("shiny recolors the body but not the hat", () => {
  const plain = colors(compose(pet({ hat: "crown", rarity: "rare" }), "idle", 0).grid);
  const shiny = colors(compose(pet({ hat: "crown", rarity: "rare", shiny: true }), "idle", 0).grid);
  const cat = SPECIES.find((s) => s.id === "cat");
  assert.ok(plain.has(cat.pal.l) && !shiny.has(cat.pal.l));
  assert.ok(shiny.has(HATS.crown && "#ffcf33"));
});

test("every colour is #rrggbb or #rrggbbaa (what GPUI takes)", () => {
  for (const s of SPECIES) for (const rarity of ["common", "epic", "legendary"]) for (const shiny of [false, true]) for (const pose of POSES) for (const f of [0, 1])
    for (const c of colors(compose(pet({ species: s.id, rarity, shiny, hat: "crown", eyes: "star" }), pose, f).grid)) assert.match(c, /^#[0-9a-f]{6}([0-9a-f]{2})?$/, c);
});

test("unknown species throws a clear error", () => {
  assert.throws(() => compose(pet({ species: "unicorn" }), "idle", 0), /unknown species: unicorn/);
});
