# Offline forensic dashboard

Version 0.7.0-dev.1. The dashboard is an exported investigation snapshot, not an ingestion server or live agent controller.

## Usage

`afr dashboard <output.html> <trace.jsonl> [more traces...]`

`afr dashboard-regression <output.html> <baseline.jsonl> <candidate.jsonl> <policy.json>`

Run with `node bin/afr.js` from the source tree, or use the `afr` executable from a locally installed package. Output must not already exist. The CLI accepts explicit paths only, validates compact JSONL and both event protocols, and writes a private file using exclusive creation. It returns a JSON summary, not a regression exit code; use `afr regression` to gate CI.

## Investigation

- Catalog: choose any of up to 12 traces. Slot identity separates captures even when their mission UUIDs match.
- Timeline: search event type, sequence and allowed event metadata, filter errors, select an event and inspect its SHA-256 and explicit links. Lists paginate at 100 items.
- Findings: observed references, inferred hypotheses, alternatives and missing evidence. Click evidence numbers to inspect the matching event and return to the source.
- Links: explicit protocol relationships, not causal proof. Task view is available for protocol 2.
- Policy: an explicitly selected baseline, candidate and policy. Each rule has separate baseline and candidate event links, a verdict and a reason. A dashboard export succeeds even when a policy fails or is inconclusive; the policy itself is displayed faithfully.

## Security and limits

Each source is read through the existing strict regression trace loader. At most 12 traces, 20,000 total events and 32 MiB of generated HTML are allowed; per-trace limits also apply. No scanning of folders, automatic ingestion, commands, remote requests, server, local storage, live agent adapters, or direct bundle import. The generated snapshot includes authorized trace metadata and findings; it is not encrypted. Do not publish private captures. It deliberately displays `anchor: not_checked`; use the independent `verify`, `swarm-verify`, or `bundle-verify` commands with a trusted external reference when authenticity matters. The HTML is not signed and its displayed data is not reverified in the browser. Verify the source again if the file may have changed. Neither a hash chain nor a signature proves factual accuracy of producer claims.

Untrusted values are serialized with raw-text escaping and rendered through `textContent`, never `innerHTML`. A restrictive hash-based Content Security Policy allows only the included script and stylesheet, and blocks connections and external resources. These controls do not protect against an attacker who replaces the HTML and its CSP together.

## Tests

`npm test` includes dashboard model, source validation, trust-label, injection, CLI and no-overwrite tests. Optional browser test: `python3 test/dashboard-browser-check.py` requires Python Playwright and Chromium (set `CHROMIUM_BIN` if needed). No browser dependency is installed by AFR. The browser test uses `set_content` to load the HTML, checks navigation and responsive layout, and observes page errors, HTTP requests and CSP messages. Open the generated HTML locally to check your specific browser's file handling.
