# Unbreak 2.0.0

Unbreak 2.0 introduces a reproducible local execution-verification runtime while preserving the original PhoneUse adapter as an optional live boundary.

## Included

- Typed operation contracts with canonical digests, scoped capabilities, expiry, revocation, approval binding, and strict operation parsing.
- Real server-backed local sandbox execution through isolated Playwright browser contexts.
- Deterministic pre/post verification with stale, missing, duplicate, unexpected-mutation, and navigation classifications.
- Atomic session/world/checkpoint persistence, append-only hash-chained audit, recorded replay, idempotency, safe recovery, and manual abstention.
- Proof-bound HTTP state changes with host-header hardening, session isolation, deadline enforcement, and DOM-safe rendering.
- Generated adversarial evaluation, action-policy matrix coverage, and local baseline/protected p50/p95/p99 benchmarks.
- CI gates for typecheck, ordinary/browser tests, evaluation, benchmark, dependency audit, diff validation, and Gitleaks.
- MIT license and explicit reference/license review.

## Honest limits

The generated evidence is local Chromium execution against a repository-owned HTTP sandbox. It is not a physical PhoneUse device run, production capacity result, universal prompt-injection guarantee, OS sandbox, or distributed database guarantee. Live PhoneUse checks remain opt-in and require an authorized transport and synthetic fixture.

See [reports/claim-ledger.md](../reports/claim-ledger.md), [reports/evaluation.md](../reports/evaluation.md), [reports/benchmark.md](../reports/benchmark.md), and [reports/independent-review.md](../reports/independent-review.md).
