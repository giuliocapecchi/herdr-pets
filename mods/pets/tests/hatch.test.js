import { test } from "node:test";
import assert from "node:assert/strict";
import { hatchStage, HATCH_MS } from "../hatch.js";

test("hatching goes wobble, crack, burst, then the pet", () => {
  assert.deepEqual([0, 699, 700, 1299, 1300, 1799, 1800, 5000].map(hatchStage),
    ["wobble", "wobble", "crack", "crack", "burst", "burst", null, null]);
  assert.equal(HATCH_MS, 1800);
});
