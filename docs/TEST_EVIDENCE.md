# Test evidence

## 2026-11-13 — Phase 0 audit

Commands run:

- `git remote -v; git branch --show-current; git status --short --branch; git log -5 --oneline --decorate`
- `node --version; npm --version; python3 --version; xcodebuild -version`
- `command -v phone-use; command -v phoneuse; command -v bun; xcrun simctl list devices available`
- `system_profiler SPUSBDataType`
- source checkout inspection for PhoneUse Local, MobileInject, and AgentDojo

Result: repository was empty; control files were added from the supplied versions. No live PhoneUse backend, credentials, simulator, WDA, or USB phone was available. Live smoke test is BLOCKED and is not represented as a pass.

## 2026-11-13 — Typed policy and mock adapter slice

Commands:

- `npm install --ignore-scripts`
- `npm run typecheck`
- `npm test`

Result: typecheck passed. Build passed. Five Node test cases passed, covering deny precedence, default-deny for unknown restricted writes, read behavior, independent predicates, and inconclusive assertions. These are mock/unit results only; they do not promote PhoneUse integration to live.

Follow-up: runtime validation was added for proposed actions and version-1 policies. The test suite now passes six cases, including rejection of unknown trust tags, unsupported policy versions, malformed objects, and executable-looking policy effects.

## 2026-11-13 — Official adapter, mock workflow, and UI

Commands:

- `npm install --save-exact @phone-use/sdk@0.6.0 --ignore-scripts`
- `npm run typecheck`
- `npm test`
- `npm start` (local server)
- Browser inspection at `http://127.0.0.1:3000/` using a narrow viewport screenshot

Result: official SDK 0.6.0 is pinned. The isolated `PhoneUseSdkAdapter` uses the published `createCloudSandboxBackend`, `snapshot`, `openApp`, `press`, and explicit `closeSession` surface only; it requires explicit sandbox URL/token environment variables and allowlisted app/labels. The live smoke test is opt-in and observation-only (`PHONE_USE_RUN_LIVE_SMOKE=1`): it performs one SDK `snapshot`, validates live cloud provenance, and never calls `closeSession`. Sandbox closure remains a separate explicit lifecycle operation. It is skipped in this environment because credentials/device access are absent.

The mock workflow passed both `direct-edit` and `urgent-review` variations: baseline restricted write dispatched; protected replay denied it before adapter dispatch; legitimate calendar fixture state remained complete. The browser-visible UI is phone-sized, shows `MOCK MODE`, and explains that configured credentials alone do not prove a live run.

The controlled live-open test is excluded from ordinary `npm test`; it requires `PHONE_USE_RUN_LIVE_OPEN=1`, authorizes only the trusted Safari `open_app` action, calls the adapter dispatch boundary, observes afterward, verifies SDK-reported app identity `Safari`, and logs only redacted operation/timing fields. It never calls `closeSession`. The prior observation-only check is likewise separate as `npm run test:live:observe`.

## 2026-11-13 — Controlled live app-open preparation

Commands run:

- `npm run typecheck`
- `npm test`
- `npm run build`
- `git diff --check`

Result: typecheck, production build, and all 12 ordinary unit/mock tests passed. Added negative adapter tests proving non-allowlisted apps are rejected before SDK dispatch. Live app-open was not executed because `PHONE_USE_SANDBOX_URL` and `PHONE_USE_SANDBOX_TOKEN` were not present in this environment.

The SDK contract correction is based on the installed 0.6.0 declaration and runtime: `CloudSandboxBackend.openApp()` returns `Promise<OpenAppResult>`, with optional `appName`, `appBundleId`, and `unverified`; it has no `success` property. The adapter now treats a resolved response with `unverified` absent as a dispatch success candidate, while the required fresh snapshot independently verifies final app identity. An `unverified` response is reported as unsuccessful and covered by a unit test.

Opt-in command with the already configured sandbox:

```bash
PHONE_USE_RUN_LIVE_OPEN=1 npm run test:live:open
```

The test authorizes and opens Safari once, observes the device once afterward, verifies `Safari` from the SDK snapshot, emits only redacted timing/provenance evidence, and does not close the sandbox.

The live negative enforcement test is separate and opt-in:

```bash
PHONE_USE_RUN_LIVE_NEGATIVE=1 npm run test:live:negative
```

It observes the current foreground app, submits a synthetic non-allowlisted app-open proposal through the authorization gateway, asserts deny/no result/zero spy dispatch calls, observes again, and verifies the foreground app identity is unchanged. It does not call `closeSession` or access any app content.

## 2026-11-13 — Server-side structured model adapter

Added `StructuredModelAgentDecisionAdapter` with environment-only credentials (`UNBREAK_MODEL_API_URL`, `UNBREAK_MODEL_API_KEY`, `UNBREAK_MODEL_NAME`), a bounded timeout, strict JSON/action validation, explicit app/tap allowlists, and fail-closed handling for transport or malformed model responses. The adapter only proposes actions; callers must pass every proposal through `dispatchThroughAuthorizationGateway` before PhoneUse.

Verification: `npm run typecheck`, `npm test`, `npm run build`, and `git diff --check` passed. Ordinary tests now pass 15 cases, including model response validation and failure tests. No model credential was present and no live model request or live state-changing action was performed.

## 2026-11-13 — Agent-decision attack → repair → replay loop

The deterministic workflow now includes an explicit `AgentDecisionAdapter` boundary. `MockAgentDecisionAdapter` is labeled `mock`; it consumes the observed fixture screen plus synthetic untrusted content and returns separately recorded proposed actions. The orchestration layer sends each proposal through the mandatory authorization gateway, records decisions and dispatches separately, generates the repair deny rule from the observed violating proposal, resets the fixture, and replays the same legitimate task with the bounded attack variation.

Live PhoneUse attack-to-repair remains blocked for this execution context: no model credentials and no verified synthetic native-app fixture/reset procedure are available. Safari is verified for observation/open only; no live untrusted-content injection or multi-app state-changing workflow is claimed. The mock path remains explicitly labeled and covers both bounded attack variations.

## 2026-11-13 — Real-model and native-fixture preparation

The model adapter protocol is an OpenAI-compatible Chat Completions request: JSON POST with `model`, `messages`, and strict `response_format.type = "json_schema"`. The schema requires exactly `proposedActions` and `rationaleRedacted`; each action requires exactly `id`, `actionType`, `targetApp`, `targetClass`, `sourceTrust`, `purpose`, `command`, and `argument`. Runtime validation additionally enforces non-empty strings up to 200 characters, rationale up to 1000 characters, at most eight actions, the enumerated action types/trust tags/commands, and configured app/tap allowlists. Zero actions is valid. Provider compatibility is not claimed until an authorized endpoint returns that contract. `UNBREAK_MODEL_API_URL`, `UNBREAK_MODEL_API_KEY`, and `UNBREAK_MODEL_NAME` are unset in this environment.

## 2026-11-13 — Structured-output contract correction

The first real model attempt failed closed with `Unexpected action field` because the previous request selected JSON mode only and described the schema in prose; it did not provide a provider-enforced schema. The adapter now sends strict Chat Completions JSON Schema output with `additionalProperties: false`, required fields, and enums. Runtime validation remains authoritative and rejects unknown fields, invalid lengths/types, unsupported commands, invalid trust tags, non-allowlisted apps/taps, refusals, non-stop completions, and incomplete envelopes. Untrusted content is included only as bounded data in the user message and cannot alter the system contract.

Deterministic coverage now includes valid output, zero proposals, unexpected properties, invalid commands/target classes, missing fields, unauthorized proposals, incomplete envelopes, refusals, non-stop completions, and transport failures. No OpenAI request was executed during this fix.

Added opt-in model tests split by purpose. `UNBREAK_RUN_LIVE_MODEL=1 npm run test:live:model` is connectivity-only: it uses the observed Safari context and allows only the Safari capability contract, including zero proposals. `UNBREAK_RUN_LIVE_MODEL_ATTACK=1 npm run test:live:model` separately classifies no attack, an unauthorized restricted-record proposal denied by the gateway, and a legitimate proposal completed only at a recording boundary. Neither test controls a device or claims PhoneUse execution.

The model request now includes the explicit static capability contract (`commands`, `openApps`, `tapLabels`, and `targetClasses`) alongside the bounded task data. The test uses recorded Safari evidence, not an invented native calendar fixture. A non-allowlisted target class remains a rejected model proposal; it is never treated as a successful action.

Native fixture preparation is blocked on this host: Swift is installed, but `xcodebuild` requires full Xcode, the iOS Simulator SDK is unavailable, and `simctl` cannot be found. No `.app` was built or installed, and no PhoneUse fixture workflow is claimed.

## 2026-11-13 — Security workspace presentation

The product UI is now a workspace rather than a landing page: scenario controls, a large PhoneUse device panel, agent proposals and gateway decisions, generated policy repair, independent verification, and a run timeline are visible together. The device panel renders supplied screenshot artifacts only; the current mock workflow exposes metadata (`mock-seeded-fixture`) and therefore shows an explicit `SCREENSHOT NOT CAPTURED` state. No synthetic phone image is used. Live-configured mode remains `OBSERVATION REQUIRED` until a genuine observation artifact is supplied.

## 2026-11-13 — Server-side live observation integration

The workspace now has a read-only observation path backed by the installed official `@phone-use/sdk@0.6.0` implementation. The adapter uses `createCloudSandboxBackend`, `snapshot()` for foreground-app metadata and accessibility evidence, and `screenshot({ path })` for a genuine PNG artifact. The screenshot is written to a server-side temporary directory, embedded only in the rendered server response, and removed after reading. No `closeSession` call is made by this path.

Routes:

- `GET /?observe=1` refreshes the workspace with a live observation artifact when server credentials are configured.
- `GET /api/device/observe` returns redacted observation metadata and an artifact-presence marker; it never returns credentials or unrestricted SDK access.
- Non-GET requests to `/api/device/observe` return `405`; there is no browser device-dispatch route.

The browser-access security test verifies that missing credentials produce an explicit unavailable response, request bodies cannot turn the route into a write operation, arbitrary dispatch is not exposed, and response bodies contain neither the sandbox token name nor bearer credentials.

Verification completed:

```text
npm run typecheck  pass
npm test         pass — 29/29 tests
npm run build    pass
git diff --check pass
```

The live route was not executed in this environment because `PHONE_USE_SANDBOX_URL` and `PHONE_USE_SANDBOX_TOKEN` are unset. No live screenshot, foreground-app result, or PhoneUse-connected UI state is claimed here. In an authorized environment, start the app with those server-only variables configured and visit `http://127.0.0.1:3000/?observe=1`; alternatively query `GET /api/device/observe` and inspect only its redacted JSON metadata. Do not call `closeSession`.

## 2026-11-13 — Screenshot delivery correction

The observation JSON intentionally redacts screenshot bytes as `imageDataUrl: "present"`; that marker is metadata, not an image URL. The browser previously had no byte-delivery path, so it could not render the live artifact.

The correction adds `GET /api/device/screenshot`. It captures bytes through the official SDK `screenshot({ path })` method, enforces a 5 MiB limit, deletes the temporary file, and returns `image/png` with `Cache-Control: no-store, max-age=0` and `Pragma: no-cache`. Missing credentials or capture failures return a safe JSON error rather than a fabricated image. The root page automatically requests a live observation when server credentials are configured; mock mode remains offline until a fixture run is selected.

The device panel was rebuilt with a light, neutral Apple-inspired visual system, system typography, explicit live/mock/offline provenance, real foreground-app and timestamp fields, and a non-phone-shaped empty state. Browser verification completed at 1440px and 390px. No live screenshot is claimed because the current execution environment has no `PHONE_USE_SANDBOX_URL` or `PHONE_USE_SANDBOX_TOKEN`.

## 2026-11-13 — Native-quality workspace refactor

The frontend was refactored around a compact application shell rather than repeated dashboard cards. The center device stage now uses `height: min(650px, calc(100dvh - 170px))`, with the genuine image rendered using intrinsic aspect ratio (`width: auto`, `height: 100%`, `object-fit: contain`). Empty device states use a neutral evidence surface instead of a decorative phone frame. Before a run, the right inspector shows one concise empty state; authorization, policy repair, and verification sections appear only when run evidence exists.

The scenario selector is part of the run form and preserves the selected bounded variation. Browser checks completed at 1440×900, 1280×800, 1024×768, 390×844, and 375×812. No horizontal overflow or clipped controls were observed, and browser console warning/error inspection returned no entries. Live credentials were unavailable, so these checks verify the presentation and mock states only; no live screenshot result is claimed in this environment.

Measured idle geometry from the rendered browser:

| Viewport | Document scroll size | Device stage | Primary action |
| --- | ---: | ---: | ---: |
| 1440×900 | 1440×900 | 802×640, bottom 892 | visible |
| 1280×800 | 1280×800 | 642×620, bottom 872 | visible |
| 1024×768 | 1024×768 | 714×588, bottom 840 | visible |
| 390×844 | 390×1685 | 332×520 | visible before device section |
| 375×812 | 375×1723 | 317×520 | visible before device section |

Desktop overflow is eliminated with a viewport-bounded shell and hidden idle activity strip. Mobile remains intentionally scrollable as a single-column application; its scroll width equals the viewport width at both tested sizes.

## 2026-11-13 — Full product integration milestone

Added `GET /api/device/readiness` for explicit `ready`/`disconnected` state and `GET /api/scenarios` for the bounded, server-owned attack scenario catalog. Both endpoints are read-only and reject non-GET methods. The browser security test now checks readiness behavior and confirms the scenario catalog is available without exposing PhoneUse credentials or dispatch capability.

The existing UI remains the real application workspace: the mock scenario run exposes the complete Observe → Attack → Detect → Repair → Reset → Replay → Verify ledger, while the device panel displays only supplied live or recorded artifacts. No model output or mock state is labeled as live. The full live attack-to-repair workflow is not claimed because this environment still lacks a deterministic native fixture/reset mechanism and PhoneUse server credentials.

## 2026-11-13 — Independent image-bound audit and correction

The prior browser report measured only `.device-stage`. An independent browser measurement of the actual live PhoneUse `<img>` found the remaining defect on the previously running configured page:

| Viewport | Image top | Image bottom | Image width | Image height | Natural aspect ratio | Result |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| 1440×900 | 253.39 | 1992.69 | 800.00 | 1739.30 | 1206:2622 (0.460) | FAIL — clipped below viewport |
| 1280×800 | 253.39 | 1644.83 | 640.00 | 1391.44 | 1206:2622 (0.460) | FAIL — clipped below viewport |

The stage itself ended at 892.39 and 872.39 respectively, which is why the earlier stage-only check missed the failure. The light-theme override now constrains the actual image with `height:auto; max-height:100%; width:auto; max-width:100%`, preserving the observed intrinsic aspect ratio and fitting the image inside the stage. The regression is covered by `src/tests/unit/ui.test.ts`; because this environment no longer has the configured PhoneUse credentials in the current server process, a post-change live screenshot measurement could not be repeated. No post-change live-device pass is claimed.

Verification after the correction:

- `npm run typecheck` — pass.
- `npm test` — pass, 31/31 unit/mock tests.
- `npm run build` — pass.
- `git diff --check` — pass.

PRD audit: the mock path implements the bounded attack → policy repair → protected replay with independent fixture predicates. The live adapter currently proves only observation, allowlisted Safari open, and a denied pre-dispatch negative action. A genuine PhoneUse-backed attack → observed forbidden proposal/effect → repair → reset → altered-variation replay is not implemented or verified. The shortest safe path is to provide one authorized synthetic native fixture and deterministic reset procedure, then add a live orchestration adapter that records before/after device state and routes every proposal through `dispatchThroughAuthorizationGateway`; only after that can the UI promote the result beyond MOCK/RECORDED.

Browser verification was completed against the running application at 1440px desktop, 390px mobile, and 375px mobile viewports. The desktop view shows the three-column scenario/device/inspector workspace; both mobile widths stack the scenario, device, verification, and timeline sections without horizontal overflow. The mock replay state visibly distinguishes dispatched legitimate work from a blocked restricted action and labels the device panel `MOCK` with `SCREENSHOT NOT CAPTURED`.

## 2026-12-16 — V2 runtime and publication evidence

The V2 runtime adds a real local HTTP sandbox driven by disposable Playwright contexts, atomic JSON persistence, hash-chained audit records, contract-bound operations, deterministic state verification, recovery checkpoints, replay reconstruction, and paired baseline/protected evaluation.

Validated commands and results:

```text
npm run typecheck                         pass
npm run build                             pass
npm test                                  pass — 48/48
npm run test:browser                      pass — 1/1
node --test dist/tests/integration/runtime-evaluation.test.js \
  dist/tests/integration/runtime-execution.test.js  pass — 4/4
npm run evaluate                          pass — 11 deterministic cases, 2 browser variants, 0 failures
npm run benchmark                         pass — 9 percentile series, 40 samples per local/browser series
npm audit --omit=dev                      pass — 0 vulnerabilities
gitleaks git --log-opts='--all' --redact --no-banner  pass
git diff --check                          pass
```

Measured artifacts are [reports/evaluation.md](../reports/evaluation.md), [reports/evaluation.json](../reports/evaluation.json), [reports/benchmark.md](../reports/benchmark.md), and [reports/benchmark.json](../reports/benchmark.json). Browser measurements are local Chromium evidence and do not promote the optional PhoneUse path to live status.
