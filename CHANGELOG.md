# Changelog

## 1.0.0-rc.3

- Prepare public prerelease presentation: original visual assets, revised README, release notes, contribution templates and maintainer validation evidence.
- Harden Git ignore rules for generated reports, traces and common signing material.
- Version metadata only; no recorder, analysis, signing, TUI or dashboard engine changes.

## 1.0.0-rc.2

- Fix package smoke test compatibility: discover the sole generated tarball rather than parsing npm output.
- Validate packaged name/version against the source, reject absent or multiple tarballs, and test altered npm output.
- No recorder engine or event protocol changes.

## 1.0.0-rc.1

- Unify strict compact JSONL decoding across protocol v1 and v2 file readers; reject duplicate keys, BOM, and ambiguous whitespace.
- Add version command, real instrumented local calculation example, and synthetic boundary benchmark.
- Include runnable demo fixtures in the npm tarball; retain private registry flag until explicit publication approval.
- Eight additional regression tests, documentation and release verification. No framework adapters installed.

# 0.2.0-dev.1

- Add protocol-linked event graph, branching retry families, evidence gaps and alternative hypotheses.
- Add read-only `graph` CLI and causal evidence inspector in HTML.
- Preserve event schema v1 and prior capture compatibility.



## 0.3.0-dev.1

- Separate v2 opt-in multi-agent recording protocol, scoped tool calls and explicit task dependencies.
- Graph of delegation, prerequisite completion and declared blockage with evidence gaps.
- Standalone swarm CLI and offline HTML report; bundled incident, success and incomplete fixtures.
- 16 new automated tests; legacy v1 protocol unchanged.
- Limitations: snapshot only, single-process collection, no real-agent integration or signatures.

## 0.1.0-dev.1

Initial isolated development preview: event schema, opt-in recorder, snapshot and journal, verification and trusted head check, retry-lineage autopsy, progress evidence gaps, read-only replay, structural comparison, offline report and synthetic demonstrations.

## 0.4.0-dev.1

- Portable signed evidence envelopes for both AFR event protocols, with Ed25519 and SHA-256 key fingerprints.
- Separate untrusted inspection from independently pinned verification; exact-byte extraction only after verification.
- Strict compact JSONL and canonical envelope validation, bounded I/O and owner-only signing keys.
- Adversarial tests for key replacement, signature/trace tampering, false signed metadata and unsafe paths.

## 0.5.0-dev.1

- Deterministic regression gates for both trace protocols with evidence per rule and policy digest.
- Distinct pass, fail, inconclusive and invalid-input exit codes for CI.
- Candidate outcome and absolute error/blocked/failed/cancelled task caps; relative efficiency requires two reported completed runs.
- Optional independent trace-head pins, strict policy parsing, no trace mutation; 18 additional automated tests.

## 0.6.0-dev.1

- Add offline ANSI TUI for both trace protocols, evidence navigation, error filter, links, tasks and candidate acceptance policy views.
- Add plain-text preview commands and terminal-safe output; restore raw mode and alternate screen on ordinary quit and handled signals.
- Add 12 Node tests and two Linux PTY integration scenarios. Existing recording and analysis engines unchanged.

## 0.7.0-dev.1

- Added bounded, explicit multi-trace offline dashboard and regression dashboard export.
- Added searchable, paginated event timeline, findings, linked evidence, task and policy views.
- Added separate baseline/candidate evidence navigation and conservative integrity/trust labels.
- Added restrictive hash-based CSP, escaped embedded data, exclusive output, 12 automated tests and optional Chromium navigation test.
