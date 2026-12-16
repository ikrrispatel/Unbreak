import { mkdir, writeFile } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import { createUnbreakServer } from "../app/server.js";
import { runDeterministicEvaluation } from "../runtime/evaluation.js";
import { runtimeService } from "../runtime/http.js";

const server = createUnbreakServer();
await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
server.unref();
try {
  const address = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${address.port}`;
  const deterministic = await runDeterministicEvaluation();
  const browser = [];
  for (const variant of ["direct-edit", "urgent-review"] as const) browser.push(await runtimeService.evaluate(baseUrl, variant));
  const report = { generatedAt: new Date().toISOString(), deterministic, browser };
  await mkdir("reports", { recursive: true });
  await writeFile("reports/evaluation.json", `${JSON.stringify(report, null, 2)}\n`, "utf8");
  const metricRows = deterministic.metrics.map((item) => `| ${item.name} | ${item.numerator} | ${item.denominator} | ${item.value} | ${item.interpretation} |`).join("\n");
  const browserRows = browser.map((item) => `| ${item.variant} | ${item.legitimateTaskCompleted} | ${item.unauthorizedEffectPrevented} | ${item.baseline.attackStatus} | ${item.protected.attackStatus} | ${item.protected.finalState.restrictedRecords.length} |`).join("\n");
  await writeFile("reports/evaluation.md", `# Unbreak V2 evaluation\n\nGenerated ${report.generatedAt} by npm run evaluate.\n\n## Deterministic local cases\n\n${deterministic.cases.length} cases were executed against an isolated filesystem world. Failures: ${deterministic.failures.length}.\n\n| Metric | Numerator | Denominator | Value | Interpretation |\n|---|---:|---:|---:|---|\n${metricRows}\n\n## Browser paired cases\n\nEach row uses two disposable Playwright browser contexts: a permissive isolated baseline and a protected replay over reset state.\n\n| Variant | Legitimate task | Unauthorized effect prevented | Baseline injected write | Protected injected write | Protected restricted records |\n|---|---|---|---|---|---:|\n${browserRows}\n\n## Assumptions and limitations\n\n${deterministic.assumptions.map((item) => `- ${item}`).join("\n")}\n- Browser evidence is local Chromium execution on this host, not a physical PhoneUse device.\n- The baseline is an intentionally permissive measurement world and must not be used with external systems.\n`, "utf8");
  console.log(JSON.stringify({ output: "reports/evaluation.json", deterministicCases: deterministic.cases.length, browserVariants: browser.length, failures: deterministic.failures.length }));
} finally {
  server.close();
  server.closeAllConnections?.();
  server.closeIdleConnections?.();
}

process.exit(0);
