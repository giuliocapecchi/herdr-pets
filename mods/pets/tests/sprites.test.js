// Run with: node --test mods/pets/tests/
import { test } from "node:test";
import assert from "node:assert/strict";
import { SPECIES, RARITIES, HATS, EYES, STATS, compose, eggGrid } from "../sprites.js";

const INK = "#1b1d2a";
const POSES = ["idle", "work", "blocked", "done"];
const pet = (over = {}) => ({ species: "cat", rarity: "common", eyes: "dot", hat: null, shiny: false, name: "Tofu", stats: [5, 5, 5, 5, 5], ...over });
const colors = (grid) => new Set(grid.flat().filter(Boolean));

test("18 species, ids match the spec", () => {
  assert.deepEqual(SPECIES.map((s) => s.id), ["duck", "goose", "blob", "cat", "dragon", "octopus", "owl", "penguin", "turtle", "snail", "ghost", "axolotl", "capybara", "cactus", "robot", "rabbit", "mushroom", "chonk"]);
});

test("tables match the spec", () => {
  assert.deepEqual(RARITIES.map((r) => [r.id, r.weight, r.floor, r.stars]), [["common", 50, 5, 1], ["uncommon", 27, 15, 2], ["rare", 14, 25, 3], ["epic", 6, 35, 4], ["legendary", 3, 50, 5]]);
  assert.deepEqual(Object.keys(HATS), ["crown", "tophat", "propeller", "halo", "wizard", "beanie", "tinyduck"]);
  assert.deepEqual(Object.keys(EYES), ["dot", "star", "cross", "ring", "swirl", "round"]);
  assert.deepEqual(STATS, ["DEBUGGING", "PATIENCE", "CHAOS", "WISDOM", "SNARK"]);
});

test("every species × hat × eyes × pose × frame composes without throwing, as a 24×24 grid", () => {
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

// The hue rotation barely changes pale species, so goose, ghost, robot and rabbit carry a shiny palette of their own.
test("goose, ghost, robot and rabbit have a shiny palette; the rest rotate their hue", () => {
  assert.deepEqual(SPECIES.filter((s) => s.shiny).map((s) => s.id), ["goose", "ghost", "robot", "rabbit"]);
});

test("a shiny palette names every colour of the species", () => {
  for (const s of SPECIES.filter((s) => s.shiny)) assert.deepEqual(Object.keys(s.shiny.pal).sort(), Object.keys(s.pal).sort(), s.id);
});

test("a species with a shiny palette is drawn in it", () => {
  for (const s of SPECIES.filter((s) => s.shiny)) {
    const shiny = colors(compose(pet({ species: s.id, shiny: true }), "idle", 0).grid);
    assert.ok(shiny.has(s.shiny.pal.b) && !shiny.has(s.pal.b), s.id);
  }
  const goose = colors(compose(pet({ species: "goose", shiny: true }), "idle", 0).grid);
  assert.ok(goose.has("#363b55") && goose.has("#ff4d6d"));
});

test("shiny goose gets light eyes on its dark body", () => {
  const grid = compose(pet({ species: "goose", shiny: true }), "work", 0).grid;
  assert.equal(grid[7][17], "#ffffff");
});

test("white eyes keep their highlight, drawn in ink", () => {
  for (const eyes of ["ring", "swirl", "round"]) {
    const grid = compose(pet({ species: "goose", shiny: true, eyes }), "work", 0).grid;
    const cells = new Set([6, 7, 8].flatMap((y) => [16, 17, 18].map((x) => grid[y][x])));
    assert.ok(cells.has("#ffffff") && cells.has(INK), eyes);
  }
});

test("robot: the antenna light is red, cyan when shiny; the chest lights keep their colours", () => {
  const plain = compose(pet({ species: "robot" }), "idle", 0).grid;
  const shiny = compose(pet({ species: "robot", shiny: true }), "idle", 0).grid;
  assert.deepEqual([plain[2][11], plain[2][12]], ["#ff5a5a", "#ff5a5a"]);
  assert.deepEqual([shiny[2][11], shiny[2][12]], ["#59e3ff", "#59e3ff"]);
  for (const g of [plain, shiny]) assert.deepEqual([g[17][11], g[17][12]], ["#59e3ff", "#ff5a5a"]);
  assert.equal(shiny[10][9], "#ffd36b");
});

test("every colour is #rrggbb or #rrggbbaa (what GPUI takes)", () => {
  for (const s of SPECIES) for (const rarity of ["common", "epic", "legendary"]) for (const shiny of [false, true]) for (const pose of POSES) for (const f of [0, 1])
    for (const c of colors(compose(pet({ species: s.id, rarity, shiny, hat: "crown", eyes: "star" }), pose, f).grid)) assert.match(c, /^#[0-9a-f]{6}([0-9a-f]{2})?$/, c);
});

test("rarities carry their display colour, separate from the outline", () => {
  assert.deepEqual(Object.fromEntries(RARITIES.map((r) => [r.id, r.color])), { common: "#9aa3b4", uncommon: "#5fbf70", rare: "#5f9bff", epic: "#b47bf0", legendary: "#f0b43a" });
});

test("done is one still frame: frame 1 equals frame 0", () => {
  assert.deepEqual(compose(pet({ rarity: "rare" }), "done", 1).grid, compose(pet({ rarity: "rare" }), "done", 0).grid);
});

test("a hat stays visible on every species, even on the work hop frame", () => {
  for (const s of SPECIES) for (const hat of Object.keys(HATS)) {
    const { grid, dy } = compose(pet({ species: s.id, hat, rarity: "rare" }), "work", 0);
    const hatRows = grid.map((row, y) => [y + dy, row.filter((c) => ["#ffcf33", "#e63946", "#3d7be0", "#8a4fd8", "#2fb3a0"].includes(c)).length]).filter(([, n]) => n > 0);
    assert.ok(hatRows.some(([y]) => y >= 0), `${s.id} ${hat}: no hat pixel on screen`);
  }
});

test("unknown species throws a clear error", () => {
  assert.throws(() => compose(pet({ species: "unicorn" }), "idle", 0), /unknown species: unicorn/);
});

test("the egg is a 24×24 shape with an outline, shown until a pet hatches", () => {
  const g = eggGrid();
  assert.equal(g.length, 24);
  assert.ok(g.every((row) => row.length === 24));
  const cells = g.flat().filter(Boolean);
  assert.ok(cells.length > 150, `${cells.length} painted`);
  assert.ok(cells.includes("#1b1d2a"), "outlined in ink");
});

test("the egg is pear-shaped: narrow near the top, wide and round below the middle", () => {
  const g = eggGrid(), width = (y) => g[y].filter((c) => c && c !== "#1b1d2a").length;
  assert.ok(width(5) <= 8, `row 5: ${width(5)}`);
  assert.ok(width(16) >= 14, `row 16: ${width(16)}`);
  assert.ok(g.flat().includes("#e0a96d"), "its spots");
});

test("hatching art: the cracked egg adds a crack; the burst keeps the bottom shell and throws sparkles", () => {
  const ink = (g) => g.flat().filter((c) => c === "#1b1d2a").length;
  const whole = eggGrid(), cracked = eggGrid("crack"), burst = eggGrid("burst");
  assert.ok(ink(cracked) > ink(whole) + 6, "a visible crack");
  const shellAbove = (g) => g.slice(0, 11).flat().filter((c) => c === "#fbf3e2").length;
  assert.ok(shellAbove(burst) < shellAbove(whole) / 3, "the top of the shell is gone");
  assert.ok(burst.flat().includes("#ffe27a"), "sparkles");
});
