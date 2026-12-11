# Security policy and threat model

This is a release candidate; do not use as the sole audit, compliance, or incident evidence source.

Recording defaults off. Only explicit instrumentation is supported. The allowlist rejects free text, extra fields and invalid identifiers. No raw model prompts, hidden reasoning, tool arguments/results, command output, screenshots or credentials are intentionally collected. UUID-shaped values can still encode information; use generated random identifiers, never derived secrets. The producer can mislabel events or omit events. Do not treat producer-supplied `observed` labels as independent proof.

On Linux the recorder creates new files with 0600 permissions (subject to umask), refuses existing final paths and final-component symlinks, and bounds input/output. Parent directories must be trusted; ancestor symlinks, hostile filesystem races, privileged tampering, local process compromise and resource exhaustion beyond these limits are out of scope. Existing input file permissions are not changed. Reports may be edited after export; they are not signed. Review files before sharing.

The chain detects accidental or partial tampering, not an attacker who rewrites and rehashes the complete trace. Preserve the head in a separately trusted system for stronger verification. A trusted head verifies a specific recorded prefix, not completeness or factual truth. No external telemetry, external network client or command execution exists in the core; replay only prints data.

Journal exceptions are surfaced to the SDK caller. The caller must isolate errors from its agent. Synchronous durability has latency costs; no production performance claims are made.

Report security issues privately to the repository maintainer once the repository is published. Do not post sensitive traces or secrets in public issues.

## Multi-agent v2 preview

The same local trust model applies. Agent identifiers and declared dependency links are not authenticated. The v2 recorder is snapshot-only and rejects unknown fields; it does not collect prompts, commands, or raw outputs. Use an owner-controlled directory and preserve trusted heads separately. See `docs/SWARM.md`.

## Signed bundles v0.4 preview

`bundle-inspect` reports an untrusted embedded key even when its signature is valid. `bundle-verify` and `bundle-extract` require a separate signer fingerprint. Never accept a pin from the same untrusted envelope as independent evidence. Ed25519 does not authenticate agents or establish factual truth or completeness. Private keys are unencrypted owner-only files; never commit or transfer them with evidence. No revocation, trusted timestamp, encrypted key store or hardware-backed signing. Use trusted parent directories; writes are exclusive but interruption can leave invalid partial files. Bundles contain the original trace, not arbitrary attachments or signed HTML. See `docs/BUNDLES.md`.

## Terminal explorer

The TUI validates traces before opening the alternate screen. It renders printable ASCII only from trace-derived fields, uses fixed ANSI sequences for terminal control, and never passes input to a shell or writes traces. Its policy view uses the existing deterministic regression engine. It is not a sandbox or protection against a compromised process/terminal. SIGKILL and terminal loss can bypass cleanup.

### Offline dashboard exports

Dashboard HTML contains the selected traces' permitted event metadata and derived analysis. Treat it as sensitive as the source traces. It is an unsigned snapshot, not an authenticity certificate; the browser does not verify the original hash chain. Export validates source chains internally, uses bounded explicit inputs and exclusive private output, escapes embedded data, renders values as text, and uses hash-based CSP with network connections disabled. A malicious replacement of the full HTML is outside this protection. Use independently pinned evidence verification when sharing trust-sensitive material.

## Release candidate input consistency

Both legacy and multi-agent JSONL file loaders now reject noncompact or ambiguous encodings, including duplicate keys and BOM. Use the original AFR-emitted file; do not pretty-print JSONL. This is a strict compatibility change for manually reformatted files, not a change to either event protocol.
