# License and attribution review

Research date: 2026-12-16. No third-party source code is copied into Unbreak.
The implementation is original and uses package APIs under their published
licenses. This file records the permitted pattern-level use and the required
follow-up before any future source reuse.

| Source | Public license metadata | Decision |
|---|---|---|
| Microsoft Playwright | Apache-2.0 | Permitted as a dependency if pinned in the lockfile; preserve license/notice obligations. |
| browser-use | MIT | Pattern study only; no source copied. |
| OPA | Apache-2.0 | Pattern study only; no source copied. |
| Cedar | Apache-2.0 | Pattern study only; no source copied. |
| AgentShield | MIT | Pattern study only; no source copied. |
| Sentience Governor | Apache-2.0 | Pattern study only; no source copied. |
| Temporal | MIT | Pattern study only; no source copied. |
| Restate | GitHub API returned `NOASSERTION` at inspection time | No code reuse. Re-check upstream licensing before any future reuse. |
| Freefall | MIT | Reference-only per ProjectForge; no desktop automation activated or copied. |
| dev-browser | MIT | Reference-only pattern study; no source copied. |
| Existing PhoneUse SDK | Existing dependency in repository; verify vendor terms before any release claim. | Keep optional, server-only, and preserve its package boundary. |

The repository release must carry an explicit license before publication. The
existing upstream repository has no license metadata, so release preparation
must add a project license after confirming the user's intended ownership. No
third-party attribution is represented as project authorship.
