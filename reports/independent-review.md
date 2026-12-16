# Unbreak V2 independent review

Review date: 2026-12-16. The review used Graphify structural queries before source inspection and examined the runtime, browser boundary, persistence/audit/recovery path, evaluation/benchmark scripts, CI, release metadata, and security claims. No repository files were edited by the reviewer.

## Findings and remediation

| Severity | Finding | Remediation | Validation |
|---|---|---|---|
| Critical | The evaluation route used the request `Host` header to construct the browser target, which could send a session cookie to an attacker-controlled host. | The route now derives the browser origin from the server socket’s loopback address and local port. | Browser integration sends `Host: attacker.example` and still passes the paired evaluation. |
| High | The action endpoint accepted a digest proof and called the world directly without rechecking policy, schema, deadline, or precondition. | Proofs now store the operation and policy, parse the incoming operation strictly, reauthorize it, enforce its deadline and current precondition, and consume once before applying the stored operation. | Browser proof-bound action test; runtime validation tests; `npm run test:browser`. |
| High | Declared postcondition presence and operation deadlines were not enforced. | State verification now checks postcondition resource presence; authorization rejects non-positive/non-finite deadlines; execution interrupts work that exceeds its deadline. | `runtime-state.test.ts`, `runtime-policy.test.ts`, runtime execution suite. |
| High | Invalid policy, capability, or approval timestamps could compare as `NaN` and fail open. | Timestamp parsing is now explicit and non-finite values deny or keep the decision at `ask`. | `invalid timestamps and non-positive deadlines fail closed`. |
| High | Sandbox and dashboard rendering inserted state/report values through `innerHTML` without escaping. | Sandbox lists use DOM nodes and `textContent`; dashboard interpolations pass through a client-side HTML escape function. | Browser test renders an injected `<img>` string as text and observes no markup execution. |
| Medium/High | Same-session concurrent execution could race read/modify/write and accept stale effects. | `RuntimeExecutor` serializes full session execution; `RuntimeStore.updateWorld` serializes the world read/modify/write transaction. | `same-session execution serializes stale proposals...` regression test. |
| Medium | Playwright was imported by production runtime code but declared only as a development dependency. | `@playwright/test` and its transitive browser packages are runtime dependencies in `package.json` and `package-lock.json`. | `npm ci --omit=dev` dependency classification review; `npm audit --omit=dev`. |
| High process | Quality metadata marked review evidence before the review artifact existed, and test counts were stale. | This report is now present; the quality manifest and test evidence are updated; M19–M22 remain non-terminal until their gates are complete. | Quality/milestone validators run during final gate. |
| Informational | Gitleaks initially reported a generic-key match in ignored Graphify metadata. | A narrowly scoped `.gitleaks.toml` allowlist excludes only generated `graphify-out/cache/` metadata; tracked source and Git history remain scanned. | `gitleaks dir` and historical `gitleaks git` both pass. |

## Residual limitations

- Semgrep is installed in the host environment but its wrapper currently fails before scanning because of a CA trust-anchor error. This remains a tooling blocker, not a suppressed finding; the CI gate uses Gitleaks and npm audit, and the limitation is recorded in project status.
- The local file store and application-level browser namespace are not an OS sandbox, distributed lock service, or production database.
- PhoneUse live execution remains blocked by missing transport/device credentials and is not represented as a passing result.

## Post-remediation validation

```text
npm run typecheck                 pass
npm test                          pass — 48/48
npm run test:browser              pass — 1/1
npm run evaluate                  pass — 11 deterministic cases, 2 browser variants, 0 failures
npm run benchmark                 pass — 9 series
npm audit --omit=dev              pass — 0 vulnerabilities
gitleaks dir                      pass — no leaks found
gitleaks git --all                pass — no leaks found
git diff --check                  pass
```
