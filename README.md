<p align="center"><img src="docs/brand/banner.png" alt="Agent Flight Recorder — Evidence before conclusions" width="100%"></p>

# Agent Flight Recorder (AFR)

**Evidence before conclusions.** A local-first forensic workspace for explicitly instrumented AI-agent missions. Record bounded metadata, inspect failure lineage, verify evidence integrity and evaluate regression policies — without replaying real tool actions.

**1.0.0-rc.3 · Node.js 22+ · MIT · Zero runtime dependencies**

[![Version](https://img.shields.io/badge/version-1.0.0--rc.3-blue)](https://github.com/EDER1002/agent-flight-recorder/releases/tag/v1.0.0-rc.3)
[![License](https://img.shields.io/badge/license-MIT-brightgreen)](LICENSE)
[![Tests](https://img.shields.io/badge/tests-124%20passed-brightgreen)](docs/TEST_RESULTS.md)
[![CI](https://github.com/EDER1002/agent-flight-recorder/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/EDER1002/agent-flight-recorder/actions)
[![Node.js](https://img.shields.io/badge/Node.js-22%2B-43853D)](https://nodejs.org/)
![Dependencies](https://img.shields.io/badge/dependencies-0-blue)
![Status](https://img.shields.io/badge/status-prerelease-orange)
![Privacy](https://img.shields.io/badge/privacy-offline--first-blueviolet)


> **Prerelease.** No automatic monitoring, no live agent adapter, no cloud service, and no security certification. AFR supports explicit instrumentation and bundled synthetic scenarios. This is not an agent, memory system or replacement for a certified forensic process.

[Quick start](#quick-start) · [Features](#what-afr-does) · [Architecture](docs/ARCHITECTURE.md) · [Security](SECURITY.md) · [Validation](docs/TEST_RESULTS.md) · [Roadmap](docs/ROADMAP.md) · [Changelog](CHANGELOG.md) · [Releases](https://github.com/EDER1002/agent-flight-recorder/releases)

## Inspect the evidence, not just the logs

![Actual offline forensic dashboard](docs/dashboard-preview.png)

*Actual dashboard capture from the bundled synthetic example. A failed mission is intentional; it does not mean AFR failed.*

AFR connects each rule result to event sequence numbers, distinguishes recorded references from hypotheses, and reports what cannot be concluded. A successful retry is not proof of mission success; a valid signature is not proof that a producer told the truth.

## What AFR does

| Module | Capability |
| --- | --- |
| Flight Recorder | Opt-in, schema-bound events; SHA-256 chain; v1 incremental journal or snapshot |
| Mission Autopsy | Evidence-linked retry findings, possible stalls and explicit uncertainty |
| Causal Intelligence | Protocol-linked event graph, branching retries, competing hypotheses and gaps |
| Multi-Agent Intelligence | Explicit delegation, tasks, dependencies, scoped tools and declared blockers |
| Evidence Bundles | Ed25519 envelopes, separate signer pin and byte-exact trace extraction |
| Regression Lab | Deterministic acceptance policies with pass/fail/inconclusive verdicts and evidence |
| TUI and Dashboard | Read-only terminal explorer and standalone searchable HTML workspace |

## Quick start

Requirements: Linux and Node.js 22+. Python 3 is needed only for the PTY test scripts. No API keys, model, framework, server or global installation required. From an extracted source release or repository checkout:

```sh
npm ci --offline --ignore-scripts
node bin/afr.js --version
node bin/afr.js autopsy examples/demo/incident.jsonl
node bin/afr.js tui examples/swarm/incident.jsonl
```

Press `q` to exit the TUI. Or open `examples/dashboard/catalog.html` manually in your browser. All demonstrations use synthetic data unless specifically labeled as the real local computation example.

### Record a real local operation

```sh
mkdir -m 700 local-demo
node examples/instrumented.js local-demo/calculation.jsonl
node bin/afr.js verify local-demo/calculation.jsonl
node bin/afr.js dashboard local-demo/dashboard.html local-demo/calculation.jsonl examples/swarm/incident.jsonl
```

Open `local-demo/dashboard.html` manually. The instrumented local calculation deliberately exercises an invalid input and a verified recovery. It is not a live LLM-agent run. Output files must not already exist; use a fresh directory for repeated runs.

### SDK integration

```js
import { Recorder, newId, autopsy } from './src/index.js';
const r = new Recorder({ enabled: true });
const call = newId(), group = newId();
r.record('tool.start', { call, group, operation: 'test', retryOf: null });
r.record('tool.end', { call, outcome: 'ok', error: 'none' });
r.record('checkpoint', { state: 'advanced', verification: 'observed' });
r.record('mission.end', { outcome: 'completed' });
console.log(autopsy(r.events()));
r.save('mission.jsonl'); // exclusive creation
```

Only instrument activity you are authorized to record. Use random opaque IDs, not encoded secrets. For v1 incremental journaling, provide `path` and call `close()` in a `finally` block. The caller must handle recorder errors. See [event format](docs/FORMAT.md) and [multi-agent SDK](docs/SWARM.md).

## Investigation workflow

```mermaid
flowchart LR
    A[Explicit instrumentation] --> B[Metadata allowlist]
    B --> C[Hash-chained capture]
    C --> D[Validate protocol and integrity]
    D --> E[Autopsy and evidence graph]
    D --> F[Signed evidence bundle]
    E --> G[CLI / TUI / HTML]
    D --> H[Regression policy]
    H --> G
```

Example: the multi-agent incident fixture contains four agents, three tasks, a tool error and two declared downstream blockages. AFR links those blockages to the recorded dependencies; it does not assign blame or independently establish root cause.

```sh
node bin/afr.js swarm-graph examples/swarm/incident.jsonl
node bin/afr.js regression examples/swarm/incident.jsonl examples/swarm/recovery.jsonl examples/regression/swarm-policy.json
```

The regression policy evaluates explicit requirements, not semantic task equivalence. Efficiency comparisons require both missions to report completion and the operator to establish comparable conditions.

## Signed evidence

Generate a local Ed25519 key, create a bundle and verify its signer against a separately trusted fingerprint. The full workflow is in [BUNDLES.md](docs/BUNDLES.md). The bundled key alone is never treated as trusted. Do not publish keys, captured private events or generated reports. No keys are shipped.

## CLI reference

| Commands | Purpose |
| --- | --- |
| `demo`, `swarm-demo` | Generate synthetic incident/recovery/incomplete captures |
| `verify`, `swarm-verify` | Validate protocol and chain; optional trusted head |
| `inspect`, `replay`, `autopsy`, `graph`, `compare` | Explore v1 metadata without executing tools |
| `swarm-graph`, `swarm-report`, `report` | Multi-agent analysis and standalone reports |
| `bundle-keygen`, `bundle-key-id`, `bundle-create`, `bundle-inspect`, `bundle-verify`, `bundle-extract` | Signed evidence lifecycle |
| `regression` | Deterministic acceptance gate; exit 0/3/4 for pass/fail/inconclusive |
| `tui`, `tui-preview`, `tui-regression`, `tui-regression-preview` | Terminal investigation |
| `dashboard`, `dashboard-regression` | Standalone HTML workspaces |

Run `node bin/afr.js --help` for exact syntax. Invalid input or I/O returns 1, usage errors return 2. A valid incomplete trace is not a verification failure.

## Validation and release status

The preceding RC.2 passed **124/124 Node tests**, two real Linux PTY scenarios and the unpacked package smoke on Arch Linux (Node 26.13.1, npm 12.2.2). Synthetic memory stress tests processed 10,000 v1 events and 9,999 v2 events. These are bounded laboratory results, not production performance or independent certification. RC.3 is a publication-preparation revision with unchanged engine files. See [validation evidence](docs/TEST_RESULTS.md) and [Arch validation](docs/VALIDATION-ARCH.md).

```sh
npm run check
npm test
python3 test/tui-pty.py
npm run benchmark
bash test/package-smoke.sh
```

The npm registry is not published; `private: true` intentionally prevents accidental publication. A local tarball is supported. See [release gates](docs/RELEASE.md).

## Security boundaries

- Capture is off by default. Free text, raw prompts, hidden reasoning, credentials, command strings and tool payloads are not intentionally collected.
- A valid hash chain alone cannot prevent complete trace rewriting; a trusted head or independently pinned signer is required for external verification.
- Producer-reported outcomes, identities and dependencies may be incomplete or inaccurate. No causal proof, semantic equivalence or independent factual validation is claimed.
- Use trusted owner-controlled directories. HTML reports contain captured metadata and are unsigned; key files are unencrypted. No revocation or trusted timestamps are implemented.
- The v2 recorder is snapshot-only; no distributed clock model or automatic framework capture. Linux is the tested target.

Read the full [threat model](SECURITY.md) and [prior art](docs/PRIOR_ART.md). The project name is descriptive; no exclusivity or trademark claim is made.

## Documentation

[Architecture](docs/ARCHITECTURE.md) · [Format](docs/FORMAT.md) · [Causal evidence](docs/CAUSAL.md) · [Multi-agent](docs/SWARM.md) · [Signed bundles](docs/BUNDLES.md) · [Regression](docs/REGRESSION.md) · [TUI](docs/TUI.md) · [Dashboard](docs/DASHBOARD.md) · [Release notes](docs/RELEASE_NOTES.md) · [Contributing](CONTRIBUTING.md)

## License

[MIT](LICENSE) · EDER1002. Contributions are welcome; never submit real private traces or signing material.
