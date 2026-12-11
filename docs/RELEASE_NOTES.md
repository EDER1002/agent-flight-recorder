# Agent Flight Recorder — v1.0.0-rc.3

**Evidence before conclusions.** First proposed public prerelease.

AFR provides metadata-only recording, read-only replay, evidence-linked autopsies, explicit protocol graphs, multi-agent task dependencies, Ed25519-signed evidence bundles, deterministic regression gates and offline TUI/HTML inspection. No runtime dependencies, API keys or agent framework required.

This revision prepares the public repository, adds original visual assets and summarizes the successful Arch RC.2 validation. The eight engine modules are unchanged. Package/CLI version metadata is updated; the release remains a candidate, not a production certification.

## Distribution

- Source ZIP: extract, verify the included SHA256SUMS, run the release gates.
- npm TGZ: local distribution; registry publishing remains disabled.
- SHA256SUMS: external artifact digests. Obtain the expected digest via a trusted channel.
- Demonstration HTML: synthetic data only. Open locally.

## Known limits

No live framework adapters, distributed clocks, v2 incremental journal, independent causal proof or signer identity certification. HTML is unsigned. See SECURITY.md for the complete threat model. GitHub CI and external review remain pending until publication.
