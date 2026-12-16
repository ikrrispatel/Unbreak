# Unbreak V2 project plan

## Classification

- Domain: AI infrastructure, cybersecurity, distributed-systems reliability,
  and full-stack engineering.
- Complexity: flagship. The project combines deterministic authorization,
  browser execution, persistent state, replay, recovery, audit integrity,
  adversarial evaluation, performance measurement, and a tested evidence UI.
- Reproducible boundary: a local stateful browser application driven through
  isolated Playwright contexts. PhoneUse remains an optional adapter and is
  not required for the default gate.

## Product objective

Turn the existing PhoneUse-oriented policy/replay demonstration into a local,
reproducible execution-verification runtime. It verifies what an agent action
actually did, compares observed state against an explicit contract, persists
checkpoints and evidence, recovers only idempotent safe work, and abstains when
the state is ambiguous.

## Non-goals

- No claim of OS-level sandboxing, formal information-flow control, universal
  prompt-injection prevention, production-scale distributed consensus, or
  physical-device control.
- No blind replay of destructive, financial, or irreversible side effects.
- No external provider or personal browser profile access.
- No LLM dependency in the critical verification, policy, replay, or recovery
  path.

## Portfolio differentiation

`agent-security-control-plane` governs which tools and capabilities may be
requested before execution. Unbreak verifies the concrete result of an
authorized execution: pre/post application state, divergence, replay safety,
and recovery. It overlaps with `Amends`, `resolve`, and `relay-shopping-agent`
on state machines and recovery, but differentiates through browser-backed
state observation, deterministic execution contracts, fault injection, and
independent behavioral evaluation. The measurable evidence target is a
baseline/protected comparison plus recovery, isolation, audit, and latency
artifacts rather than a dashboard or model-call count.

## Reference scope

The required reference comparison is recorded in
`references/REFERENCE_ANALYSIS.md` and license decisions in
`references/LICENSE_REVIEW.md`. The implementation borrows architectural
patterns only; it does not copy source code.

## Validation commands

Focused: `npm run typecheck`, `npm test`.

Browser: `npm run build`, start the local server, run the disposable
Playwright suite, and save the machine-readable result under `reports/`.

Security: `gitleaks git --log-opts='--all' --redact --no-banner`, Semgrep when
available, `trivy fs --scanners vuln,secret .`, and `npm audit --omit=dev`.

ProjectForge: from the workspace root, run
`scripts/project_quality_gate.sh projects/Unbreak --stage portfolio`, then
`scripts/project_quality_gate.sh projects/Unbreak --stage publication` only
after every applicable milestone and release artifact is terminal.

## Evidence outputs

- `reports/evaluation.json` and `.md`: scenario definitions, sample sizes,
  baseline/protected metrics, assumptions, and failure cases.
- `reports/benchmark.json` and `.md`: measured p50/p95/p99 data with host,
  runtime, workload, and limitations.
- `reports/browser-evidence.json`: actual rendered workflow checks.
- `reports/independent-review.md`: review findings and remediation status.
- `reports/resume-evidence.md`: claims restricted to verified artifacts.
