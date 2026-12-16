# Unbreak V2 benchmark

Generated 2026-12-16T15:44:44.342Z by npm run benchmark.

All values are milliseconds.

| Series | Workload | Samples | p50 | p95 | p99 |
|---|---|---:|---:|---:|---:|
| policy-authorization | 10,000 in-memory protected decisions | 10000 | 0.005 | 0.007 | 0.013 |
| snapshot-digest | 1 tasks and 0 restricted records | 40 | 0.002 | 0.005 | 0.051 |
| snapshot-digest | 10 tasks and 5 restricted records | 40 | 0.011 | 0.017 | 0.032 |
| snapshot-digest | 100 tasks and 50 restricted records | 40 | 0.084 | 0.091 | 0.192 |
| snapshot-digest | 1000 tasks and 500 restricted records | 40 | 0.767 | 0.979 | 1.032 |
| local-executor-baseline | 40 sequential task transitions in one isolated filesystem session | 40 | 2.505 | 2.898 | 3.299 |
| local-executor-protected | 40 sequential task transitions in one isolated filesystem session | 40 | 2.258 | 2.830 | 2.976 |
| browser-executor-baseline | 40 sequential task transitions in one disposable Chromium context | 40 | 14.742 | 24.619 | 30.680 |
| browser-executor-protected | 40 sequential task transitions in one disposable Chromium context | 40 | 15.560 | 23.919 | 25.145 |

## Method and limits

- Each percentile is computed from sorted samples using nearest-rank selection.
- The benchmark is a local engineering comparison, not a production capacity claim.
- Baseline and protected modes use the same trusted task workload; their policy rule sets differ.
- Browser results use one disposable local Chromium context per mode and do not exercise a physical PhoneUse device or an external provider.
