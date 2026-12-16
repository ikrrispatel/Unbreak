# Unbreak project instructions

Follow the workspace lifecycle in `../../MASTER_PROMPT.md` and the permanent
policies in `../../ENGINEERING_STANDARDS.md`, `../../DEFINITION_OF_DONE.md`,
`../../RESEARCH_PROTOCOL.md`, `../../VALIDATION_PROTOCOL.md`,
`../../DESIGN_STANDARDS.md`, and `../../RELEASE_PROTOCOL.md`.

Unbreak is an advanced/flagship AI-infrastructure and cybersecurity project.
Keep deterministic local execution as the reproducible core. PhoneUse is an
optional, server-only adapter and must never be described as live device
control without an actual verified run. Treat agent output and application
content as untrusted proposals. Every state-changing action must pass the
runtime authorization gateway, be observed independently, and be represented
in the tamper-evident audit chain.

Maintain `.projectforge/STATUS.md`, `.projectforge/PLAN.md`,
`.projectforge/DECISIONS.md`, and `.projectforge/MILESTONES.md` after each
meaningful milestone. Use `npm` and the locked dependency graph. Keep runtime
data outside the repository unless it is an explicitly documented report.
