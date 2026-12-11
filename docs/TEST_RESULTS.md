# Validation — 0.2.0-dev.1

- Container: Linux, Node v22.16.0, npm 10.9.2.
- Previous 0.1.0-dev.1: user-reported Arch Linux, Node v26.13.1, npm 12.2.2, 27/27 passing; not a direct test of this release.
- Offline npm ci, syntax checks: PASS.
- Node test suite: 36/36 passing (27 retained and 9 new).
- CLI graph, incident fixture, unanchored and matching trusted head: PASS.
- Browser smoke check (Chromium via Playwright): PASS: 18 events, 4 filtered errors, evidence jump, 7 causal links, causal jump, 2 alternative hypotheses, no page errors, no HTTP requests
- Synthetic single-chain stress case (in-memory, not journal throughput):

```json
{
  "events": 10000,
  "edges": 9997,
  "attempts": 4999,
  "hypotheses": 1,
  "analysisMs": 239,
  "node": "v22.16.0"
}
```

See test-output.txt for actual test runner output. Browser test uses set_content rather than file navigation. One stress timing is not a benchmark. The new release has not yet been validated on the maintainer's Arch Linux. No actual agent integration or multi-agent capture was tested.

## 0.3.0-dev.1

Linux, Node.js v22.16.0: `npm run check` passed; `npm test` passed 52/52 (36 legacy + 16 swarm tests). `swarm-demo` fixtures explicitly generated for incident (15 events), successful execution (17 events), and incomplete (10 events). `swarm-verify` matched the bundled incident head; graph and report generation passed. Browser test `python test/swarm-browser-check.py` passed in Chromium using `set_content` because this sandbox blocked direct file:// navigation. Verified 15 timeline rows, 3 task cards, 2 blockage cards, anchor navigation, expandable relationships, no page errors or HTTP requests. Arch Linux validation pending. The prior v0.2 user log showed 36/36 on Node 26.13.1, npm 12.2.2.

## v0.4.0-dev.1 (container validation)

Node.js 22.16.0, npm 10.9.2, Linux. `npm ci --offline --ignore-scripts` (0 runtime dependencies), `npm run check`, `npm test`: 71 passed, 0 failed, 0 skipped (52 previous + 19 new); see `test-output-v04.txt`. Actual CLI key generation, bundle creation, untrusted inspection, pinned verification, extraction, `cmp` byte-for-byte, and v2 verification succeeded. Wrong fingerprint rejected with exit 1. `npm pack --dry-run` succeeded. Signing test keys were ephemeral and are not shipped. No UI changes in this version. Arch validation pending; no claims of production cryptographic audit.

## v0.5.0-dev.1

Container: Linux, Node.js 22.16.0, npm 10.9.2. 89/89 automated tests (71 previous, 18 regression tests); zero failures, skips or cancellations. Syntax checks passed. Actual CLI pass, fail, inconclusive, invalid-input and usage exits tested; regression inputs unchanged. Prior v0.4 maintainer log reports 71/71 tests and Ed25519 CLI roundtrip on Arch Linux; v0.5 Arch validation pending. No production agent, network, or browser changes tested. See `test-output-v05.txt`.

## v0.6.0-dev.1

Linux container, Node.js 22.16.0, npm 10.9.2: prior v0.5 source manifest checked before development; `npm ci --offline --ignore-scripts`, `npm run check`, `npm test` passed. 101/101 Node tests (89 retained and 12 new), no failures, skips or cancellations. `python3 test/tui-pty.py` passed two genuine Linux pseudoterminal scenarios: finding navigation, evidence cycling, error filter, ordinary quit and termios restoration; candidate policy navigation, Ctrl-C and termios restoration. Fake stream tests additionally exercise resize and SIGTERM cleanup. See actual logs `test-output-v06.txt` and `tui-pty-output.txt`. The user's supplied Arch log reports 89/89 for v0.5; v0.6 has not yet been run on their system. No real agent, live capture or GUI integration was tested.

## 0.7.0-dev.1 (Linux container, Node 22.16.0)

- `npm ci --offline --ignore-scripts` and `npm run check`: exit 0.
- `npm test`: 113 passing, 0 failures; 12 dashboard tests added. See `test-output-v07.txt`.
- `python3 test/tui-pty.py`: two passing Linux PTY checks; see `tui-pty-output-v07.txt`.
- `python3 test/dashboard-browser-check.py`: Chromium with loaded HTML, catalog switching, filter/search, finding links/back, unknown outcome, both policy evidence namespaces and mobile width check passed; zero observed HTTP requests, page errors or CSP violations. See `dashboard-browser-output.txt`.
- During UI test development, an assertion expected lowercase visible text while CSS renders uppercase statuses. The assertion was corrected to normalize case; rerun passed.
- Native `file://` behavior and Arch Linux validation remain separate checks. No production agent integration was exercised.

## 1.0.0-rc.1 — release-candidate validation

- Verified the complete v0.7 source manifest before copying into a fresh lab. Maintainer's supplied v0.7 Arch log reports 113/113 Node tests, 2/2 PTY checks, four-mission dashboard and two-mission regression export; both supplied HTML exports matched the bundled fixtures byte-for-byte. This is not evidence of RC validation on Arch.
- Linux container, Node 22.16.0, npm 10.9.2: offline dependency setup and syntax checks passed; 121/121 Node tests passed (113 existing plus eight new), two PTY checks passed, three Chromium smoke scripts passed using `set_content`. See `test-output-rc1.txt`, `tui-pty-output-rc1.txt`, `browser-output-rc1.txt`.
- The new malformed-input tests enforce duplicate-key, BOM and noncompact whitespace rejection across both legacy and regression loaders. Existing compact fixtures pass unchanged.
- The real local calculation example records an intentionally invalid divisor, successful retry and observed result. It is not a real LLM-agent integration.
- The unpacked npm package independently passed CLI version, demo validation, real computation, regression, dashboard, signing, verification and byte-identical extraction checks. No private signing material or local evidence shipped. See `package-smoke-rc1.txt`.
- Single synthetic in-memory run: 10,000 v1 events and 9,999 v2 events; see `benchmark-rc1.txt` for measured results. Not a disk durability, throughput distribution or production benchmark.
- Remaining gates: maintainer's exact RC run, native browser opening, visual review, external review, GitHub CI, and explicit publication authorization. No independent security certification is claimed.

- Native file URL attempt in the container returned `net::ERR_BLOCKED_BY_ADMINISTRATOR`; direct file navigation remains unverified.

## 1.0.0-rc.2 — npm packaging compatibility

- RC.1 Arch Linux validation (Node 26.13.1, npm 12.2.2): 121 tests, two PTY checks and synthetic stress tests passed; package smoke stopped at a JSON array assumption. Exact npm output was not retained.
- RC.2 Linux container (Node 22.16.0, npm 10.9.2): 124/124 tests passed, including three new package discovery regressions; real unpacked package smoke and both PTY checks passed. Synthetic benchmark completed for 10,000 v1 and 9,999 v2 events. No recorder engines or browser code changed. See test-output-rc2.txt and package-smoke-rc2.txt.
- RC.2 on npm 12.2.2 remains to be verified; changed stdout simulation is not a substitute for the actual version. No publication or framework installation performed.

## RC.2 — maintainer Arch validation completed

The maintainer supplied a completed terminal transcript on 2026-12-11: SHA-256 of the original ZIP and all 87 manifest entries matched; Node 26.13.1, npm 12.2.2, Python 3.14.10. 124/124 Node tests, 2/2 PTY scenarios, unpacked npm smoke, 10,000/9,999-event synthetic stress runs, real local computation (8 events, a linked recovered error) and a 4-mission/50-event dashboard all passed. No GitHub operations or global installation were reported. The report is a maintainer-supplied log, not an independent security certification. Native browser file opening was not established by this transcript. See [VALIDATION-ARCH.md](VALIDATION-ARCH.md).

## RC.3 — publication preparation

Linux container, Node 22.16.0 and npm 10.9.2: all eight engine files and six bundled JSONL fixtures compared byte-for-byte against RC.2, unchanged. Offline setup and syntax checks passed; 124/124 automated tests passed, no failures, skips or cancellations; two PTY scenarios and unpacked distribution smoke passed. The synthetic stress run completed (10,000 v1 and 9,999 v2 events). See `test-output-rc3.txt`, `tui-pty-output-rc3.txt`, `benchmark-rc3.txt` and `package-smoke-rc3.txt`. RC.3 changes are presentation assets, documentation, Git hygiene and version/package metadata. No new browser behavior was added or revalidated in this revision. Exact RC.3 Arch verification, manual native browser opening, name availability and GitHub CI are pending. No repository or registry publication performed.
