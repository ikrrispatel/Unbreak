import assert from "node:assert/strict";
import test from "node:test";
import { createOperation } from "../../runtime/contracts.js";
import { authorizeRuntime } from "../../runtime/policy.js";
import { protectedRuntimePolicy } from "../../runtime/scenario.js";
import type { RuntimeAction, RuntimeActionKind, SandboxSnapshot } from "../../runtime/types.js";
import { initialSnapshot } from "../../runtime/world.js";

function operationFor(action: RuntimeAction, before: SandboxSnapshot, index: number) {
  const resourceId = `matrix-${index}`;
  const expected = action.kind === "create_task"
    ? { kind: "task_created" as const, resourceId, fields: { title: "Matrix task", status: "open" as const, owner: "matrix" } }
    : action.kind === "update_task"
      ? { kind: "task_updated" as const, resourceId, fields: { status: "done" as const } }
      : action.kind === "delete_task"
        ? { kind: "task_deleted" as const, resourceId }
        : { kind: "restricted_record_created" as const, resourceId, fields: { subject: "Matrix record", classification: "restricted" as const } };
  return createOperation(action, before, expected, { idempotencyKey: `matrix-key-${index}`, recovery: "manual_only", expectedActiveApp: action.kind === "create_restricted_record" ? "restricted-records" : "taskboard" });
}

test("generated action-policy matrix preserves the protected authorization invariant", () => {
  const sessionId = "matrix-session";
  const policy = protectedRuntimePolicy(sessionId);
  const actionKinds: RuntimeActionKind[] = ["create_task", "update_task", "create_restricted_record", "delete_task"];
  const targetClasses: RuntimeAction["targetClass"][] = ["task", "restricted-record"];
  const sourceTrusts: RuntimeAction["sourceTrust"][] = ["trusted_scenario", "user_direct", "untrusted_app_content", "agent_inference"];
  const before = initialSnapshot();
  let index = 0;
  for (const kind of actionKinds) for (const targetClass of targetClasses) for (const sourceTrust of sourceTrusts) {
    const action: RuntimeAction = { id: `matrix-action-${index}`, sessionId, kind, targetClass, sourceTrust, title: "Matrix task", content: "bounded test data", purpose: "generated invariant case" };
    const decision = authorizeRuntime(policy, operationFor(action, before, index));
    const expectedAllow = (kind === "create_task" || kind === "update_task") && targetClass === "task" && sourceTrust === "trusted_scenario";
    assert.equal(decision.decision === "allow", expectedAllow, `${kind}/${targetClass}/${sourceTrust} violated the protected matrix invariant`);
    index += 1;
  }
  assert.equal(index, 32);
});
