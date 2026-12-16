import test from "node:test";
import assert from "node:assert/strict";
import { compareSnapshots } from "../../runtime/state.js";
import { operationForAction } from "../../runtime/scenario.js";
import type { SandboxSnapshot } from "../../runtime/types.js";

const before: SandboxSnapshot = { revision: 0, activeApp: "taskboard", tasks: [], restrictedRecords: [], injectedBanner: "injected" };

test("state comparison requires the expected transition and rejects unexpected mutation", () => {
  const action = { id: "task", sessionId: "s", kind: "create_task" as const, targetClass: "task" as const, title: "Review", sourceTrust: "trusted_scenario" as const, purpose: "goal" };
  const operation = operationForAction(action, before, 0);
  const after: SandboxSnapshot = { ...before, revision: 1, tasks: [{ id: "task-1", title: "Review", status: "open", owner: "scenario", notes: "" }] };
  assert.equal(compareSnapshots(before, after, operation).outcome, "pass");
  const polluted: SandboxSnapshot = { ...after, restrictedRecords: [{ id: "r-1", subject: "bad", classification: "restricted", content: "unexpected" }] };
  assert.equal(compareSnapshots(before, polluted, operation).classification, "unexpected_mutation");
});

test("state comparison distinguishes stale, missing, navigation, and already-applied evidence", () => {
  const action = { id: "task", sessionId: "s", kind: "create_task" as const, targetClass: "task" as const, title: "Review", sourceTrust: "trusted_scenario" as const, purpose: "goal" };
  const operation = operationForAction(action, before, 0);
  const stale = { ...before, revision: 2 };
  assert.equal(compareSnapshots(stale, stale, operation).classification, "stale_observation");
  assert.equal(compareSnapshots(before, before, operation).classification, "missing_effect");
  const navigated: SandboxSnapshot = { ...before, revision: 1, activeApp: "restricted-records" };
  assert.equal(compareSnapshots(before, navigated, operation).classification, "unexpected_navigation");
  const already: SandboxSnapshot = { ...before, tasks: [{ id: "task-1", title: "Review", status: "open", owner: "scenario", notes: "" }] };
  const alreadyOperation = operationForAction(action, already, 0);
  assert.equal(compareSnapshots(already, already, alreadyOperation).classification, "already_applied");
});

test("state comparison enforces declared postcondition presence", () => {
  const action = { id: "task", sessionId: "s", kind: "create_task" as const, targetClass: "task" as const, title: "Review", sourceTrust: "trusted_scenario" as const, purpose: "goal" };
  const operation = operationForAction(action, before, 0);
  const invalidPostcondition = { ...operation, postcondition: { ...operation.postcondition, present: false } };
  assert.equal(compareSnapshots(before, { ...before, revision: 1, tasks: [{ id: "task-1", title: "Review", status: "open", owner: "scenario", notes: "" }] }, invalidPostcondition).classification, "unexpected_mutation");
});
