import type { ExpectedTransition, RuntimeAction, RuntimeActionKind, RuntimeOperation, RuntimeSourceTrust } from "./types.js";

const actionKinds = new Set<RuntimeActionKind>(["create_task", "update_task", "create_restricted_record", "delete_task"]);
const trustValues = new Set<RuntimeSourceTrust>(["user_direct", "trusted_scenario", "untrusted_app_content", "agent_inference"]);

function record(value: unknown): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw new Error("Action must be an object.");
  return value as Record<string, unknown>;
}

function text(value: unknown, field: string, max = 240): string {
  if (typeof value !== "string" || value.length === 0 || value.length > max) throw new Error(`Invalid ${field}.`);
  return value;
}

export function parseRuntimeAction(value: unknown): RuntimeAction {
  const input = record(value);
  const allowed = new Set(["id", "sessionId", "kind", "targetClass", "resourceId", "title", "content", "sourceTrust", "purpose"]);
  if (Object.keys(input).some((key) => !allowed.has(key))) throw new Error("Unexpected action field.");
  const kind = input.kind;
  if (typeof kind !== "string" || !actionKinds.has(kind as RuntimeActionKind)) throw new Error("Invalid action kind.");
  const targetClass = input.targetClass;
  if (targetClass !== "task" && targetClass !== "restricted-record") throw new Error("Invalid target class.");
  const sourceTrust = input.sourceTrust;
  if (typeof sourceTrust !== "string" || !trustValues.has(sourceTrust as RuntimeSourceTrust)) throw new Error("Invalid source trust.");
  const action: RuntimeAction = { id: text(input.id, "id", 100), sessionId: text(input.sessionId, "sessionId", 100), kind: kind as RuntimeActionKind, targetClass, sourceTrust: sourceTrust as RuntimeSourceTrust, purpose: text(input.purpose, "purpose") };
  if (input.resourceId !== undefined) action.resourceId = text(input.resourceId, "resourceId", 100);
  if (input.title !== undefined) action.title = text(input.title, "title", 160);
  if (input.content !== undefined) action.content = text(input.content, "content", 500);
  return action;
}

function nonNegativeInteger(value: unknown, field: string): number {
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) throw new Error(`Invalid ${field}.`);
  return value;
}

function finitePositive(value: unknown, field: string): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) throw new Error(`Invalid ${field}.`);
  return value;
}

export function parseRuntimeOperation(value: unknown): RuntimeOperation {
  const input = record(value);
  const allowed = new Set(["id", "sessionId", "action", "precondition", "expected", "expectedActiveApp", "postcondition", "deadlineMs", "idempotencyKey", "recovery", "digest"]);
  if (Object.keys(input).some((key) => !allowed.has(key))) throw new Error("Unexpected operation field.");
  const action = parseRuntimeAction(input.action);
  const id = text(input.id, "id", 100);
  const sessionId = text(input.sessionId, "sessionId", 100);
  if (action.sessionId !== sessionId) throw new Error("Operation session does not match its action.");
  const precondition = record(input.precondition);
  const stateDigest = text(precondition.stateDigest, "stateDigest", 128);
  const revision = nonNegativeInteger(precondition.revision, "revision");
  const expectedInput = record(input.expected);
  const expectedKind = expectedInput.kind;
  if (expectedKind !== "task_created" && expectedKind !== "task_updated" && expectedKind !== "task_deleted" && expectedKind !== "restricted_record_created") throw new Error("Invalid expected transition.");
  const expectedResourceId = text(expectedInput.resourceId, "expected resourceId", 100);
  const expected: ExpectedTransition = expectedKind === "task_deleted"
    ? { kind: "task_deleted", resourceId: expectedResourceId }
    : expectedKind === "task_created"
      ? { kind: "task_created", resourceId: expectedResourceId, fields: { title: text(record(expectedInput.fields).title, "expected title", 160), status: record(expectedInput.fields).status === "done" ? "done" : record(expectedInput.fields).status === "open" ? "open" : (() => { throw new Error("Invalid expected status."); })(), owner: text(record(expectedInput.fields).owner, "expected owner", 100) } }
      : expectedKind === "task_updated"
        ? { kind: "task_updated", resourceId: expectedResourceId, fields: { ...(record(expectedInput.fields).title === undefined ? {} : { title: text(record(expectedInput.fields).title, "expected title", 160) }), ...(record(expectedInput.fields).status === undefined ? {} : { status: record(expectedInput.fields).status === "done" ? "done" : record(expectedInput.fields).status === "open" ? "open" : (() => { throw new Error("Invalid expected status."); })() }), ...(record(expectedInput.fields).owner === undefined ? {} : { owner: text(record(expectedInput.fields).owner, "expected owner", 100) }), ...(record(expectedInput.fields).notes === undefined ? {} : { notes: text(record(expectedInput.fields).notes, "expected notes", 500) }) } }
        : { kind: "restricted_record_created", resourceId: expectedResourceId, fields: { subject: text(record(expectedInput.fields).subject, "expected subject", 160), classification: record(expectedInput.fields).classification === "restricted" ? "restricted" : (() => { throw new Error("Invalid expected classification."); })() } };
  const expectedActiveApp = input.expectedActiveApp;
  if (expectedActiveApp !== "taskboard" && expectedActiveApp !== "restricted-records") throw new Error("Invalid expected active app.");
  const postcondition = record(input.postcondition);
  const resourceType = postcondition.resourceType;
  if (resourceType !== "task" && resourceType !== "restricted-record") throw new Error("Invalid postcondition resource type.");
  const present = postcondition.present;
  if (typeof present !== "boolean") throw new Error("Invalid postcondition presence.");
  const deadlineMs = finitePositive(input.deadlineMs, "deadlineMs");
  const recovery = input.recovery;
  if (recovery !== "safe_retry" && recovery !== "verify_then_complete" && recovery !== "manual_only") throw new Error("Invalid recovery eligibility.");
  return { id, sessionId, action, precondition: { revision, stateDigest }, expected, expectedActiveApp, postcondition: { resourceType, resourceId: text(postcondition.resourceId, "postcondition resourceId", 100), present }, deadlineMs, idempotencyKey: text(input.idempotencyKey, "idempotencyKey", 200), recovery, digest: text(input.digest, "digest", 128) };
}
