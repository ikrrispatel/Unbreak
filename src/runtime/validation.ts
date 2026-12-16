import type { RuntimeAction, RuntimeActionKind, RuntimeSourceTrust } from "./types.js";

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
