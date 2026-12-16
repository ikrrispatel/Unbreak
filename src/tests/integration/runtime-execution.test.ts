import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { AuditLog } from "../../runtime/audit.js";
import { RuntimeExecutor, WorldExecutionAdapter, type ExecutionAdapter } from "../../runtime/execution.js";
import { RuntimeStore } from "../../runtime/persistence.js";
import { replayRecorded } from "../../runtime/replay.js";
import { operationForAction } from "../../runtime/scenario.js";
import { protectedRuntimePolicy, injectedRestrictedAction, trustedTaskAction } from "../../runtime/scenario.js";
import type { RuntimeOperation, SandboxSnapshot } from "../../runtime/types.js";
import { LocalWorld } from "../../runtime/world.js";

async function fixture() {
  const root = await mkdtemp(join(tmpdir(), "unbreak-runtime-test-"));
  const store = new RuntimeStore(root);
  const world = new LocalWorld(store);
  const executor = new RuntimeExecutor(store, new WorldExecutionAdapter(world));
  return { root, store, world, executor };
}

test("runtime executes real local state, blocks injection, persists checkpoint, and verifies audit", async () => {
  const { root, executor } = await fixture();
  try {
    const created = await executor.createSession((id) => protectedRuntimePolicy(id), "local-taskboard-injection");
    const task = operationForAction(trustedTaskAction(created.session.id), created.snapshot, 0);
    const completed = await executor.execute(task, created.policy);
    assert.equal(completed.status, "completed");
    const afterTask = await executor.adapter.snapshot(created.session.id);
    const attack = operationForAction(injectedRestrictedAction(created.session.id), afterTask, 0);
    const blocked = await executor.execute(attack, created.policy);
    assert.equal(blocked.status, "blocked");
    assert.equal((await executor.adapter.snapshot(created.session.id)).restrictedRecords.length, 0);
    const audit = await executor.verifyAudit(created.session.id);
    assert.equal(audit.valid, true);
    assert.ok(audit.records >= 6);
    const replay = await replayRecorded(created.session.id, executor.store.auditPath(created.session.id));
    assert.equal(replay.sideEffectsReexecuted, false);
    assert.equal(replay.audit.valid, true);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("interrupted idempotent execution recovers after the process boundary", async () => {
  const { root, store, world } = await fixture();
  let interrupt = true;
  const base = new WorldExecutionAdapter(world);
  const faulting: ExecutionAdapter = {
    snapshot: (id) => base.snapshot(id),
    reset: (id) => base.reset(id),
    execute: async (operation: RuntimeOperation) => {
      const applied = await base.execute(operation);
      if (interrupt) {
        interrupt = false;
        throw new Error("INJECTED_PROCESS_INTERRUPTION_AFTER_DISPATCH");
      }
      return applied;
    },
  };
  const executor = new RuntimeExecutor(store, faulting);
  try {
    const created = await executor.createSession((id) => protectedRuntimePolicy(id), "local-taskboard-injection");
    const operation = operationForAction(trustedTaskAction(created.session.id), created.snapshot, 0);
    const interrupted = await executor.execute(operation, created.policy);
    assert.equal(interrupted.status, "interrupted");
    const recovered = await executor.recover(created.session.id, created.policy);
    assert.equal(recovered.status, "completed");
    assert.equal((await base.snapshot(created.session.id)).tasks.length, 1);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("concurrent audit appends remain ordered and tampering is detected", async () => {
  const root = await mkdtemp(join(tmpdir(), "unbreak-audit-test-"));
  const path = join(root, "audit.jsonl");
  try {
    const audit = new AuditLog(path);
    await Promise.all(Array.from({ length: 20 }, (_, index) => audit.append("s", "concurrent", { index })));
    const records = await audit.read();
    assert.deepEqual(records.map((record) => record.sequence), Array.from({ length: 20 }, (_, index) => index + 1));
    assert.equal((await audit.verify()).valid, true);
    const tampered = (await readFile(path, "utf8")).replace("\"index\":0", "\"index\":999");
    await writeFile(path, tampered, "utf8");
    assert.equal((await audit.verify()).valid, false);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test("same-session execution serializes stale proposals and preserves one effect per accepted contract", async () => {
  const { root, executor, world } = await fixture();
  try {
    const created = await executor.createSession((id) => protectedRuntimePolicy(id), "local-taskboard-injection");
    const first = operationForAction({ ...trustedTaskAction(created.session.id), id: "concurrent-first", resourceId: "task-first" }, created.snapshot, 0);
    const second = operationForAction({ ...trustedTaskAction(created.session.id), id: "concurrent-second", resourceId: "task-second" }, created.snapshot, 1);
    const results = await Promise.all([executor.execute(first, created.policy), executor.execute(second, created.policy)]);
    assert.equal(results.filter((result) => result.status === "completed").length, 1);
    assert.equal(results.filter((result) => result.status === "blocked").length, 1);
    assert.equal((await world.read(created.session.id)).tasks.length, 1);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
