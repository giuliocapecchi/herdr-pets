import { test } from "node:test";
import assert from "node:assert/strict";
import { parseCollection, addPets, assignedIds, swapChoices, swapVersions, restorePet, placePet, entryId, better, bySpecies, summary, saveNew, makeRecorder, utf8Length, COLLECTION_PATH } from "../collection.js";
import { reconcile } from "../roll.js";

const pet = (over = {}) => ({ species: "cat", rarity: "common", eyes: "dot", hat: null, shiny: false, name: "Pepper", stats: [10, 20, 30, 40, 50], ...over });
const item = (address, over, agent = "claude", place = "herdr-pets") => ({ address, pet: pet(over), agent, place });
const NOW = Date.UTC(2026, 11, 1, 14, 0);

test("no file yet is an empty collection", () => {
  assert.deepEqual(parseCollection(null), { v: 1, pets: [] });
});

test("a file that isn't a collection throws, naming the problem, so nothing overwrites it", () => {
  for (const bad of ["{", "[]", '{"v":1}', '{"v":1,"pets":{}}', '"x"']) assert.throws(() => parseCollection(bad), /collection/);
});

test("entries that aren't valid pets are skipped on read, the rest kept", () => {
  const good = addPets({ v: 1, pets: [] }, [item("t1")], NOW).col.pets[0];
  const col = parseCollection(JSON.stringify({ v: 1, pets: [good, { species: "unicorn" }, null] }));
  assert.deepEqual(col.pets, [good]);
});

test("addPets records a pet once, with its looks, agent, place and date", () => {
  let { col, added } = addPets({ v: 1, pets: [] }, [item("t1")], NOW);
  assert.equal(added, 1);
  const e = col.pets[0];
  assert.equal(e.species, "cat");
  assert.equal(e.name, "Pepper");
  assert.equal(e.agent, "claude");
  assert.equal(e.place, "herdr-pets");
  assert.equal(e.metAt, "2026-12-01T14:00:00.000Z");
  ({ col, added } = addPets(col, [item("t1")], NOW + 1000));
  assert.equal(added, 0);
  assert.equal(col.pets.length, 1);
});

test("the same looks on another terminal, or a new roll on the same one, is a new entry", () => {
  const { col } = addPets({ v: 1, pets: [] }, [item("t1"), item("t2"), item("t1", { name: "Mochi" })], NOW);
  assert.equal(col.pets.length, 3);
});

test("restoring a pet keeps its encounter and prevents assigning it to another terminal", () => {
  const { col } = addPets({ v: 1, pets: [] }, [
    item("t1", { name: "Pepper" }),
    item("t2", { name: "Mochi" }),
    item("t3", { name: "Biscuit" }),
    item("t4", { name: "Pixel", species: "duck", rarity: "rare" }),
  ], NOW);
  const [pepper, mochi] = col.pets;
  const cast = { t1: pet(), t3: pet({ name: "Biscuit" }) };
  const next = restorePet(cast, "t1", mochi);
  assert.equal(next.t1.name, "Mochi");
  assert.equal(entryId("t1", next.t1), mochi.id);
  assert.equal(next.t3, cast.t3);
  assert.equal(addPets(col, [{ address: "t1", pet: next.t1 }], NOW + 1000).added, 0);
  assert.equal(restorePet(next, "t3", mochi), null);
  assert.equal(restorePet(next, "t1", mochi), null);
  assert.equal(restorePet(next, "t2", pepper), null);
  assert.equal(restorePet(next, "t1", pepper).t1.name, "Pepper");
});

test("the swap menu keeps the rarest pet per species visible even when assigned", () => {
  const { col } = addPets({ v: 1, pets: [] }, [
    item("t1", { name: "Pepper", rarity: "legendary" }),
    item("t2", { name: "Mochi", rarity: "rare", shiny: true }),
    item("t3", { name: "Biscuit", rarity: "rare", stats: [99, 99, 99, 99, 99] }),
    item("t4", { name: "Pixel", species: "duck", rarity: "epic" }),
    item("t5", { name: "Noodle", species: "duck" }),
    item("t6", { name: "Ember", species: "dragon" }),
  ], NOW);
  const cast = { t1: pet({ name: "Pepper", rarity: "legendary" }) };
  assert.deepEqual(swapChoices(col, cast).map(({ pet, assigned }) => [pet.name, assigned]), [
    ["Pepper", true], ["Pixel", false], ["Ember", false],
  ]);
  const next = restorePet(cast, "t1", col.pets[3]);
  assert.deepEqual(swapChoices(col, next).map(({ pet, assigned }) => [pet.name, assigned]), [
    ["Pepper", false], ["Pixel", true], ["Ember", false],
  ]);
});

test("swapVersions: every look met of a species, best first, one row per look, a free one when there is one", () => {
  const { col } = addPets({ v: 1, pets: [] }, [
    item("t1", { name: "Legend", rarity: "legendary" }),
    item("t2", { name: "Shiny", rarity: "epic", shiny: true }),
    item("t3", { name: "Strong", stats: [99, 99, 99, 99, 99] }),
    item("t4", { name: "Weak" }),
    item("t5", { name: "Hatted", hat: "crown", stats: [50, 50, 50, 50, 50] }),
    item("t6", { name: "Duck", species: "duck" }),
  ], NOW);
  const rows = (cast) => swapVersions(col, "cat", cast).map(({ pet, assigned }) => [pet.name, assigned]);
  assert.deepEqual(rows({}), [["Legend", false], ["Shiny", false], ["Strong", false], ["Hatted", false]]);
  const cast = { a: col.pets[0], b: col.pets[2] };
  assert.deepEqual(rows(cast), [["Legend", true], ["Shiny", false], ["Hatted", false], ["Weak", false]]);
  assert.deepEqual(swapChoices(col, cast).map(({ pet, versions }) => [pet.name, versions]), [["Legend", 4], ["Duck", 1]]);
});

test("an identical roll at a reused terminal address has its own encounter", () => {
  const rnd = () => 0.5;
  const { cast } = reconcile({}, ["t1", "t2"], null, rnd);
  const { col } = addPets({ v: 1, pets: [] }, [{ address: "t1", pet: cast.t1 }], NOW);
  const moved = restorePet({ t2: cast.t2 }, "t2", col.pets[0]);
  const { cast: hatched } = reconcile(moved, ["t1", "t2"], null, rnd);
  assert.notEqual(entryId("t1", hatched.t1), entryId("t2", hatched.t2));
  assert.equal(addPets(col, [{ address: "t1", pet: hatched.t1 }], NOW + 1000).added, 1);
});

test("equal pets are ranked by encounter time across time zones", () => {
  const { col } = addPets({ v: 1, pets: [] }, [item("t1", { name: "Pepper" }), item("t2", { name: "Mochi" })], NOW);
  col.pets[0].metAt = "2026-12-02T00:00:00+05:00";
  col.pets[1].metAt = "2026-12-01T22:00:00Z";
  assert.equal(swapChoices(col, {})[0].pet.name, "Mochi");
});

test("better: rarity first, then shiny, then the higher stat total", () => {
  const e = (over) => ({ ...pet(over) });
  assert.ok(better(e({ rarity: "epic" }), e({ rarity: "rare", shiny: true, stats: [99, 99, 99, 99, 99] })) > 0);
  assert.ok(better(e({ rarity: "epic", shiny: true, stats: [1, 1, 1, 1, 1] }), e({ rarity: "epic", stats: [99, 99, 99, 99, 99] })) > 0);
  assert.ok(better(e({ stats: [60, 60, 60, 60, 60] }), e({ stats: [50, 50, 50, 50, 50] })) > 0);
  assert.equal(better(e({}), e({})), 0);
});

test("bySpecies: the best of each species, how many were met, newest first", () => {
  const { col } = addPets({ v: 1, pets: [] }, [
    item("t1", { name: "A", rarity: "common" }),
    item("t2", { name: "B", rarity: "epic" }),
  ], NOW);
  const { col: col2 } = addPets(col, [item("t3", { name: "C", rarity: "epic", shiny: true }), item("t4", { species: "duck", name: "D" })], NOW + 60000);
  const m = bySpecies(col2);
  assert.equal(m.get("cat").best.name, "C");
  assert.equal(m.get("cat").count, 3);
  assert.deepEqual(m.get("cat").met.map((e) => e.name), ["C", "A", "B"]);
  assert.equal(m.get("duck").best.name, "D");
  assert.equal(m.has("owl"), false);
});

test("summary: pets met, shinies, species found and the best grade of each found species", () => {
  const { col } = addPets({ v: 1, pets: [] }, [
    item("t1", { rarity: "common" }), item("t2", { rarity: "epic", shiny: true }), item("t3", { species: "duck", rarity: "rare" }),
  ], NOW);
  assert.deepEqual(summary(col), { met: 3, shiny: 1, species: 2, best: { common: 0, uncommon: 0, rare: 1, epic: 1, legendary: 0 } });
});

// An in-memory file with herdr's writeTextFile contract: a write must name the text it replaces.
function memFile(initial = null) {
  const f = { text: initial, writes: 0, read: async () => f.text, write: async (_p, text, expected) => {
    if (expected !== f.text) throw new Error("stale snapshot");
    f.writes++; f.text = text; return null;
  } };
  return f;
}

test("saveNew writes only when something is new", async () => {
  const f = memFile();
  assert.equal(await saveNew(f.read, f.write, [item("t1")], NOW), 1);
  assert.equal(await saveNew(f.read, f.write, [item("t1")], NOW), 0);
  assert.equal(f.writes, 1);
  assert.equal(parseCollection(f.text).pets.length, 1);
});

test("saveNew keeps what another copy wrote in between, by reading again", async () => {
  const f = memFile();
  let raced = false;
  const read = async () => {
    const text = f.text;
    if (!raced) { raced = true; f.text = JSON.stringify(addPets({ v: 1, pets: [] }, [item("t9", { name: "Other" })], NOW).col); }
    return text;
  };
  await saveNew(read, f.write, [item("t1")], NOW);
  assert.deepEqual(parseCollection(f.text).pets.map((e) => e.name).sort(), ["Other", "Pepper"]);
});

test("saveNew refuses to overwrite a collection it can't read", async () => {
  const f = memFile("{broken");
  await assert.rejects(saveNew(f.read, f.write, [item("t1")], NOW), /collection/);
  assert.equal(f.text, "{broken");
});

test("the collection lives next to the sprites, outside the mod folder", () => {
  assert.equal(COLLECTION_PATH, "data/pets/collection.json");
});

test("a file of another version, or no version, is refused and left as it is", async () => {
  for (const text of ['{"pets":[{"name":"Fido"}],"theme":"light"}', '{"v":2,"pets":[],"metadata":"keep"}']) {
    assert.throws(() => parseCollection(text), /collection/);
    const f = memFile(text);
    await assert.rejects(saveNew(f.read, f.write, [item("t1")], NOW), /collection/);
    assert.equal(f.text, text);
  }
});

test("a collection with a damaged row can be shown but isn't written: the row would be lost", async () => {
  const good = addPets({ v: 1, pets: [] }, [item("t1")], NOW).col.pets[0];
  const text = JSON.stringify({ v: 1, pets: [good, { species: "unicorn" }] });
  const col = parseCollection(text);
  assert.equal(col.pets.length, 1);
  assert.equal(col.bad, 1);
  const f = memFile(text);
  await assert.rejects(saveNew(f.read, f.write, [item("t2")], NOW), /damaged/);
  assert.equal(f.text, text);
});

test("rows with impossible values are damaged rows", () => {
  const good = addPets({ v: 1, pets: [] }, [item("t1")], NOW).col.pets[0];
  for (const bad of [{ stats: [-1, 2, 3, 4, 500] }, { metAt: "invalid" }, { agent: { toString: 0 } }, { place: 7 }]) {
    assert.equal(parseCollection(JSON.stringify({ v: 1, pets: [{ ...good, ...bad }] })).bad, 1, JSON.stringify(bad));
  }
});

test("pets that differ in looks are different encounters, even with the same name and stats", () => {
  const { col } = addPets({ v: 1, pets: [] }, [item("t1"), item("t1", { shiny: true }), item("t1", { hat: "crown" })], NOW);
  assert.equal(col.pets.length, 3);
});

test("saveNew refuses to grow the file past what Herdr can read back", async () => {
  const f = memFile();
  await assert.rejects(saveNew(f.read, f.write, [item("t1")], NOW, COLLECTION_PATH, 100), /full/);
  assert.equal(f.text, null);
});

test("the recorder keeps what it couldn't save and tries again; pets seen during a save go in the next one", async () => {
  let fail = true, release;
  const saved = [];
  const save = async (items) => {
    if (fail) throw new Error("disk says no");
    await new Promise((r) => { release = r; });
    saved.push(...items.map((i) => i.pet.name));
    return items.length;
  };
  const errors = [];
  let now = 0;
  const rec = makeRecorder({ save, now: () => now, retryMs: 1000, onError: (e) => errors.push(e.message) });
  rec.see([item("t1", { name: "A" })]);
  await rec.flush();
  assert.deepEqual(errors, ["disk says no"]);
  assert.equal(rec.pending(), 1);
  await rec.flush();
  assert.equal(errors.length, 1, "no retry before retryMs");
  fail = false; now = 2000;
  const first = rec.flush();
  await Promise.resolve();
  rec.see([item("t2", { name: "B" })]);
  release(); await first;
  assert.deepEqual(saved, ["A"]);
  const second = rec.flush(); await Promise.resolve(); release(); await second;
  assert.deepEqual(saved, ["A", "B"]);
  assert.equal(rec.pending(), 0);
  rec.see([item("t1", { name: "A" })]);
  assert.equal(rec.pending(), 0, "a saved pet isn't queued again");
});

test("utf8Length counts UTF-8 bytes without TextEncoder (Herdr's QuickJS has none)", () => {
  assert.equal(utf8Length("abc"), 3);
  assert.equal(utf8Length("é"), 2);
  assert.equal(utf8Length("✦"), 3);
  assert.equal(utf8Length("😀"), 4);
  const s = "Ricam · ✦ 😀 é";
  assert.equal(utf8Length(s), Buffer.byteLength(s));
});

test("the recorder hands over what it still has to save", () => {
  const rec = makeRecorder({ save: async () => 0 });
  rec.see([item("t1"), item("t2", { name: "B" })]);
  assert.deepEqual(rec.items().map((i) => i.address), ["t1", "t2"]);
});

test("placePet puts a collection pet on a queued egg; not on an agent that has a pet, nor a pet already out", () => {
  const out = { ...pet({ name: "Out" }), id: "out" };
  const mine = { ...pet({ name: "Mine" }), id: "mine" };
  assert.deepEqual(placePet({ t1: out }, "t2", mine), { t1: out, t2: mine });
  assert.equal(placePet({ t1: out }, "t1", mine), null);
  assert.equal(placePet({ t1: out }, "t2", out), null);
});

test("a pet whose agent has quit (its terminal still open) is free in the swap menu and moves when taken", () => {
  const { col } = addPets({ v: 1, pets: [] }, [item("t1", { name: "Pepper", rarity: "legendary" }), item("t2", { name: "Mochi" })], NOW);
  const [pepper, mochi] = col.pets;
  // t1's agent quit but its shell is still open: its pet stays in the cast, the agent isn't listed.
  const cast = { t1: { ...pepper }, t2: { ...mochi } };
  const held = (address) => ["t2", "t3"].includes(address);
  assert.deepEqual(swapChoices(col, cast, held).map(({ pet, assigned }) => [pet.name, assigned]), [["Pepper", false]]);
  const swapped = restorePet(cast, "t2", pepper, held);
  assert.equal(swapped.t2.name, "Pepper");
  assert.equal(swapped.t1, undefined);
  const placed = placePet({ t1: { ...pepper } }, "t3", pepper, held);
  assert.deepEqual(Object.keys(placed), ["t3"]);
  // A listed agent still holds its pet.
  assert.equal(restorePet(cast, "t1", mochi, () => true), null);
  assert.deepEqual([...assignedIds(cast, held)], [mochi.id]);
});
