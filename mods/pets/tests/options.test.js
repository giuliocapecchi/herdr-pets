import { test } from "node:test";
import assert from "node:assert/strict";
import { AGENT_TYPE_STYLES, agentTypeStyle } from "../options.js";

test("four ways to show the agent type, the icon before the name by default", () => {
  assert.deepEqual(AGENT_TYPE_STYLES.map((s) => s.id), ["line", "badge", "inline", "right"]);
  assert.equal(agentTypeStyle(undefined), "inline");
  assert.equal(agentTypeStyle("badge"), "badge");
  assert.equal(agentTypeStyle("sideways"), "inline");
});
