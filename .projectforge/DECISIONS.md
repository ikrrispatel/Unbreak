# Unbreak V2 engineering decisions

## D001 — Local browser world is the default execution environment

The default application must be runnable without paid APIs, a phone, or
credentials. A real local browser UI with server-backed state is the smallest
environment that proves actual observation and state changes. PhoneUse remains
behind its existing boundary for optional observation-only integration.

## D002 — Filesystem persistence before distributed infrastructure

The runtime uses atomic JSON checkpoints and append-only audit JSONL under a
configurable data directory. This demonstrates durability, idempotency, crash
recovery, and integrity without pretending a single-host store is a cluster.
The boundary and limitations are documented.

## D003 — Explicit contracts, not model judgment

Each operation carries a digest-bound precondition, intended action, resource
scope, expected state transition, postcondition, deadline, idempotency key, and
recovery eligibility. Deterministic comparison decides success, divergence,
and abstention. Agent/model output is only a schema-validated proposal.

## D004 — Replay is split into recording and controlled re-execution

Recorded replay reconstructs the evidence timeline without side effects.
Controlled re-execution resets a local world, rechecks current authorization,
and only runs explicitly safe local operations. Sensitive or irreversible
operations are never blindly replayed.

## D005 — Audit is tamper-evident, not tamper-proof

Every audit record includes sequence, prior hash, canonical payload, and hash.
Verification detects changed, deleted, reordered, or appended-without-chain
records in the covered file. It does not protect an attacker who can rewrite
the entire file and all exported keys or compromise the host.

## D006 — Browser contexts are the isolation boundary

Each session owns a distinct Playwright browser context and a distinct
server-side state namespace. Tests verify cross-session access rejection and
state isolation. This is not an OS sandbox or a claim of browser-process
containment.
