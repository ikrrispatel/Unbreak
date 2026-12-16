# Reference analysis and improvement matrix

Research date: 2026-12-16. The repositories below were inspected through
their public GitHub metadata/README surfaces and latest default-branch commit
identifiers. No source was copied. Exact current versions can move; this file
records the inspected commit and the intended architectural influence.

| Reference | Availability / license / inspected commit | Relevant pattern | Limitation or mismatch | Unbreak improvement and evidence |
|---|---|---|---|---|
| [Playwright](https://github.com/microsoft/playwright) | Public, Apache-2.0, TypeScript, `bc164873ac80976fdef1f27fa9ca05a376ab712b` | Isolated browser contexts, locators, deterministic browser automation, multi-browser test model. | Test/automation framework, not a durable execution verifier or policy engine. | Use per-session contexts and browser evidence; add contract-bound state comparison, checkpointing, and recovery. |
| [browser-use](https://github.com/browser-use/browser-use) | Public, MIT, Python, `b9e14693e63f32154d30ba1959d7f83ac35800ab` | Browser-agent abstraction and observation/action loop. | Model-centric agent runtime; claims and browser actions do not independently prove state transitions. | Keep agent proposals untrusted; require deterministic action contracts and postconditions before success. |
| [OPA](https://github.com/open-policy-agent/opa) | Public, Apache-2.0, Go, `f851078a68a67d4336a87f3c35b6c9b8500e79bc` | Declarative policy evaluation, deny/allow semantics, explainable decisions. | General policy engine; no browser state, operation idempotency, or recovery semantics. | Implement a narrow typed runtime policy with specificity, expiry, revocation, approval digest binding, and audit evidence. |
| [Cedar](https://github.com/cedar-policy/cedar) | Public, Apache-2.0, Rust, `47d2da18083101a38c445b08a02f8fc93318c8da` | Typed authorization language and explicit entity/resource relationships. | Larger language/runtime than this local project needs; not an execution/replay platform. | Use typed resource/action scope and deterministic rule precedence without importing a policy DSL. |
| [AgentShield](https://github.com/affaan-m/agentshield) | Public, MIT, TypeScript, release `v1.6.0`, `b0891303bdcd6037376a94263d45cfd2ff3dfb98` | Static security scanning for agent configurations, MCP servers, and tool permissions. | Primarily pre-execution/configuration analysis; does not prove actual application effects. | Treat it as complementary to Agent Security Control Plane; focus Unbreak on runtime behavior, divergence, and recovery. |
| [Sentience Governor](https://github.com/crescerelabs/sentience-governor) | Public, Apache-2.0, Python, `d9f7a9f7ca64dfc65458bf3ed428000e7e61276c` | Local-first intent declaration and governance/audit framing. | Its documented semantics are governance/reporting rather than a browser state verifier. | Record intent, approval provenance, and actual effect separately; fail closed for protected writes. |
| [Temporal](https://github.com/temporalio/temporal) | Public, MIT, Go, `6ceffa187201bf8deb31bd19c4d3ab9ac6b40425` | Durable workflow history, retries, replay, workflow state, and failure recovery. | Distributed service with operational complexity beyond local Unbreak scope. | Apply the durable-history/checkpoint ideas in a single-host filesystem runtime and document the boundary. |
| [Restate](https://github.com/restatedev/restate) | Public, license API reports `NOASSERTION`, Rust, `7c082c2c10714889a93f3e4afc1d28e77e973c91` | Durable virtual objects, idempotent handlers, retries, and event-driven execution. | License requires source review before reuse; distributed runtime is not needed here. | Independently implement small idempotency/checkpoint primitives; no source reuse. |
| [Freefall](https://github.com/walidboulanouar/freefall) | Public, MIT, Python, `2c67a77efcbe2b9241bc88e3819b78595f016530` | Computer-use safety gates, password redaction, bounded actions, interruption handling. | Desktop computer-use agent; ProjectForge explicitly keeps it reference-only. | Adopt only bounded-action and redaction lessons; use Playwright local browser and do not activate desktop automation. |
| [dev-browser](https://github.com/SawyerHood/dev-browser) | Public, MIT, TypeScript, `520ba5cb4fa2856a501376cd8a62fe54a6576549` | Agent-facing browser skill and persistent browser interaction surface. | Convenience/agent integration, not a security boundary or evidence store. | Use project-native Playwright with disposable contexts and explicit evidence IDs. |

## Compatibility and differentiation decisions

- TypeScript/Node is compatible with the existing repository and CI; no
  policy or workflow source is vendored.
- Playwright is the only required new runtime integration. It is used against
  a local test application, never a personal browser profile or external site.
- OPA/Cedar/Temporal/Restate remain conceptual references. Their semantics are
  reduced to explicit, testable local invariants rather than hidden behind a
  generic wrapper.
- Freefall and dev-browser are not activated. The browser evidence path is
  disposable and project-scoped.
