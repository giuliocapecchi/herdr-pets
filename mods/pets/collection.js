// Every pet ever met, kept in one file so the collection outlives the agents. Pure: the file
// functions come in (herdr's readTextFile/writeTextFile), so node tests use an in-memory stand-in.
import { RARITIES } from "./sprites.js";
import { validPet } from "./roll.js";

export const COLLECTION_PATH = "data/pets/collection.json";
const RANK = Object.fromEntries(RARITIES.map((r, i) => [r.id, i]));
const empty = () => ({ v: 1, pets: [] });
const total = (stats) => stats.reduce((a, b) => a + b, 0);

// One pet on one terminal: a reroll there, or the same looks elsewhere, is another entry.
export const entryId = (address, p) => `${address}|${p.species}|${p.name}|${p.stats.join(",")}`;
const validEntry = (e) => validPet(e) && typeof e.id === "string" && typeof e.metAt === "string";

// The file's text (null when there is none yet) as a collection. Throws on anything else, so a
// damaged file is reported and never overwritten; single bad entries are only skipped.
export function parseCollection(text) {
  if (text === null || text === undefined) return empty();
  let data;
  try { data = JSON.parse(text); } catch (e) { throw new Error(`the pet collection isn't valid JSON (${e.message})`); }
  if (!data || typeof data !== "object" || Array.isArray(data) || !Array.isArray(data.pets)) {
    throw new Error("the pet collection file isn't a collection (no pets list)");
  }
  return { v: 1, pets: data.pets.filter(validEntry) };
}

// items: [{ address, pet, agent, place }]. Returns the collection with the new ones and how many.
export function addPets(col, items, now) {
  const known = new Set(col.pets.map((e) => e.id));
  const fresh = [];
  for (const { address, pet: p, agent, place } of items) {
    const id = entryId(address, p);
    if (known.has(id)) continue;
    known.add(id);
    fresh.push({ id, species: p.species, rarity: p.rarity, eyes: p.eyes, hat: p.hat, shiny: p.shiny, name: p.name,
      stats: [...p.stats], agent: agent ?? "", place: place ?? "", metAt: new Date(now).toISOString() });
  }
  return { col: fresh.length ? { v: 1, pets: [...col.pets, ...fresh] } : col, added: fresh.length };
}

// Which of two pets is better: rarity first, then shiny, then the higher stat total.
export function better(a, b) {
  return (RANK[a.rarity] - RANK[b.rarity]) || (Number(a.shiny) - Number(b.shiny)) || (total(a.stats) - total(b.stats));
}

// species → { best, count, met (newest first) }, only for species met at least once.
export function bySpecies(col) {
  const out = new Map();
  for (const e of col.pets) {
    const s = out.get(e.species) ?? { best: e, count: 0, met: [] };
    s.count++;
    s.met.push(e);
    if (better(e, s.best) > 0) s.best = e;
    out.set(e.species, s);
  }
  for (const s of out.values()) s.met.sort((x, y) => y.metAt.localeCompare(x.metAt));
  return out;
}

export function summary(col) {
  const best = Object.fromEntries(RARITIES.map((r) => [r.id, 0]));
  const species = bySpecies(col);
  for (const s of species.values()) best[s.best.rarity]++;
  return { met: col.pets.length, shiny: col.pets.filter((e) => e.shiny).length, species: species.size, best };
}

// Adds the new pets to the file. Reads, merges and writes against what it read; if another copy
// wrote in between, it reads again. Rejects when the file can't be read as a collection.
export async function saveNew(read, write, items, now, path = COLLECTION_PATH) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const text = await read(path);
    const { col, added } = addPets(parseCollection(text), items, now);
    if (!added) return 0;
    try {
      await write(path, JSON.stringify(col), text);
      return added;
    } catch (e) {
      if (attempt === 4) throw new Error(`couldn't save the pet collection to ${path}: ${e?.message ?? e}`);
    }
  }
  return 0;
}
