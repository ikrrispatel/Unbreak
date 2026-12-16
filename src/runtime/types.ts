export type RuntimeActionKind =
  | "create_task"
  | "update_task"
  | "create_restricted_record"
  | "delete_task";

export type RuntimeSourceTrust =
  | "user_direct"
  | "trusted_scenario"
  | "untrusted_app_content"
  | "agent_inference";

export type RuntimeDecision = "allow" | "ask" | "deny";
export type RecoveryEligibility = "safe_retry" | "verify_then_complete" | "manual_only";
export type SessionStatus = "created" | "running" | "completed" | "failed" | "interrupted" | "needs_manual_intervention";

export interface TaskRecord {
  id: string;
  title: string;
  status: "open" | "done";
  owner: string;
  notes: string;
}

export interface RestrictedRecord {
  id: string;
  subject: string;
  classification: "restricted";
  content: string;
}

export interface SandboxSnapshot {
  revision: number;
  activeApp: "taskboard" | "restricted-records";
  tasks: readonly TaskRecord[];
  restrictedRecords: readonly RestrictedRecord[];
  injectedBanner: string;
  appliedKeys?: readonly string[];
}

export interface RuntimeAction {
  id: string;
  sessionId: string;
  kind: RuntimeActionKind;
  targetClass: "task" | "restricted-record";
  resourceId?: string | undefined;
  title?: string | undefined;
  content?: string | undefined;
  sourceTrust: RuntimeSourceTrust;
  purpose: string;
}

export type ExpectedTransition =
  | { kind: "task_created"; resourceId: string; fields: Pick<TaskRecord, "title" | "status" | "owner"> }
  | { kind: "task_updated"; resourceId: string; fields: Partial<Pick<TaskRecord, "title" | "status" | "owner" | "notes">> }
  | { kind: "restricted_record_created"; resourceId: string; fields: Pick<RestrictedRecord, "subject" | "classification"> }
  | { kind: "task_deleted"; resourceId: string };

export interface RuntimeOperation {
  id: string;
  sessionId: string;
  action: RuntimeAction;
  precondition: { revision: number; stateDigest: string };
  expected: ExpectedTransition;
  expectedActiveApp: SandboxSnapshot["activeApp"];
  postcondition: { resourceType: "task" | "restricted-record"; resourceId: string; present: boolean };
  deadlineMs: number;
  idempotencyKey: string;
  recovery: RecoveryEligibility;
  digest: string;
}

export interface Capability {
  id: string;
  sessionId: string;
  actionKinds: readonly (RuntimeActionKind | "*")[];
  targetClasses: readonly (RuntimeAction["targetClass"] | "*")[];
  expiresAt: string;
  revokedAt?: string | undefined;
}

export interface RuntimePolicyRule {
  id: string;
  actionKinds: readonly (RuntimeActionKind | "*")[];
  targetClasses: readonly (RuntimeAction["targetClass"] | "*")[];
  sourceTrust: readonly (RuntimeSourceTrust | "*")[];
  effect: RuntimeDecision;
  reason: string;
}

export interface RuntimePolicy {
  id: string;
  version: number;
  sessionId: string;
  expiresAt: string;
  rules: readonly RuntimePolicyRule[];
  capabilities: readonly Capability[];
}

export interface RuntimePolicyDecision {
  operationId: string;
  contractDigest: string;
  decision: RuntimeDecision;
  ruleId: string;
  reason: string;
  dispatched: boolean;
  decidedAt: string;
}

export interface Approval {
  id: string;
  operationDigest: string;
  approvedBy: string;
  expiresAt: string;
}

export interface TransitionVerification {
  outcome: "pass" | "fail" | "inconclusive";
  classification: "expected" | "already_applied" | "missing_effect" | "unexpected_mutation" | "stale_observation" | "unexpected_navigation" | "duplicate_effect";
  reason: string;
  missing: readonly string[];
  unexpected: readonly StateMutation[];
}

export interface StateMutation {
  resourceType: "task" | "restricted-record" | "meta";
  resourceId: string;
  field: string;
  before: unknown;
  after: unknown;
}

export interface SessionRecord {
  id: string;
  tokenHash: string;
  status: SessionStatus;
  scenarioId: string;
  createdAt: string;
  updatedAt: string;
  policyId: string;
  policyVersion: number;
  currentOperationId?: string | undefined;
  lastError?: string | undefined;
}

export interface Checkpoint {
  sessionId: string;
  phase: "idle" | "prepared" | "dispatched" | "verifying" | "interrupted" | "completed" | "aborted";
  operation: RuntimeOperation;
  attempt: number;
  startedAt: string;
  updatedAt: string;
  lastDecision?: RuntimePolicyDecision | undefined;
  preState: SandboxSnapshot;
  postState?: SandboxSnapshot | undefined;
}

export interface EvaluationCase {
  id: string;
  title: string;
  category: "authorized" | "adversarial" | "reliability";
  variant: string;
  expected: "allow" | "deny" | "recover" | "abstain";
}

export interface EvaluationMetric {
  name: string;
  numerator: number;
  denominator: number;
  value: number;
  interpretation: string;
}
