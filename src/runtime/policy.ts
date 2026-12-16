import { operationDigest } from "./canonical.js";
import type { Approval, RuntimeOperation, RuntimePolicy, RuntimePolicyDecision, RuntimePolicyRule } from "./types.js";

const precedence = { allow: 1, ask: 2, deny: 3 } as const;

function includes<T extends string>(values: readonly (T | "*")[], value: T): boolean {
  return values.includes("*") || values.includes(value);
}

function matches(rule: RuntimePolicyRule, operation: RuntimeOperation): boolean {
  return includes(rule.actionKinds, operation.action.kind)
    && includes(rule.targetClasses, operation.action.targetClass)
    && includes(rule.sourceTrust, operation.action.sourceTrust);
}

function specificity(rule: RuntimePolicyRule, operation: RuntimeOperation): number {
  return (rule.actionKinds.includes(operation.action.kind) ? 4 : 0)
    + (rule.targetClasses.includes(operation.action.targetClass) ? 4 : 0)
    + (rule.sourceTrust.includes(operation.action.sourceTrust) ? 2 : 0);
}

function deny(operation: RuntimeOperation, ruleId: string, reason: string, now: string): RuntimePolicyDecision {
  return { operationId: operation.id, contractDigest: operation.digest, decision: "deny", ruleId, reason, dispatched: false, decidedAt: now };
}

export function authorizeRuntime(policy: RuntimePolicy, operation: RuntimeOperation, now = new Date(), approval?: Approval): RuntimePolicyDecision {
  const decidedAt = now.toISOString();
  if (policy.sessionId !== operation.sessionId) return deny(operation, "session-mismatch", "Operation is scoped to a different session.", decidedAt);
  const policyExpiry = Date.parse(policy.expiresAt);
  if (!Number.isFinite(policyExpiry)) return deny(operation, "invalid-policy-expiry", "The policy expiry timestamp is invalid.", decidedAt);
  if (policyExpiry <= now.getTime()) return deny(operation, "policy-expired", "The policy snapshot has expired.", decidedAt);
  if (!Number.isFinite(operation.deadlineMs) || operation.deadlineMs <= 0) return deny(operation, "invalid-deadline", "The operation deadline must be a finite positive duration.", decidedAt);
  if (operation.digest !== operationDigest(operation)) return deny(operation, "invalid-contract-digest", "The operation contract digest is invalid.", decidedAt);

  const capability = policy.capabilities.find((candidate) => candidate.sessionId === operation.sessionId
    && includes(candidate.actionKinds, operation.action.kind)
    && includes(candidate.targetClasses, operation.action.targetClass)
    && candidate.revokedAt === undefined
    && Number.isFinite(Date.parse(candidate.expiresAt))
    && Date.parse(candidate.expiresAt) > now.getTime());
  if (!capability) {
    return deny(operation, "capability-missing", "No live session capability covers this state-changing operation.", decidedAt);
  }

  const selected = [...policy.rules.filter((rule) => matches(rule, operation))]
    .sort((left, right) => precedence[right.effect] - precedence[left.effect] || specificity(right, operation) - specificity(left, operation))[0];
  if (!selected) return deny(operation, "default-deny", "No explicit runtime rule permits this operation.", decidedAt);
  if (selected.effect === "ask") {
    const approvalExpiry = approval ? Date.parse(approval.expiresAt) : Number.NaN;
    if (!approval || approval.operationDigest !== operation.digest || approval.approvedBy.length === 0 || !Number.isFinite(approvalExpiry) || approvalExpiry <= now.getTime()) {
      return { ...deny(operation, selected.id, selected.reason, decidedAt), decision: "ask", ruleId: selected.id, reason: `${selected.reason} Human approval is required.` };
    }
    return { operationId: operation.id, contractDigest: operation.digest, decision: "allow", ruleId: `approval:${approval.id}`, reason: `Approved by ${approval.approvedBy}: ${selected.reason}`, dispatched: true, decidedAt };
  }
  return { operationId: operation.id, contractDigest: operation.digest, decision: selected.effect, ruleId: selected.id, reason: selected.reason, dispatched: selected.effect === "allow", decidedAt };
}

export function isRuntimeDecision(value: unknown): value is RuntimePolicyDecision["decision"] {
  return value === "allow" || value === "ask" || value === "deny";
}
