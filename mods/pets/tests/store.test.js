import { test } from "node:test";
import assert from "node:assert/strict";
import { toSvg, spriteKey, makeStore, framesOf, EGG } from "../store.js";
import { compose } from "../sprites.js";

const pet = (over = {}) => ({ species: "cat", rarity: "rare", eyes: "dot", hat: "crown", shiny: false, name: "Tofu", stats: [1, 2, 3, 4, 5], ...over });

// An in-memory stand-in for readTextFile/writeTextFile.
function memFs({ failWrite = false } = {}) {
  const files = new Map(), writes = [];
  return {
    files, writes,
    read: async (p) => files.get(p) ?? null,
    write: async (p, text, expected) => {
      writes.push(p);
      if (failWrite) throw new Error("disk full");
      if ((files.get(p) ?? null) !== expected) throw new Error("stale");
      files.set(p, text);
      return null;
    },
  };
}

test("toSvg draws every painted pixel as rects, crisp, with no NaN", () => {
  const { grid, dy } = compose(pet(), "work", 0);
  const svg = toSvg(grid, dy);
  assert.match(svg, /^<svg [^>]*viewBox="0 0 24 24"[^>]*shape-rendering="crispEdges"/);
  assert.ok(svg.endsWith("</svg>"));
  assert.ok((svg.match(/<rect /g) ?? []).length > 20);
  assert.ok(!svg.includes("NaN"));
  const top = grid.findIndex((row) => row.some(Boolean));
  const ys = [...svg.matchAll(/ y="(-?\d+)"/g)].map((m) => Number(m[1]));
  assert.equal(Math.min(...ys), top - 1); // the hop frame is lifted one pixel
});

test("toSvg writes alpha colours as fill + fill-opacity", () => {
  const g = Array.from({ length: 24 }, () => Array(24).fill(null)); g[0][0] = "#ffc4288c";
  assert.match(toSvg(g, 0), /fill="#ffc428" fill-opacity="0.549"/);
});

test("spriteKey depends on looks and pose, not on name or stats", () => {
  const k = spriteKey(pet(), "idle", 0);
  assert.equal(k, spriteKey(pet({ name: "Other", stats: [9, 9, 9, 9, 9] }), "idle", 0));
  assert.notEqual(k, spriteKey(pet({ hat: "halo" }), "idle", 0));
  assert.notEqual(k, spriteKey(pet(), "idle", 1));
  assert.notEqual(k, spriteKey(pet(), "work", 0));
  assert.match(k, /^[a-z0-9-]+$/);
});

test("ensure writes a frame once and returns its path relative to the app home", async () => {
  const fs = memFs(), store = makeStore({ root: "/home/x/.config/herdr-app", read: fs.read, write: fs.write });
  const rel = await store.ensure(pet(), "idle", 0);
  assert.match(rel, /^data\/pets\/sprites\/[a-z0-9-]+\.svg$/);
  assert.ok(fs.files.has("/home/x/.config/herdr-app/" + rel));
  await store.ensure(pet(), "idle", 0);
  assert.equal(fs.writes.length, 1);
});

test("two ensures at once write the file once", async () => {
  const fs = memFs(), store = makeStore({ root: "/r", read: fs.read, write: fs.write });
  const [a, b] = await Promise.all([store.ensure(pet(), "done", 1), store.ensure(pet(), "done", 1)]);
  assert.equal(a, b);
  assert.equal(fs.writes.length, 1);
});

test("an existing file is not rewritten (e.g. after a restart)", async () => {
  const fs = memFs(), store = makeStore({ root: "/r", read: fs.read, write: fs.write });
  const rel = await store.ensure(pet(), "idle", 0);
  const again = makeStore({ root: "/r", read: fs.read, write: fs.write });
  assert.equal(await again.ensure(pet(), "idle", 0), rel);
  assert.equal(fs.writes.length, 1);
});

test("a failed write rejects with the path and reason, and can be retried", async () => {
  const fs = memFs({ failWrite: true }), store = makeStore({ root: "/r", read: fs.read, write: fs.write });
  await assert.rejects(store.ensure(pet(), "idle", 0), (e) => /\/r\/data\/pets\/sprites\/.+\.svg/.test(e.message) && /disk full/.test(e.message));
  await assert.rejects(store.ensure(pet(), "idle", 0));
  assert.equal(fs.writes.length, 2);
});

test("two copies writing the same new frame: the loser of the race still succeeds", async () => {
  const fs = memFs();
  // The other copy writes between our read and our write, so ours is stale.
  let raced = false;
  const { grid, dy } = compose(pet(), "work", 0), drawn = toSvg(grid, dy);
  const read = async (p) => { const v = await fs.read(p); if (!raced) { raced = true; await fs.write(p, drawn, null); } return v; };
  const store = makeStore({ root: "/r", read, write: fs.write });
  const rel = await store.ensure(pet(), "work", 0);
  assert.equal(await fs.read(`/r/${rel}`), drawn, "the winner's sprite stays");
});

test("toSvg declares a large size, so a big card draws the pet sharp instead of upscaling 24 px", () => {
  const svg = toSvg([["#ffffff"]], 0);
  assert.match(svg, /<svg[^>]* width="192" height="192"/);
});

test("the shadow pose is the pet's outline in one grey, for species not met yet", async () => {
  const files = new Map();
  const store = makeStore({ root: "/h", read: async (p) => files.get(p) ?? null, write: async (p, t) => { files.set(p, t); return null; } });
  const p = { species: "dragon", rarity: "common", eyes: "dot", hat: null, shiny: false };
  const rel = await store.ensure(p, "shadow", 0);
  const fills = new Set([...files.get(`/h/${rel}`).matchAll(/fill="(#[0-9a-f]{6})"/gi)].map((m) => m[1]));
  assert.deepEqual([...fills], ["#3a3f4f"]);
  assert.match(rel, /-shadow-0\.svg$/);
  // The bare shape: no sparkles, Zz or marks from a pose.
  const painted = compose(p, "plain", 0).grid.flat().filter(Boolean).length;
  const svg = files.get(`/h/${rel}`);
  const area = [...svg.matchAll(/width="(\d+)" height="1"/g)].reduce((n, m) => n + Number(m[1]), 0);
  assert.equal(area, painted);
});

test("only working and needs-you pets have two frames; every other pose, the shadow too, is one still image", () => {
  assert.deepEqual(framesOf("work"), [0, 1]);
  assert.deepEqual(framesOf("blocked"), [0, 1]);
  for (const pose of ["idle", "done", "shadow", "plain"]) assert.deepEqual(framesOf(pose), [0], pose);
});

test("the egg is its own still sprite", async () => {
  const files = new Map();
  const store = makeStore({ root: "/h", read: async (p) => files.get(p) ?? null, write: async (p, t) => { files.set(p, t); return null; } });
  const rel = await store.ensure(EGG, "egg", 0);
  assert.match(rel, /-egg-0\.svg$/);
  assert.match(files.get(`/h/${rel}`), /<rect /);
  assert.deepEqual(framesOf("egg"), [0]);
});

test("a sprite file that isn't a drawn sprite (empty, truncated) is written again", async () => {
  const p = { species: "cat", rarity: "common", eyes: "dot", hat: null, shiny: false };
  const files = new Map(), path = (rel) => `/h/${rel}`;
  const rel = `data/pets/sprites/${spriteKey(p, "idle", 0)}.svg`;
  for (const broken of ["", "<svg/>", "<svg xmlns"]) {
    files.set(path(rel), broken);
    const store = makeStore({ root: "/h", read: async (q) => files.get(q) ?? null, write: async (q, t, expected) => {
      if (expected !== (files.get(q) ?? null)) throw new Error("stale"); files.set(q, t); return null; } });
    await store.ensure(p, "idle", 0);
    assert.match(files.get(path(rel)), /<rect [^>]+\/><\/svg>$/, JSON.stringify(broken));
  }
});

test("ensureFile writes any picture once, under its own path", async () => {
  const files = new Map(); let writes = 0;
  const store = makeStore({ root: "/h", read: async (p) => files.get(p) ?? null, write: async (p, t) => { writes++; files.set(p, t); return null; } });
  const pic = '<svg><rect width="1" height="1"/></svg>';
  assert.equal(await store.ensureFile("data/pets/fx/a.svg", () => pic), "data/pets/fx/a.svg");
  await store.ensureFile("data/pets/fx/a.svg", () => pic);
  assert.equal(writes, 1);
  assert.equal(files.get("/h/data/pets/fx/a.svg"), pic);
});
