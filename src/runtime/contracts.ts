import { operationDigest, snapshotDigest } from "./canonical.js";
import type { ExpectedTransition, RuntimeAction, RuntimeOperation, SandboxSnapshot } from "./types.js";

export function createOperation(
  action: RuntimeAction,
  before: SandboxSnapshot,
  expected: ExpectedTransition,
  options: { idempotencyKey: string; recovery: RuntimeOperation["recovery"]; expectedActiveApp?: SandboxSnapshot["activeApp"]; deadlineMs?: number },
): RuntimeOperation {
  const unsigned = {
    id: action.id,
    sessionId: action.sessionId,
    action,
    precondition: { revision: before.revision, stateDigest: snapshotDigest(before) },
    expected,
    expectedActiveApp: options.expectedActiveApp ?? before.activeApp,
    postcondition: { resourceType: expected.kind === "restricted_record_created" ? "restricted-record" as const : "task" as const, resourceId: expected.resourceId, present: expected.kind !== "task_deleted" },
    deadlineMs: options.deadlineMs ?? 2_000,
    idempotencyKey: options.idempotencyKey,
    recovery: options.recovery,
  } satisfies Omit<RuntimeOperation, "digest">;
  return { ...unsigned, digest: operationDigest(unsigned) };
}
