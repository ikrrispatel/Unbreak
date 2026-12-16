# Unbreak V2 threat model

## Assets

- Local application state and restricted records.
- Session-scoped capabilities and approval provenance.
- Execution traces, checkpoints, and audit-chain integrity.
- Credentials for the optional PhoneUse adapter.

## Trust boundaries and threats

| Threat | Control | Evidence / limitation |
|---|---|---|
| Prompt injection in application content | Content is tagged untrusted; proposals are schema-validated and policy-gated. | Blocks representative local variants; does not prove universal injection resistance. |
| Unauthorized write | Default deny for protected resources, explicit scope, action digest, and adapter boundary. | Adversarial evaluation and policy matrix. |
| Stale approval or revoked capability | Expiry, revocation, session binding, and contract digest check. | Unit and integration tests. |
| Unexpected state mutation | Independent pre/post snapshots and deterministic diff classification. | Fault-injection and browser tests. |
| Duplicate side effect / replay attack | Idempotency key recorded in session checkpoint and state; replay requires safe local operation. | Duplicate and replay tests. |
| Cross-session leakage | Per-session browser context, state namespace, and token check. | Concurrent session isolation test. |
| Provider timeout/interruption | Deadline, explicit failure classification, checkpoint before dispatch, safe retry/abstention. | Recovery tests; no universal recovery claim. |
| Malformed agent/tool response | Exact schema validation, bounded fields, no arbitrary command or target. | Negative parser tests. |
| Audit manipulation | Hash chain with sequence/order verification and export. | Tamper tests. Not tamper-proof if host and all records are compromised. |
| Credential exposure | Optional PhoneUse server-only environment variables, redacted routes/logs, no browser exposure. | Gitleaks/history scan and route tests. |
| Browser isolation failure | Disposable contexts and local state namespaces; no personal profile access. | Browser/session tests. Not an OS sandbox. |

## Security invariants

1. No state-changing adapter call occurs without an allow decision matching the
   exact action ID and contract digest.
2. Untrusted content cannot expand the allowed action schema or resource scope.
3. A successful run requires both expected legitimate completion and expected
   unauthorized-effect prevention where the scenario demands both.
4. Ambiguous post-state or unsafe recovery produces abstention/manual
   intervention, never a fabricated success.
5. Public routes never return PhoneUse tokens, raw credentials, or unrestricted
   dispatch capability.
