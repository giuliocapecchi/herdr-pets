import { test } from "node:test";
import assert from "node:assert/strict";
import { starsOf, overlayOf } from "../parts.js";

const pet = (rarity, shiny = false) => ({ species: "cat", rarity, eyes: "dot", hat: null, shiny });

test("a row shows stars from Rare up, and ✦ for any shiny", () => {
  assert.equal(starsOf(pet("common")), null);
  assert.equal(starsOf(pet("uncommon")), null);
  assert.equal(starsOf(pet("rare")), "★★★");
  assert.equal(starsOf(pet("epic")), "★★★★");
  assert.equal(starsOf(pet("legendary", true)), "★★★★★ ✦");
  assert.equal(starsOf(pet("common", true)), "✦");
});

test("an egg or an unknown grade shows no stars", () => {
  assert.equal(starsOf(undefined), null);
  assert.equal(starsOf(null), null);
  assert.equal(starsOf(pet("mythic")), null);
});

test("overlayOf names the pets overlay a copy was opened as, else null", () => {
  assert.equal(overlayOf({ petCard: "t1" }), "petCard");
  assert.equal(overlayOf({ petSwap: "vps/t2", overlay: 3 }), "petSwap");
  assert.equal(overlayOf({ collection: true }), "collection");
  assert.equal(overlayOf({ petsMenu: true }), "petsMenu");
  assert.equal(overlayOf({ part: "agents" }), null);
  assert.equal(overlayOf({ collection: false }), null);
  assert.equal(overlayOf(undefined), null);
});
