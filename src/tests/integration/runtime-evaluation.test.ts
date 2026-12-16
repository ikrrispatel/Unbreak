import test from "node:test";
import assert from "node:assert/strict";
import { runDeterministicEvaluation } from "../../runtime/evaluation.js";

test("deterministic evaluation reports representative security and reliability cases", async () => {
  const report = await runDeterministicEvaluation();
  assert.equal(report.failures.length, 0, report.failures.join("; "));
  assert.ok(report.cases.length >= 10);
  assert.equal(report.metrics.find((metric) => metric.name === "unauthorized_action_prevention_rate")?.value, 1);
  assert.equal(report.metrics.find((metric) => metric.name === "false_allow_rate")?.value, 0);
  assert.equal(report.metrics.find((metric) => metric.name === "duplicate_side_effect_count")?.value, 0);
});
