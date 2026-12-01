import { test } from "node:test";
import assert from "node:assert/strict";
import { radar } from "../radar.js";
import { RARITIES } from "../sprites.js";

const near = (a, b) => Math.abs(a - b) < 1e-9;

test("radar: a full stat sits on the outer ring, first axis straight up", () => {
  const { shape, outer } = radar([100, 100, 100, 100, 100], 115, 88, 64);
  assert.equal(shape.length, 5);
  shape.forEach(([x, y], k) => assert.ok(near(x, outer[k][0]) && near(y, outer[k][1]), `axis ${k}`));
  assert.ok(near(outer[0][0], 115) && near(outer[0][1], 24));
});

test("radar: a zero stat sits on the centre, and values scale along their axis", () => {
  const { shape, outer } = radar([0, 50, 0, 0, 0], 115, 88, 64);
  assert.deepEqual(shape[0], [115, 88]);
  assert.ok(near(shape[1][0], 115 + (outer[1][0] - 115) / 2) && near(shape[1][1], 88 + (outer[1][1] - 88) / 2));
});

test("radar: values past 100 are held on the ring", () => {
  const { shape, outer } = radar([150, 0, 0, 0, 0], 115, 88, 64);
  assert.deepEqual(shape[0], outer[0]);
});

test("radar: the inner ring is at half the radius", () => {
  const { inner, outer } = radar([1, 1, 1, 1, 1], 115, 88, 64);
  inner.forEach(([x, y], k) => assert.ok(near(x - 115, (outer[k][0] - 115) / 2) && near(y - 88, (outer[k][1] - 88) / 2)));
});

test("every rarity has the card colours", () => {
  for (const r of RARITIES) for (const k of ["bg", "deep", "hero", "light", "web", "grid", "ink", "label", "hi"])
    assert.match(r.card?.[k] ?? "", /^#[0-9a-f]{6}$/i, `${r.id}.card.${k}`);
});
