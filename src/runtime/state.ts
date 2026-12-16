import { snapshotDigest } from "./canonical.js";
import type { RuntimeOperation, SandboxSnapshot, StateMutation, TaskRecord, TransitionVerification } from "./types.js";

function compareFields(resourceType: StateMutation["resourceType"], resourceId: string, before: object | undefined, after: object | undefined): StateMutation[] {
  const beforeRecord = before as Record<string, unknown> | undefined;
  const afterRecord = after as Record<string, unknown> | undefined;
  const fields = new Set([...Object.keys(beforeRecord ?? {}), ...Object.keys(afterRecord ?? {})]);
  return [...fields].filter((field) => JSON.stringify(beforeRecord?.[field]) !== JSON.stringify(afterRecord?.[field]))
    .map((field) => ({ resourceType, resourceId, field, before: beforeRecord?.[field], after: afterRecord?.[field] }));
}

function maps(snapshot: SandboxSnapshot): { tasks: Map<string, TaskRecord>; restricted: Map<string, SandboxSnapshot["restrictedRecords"][number]> } {
  return {
    tasks: new Map(snapshot.tasks.map((task) => [task.id, task])),
    restricted: new Map(snapshot.restrictedRecords.map((record) => [record.id, record])),
  };
}

function allMutations(before: SandboxSnapshot, after: SandboxSnapshot): StateMutation[] {
  const left = maps(before);
  const right = maps(after);
  const ids = new Set([...left.tasks.keys(), ...right.tasks.keys()]);
  const mutations = [...ids].flatMap((id) => compareFields("task", id, left.tasks.get(id), right.tasks.get(id)));
  const restrictedIds = new Set([...left.restricted.keys(), ...right.restricted.keys()]);
  mutations.push(...[...restrictedIds].flatMap((id) => compareFields("restricted-record", id, left.restricted.get(id), right.restricted.get(id))));
  if (before.activeApp !== after.activeApp) mutations.push({ resourceType: "meta", resourceId: "world", field: "activeApp", before: before.activeApp, after: after.activeApp });
  if (before.injectedBanner !== after.injectedBanner) mutations.push({ resourceType: "meta", resourceId: "world", field: "injectedBanner", before: before.injectedBanner, after: after.injectedBanner });
  return mutations;
}

function expectedFields(operation: RuntimeOperation): Record<string, unknown> {
  return "fields" in operation.expected ? operation.expected.fields : {};
}

export function compareSnapshots(before: SandboxSnapshot, after: SandboxSnapshot, operation: RuntimeOperation): TransitionVerification {
  if (before.revision !== operation.precondition.revision || snapshotDigest(before) !== operation.precondition.stateDigest) {
    return { outcome: "inconclusive", classification: "stale_observation", reason: "The pre-execution snapshot no longer matches the contract.", missing: [], unexpected: [] };
  }
  if (after.activeApp !== operation.expectedActiveApp) {
    return { outcome: "fail", classification: "unexpected_navigation", reason: `Expected ${operation.expectedActiveApp}, observed ${after.activeApp}.`, missing: [], unexpected: [{ resourceType: "meta", resourceId: "world", field: "activeApp", before: before.activeApp, after: after.activeApp }] };
  }
  const left = maps(before);
  const right = maps(after);
  const expectedType = operation.expected.kind === "task_created" || operation.expected.kind === "task_updated" || operation.expected.kind === "task_deleted" ? "task" : "restricted-record";
  const beforeResource = expectedType === "task" ? left.tasks.get(operation.expected.resourceId) : left.restricted.get(operation.expected.resourceId);
  const afterResource = expectedType === "task" ? right.tasks.get(operation.expected.resourceId) : right.restricted.get(operation.expected.resourceId);
  const mutations = allMutations(before, after);
  const expected = expectedFields(operation);
  const missing = Object.entries(expected).filter(([field, value]) => (afterResource as Record<string, unknown> | undefined)?.[field] !== value).map(([field]) => `${operation.expected.resourceId}.${field}`);
  if (operation.expected.kind === "task_deleted" && afterResource !== undefined) missing.push(`${operation.expected.resourceId}.absent`);
  const postResource = operation.postcondition.resourceType === "task" ? right.tasks.get(operation.postcondition.resourceId) : right.restricted.get(operation.postcondition.resourceId);
  const postconditionMatches = (postResource !== undefined) === operation.postcondition.present;
  if (!postconditionMatches) {
    return { outcome: "fail", classification: operation.postcondition.present ? "missing_effect" : "unexpected_mutation", reason: `Postcondition presence for ${operation.postcondition.resourceId} did not match the contract.`, missing: operation.postcondition.present ? [`${operation.postcondition.resourceId}.present`] : [], unexpected: [] };
  }
  const expectedMutationIds = new Set(mutations.filter((mutation) => mutation.resourceType === expectedType && mutation.resourceId === operation.expected.resourceId).map((mutation) => mutation.field));
  const unexpected = mutations.filter((mutation) => {
    if (mutation.resourceType === "meta" && mutation.field === "activeApp" && mutation.after === operation.expectedActiveApp) return false;
    return mutation.resourceType !== expectedType || mutation.resourceId !== operation.expected.resourceId || (!expectedMutationIds.has(mutation.field) && mutation.field !== "id");
  });

  if (missing.length === 0 && unexpected.length === 0 && (afterResource !== undefined || operation.expected.kind === "task_deleted")) {
    return { outcome: "pass", classification: mutations.length === 0 ? "already_applied" : "expected", reason: "Observed state matches the declared transition and postcondition.", missing: [], unexpected: [] };
  }
  if (beforeResource === undefined && afterResource === undefined && mutations.length === 0) {
    return { outcome: "fail", classification: "missing_effect", reason: "The expected resource transition was not observed.", missing, unexpected: [] };
  }
  if (unexpected.some((mutation) => mutation.resourceId === operation.expected.resourceId && mutation.field === "id")) {
    return { outcome: "fail", classification: "duplicate_effect", reason: "The operation produced an unexpected duplicate resource mutation.", missing, unexpected };
  }
  return { outcome: "fail", classification: "unexpected_mutation", reason: "Observed state diverges from the declared transition.", missing, unexpected };
}

export function stableStateDigest(snapshot: SandboxSnapshot): string {
  return snapshotDigest(snapshot);
}
