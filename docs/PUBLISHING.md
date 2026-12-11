# Publication checklist

Proposed repository: `EDER1002/agent-flight-recorder` (availability not yet confirmed). Display name: Agent Flight Recorder (AFR). Tagline: Evidence before conclusions.

Description: Evidence-first, offline agent mission forensics: trace, verify and investigate AI-agent failures with signed evidence, regression gates and interactive inspection.

Suggested topics: ai-agents, observability, digital-forensics, event-logging, multi-agent, ed25519, regression-testing, nodejs, terminal-ui, offline-first.

## Local gates

Verify the external ZIP SHA-256 and every entry in its internal SHA256SUMS; check all tests and package smoke; review the staged file list in a fresh Git checkout. Review licensing, name and limitations. Manually open the two synthetic HTML dashboards, exercise evidence navigation, and check the presentation. The `docs/brand/banner.png` image is sized 1280×640 for the repository social preview; `icon.png` is an optional project mark. Do not include private logs or local captures.

## Maintainer approval required

Check the intended GitHub account and repository name using `gh auth status` and `gh repo view EDER1002/agent-flight-recorder`. If a repo exists, stop and inspect rather than overwriting. An authentication or network failure is not proof of availability. No repo creation, push, tag, release, CI run or npm registry publication has been performed by this kit.

After explicit approval: create a fresh repository, commit only reviewed files, push, verify GitHub Actions, and create a prerelease tag `v1.0.0-rc.3` with the verified release assets and notes. Preserve the RC.2 files and do not publish any signing key or local evidence. Keep npm `private: true` until registry publishing is separately approved. No OpenCode integration is required.
