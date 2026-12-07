import { test } from "node:test";
import assert from "node:assert/strict";
import { rollPet, validPet, reconcile, dropPredicate, heldBy, peakOf, SHINY_ODDS, worked, hatchedBy, rested } from "../roll.js";
import { SPECIES, RARITIES } from "../sprites.js";

// Seeded PRNG so the statistical tests are stable.
function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

test("rarity distribution over 100k rolls within ±1 point of 50/27/14/6/3", () => {
  assert.deepEqual(RARITIES.map((r) => r.weight), [50, 27, 14, 6, 3]);
  const rnd = mulberry32(1), n = 100000, count = {};
  for (let i = 0; i < n; i++) { const r = rollPet(rnd).rarity; count[r] = (count[r] ?? 0) + 1; }
  for (const r of RARITIES) assert.ok(Math.abs(count[r.id] / n * 100 - r.weight) <= 1, `${r.id}: ${count[r.id] / n * 100}%`);
});

test("shiny rate is 2%, between 1.7% and 2.3% over 100k", () => {
  assert.equal(SHINY_ODDS, 0.02);
  const rnd = mulberry32(2), n = 100000; let s = 0;
  for (let i = 0; i < n; i++) if (rollPet(rnd).shiny) s++;
  assert.ok(s / n >= .017 && s / n <= .023, `${s / n * 100}%`);
});

test("stats respect the rarity floor; peak is the highest; common has no hat", () => {
  const rnd = mulberry32(3);
  for (let i = 0; i < 5000; i++) {
    const p = rollPet(rnd);
    const floor = RARITIES.find((r) => r.id === p.rarity).floor;
    assert.equal(p.stats.length, 5);
    for (const v of p.stats) assert.ok(v >= floor && v <= 100, `${p.rarity} ${v}`);
    assert.equal(p.stats.filter((v) => v === Math.max(...p.stats)).length, 1, "one clear best stat");
    assert.equal(p.peak, undefined);
    assert.equal(p.dump, undefined);
    if (p.rarity === "common") assert.equal(p.hat, null);
    assert.ok(validPet(p));
  }
});

test("species is drawn at random, each about 1 in 18, and may repeat among live agents", () => {
  const rnd = mulberry32(4), n = 90000, count = {};
  for (let i = 0; i < n; i++) { const s = rollPet(rnd).species; count[s] = (count[s] ?? 0) + 1; }
  for (const sp of SPECIES) assert.ok(Math.abs(count[sp.id] / n - 1 / 18) < 0.006, `${sp.id}: ${count[sp.id] / n}`);
  // 18 agents at once don't make a full set any more.
  const one = mulberry32(40), cast = Array.from({ length: 18 }, () => rollPet(one).species);
  assert.ok(new Set(cast).size < 18);
});

test("validPet rejects foreign data", () => {
  const good = rollPet(mulberry32(5));
  assert.equal(validPet(null), false);
  assert.equal(validPet("gandalf"), false);
  assert.equal(validPet({ ...good, species: "unicorn" }), false);
  assert.equal(validPet({ ...good, rarity: "mythic" }), false);
  assert.equal(validPet({ ...good, stats: [1, 2] }), false);
  assert.equal(validPet({ ...good, hat: "sombrero" }), false);
});

test("reconcile keeps everyone when canDrop is null (terminals not known yet)", () => {
  const rnd = mulberry32(6), a = rollPet(rnd), b = rollPet(rnd);
  const { cast, changed } = reconcile({ t1: a, t2: b }, ["t1"], null, rnd);
  assert.deepEqual(cast, { t1: a, t2: b });
  assert.equal(changed, false);
});

test("reconcile drops dead addresses and keeps live pets unchanged", () => {
  const rnd = mulberry32(7), a = rollPet(rnd), b = rollPet(rnd);
  const { cast, changed } = reconcile({ t1: a, t2: b }, ["t1"], (x) => x !== "t1", rnd);
  assert.deepEqual(cast, { t1: a });
  assert.equal(changed, true);
});

test("reconcile rolls new agents and re-rolls invalid entries, listing them", () => {
  const rnd = mulberry32(8), a = rollPet(rnd);
  const { cast, changed, rerolled } = reconcile({ t1: a, t2: { species: "gandalf" } }, ["t1", "t2", "t3"], () => false, rnd);
  assert.equal(cast.t1, a);
  assert.ok(validPet(cast.t2) && validPet(cast.t3));
  assert.deepEqual(rerolled, ["t2"]);
  assert.equal(changed, true);
});

test("reconcile with nothing to do reports no change", () => {
  const rnd = mulberry32(9), a = rollPet(rnd);
  assert.equal(reconcile({ t1: a }, ["t1"], () => false, rnd).changed, false);
});

test("a listed agent is never dropped or re-rolled, even if canDrop says yes", () => {
  const rnd = mulberry32(10), a = rollPet(rnd), b = rollPet(rnd);
  for (let i = 0; i < 3; i++) {
    const r = reconcile({ "vps/t7": a, t1: b }, ["vps/t7", "t1"], () => true, rnd);
    assert.deepEqual(r.cast, { "vps/t7": a, t1: b });
    assert.equal(r.changed, false);
  }
});

test("only what canDrop allows goes: a remote pet waits for its machine", () => {
  const rnd = mulberry32(11), a = rollPet(rnd), b = rollPet(rnd);
  const r = reconcile({ "vps/t7": a, t9: b }, [], (x) => !x.startsWith("vps/"), rnd);
  assert.deepEqual(r.cast, { "vps/t7": a });
});

test("a stored cast that isn't an object starts empty and is reported", () => {
  const rnd = mulberry32(12);
  for (const bad of ["x", [1, 2], 42, null]) {
    const r = reconcile(bad, ["t1"], () => false, rnd);
    assert.deepEqual(Object.keys(r.cast), ["t1"]);
    assert.equal(r.corrupt, bad !== null);
  }
});

test("peakOf is the index of the highest stat", () => assert.equal(peakOf([5, 90, 30, 2, 40]), 1));

test("old pets with extra fields stay valid", () => {
  const p = rollPet(mulberry32(13));
  assert.ok(validPet({ ...p, peak: 1, dump: 2 }));
});

const term = (address, state = "live") => ({ address, state });
test("dropPredicate: nothing goes while no terminal is known", () => {
  assert.equal(dropPredicate([], [{ name: null, layout: "ready" }]), null);
});

test("dropPredicate: a pet goes when its terminal is gone and its machine is ready", () => {
  const canDrop = dropPredicate([term("t1")], [{ name: null, layout: "ready" }, { name: "vps", layout: "ready" }]);
  assert.equal(canDrop("t1"), false);
  assert.equal(canDrop("t2"), true);
  assert.equal(canDrop("vps/t7"), true);
});

test("dropPredicate: local loading keeps local pets even when a remote is ready", () => {
  const canDrop = dropPredicate([term("vps/t1")], [{ name: null, layout: "loading" }, { name: "vps", layout: "ready" }]);
  assert.equal(canDrop("t2"), false);
  assert.equal(canDrop("vps/t9"), true);
});

test("dropPredicate: an unknown, loading or unavailable remote keeps its pets", () => {
  const canDrop = dropPredicate([term("t1")], [{ name: null, layout: "ready" }, { name: "a", layout: "loading" }, { name: "b", layout: "unavailable" }]);
  for (const x of ["a/t1", "b/t1", "c/t1"]) assert.equal(canDrop(x), false, x);
});

test("dropPredicate: with no entry for this computer, local pets can still go", () => {
  const canDrop = dropPredicate([term("t1")], [{ name: "vps", layout: "loading" }]);
  assert.equal(canDrop("t2"), true);
  assert.equal(canDrop("vps/t2"), false);
});

test("a listed agent hatches only once it has worked: no pet before, a pet after", () => {
  const rnd = mulberry32(20);
  const fresh = reconcile({}, ["t1"], () => false, rnd, () => false);
  assert.deepEqual(fresh.cast, {});
  assert.equal(fresh.changed, false);
  const hatched = reconcile(fresh.cast, ["t1"], () => false, rnd, (a) => a === "t1");
  assert.ok(validPet(hatched.cast.t1));
  assert.equal(hatched.changed, true);
});

test("a pet already out stays, whatever its agent's status now", () => {
  const rnd = mulberry32(21), a = rollPet(rnd);
  const r = reconcile({ t1: a }, ["t1"], () => false, rnd, () => false);
  assert.equal(r.cast.t1, a);
  assert.equal(r.changed, false);
});

test("worked: working and done mean the agent got a prompt; idle doesn't, nor needs-you (a trust or permission prompt can come before any)", () => {
  assert.deepEqual(["working", "blocked", "done", "idle"].map(worked), [true, false, true, false]);
});

test("hatchedBy: a main agent hatches once it has worked after resting; a sub-agent at once, without an egg", () => {
  const agents = [{ address: "t1", status: "idle" }, { address: "t2", status: "working" }, { address: "t3", status: "idle" }];
  const terms = [{ address: "t1", parent: null }, { address: "t2" }, { address: "t3", parent: "t2" }];
  const hatched = hatchedBy(agents, terms, new Set(["t1", "t2"]));
  assert.deepEqual(["t1", "t2", "t3"].map(hatched), [false, true, true]);
});

test("hatchedBy: working before Herdr ever saw the agent at rest doesn't hatch it (Codex spins its title while its MCP servers start)", () => {
  const agents = [{ address: "t1", status: "working" }, { address: "t2", status: "done" }];
  const hatched = hatchedBy(agents, [{ address: "t1" }, { address: "t2" }], new Set());
  assert.deepEqual(["t1", "t2"].map(hatched), [false, false]);
});

test("rested: only idle is rest, not needs-you (a trust prompt, then Codex's spinner), working or done; agents that left are forgotten", () => {
  const before = new Set(["t1", "gone"]);
  const agents = [{ address: "t1", status: "working" }, { address: "t2", status: "idle" }, { address: "t3", status: "blocked" }, { address: "t4", status: "working" }, { address: "t5", status: "done" }];
  assert.deepEqual([...rested(before, agents)].sort(), ["t1", "t2"]);
});

test("an unreadable stored pet goes even while its agent is still an egg, so the list never trips on it", () => {
  const r = reconcile({ t1: { species: "cat" } }, ["t1"], () => false, mulberry32(30), () => false);
  assert.deepEqual(r.cast, {});
  assert.deepEqual(r.rerolled, ["t1"]);
  assert.equal(r.changed, true);
});

test("in server mode (no rnd) nothing is rolled: an agent ready to hatch waits as an egg, listed in waiting", () => {
  const kept = { ...rollPet(mulberry32(9)), id: "kept" };
  const r = reconcile({ t1: kept }, ["t1", "t2", "t3"], null, null, (a) => a !== "t3");
  assert.deepEqual(r.cast, { t1: kept });
  assert.deepEqual(r.waiting, ["t2"]);
  assert.equal(r.changed, false);
});

test("in local mode nobody waits", () => {
  assert.deepEqual(reconcile({}, ["t1"], null, mulberry32(10)).waiting, []);
});

test("heldBy: a pet is held by a listed agent, or on a machine that hasn't answered yet", () => {
  const held = heldBy(["t1", "a/t1"], [{ name: null, layout: "ready" }, { name: "a", layout: "ready" }, { name: "b", layout: "loading" }]);
  for (const x of ["t1", "a/t1", "b/t1", "c/t1"]) assert.equal(held(x), true, x);
  for (const x of ["t2", "a/t2"]) assert.equal(held(x), false, x);
  assert.equal(heldBy([], [{ name: null, layout: "loading" }])("t2"), true);
});
