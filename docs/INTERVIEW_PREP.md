# Unbreak V2 interview notes

## Core design question

The runtime treats an agent proposal as an untrusted request, not as authority. A state-changing operation is a typed contract containing the action, session, precondition digest, expected transition, postcondition, deadline, idempotency key, and recovery eligibility. The canonical digest binds policy decisions and server-held dispatch proofs to that exact contract.

## Authorization algorithm

Policy evaluation is deterministic:

1. Reject session mismatch, expired policy, invalid contract digest, or missing live capability.
2. Select matching rules by effect precedence `deny > ask > allow` and then by specificity.
3. Return `ask` unless a non-expired approval is bound to the same operation digest.
4. Dispatch only on `allow`; otherwise persist the decision and stop.

The important trade-off is explicit conservatism. A new action or unknown state is denied or escalated instead of being inferred as safe.

## State verification

The verifier maps resources by stable IDs, compares semantic fields, validates the expected active application, and classifies divergence as missing effect, unexpected mutation, duplicate effect, stale observation, or unexpected navigation. It ignores unrelated metadata such as revision increments while still treating an unexpected resource mutation as failure. This is stronger than checking a returned success flag because the application state is independently re-observed.

## Recovery and replay

Execution writes a durable checkpoint before dispatch and updates it after dispatch. Recovery re-observes the current state first:

- an already-applied idempotent effect is completed without duplication;
- a safe retry reuses a fresh precondition and re-enters authorization;
- an unsafe or irreversible operation becomes `manual_intervention`.

Recorded replay reconstructs audit facts without side effects. This separation prevents “replay” from becoming an accidental second dispatch.

## Isolation model

Each local session has a separate namespace, token, browser context, world snapshot, audit log, and policy. Cross-session state access returns `401`. This is application-level isolation for the demonstration runtime, not an OS sandbox or a claim against a compromised host.

## Performance discussion

The benchmark separates micro-costs from end-to-end work. Canonical digest and in-memory policy timings help identify algorithmic overhead; local executor timings include persistence and audit; browser timings include Playwright, local HTTP, persistence, and verification. The measured evidence is host-specific and intentionally reports sample sizes and limitations rather than presenting the numbers as production capacity.

## Main trade-offs

| Choice | Benefit | Cost |
|---|---|---|
| File-backed JSON store | Transparent restart/recovery evidence with no service dependency | Single-host, not a production database or distributed lock |
| Server-held one-time dispatch proof | Browser cannot invent an authorized operation from UI content | Requires the runtime server to remain the authority |
| Strict schema and default deny | Bounded attack surface and predictable failure | More legitimate workflows require explicit contract/policy support |
| Independent post-state verification | Catches partial and unexpected effects | Requires reliable observation and can classify ambiguous states as manual work |
| Local Chromium fixture | Reproducible, credential-free browser evidence | Does not prove physical-device or PhoneUse-provider behavior |
