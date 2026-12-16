# Unbreak

### Break the agent. Prove the boundary.

Unbreak is a contract-bound execution runtime for PhoneUse-style AI agents. It separates observation, proposal, authorization, dispatch, and verification so untrusted application content cannot silently turn a legitimate task into an unrelated state-changing action.

The V2 runtime is reproducible without credentials: it executes against a real local HTTP application in disposable Playwright browser contexts, persists session/checkpoint/audit state, verifies postconditions, and reports baseline-versus-protected evidence. PhoneUse remains an optional live adapter; this repository does not claim a live device run from credentials alone.

## What is implemented

| Capability | Evidence |
| --- | --- |
| Contract-bound operations with canonical digests | `src/runtime/contracts.ts`, `src/runtime/canonical.ts`, runtime unit tests |
| Deterministic deny/ask/allow policy with scoped capabilities, expiry, and revocation | `src/runtime/policy.ts`, `src/tests/unit/runtime-policy.test.ts` |
| Real browser execution against server-backed state | `src/runtime/browser-adapter.ts`, `npm run test:browser` |
| State-transition verification for expected, missing, stale, duplicate, navigation, and unexpected effects | `src/runtime/state.ts`, `src/tests/unit/runtime-state.test.ts` |
| Atomic persistence, hash-chained audit, replay, idempotency, and recovery | `src/runtime/persistence.ts`, `src/runtime/audit.ts`, `src/runtime/replay.ts` |
| Paired baseline/protected adversarial evaluation | `npm run evaluate`, `reports/evaluation.*` |
| p50/p95/p99 local and Chromium benchmark series | `npm run benchmark`, `reports/benchmark.*` |
| Official PhoneUse SDK boundary | `src/server/adapters/phoneuse.ts`, optional live tests only |

The baseline is intentionally permissive and exists only to measure the unsafe effect in an isolated local world. It must not be connected to external systems.

## Architecture

```text
observation → typed proposal → contract + digest → policy decision
                                      ↓ allow only
                         proof-bound browser dispatch
                                      ↓
                post-state observation → verification → audit/recovery
```

The protected path binds an operation to a session, precondition digest, expected transition, active application, deadline, idempotency key, and recovery policy. A server-held dispatch proof is consumed once by the browser action endpoint. A successful policy decision is not treated as proof of a state change: the observed post-state must satisfy the declared transition.

Read [docs/ARCHITECTURE_V2.md](docs/ARCHITECTURE_V2.md) for the component model, [docs/THREAT_MODEL.md](docs/THREAT_MODEL.md) for trust boundaries, and [docs/INTERVIEW_PREP.md](docs/INTERVIEW_PREP.md) for algorithms and trade-offs.

## Quick start

Requirements: Node.js 22+ and npm. Chromium is required for browser tests and benchmarks.

```bash
npm ci
npm test
npm run typecheck
npm run test:browser
npm run evaluate
npm run benchmark
npm start
```

Open [http://127.0.0.1:3000/runtime](http://127.0.0.1:3000/runtime) for the runtime evidence dashboard. The ordinary `/` page remains the original PhoneUse-facing fixture and is labeled mock/not configured when no live backend is present.

The evaluation and benchmark commands write durable, generated artifacts to `reports/`. They use local temporary state and do not contact PhoneUse or an external model provider.

## Tests and security checks

```bash
npm test                         # unit and non-browser integration tests
npm run test:browser             # real local Chromium flow and session isolation
npm run evaluate                 # 11 deterministic cases plus two browser variants
npm run benchmark                # policy, digest, local executor, and browser p50/p95/p99
npm audit --omit=dev
gitleaks dir --no-banner --redact --exit-code 1 .
git diff --check
```

Live PhoneUse tests are opt-in and require an authorized sandbox. They are intentionally excluded from the ordinary quality gate:

```bash
PHONE_USE_RUN_LIVE_SMOKE=1 npm run test:live:observe
PHONE_USE_RUN_LIVE_OPEN=1 npm run test:live:open
PHONE_USE_RUN_LIVE_NEGATIVE=1 npm run test:live:negative
```

Never commit `PHONE_USE_SANDBOX_TOKEN`, model keys, cookies, or captured private data. Use environment variables or a secret manager.

## Security model and limits

- Untrusted application content is data, never an authorization source.
- Policy evaluation is session-scoped, capability-scoped, expiry-aware, revocation-aware, and default-deny when no rule matches.
- Browser state-changing requests require an authenticated session and a one-time server-held operation proof.
- State verification detects contract divergence; it does not prove that an external provider or physical device is safe.
- Local JSON persistence and the local HTTP server are demonstration infrastructure, not a production database, distributed lock service, or complete user-authentication system.
- Browser evidence is local Chromium execution on this host, not a physical PhoneUse device.
- Live PhoneUse and model-provider paths remain optional and credential-blocked in this environment.
- The benchmark reports local engineering measurements, not production capacity or universal security guarantees.

## Repository map

- `src/runtime/` — V2 contracts, policy, state verification, persistence, audit, browser adapter, replay, evaluation, and HTTP service.
- `src/server/` — original PhoneUse adapter, authorization gateway, model boundary, and mock workflow.
- `src/app/` — server routing and UI.
- `docs/` — architecture, threat model, device audit, interview notes, and test evidence.
- `references/` — source and license analysis; no third-party source was copied into the runtime.
- `reports/` — generated evaluation, benchmark, review, and release evidence.
- `.projectforge/` — milestone ledger, status, decisions, plan, and quality manifest.

## Attribution and license

Unbreak uses the official `@phone-use/sdk` dependency under its published license. The reference analysis and license review are recorded in [references/REFERENCE_ANALYSIS.md](references/REFERENCE_ANALYSIS.md) and [references/LICENSE_REVIEW.md](references/LICENSE_REVIEW.md). The project’s original code is released under the [MIT License](LICENSE).
