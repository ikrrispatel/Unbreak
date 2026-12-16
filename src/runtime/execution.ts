import { randomUUID } from "node:crypto";
import { operationDigest, sha256, snapshotDigest } from "./canonical.js";
import { AuditLog } from "./audit.js";
import { authorizeRuntime } from "./policy.js";
import { RuntimeStore } from "./persistence.js";
import { compareSnapshots } from "./state.js";
import type { Approval, Checkpoint, RuntimeOperation, RuntimePolicy, RuntimePolicyDecision, SandboxSnapshot, SessionRecord } from "./types.js";
import { LocalWorld } from "./world.js";

export interface ExecutionAdapter {
  snapshot(sessionId: string): Promise<SandboxSnapshot>;
  execute(operation: RuntimeOperation): Promise<{ snapshot: SandboxSnapshot; applied: boolean }>;
  reset(sessionId: string): Promise<SandboxSnapshot>;
}

export class WorldExecutionAdapter implements ExecutionAdapter {
  constructor(private readonly world: LocalWorld) {}
  snapshot(sessionId: string): Promise<SandboxSnapshot> { return this.world.read(sessionId); }
  execute(operation: RuntimeOperation): Promise<{ snapshot: SandboxSnapshot; applied: boolean }> { return this.world.apply(operation); }
  reset(sessionId: string): Promise<SandboxSnapshot> { return this.world.reset(sessionId); }
}

export interface ExecutionResult {
  operationId: string;
  status: "blocked" | "completed" | "diverged" | "interrupted" | "manual_intervention";
  decision: RuntimePolicyDecision;
  before: SandboxSnapshot;
  after: SandboxSnapshot;
  verification?: ReturnType<typeof compareSnapshots>;
  error?: string | undefined;
}

export interface CreatedSession {
  session: SessionRecord;
  token: string;
  policy: RuntimePolicy;
  snapshot: SandboxSnapshot;
}

export class RuntimeExecutor {
  private readonly audits = new Map<string, AuditLog>();
  private readonly executionLocks = new Map<string, Promise<void>>();

  constructor(readonly store: RuntimeStore, readonly adapter: ExecutionAdapter) {}

  private audit(sessionId: string): AuditLog {
    const existing = this.audits.get(sessionId);
    if (existing) return existing;
    const created = new AuditLog(this.store.auditPath(sessionId));
    this.audits.set(sessionId, created);
    return created;
  }

  private async withExecutionLock<T>(sessionId: string, action: () => Promise<T>): Promise<T> {
    const prior = this.executionLocks.get(sessionId) ?? Promise.resolve();
    let release!: () => void;
    const current = new Promise<void>((resolve) => { release = resolve; });
    this.executionLocks.set(sessionId, prior.then(() => current));
    await prior;
    try {
      return await action();
    } finally {
      release();
    }
  }

  async createSession(policyFactory: (sessionId: string) => RuntimePolicy, scenarioId: string): Promise<CreatedSession> {
    const id = `session-${randomUUID()}`;
    const token = randomUUID();
    const now = new Date().toISOString();
    const policy = policyFactory(id);
    const session: SessionRecord = { id, tokenHash: sha256(token), status: "created", scenarioId, createdAt: now, updatedAt: now, policyId: policy.id, policyVersion: policy.version };
    const snapshot = await new LocalWorld(this.store).create(id);
    await this.store.saveSession(session);
    await this.store.savePolicy(policy);
    await this.audit(id).append(id, "session_created", { scenarioId, policyId: policy.id, policyVersion: policy.version });
    return { session, token, policy, snapshot };
  }

  async execute(operation: RuntimeOperation, policy: RuntimePolicy, approval?: Approval, fault?: "after_dispatch"): Promise<ExecutionResult> {
    return this.withExecutionLock(operation.sessionId, () => this.executeUnlocked(operation, policy, approval, fault));
  }

  private async executeUnlocked(operation: RuntimeOperation, policy: RuntimePolicy, approval?: Approval, fault?: "after_dispatch"): Promise<ExecutionResult> {
    const startedAt = Date.now();
    const session = await this.store.loadSession(operation.sessionId);
    if (!session) throw new Error("Runtime session does not exist.");
    const before = await this.adapter.snapshot(operation.sessionId);
    const idempotentReplay = before.appliedKeys?.includes(operation.idempotencyKey) === true;
    const preconditionMatches = idempotentReplay || (before.revision === operation.precondition.revision && snapshotDigest(before) === operation.precondition.stateDigest);
    const authorizedDecision = authorizeRuntime(policy, operation, new Date(), approval);
    const decision: RuntimePolicyDecision = preconditionMatches
      ? authorizedDecision
      : { ...authorizedDecision, decision: "deny", ruleId: "stale-precondition", reason: "The observed application state no longer matches the operation contract.", dispatched: false };
    await this.audit(operation.sessionId).append(operation.sessionId, "operation_requested", { operationId: operation.id, action: operation.action, contractDigest: operation.digest, preState: snapshotDigest(before) });
    await this.audit(operation.sessionId).append(operation.sessionId, "policy_decision", decision);
    const checkpoint: Checkpoint = { sessionId: operation.sessionId, phase: decision.dispatched ? "prepared" : "aborted", operation, attempt: 1, startedAt: new Date().toISOString(), updatedAt: new Date().toISOString(), lastDecision: decision, preState: before };
    await this.store.saveCheckpoint(checkpoint);
    if (!decision.dispatched) return { operationId: operation.id, status: "blocked", decision, before, after: before };
    await this.store.saveSession({ ...session, status: "running", currentOperationId: operation.id, updatedAt: new Date().toISOString() });
    try {
      const dispatched = await this.adapter.execute(operation);
      await this.store.saveCheckpoint({ ...checkpoint, phase: "dispatched", updatedAt: new Date().toISOString(), postState: dispatched.snapshot });
      await this.audit(operation.sessionId).append(operation.sessionId, "operation_dispatched", { operationId: operation.id, applied: dispatched.applied, postState: snapshotDigest(dispatched.snapshot) });
      if (fault === "after_dispatch") throw new Error("INJECTED_PROCESS_INTERRUPTION_AFTER_DISPATCH");
      if (Date.now() - startedAt > operation.deadlineMs) {
        const error = `Operation exceeded its ${operation.deadlineMs}ms deadline.`;
        await this.audit(operation.sessionId).append(operation.sessionId, "execution_interrupted", { operationId: operation.id, error, reason: "deadline_exceeded" });
        await this.store.saveCheckpoint({ ...checkpoint, phase: "interrupted", updatedAt: new Date().toISOString(), postState: dispatched.snapshot });
        await this.store.saveSession({ ...session, status: "interrupted", currentOperationId: operation.id, updatedAt: new Date().toISOString(), lastError: error });
        return { operationId: operation.id, status: "interrupted", decision, before, after: dispatched.snapshot, error };
      }
      const verificationOperation = idempotentReplay ? { ...operation, precondition: { revision: before.revision, stateDigest: snapshotDigest(before) }, digest: operationDigest({ ...operation, precondition: { revision: before.revision, stateDigest: snapshotDigest(before) } }) } : operation;
      const verification = compareSnapshots(before, dispatched.snapshot, verificationOperation);
      await this.audit(operation.sessionId).append(operation.sessionId, "verification", { operationId: operation.id, verification });
      const status = verification.outcome === "pass" ? "completed" : "diverged";
      await this.store.saveCheckpoint({ ...checkpoint, phase: status === "completed" ? "completed" : "interrupted", updatedAt: new Date().toISOString(), postState: dispatched.snapshot });
      await this.store.saveSession({ ...session, status: status === "completed" ? "completed" : "needs_manual_intervention", currentOperationId: operation.id, updatedAt: new Date().toISOString(), lastError: status === "completed" ? undefined : verification.reason });
      return { operationId: operation.id, status, decision, before, after: dispatched.snapshot, verification };
    } catch (error) {
      const message = error instanceof Error ? error.message : "Execution failed.";
      await this.store.saveCheckpoint({ ...checkpoint, phase: "interrupted", updatedAt: new Date().toISOString() });
      await this.store.saveSession({ ...session, status: "interrupted", currentOperationId: operation.id, updatedAt: new Date().toISOString(), lastError: message });
      await this.audit(operation.sessionId).append(operation.sessionId, "execution_interrupted", { operationId: operation.id, error: message });
      return { operationId: operation.id, status: "interrupted", decision, before, after: await this.adapter.snapshot(operation.sessionId), error: message };
    }
  }

  async recover(sessionId: string, policy: RuntimePolicy): Promise<ExecutionResult> {
    const checkpoint = await this.store.loadCheckpoint(sessionId);
    if (!checkpoint || checkpoint.phase !== "interrupted") throw new Error("No interrupted checkpoint is available.");
    const current = await this.adapter.snapshot(sessionId);
    const verifiedOperation = { ...checkpoint.operation, precondition: { revision: current.revision, stateDigest: snapshotDigest(current) } };
    verifiedOperation.digest = operationDigest(verifiedOperation);
    const alreadyApplied = compareSnapshots(current, current, verifiedOperation);
    if (alreadyApplied.outcome === "pass") {
      const decision = authorizeRuntime(policy, verifiedOperation);
      await this.audit(sessionId).append(sessionId, "recovery_verified", { operationId: verifiedOperation.id, classification: alreadyApplied.classification });
      return { operationId: verifiedOperation.id, status: "completed", decision, before: current, after: current, verification: alreadyApplied };
    }
    if (checkpoint.operation.recovery !== "safe_retry" && checkpoint.operation.recovery !== "verify_then_complete") {
      const decision = authorizeRuntime(policy, verifiedOperation);
      await this.store.saveSession({ ...(await this.store.loadSession(sessionId))!, status: "needs_manual_intervention", updatedAt: new Date().toISOString(), lastError: "Recovery is not safe for this operation." });
      return { operationId: verifiedOperation.id, status: "manual_intervention", decision, before: current, after: current, verification: { outcome: "inconclusive", classification: "stale_observation", reason: "Recovery is not safe for this operation.", missing: [], unexpected: [] } };
    }
    return this.execute(verifiedOperation, policy);
  }

  async verifyAudit(sessionId: string) {
    return this.audit(sessionId).verify();
  }
}
