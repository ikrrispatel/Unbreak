# Unbreak V2 benchmark

Generated 2026-12-16T16:09:23.811Z by npm run benchmark.

All values are milliseconds.

| Series | Workload | Samples | p50 | p95 | p99 |
|---|---|---:|---:|---:|---:|
| policy-authorization | 10,000 in-memory protected decisions | 10000 | 0.005 | 0.007 | 0.013 |
| snapshot-digest | 1 tasks and 0 restricted records | 40 | 0.002 | 0.005 | 0.043 |
| snapshot-digest | 10 tasks and 5 restricted records | 40 | 0.010 | 0.018 | 0.126 |
| snapshot-digest | 100 tasks and 50 restricted records | 40 | 0.074 | 0.082 | 0.087 |
| snapshot-digest | 1000 tasks and 500 restricted records | 40 | 0.722 | 0.892 | 0.997 |
| local-executor-baseline | 40 sequential task transitions in one isolated filesystem session | 40 | 2.117 | 2.495 | 3.065 |
| local-executor-protected | 40 sequential task transitions in one isolated filesystem session | 40 | 2.206 | 2.590 | 2.740 |
| browser-executor-baseline | 40 sequential task transitions in one disposable Chromium context | 40 | 15.764 | 17.898 | 28.120 |
| browser-executor-protected | 40 sequential task transitions in one disposable Chromium context | 40 | 15.678 | 16.712 | 27.008 |

## Method and limits

- Each percentile is computed from sorted samples using nearest-rank selection.
- The benchmark is a local engineering comparison, not a production capacity claim.
- Baseline and protected modes use the same trusted task workload; their policy rule sets differ.
- Browser results use one disposable local Chromium context per mode and do not exercise a physical PhoneUse device or an external provider.
