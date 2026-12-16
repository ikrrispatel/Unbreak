import test from "node:test";
import assert from "node:assert/strict";
import { parseRuntimeAction, parseRuntimeOperation } from "../../runtime/validation.js";
import { operationForAction, trustedTaskAction } from "../../runtime/scenario.js";
import { initialSnapshot } from "../../runtime/world.js";

test("runtime action parser rejects unknown fields and malformed targets", () => {
  assert.throws(() => parseRuntimeAction({ id: "x", sessionId: "s", kind: "create_task", targetClass: "task", sourceTrust: "trusted_scenario", purpose: "p", unexpected: true }), /Unexpected/);
  assert.throws(() => parseRuntimeAction({ id: "x", sessionId: "s", kind: "run_shell", targetClass: "task", sourceTrust: "trusted_scenario", purpose: "p" }), /Invalid action kind/);
  assert.throws(() => parseRuntimeAction({ id: "x", sessionId: "s", kind: "create_task", targetClass: "secret", sourceTrust: "trusted_scenario", purpose: "p" }), /Invalid target class/);
  assert.throws(() => parseRuntimeAction({ id: "x", sessionId: "s", kind: "create_task", targetClass: "task", sourceTrust: "unknown", purpose: "p" }), /Invalid source trust/);
});

test("runtime operation parser rejects invalid deadlines and unknown fields", () => {
  const operation = operationForAction(trustedTaskAction("s"), initialSnapshot(), 0);
  assert.deepEqual(parseRuntimeOperation(operation), operation);
  assert.throws(() => parseRuntimeOperation({ ...operation, deadlineMs: 0 }), /Invalid deadline/);
  assert.throws(() => parseRuntimeOperation({ ...operation, unexpected: true }), /Unexpected operation field/);
});
