// Rolling pets and keeping one per live agent. Pure: randomness comes in as rnd().
import { SPECIES, RARITIES, HATS, EYES, STATS } from "./sprites.js";

const NAMES = ["Biscuit", "Pixel", "Tofu", "Mochi", "Pepper", "Nugget", "Bolt", "Comet", "Rusty", "Sage", "Pumpkin", "Blueberry",
  "Meatball", "Button", "Storm", "Noodle", "Pistachio", "Caramel", "Sprocket", "Sparky", "Rosemary", "Gnocchi", "Ember", "Brass"];
const HAT_IDS = Object.keys(HATS);
const EYE_IDS = Object.keys(EYES);
const pick = (list, rnd) => list[Math.floor(rnd() * list.length)];

// A species among those used least by the pets already out: everyone gets a turn before any repeat.
function pickSpecies(used, rnd) {
  const uses = (id) => used.filter((u) => u === id).length;
  const fewest = Math.min(...SPECIES.map((s) => uses(s.id)));
  return pick(SPECIES.filter((s) => uses(s.id) === fewest), rnd).id;
}

function pickRarity(rnd) {
  let r = rnd() * 100;
  for (const t of RARITIES) if ((r -= t.weight) < 0) return t;
  return RARITIES[0];
}

export function rollPet(rnd, used) {
  const species = pickSpecies(used, rnd);
  const rar = pickRarity(rnd);
  const floor = rar.floor;
  const peak = Math.floor(rnd() * STATS.length);
  let dump = Math.floor(rnd() * STATS.length);
  if (dump === peak) dump = (dump + 2) % STATS.length;
  const top = Math.min(100, floor + 40 + Math.floor(rnd() * (61 - floor)));
  // One clear best stat, one weak one, the rest in between; the card highlights the best.
  const stats = STATS.map((_, i) => i === peak ? top : i === dump ? floor + Math.floor(rnd() * 5) : floor + Math.floor(rnd() * (top - floor)));
  return {
    species,
    rarity: rar.id,
    eyes: pick(EYE_IDS, rnd),
    hat: rar.id === "common" ? null : pick(HAT_IDS, rnd),
    shiny: rnd() < .01,
    name: pick(NAMES, rnd),
    stats,
  };
}

export function validPet(p) {
  return !!p && typeof p === "object"
    && SPECIES.some((s) => s.id === p.species)
    && RARITIES.some((r) => r.id === p.rarity)
    && EYE_IDS.includes(p.eyes)
    && (p.hat === null || HAT_IDS.includes(p.hat))
    && typeof p.shiny === "boolean" && typeof p.name === "string"
    && Array.isArray(p.stats) && p.stats.length === STATS.length && p.stats.every((v) => Number.isFinite(v));
}

export const peakOf = (stats) => stats.indexOf(Math.max(...stats));

// Whether a pet whose agent isn't listed may go: its terminal is gone and its machine's layout is
// ready (this computer is name null). Null while no terminal is known, as right after a start.
export function dropPredicate(terminals, machines) {
  if (!terminals.length) return null;
  const live = new Set(terminals.filter((t) => t.state === "live").map((t) => t.address));
  const ready = new Set(machines.filter((m) => m.layout === "ready").map((m) => m.name ?? ""));
  // This computer is listed as name null; if it isn't listed at all, its terminals are what we have.
  if (!machines.some((m) => m.name === null)) ready.add("");
  const machineOf = (address) => (address.includes("/") ? address.split("/")[0] : "");
  return (address) => !live.has(address) && ready.has(machineOf(address));
}

// The cast after this render. canDrop(address) says whether a pet whose agent isn't listed may go
// (its terminal ended and its machine is known); null means nothing may go yet, as right after a
// start. A listed agent always keeps its pet. Listed agents without a valid pet get one; rerolled
// names the addresses whose stored pet was unreadable, corrupt says the whole stored cast was.
export function reconcile(stored, agents, canDrop, rnd) {
  const corrupt = stored !== null && stored !== undefined && (typeof stored !== "object" || Array.isArray(stored));
  const cast = corrupt || !stored ? {} : { ...stored };
  const listed = new Set(agents);
  const rerolled = [];
  let changed = corrupt;
  if (canDrop) for (const address of Object.keys(cast)) {
    if (!listed.has(address) && canDrop(address)) { delete cast[address]; changed = true; }
  }
  for (const address of agents) {
    if (validPet(cast[address])) continue;
    if (cast[address] !== undefined) rerolled.push(address);
    const used = agents.map((a) => cast[a]).filter(validPet).map((p) => p.species);
    cast[address] = rollPet(rnd, used);
    changed = true;
  }
  return { cast, changed, rerolled, corrupt };
}
