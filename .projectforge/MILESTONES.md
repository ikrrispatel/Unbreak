# Unbreak V2 engineering milestone ledger

| ID | Milestone | Applicability rationale | Validation command/evidence | Commit | Status | Commit rationale |
|---|---|---|---|---|---|---|
| M01 | Architecture and specification | Required to define execution contracts, trust boundaries, and non-goals. | `.projectforge/PLAN.md`, `.projectforge/DECISIONS.md`, `docs/ARCHITECTURE_V2.md` | `1e5a57e` | committed | Scope and architecture are the first inseparable planning artifact. |
| M02 | Core data structures | Required for contracts, snapshots, checkpoints, audit records, and evaluation metrics. | `npm run build`; runtime unit tests: 7/7; Gitleaks clean | `c34b3e0` | committed | Shared with M03 because typed contracts, canonical digests, and their validation form one inseparable kernel. |
| M03 | Domain models and invariants | Required for operation lifecycle, state transitions, idempotency, and recovery eligibility. | `runtime-policy.test.ts`, `runtime-state.test.ts`, `runtime-validation.test.ts`: 7/7 | `c34b3e0` | committed | Shared with M02 because policy and transition invariants depend on the same contract types and digest model. |
| M04 | Algorithms and analytical methods | Required for deterministic state diffing, policy specificity, replay, recovery, and percentile reporting. | Focused unit tests and benchmark script | pending | planned |  |
| M05 | Core implementation | Required for the executable runtime and local application. | Runtime integration tests | pending | planned |  |
| M06 | Persistence and migrations | Required for durable sessions, checkpoints, audit records, and export. | Persistence/restart/tamper tests | pending | planned |  |
| M07 | API contracts and schemas | Required for validated session, operation, replay, evaluation, and browser endpoints. | HTTP contract tests | pending | planned |  |
| M08 | External integrations | Local browser adapter is applicable; PhoneUse is optional and credential-blocked. | Playwright local-world test; optional PhoneUse checks remain separate | pending | planned | Local browser execution is the safe reproducible integration. |
| M09 | Error handling and observability | Required for failure classes, trace events, timeout, cancellation, and truthful UI states. | Fault-injection tests and evidence reports | pending | planned |  |
| M10 | Security controls and threat remediation | Required for default deny, scoped capabilities, expiry/revocation, input validation, redaction, and isolation. | Adversarial/security tests and scans | pending | planned |  |
| M11 | Unit testing | Required for core invariants and regression protection. | `npm test`; coverage artifact | pending | planned |  |
| M12 | Integration testing | Required for persistence, HTTP, browser, and concurrent sessions. | Integration and Playwright suites | pending | planned |  |
| M13 | Property-based testing | Applicable as bounded generated action/policy matrices without a new framework dependency. | Deterministic generated invariant test | pending | planned |  |
| M14 | Failure recovery and idempotency | Required for interrupted execution, timeouts, duplicate requests, and safe abstention. | Recovery/crash simulation tests | pending | planned |  |
| M15 | Performance optimization | Required to measure and bound verification overhead and concurrent capacity. | Reproducible benchmark comparison | pending | planned |  |
| M16 | Reproducible benchmarking | Required for p50/p95/p99 state, policy, replay, audit, and end-to-end measurements. | `npm run benchmark`; `reports/benchmark.*` | pending | planned |  |
| M17 | Frontend functionality | Required to expose actual session, state, policy, replay, recovery, evaluation, and performance evidence. | Browser workflow against real local state | pending | planned |  |
| M18 | Accessibility and browser validation | Required for keyboard, semantic labels, responsive layout, and error/empty/success states. | Playwright browser evidence | pending | planned |  |
| M19 | Documentation and architecture guide | Required for setup, limitations, threat model, algorithms, attribution, and interview notes. | README/docs review | pending | planned |  |
| M20 | CI/CD and release automation | Required for reproducible Node, test, browser, evaluation, benchmark, and security gates. | GitHub Actions workflow review | pending | planned |  |
| M21 | Independent review remediation | Required to review correctness, security, recovery, audit, performance, license, and docs. | `reports/independent-review.md` and regression tests | pending | planned |  |
| M22 | Release preparation and publication evidence | Required for strict ProjectForge gate, profile evidence, release notes, and publication. | portfolio/publication quality gates | pending | planned |  |

## Commit contract

Every terminal row must reference a real non-empty commit and evidence. Shared
commits are permitted only when the changes are inseparable and the rationale
is recorded in the final column. This ledger is not a contribution quota.
