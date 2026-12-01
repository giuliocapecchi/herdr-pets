import { test } from "node:test";
import assert from "node:assert/strict";
import { auraSvg, beamsSvg, holoSvg, glowSvg, roundedD, motesAt, fxName } from "../fx.js";

// What the sprite store accepts as a whole picture.
const whole = (t) => t.startsWith("<svg") && t.includes("<rect") && t.endsWith("</svg>");
const TOP = [12, 12, 0, 0];

test("every effect is a whole SVG, drawn at twice its size", () => {
  for (const s of [auraSvg("#b47bf0", 260, 140, TOP), beamsSvg("#ffe27a", 260, 140, TOP, 0), holoSvg(260, 140, TOP, 1), glowSvg(["#f0b43a"], 264, 440, 14, 14)]) {
    assert.ok(whole(s), s.slice(0, 80));
    assert.match(s, /width="(\d+)" height="(\d+)"/);
  }
  assert.match(auraSvg("#b47bf0", 260, 140, TOP), /viewBox="0 0 260 140" width="520" height="280"/);
});

test("the hero effects are clipped to the card's rounded top, so they reach the top edge", () => {
  for (const s of [auraSvg("#b47bf0", 260, 140, TOP), beamsSvg("#ffe27a", 260, 140, TOP, 1), holoSvg(260, 140, TOP, 0)]) {
    assert.match(s, /<clipPath id="c"><path d="M12,0 H248 A12,12 0 0 1 260,12/);
    assert.match(s, /clip-path="url\(#c\)"/);
  }
});

test("the two phases of beams and holo differ, so cross-fading them moves", () => {
  assert.notEqual(beamsSvg("#ffe27a", 260, 140, TOP, 0), beamsSvg("#ffe27a", 260, 140, TOP, 1));
  assert.notEqual(holoSvg(260, 140, TOP, 0), holoSvg(260, 140, TOP, 1));
});

test("a shiny's glow is the rainbow, another's its colour", () => {
  assert.match(glowSvg(["#ff6b9d", "#6bd5ff"], 264, 440, 14, 14), /url\(#k\)/);
  assert.match(glowSvg(["#f0b43a"], 264, 440, 14, 14), /stroke="#f0b43a"/);
});

test("roundedD with no radius is a plain rectangle path", () => {
  assert.equal(roundedD(10, 5), "M0,0 H10 A0,0 0 0 1 10,0 V5 A0,0 0 0 1 10,5 H0 A0,0 0 0 1 0,5 V0 A0,0 0 0 1 0,0 Z");
});

test("motes rise from the bottom and fade in and out, then start again", () => {
  const a = motesAt(0), b = motesAt(1000);
  assert.equal(a.length, 5);
  for (const m of [...a, ...b]) { assert.ok(m.y >= 0 && m.y <= 1); assert.ok(m.opacity >= 0 && m.opacity <= 1); }
  assert.ok(b[0].y < a[0].y, "the first mote went up");
  assert.ok(a[0].opacity < 0.01, "and starts invisible at the bottom");
});

test("effect file names change with what's drawn and stay plain", () => {
  assert.equal(fxName("aura", "#b47bf0", 260, 140), "v1-aura-b47bf0-260-140");
});
