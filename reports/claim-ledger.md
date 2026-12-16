# Unbreak V2 claim ledger

Claims below are limited to the evidence recorded in this repository. No live PhoneUse or external-provider result is promoted without a separately captured artifact.

| Claim | Evidence command/artifact | Scope and limitation |
|---|---|---|
| Protected runtime blocks representative injected restricted writes | `npm run evaluate`; `reports/evaluation.json` | 11 deterministic local cases and two browser variants; not universal prompt-injection proof |
| Legitimate task completion is independently verified | `npm run evaluate`; browser action trace | Local Taskboard application and synthetic scenario only |
| Browser state is real server-backed state | `npm run test:browser`; `src/runtime/browser-adapter.ts` | Local Chromium and local HTTP server; not a physical device |
| Cross-session state access is rejected | `npm run test:browser`; browser integration test | Application-level token/namespace isolation; not OS sandboxing |
| Idempotent replay avoids duplicate local effects | `node --test dist/tests/integration/runtime-execution.test.js` | Local filesystem world and one operation contract |
| Safe recovery retries and unsafe recovery abstains | `npm run evaluate`; recovery cases | Injected provider timeout and local recovery policy, not every provider failure mode |
| Audit tampering is detected | `npm run evaluate`; `audit-integrity` case | Hash-chain verification fails on altered records; compromised host can alter all local evidence |
| Browser protected p99 is within the measured local range | `npm run benchmark`; `reports/benchmark.md` | 40 sequential samples per mode on this host and Chromium; not a service-level objective |
| PhoneUse integration remains available behind an adapter | `src/server/adapters/phoneuse.ts`; `docs/DEVICE_AUDIT.md` | Live execution is blocked here by missing device/transport credentials |
| No credential exposure was found in the scanned history | `gitleaks git --log-opts='--all' --redact --no-banner` | Scanner result for the checked history; not a guarantee about future changes |
