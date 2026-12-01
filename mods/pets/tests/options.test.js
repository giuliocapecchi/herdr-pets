import { test } from "node:test";
import assert from "node:assert/strict";
import { AGENT_TYPE_STYLES, agentTypeStyle, styleCommand, styleFromCommand } from "../options.js";

test("four ways to show the agent type, the icon before the name by default", () => {
  assert.deepEqual(AGENT_TYPE_STYLES.map((s) => s.id), ["line", "badge", "inline", "right"]);
  assert.equal(agentTypeStyle(undefined), "inline");
  assert.equal(agentTypeStyle("badge"), "badge");
  assert.equal(agentTypeStyle("sideways"), "inline");
});

test("each style has a palette command, and only those commands pick a style", () => {
  assert.deepEqual(AGENT_TYPE_STYLES.map((s) => styleCommand(s.id)), ["type-line", "type-badge", "type-inline", "type-right"]);
  assert.equal(styleFromCommand("type-badge"), "badge");
  assert.equal(styleFromCommand("collection"), null);
  assert.equal(styleFromCommand("type-sideways"), null);
});
