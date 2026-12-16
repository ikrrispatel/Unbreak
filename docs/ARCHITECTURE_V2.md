# Unbreak V2 architecture

Unbreak is a local execution-verification runtime. The critical path is
deterministic and offline; model adapters and PhoneUse are optional proposal or
observation boundaries.

```text
scenario + untrusted content
          |
          v
  structured action proposal
          |
          v
  operation contract + digest
          |
          v
  session-scoped policy gate ----> deny / ask / expiry / revocation
          |
          v
  pre-state snapshot ----> local Playwright browser context
          |                              |
          |                              v
          |                       stateful sandbox app
          |                              |
          v                              v
  durable checkpoint <---- post-state snapshot
          |
          v
  deterministic diff + postcondition verifier
          |
     success / divergence / abstain
          |
          v
  hash-chained audit -> export -> replay/evaluation UI
```

## Execution contract

An operation has a bounded action type/resource scope, precondition fingerprint,
expected transition, postcondition, deadline, idempotency key, and recovery
eligibility. The digest binds the approval to the exact operation. If the
operation or relevant state changes, a prior approval is stale.

The verifier compares normalized snapshots using stable IDs and semantic field
sets. It distinguishes expected changes from unexpected mutations, missing
effects, duplicate effects, stale reads, and partial execution. An LLM cannot
mark an operation successful.

## Storage and recovery

The local store uses atomic JSON checkpoints and append-only JSONL audit files
under `UNBREAK_DATA_DIR` (default: a temporary runtime directory). A session
checkpoint records the state machine phase, current operation, attempt count,
idempotency key, and last verified snapshot. Recovery re-observes first. It
marks an already-applied idempotent effect complete, retries only safe
operations within a deadline, and otherwise abstains with `manual_intervention`.

The store is single-host and file-backed. It does not claim multi-node
consensus, crash-proof storage, or protection against a host with write access.

## Browser isolation

Each session receives a distinct Playwright `BrowserContext` and sandbox
namespace. The server rejects a session token used against another namespace.
This is application-level isolation, not an OS sandbox. The optional PhoneUse
adapter remains server-only and retains its existing allowlists and dispatch
proof.

## Replay semantics

Recorded replay reconstructs facts without side effects. Controlled replay
resets the local sandbox and re-executes only operations marked safe for local
replay, rechecking current policy. It never blindly repeats destructive,
financial, or irreversible effects. Baseline and protected evaluations use
separate reset states and compare actual final snapshots.
