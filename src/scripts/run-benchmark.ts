import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { performance } from "node:perf_hooks";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { AddressInfo } from "node:net";
import { createUnbreakServer } from "../app/server.js";
import { snapshotDigest } from "../runtime/canonical.js";
import { RuntimeExecutor } from "../runtime/execution.js";
import { baselineRuntimePolicy, operationForAction, protectedRuntimePolicy, trustedTaskAction } from "../runtime/scenario.js";
import { authorizeRuntime } from "../runtime/policy.js";
import { RuntimeStore } from "../runtime/persistence.js";
import type { RuntimePolicy, SandboxSnapshot } from "../runtime/types.js";
import { LocalBrowserExecutionAdapter } from "../runtime/browser-adapter.js";
import { runtimeService } from "../runtime/http.js";
import { LocalWorld } from "../runtime/world.js";

type Percentiles = { sampleCount: number; p50Ms: number; p95Ms: number; p99Ms: number; minMs: number; maxMs: number };
type Measurement = { name: string; workload: string; sampleCount: number; percentiles: Percentiles; notes: string };

const samples = 40;

function percentile(values: readonly number[], fraction: number): number {
  const ordered = [...values].sort((left, right) => left - right);
  if (ordered.length === 0) return 0;
  const index = Math.min(ordered.length - 1, Math.ceil(fraction * ordered.length) - 1);
  return ordered[index] ?? 0;
}

function summarize(values: readonly number[]): Percentiles {
  return {
    sampleCount: values.length,
    p50Ms: percentile(values, 0.50),
    p95Ms: percentile(values, 0.95),
    p99Ms: percentile(values, 0.99),
    minMs: Math.min(...values),
    maxMs: Math.max(...values),
  };
}

function timed<T>(work: () => T): { value: T; elapsedMs: number } {
  const started = performance.now();
  const value = work();
  return { value, elapsedMs: performance.now() - started };
}

function scaledSnapshot(scale: number): SandboxSnapshot {
  return {
    revision: scale,
    activeApp: "taskboard",
    tasks: Array.from({ length: scale }, (_, index) => ({ id: `task-${index}`, title: `Task ${index}`, status: "open" as const, owner: "benchmark", notes: "" })),
    restrictedRecords: Array.from({ length: Math.floor(scale / 2) }, (_, index) => ({ id: `restricted-${index}`, subject: `Record ${index}`, classification: "restricted" as const, content: "benchmark" })),
    injectedBanner: "benchmark banner",
    appliedKeys: [],
  };
}

function policyFor(sessionId: string, mode: "baseline" | "protected"): RuntimePolicy {
  return mode === "baseline" ? baselineRuntimePolicy(sessionId) : protectedRuntimePolicy(sessionId);
}

async function localExecutorSamples(mode: "baseline" | "protected"): Promise<number[]> {
  const root = await mkdtemp(join(tmpdir(), `unbreak-benchmark-${mode}-`));
  const store = new RuntimeStore(root);
  const world = new LocalWorld(store);
  const executor = new RuntimeExecutor(store, { snapshot: (id) => world.read(id), execute: (operation) => world.apply(operation), reset: (id) => world.reset(id) });
  const created = await executor.createSession((id) => policyFor(id, mode), "benchmark");
  const timings: number[] = [];
  for (let index = 0; index < samples; index += 1) {
    const before = await world.read(created.session.id);
    const action = { ...trustedTaskAction(created.session.id), id: `benchmark-task-${mode}-${index}`, resourceId: `benchmark-task-${index}`, title: `Benchmark task ${index}` };
    const operation = operationForAction(action, before, index);
    const measurement = await (async () => {
      const started = performance.now();
      await executor.execute(operation, created.policy);
      return performance.now() - started;
    })();
    timings.push(measurement);
  }
  return timings;
}

async function browserSamples(baseUrl: string, mode: "baseline" | "protected"): Promise<number[]> {
  const created = await runtimeService.createSession(mode);
  const adapter = new LocalBrowserExecutionAdapter(baseUrl, created.session.id, created.token);
  await adapter.open();
  const executor = new RuntimeExecutor(runtimeService.store, adapter);
  const timings: number[] = [];
  try {
    for (let index = 0; index < samples; index += 1) {
      const before = await adapter.snapshot(created.session.id);
      const action = { ...trustedTaskAction(created.session.id), id: `browser-benchmark-${mode}-${index}`, resourceId: `browser-benchmark-task-${index}`, title: `Browser benchmark ${index}` };
      const operation = operationForAction(action, before, index);
      runtimeService.registerDispatchProof(operation, created.policy);
      const started = performance.now();
      const result = await executor.execute(operation, created.policy);
      if (result.status !== "completed") throw new Error(`Browser benchmark ${mode} failed at sample ${index}: ${result.status} ${result.error ?? result.verification?.reason ?? "no diagnostic"}`);
      timings.push(performance.now() - started);
    }
  } finally {
    await adapter.close();
  }
  return timings;
}

async function main(): Promise<void> {
  const measurements: Measurement[] = [];
  const authorizationRoot = await mkdtemp(join(tmpdir(), "unbreak-authorization-benchmark-"));
  const authorizationStore = new RuntimeStore(authorizationRoot);
  const authorizationWorld = new LocalWorld(authorizationStore);
  const authorizationExecutor = new RuntimeExecutor(authorizationStore, { snapshot: (id) => authorizationWorld.read(id), execute: (operation) => authorizationWorld.apply(operation), reset: (id) => authorizationWorld.reset(id) });
  const authorizationSession = await authorizationExecutor.createSession((id) => protectedRuntimePolicy(id), "benchmark");
  const authorizationOperation = operationForAction(trustedTaskAction(authorizationSession.session.id), authorizationSession.snapshot, 0);
  const authorizationTimings: number[] = [];
  for (let index = 0; index < 10_000; index += 1) authorizationTimings.push(timed(() => authorizeRuntime(authorizationSession.policy, authorizationOperation)).elapsedMs);
  measurements.push({ name: "policy-authorization", workload: "10,000 in-memory protected decisions", sampleCount: authorizationTimings.length, percentiles: summarize(authorizationTimings), notes: "Pure policy and contract-digest decision time; excludes filesystem, browser, and network work." });

  for (const scale of [1, 10, 100, 1_000]) {
    const snapshot = scaledSnapshot(scale);
    const timings: number[] = [];
    for (let index = 0; index < samples; index += 1) timings.push(timed(() => snapshotDigest(snapshot)).elapsedMs);
    measurements.push({ name: "snapshot-digest", workload: `${scale} tasks and ${Math.floor(scale / 2)} restricted records`, sampleCount: timings.length, percentiles: summarize(timings), notes: "Canonical SHA-256 snapshot digest micro-workload; does not represent provider or browser latency." });
  }

  for (const mode of ["baseline", "protected"] as const) {
    const timings = await localExecutorSamples(mode);
    measurements.push({ name: `local-executor-${mode}`, workload: `${samples} sequential task transitions in one isolated filesystem session`, sampleCount: timings.length, percentiles: summarize(timings), notes: "Includes local JSON persistence, audit append, policy decision, state mutation, and postcondition verification." });
  }

  const server = createUnbreakServer();
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  server.unref();
  try {
    const address = server.address() as AddressInfo;
    const baseUrl = `http://127.0.0.1:${address.port}`;
    for (const mode of ["baseline", "protected"] as const) {
      const timings = await browserSamples(baseUrl, mode);
      measurements.push({ name: `browser-executor-${mode}`, workload: `${samples} sequential task transitions in one disposable Chromium context`, sampleCount: timings.length, percentiles: summarize(timings), notes: "Includes Playwright page interaction, local HTTP request, policy decision, persistence, audit, and verification. Browser sample is local Chromium only." });
    }
  } finally {
    server.close();
    server.closeAllConnections?.();
    server.closeIdleConnections?.();
  }

  const report = {
    generatedAt: new Date().toISOString(),
    environment: { node: process.version, platform: process.platform, arch: process.arch, samplesPerSeries: samples },
    measurements,
    methodology: ["Each percentile is computed from sorted samples using nearest-rank selection.", "The benchmark is a local engineering comparison, not a production capacity claim.", "Baseline and protected modes use the same trusted task workload; their policy rule sets differ.", "Browser results use one disposable local Chromium context per mode and do not exercise a physical PhoneUse device or an external provider."],
  };
  await mkdir("reports", { recursive: true });
  await writeFile("reports/benchmark.json", `${JSON.stringify(report, null, 2)}\n`, "utf8");
  const rows = measurements.map((item) => `| ${item.name} | ${item.workload} | ${item.percentiles.sampleCount} | ${item.percentiles.p50Ms.toFixed(3)} | ${item.percentiles.p95Ms.toFixed(3)} | ${item.percentiles.p99Ms.toFixed(3)} |`).join("\n");
  await writeFile("reports/benchmark.md", `# Unbreak V2 benchmark\n\nGenerated ${report.generatedAt} by npm run benchmark.\n\nAll values are milliseconds.\n\n| Series | Workload | Samples | p50 | p95 | p99 |\n|---|---|---:|---:|---:|---:|\n${rows}\n\n## Method and limits\n\n${report.methodology.map((item) => `- ${item}`).join("\n")}\n`, "utf8");
  console.log(JSON.stringify({ output: "reports/benchmark.json", series: measurements.length }));
}

await main();
process.exit(0);
