import { test } from "node:test";
import assert from "node:assert/strict";
import { parseCollection, addPets, better, bySpecies, summary, saveNew, COLLECTION_PATH } from "../collection.js";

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
