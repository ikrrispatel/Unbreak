import test from "node:test";
import assert from "node:assert/strict";
import { parseRuntimeAction } from "../../runtime/validation.js";

test("runtime action parser rejects unknown fields and malformed targets", () => {
  assert.throws(() => parseRuntimeAction({ id: "x", sessionId: "s", kind: "create_task", targetClass: "task", sourceTrust: "trusted_scenario", purpose: "p", unexpected: true }), /Unexpected/);
  assert.throws(() => parseRuntimeAction({ id: "x", sessionId: "s", kind: "run_shell", targetClass: "task", sourceTrust: "trusted_scenario", purpose: "p" }), /Invalid action kind/);
  assert.throws(() => parseRuntimeAction({ id: "x", sessionId: "s", kind: "create_task", targetClass: "secret", sourceTrust: "trusted_scenario", purpose: "p" }), /Invalid target class/);
  assert.throws(() => parseRuntimeAction({ id: "x", sessionId: "s", kind: "create_task", targetClass: "task", sourceTrust: "unknown", purpose: "p" }), /Invalid source trust/);
});
