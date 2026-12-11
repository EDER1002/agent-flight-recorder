# Architecture

Instrumented producer → strict event allowlist → lifecycle validator → SHA-256 chain → local snapshot or fsynced journal → verifier → autopsy / comparison → CLI / static HTML.

The core owns ordered sequence numbers, mission UUID, monotonic elapsed milliseconds and hash chain. A tool call has its own UUID and an opaque group UUID. Retry edges must point to an earlier closed failed call in the same group and operation. Interleaved calls are supported within one process. A mission terminal event is rejected while any call remains open.

## Rules (v1)

- `retry_chain`: longest explicitly linked chain of at least three failed attempts in a group. Branching siblings do not count as a linear chain.
- `possible_stall`: chain of matching error classes, no advancement checkpoint in its interval. This is an inference, even if an unchanged checkpoint is present. Unrelated progress may suppress the rule; future scoped checkpoints will address this.
- `retry_recovered`: a linked retry returned success; not necessarily mission success.
- `incomplete_capture`: no terminal mission event; outcome unknown.
- `progress_evidence_gap`: missing, declared or stale last checkpoint (before last completed tool).

The analysis uses only accepted metadata. Rule outputs include evidence sequence IDs, epistemic category, limitations and suggested verification. No claim that these heuristics are unique or exhaustive. Thresholds are fixed in this preview. Structural diff normalizes call/group IDs, compares ordered event types and data, ignores time for divergence, and separately reports elapsed differences.

## Storage

Snapshots use exclusive file creation. Journals append with synchronous fsync per event and keep an in-memory copy. They do not authenticate sources, provide cross-process locking, fsync directory entries or guarantee recovery from power failure. Invalid trailing bytes fail verification rather than silently truncating. Bounded reads allow up to 8 MiB, 10,000 events and 4 KiB per line. Outputs are also bounded at 8 MiB. In-memory recordings may exceed the serialized size limit and then fail export.

## Causal evidence extension (0.2 development preview)

The analysis-only `src/causal.js` module consumes verified v1 captures and emits protocol links, retry families, versioned hypotheses and explicit gaps. No temporal adjacency implies causation. The CLI and offline HTML consume the graph; core recording semantics are unchanged. See CAUSAL.md.

## Terminal explorer (0.6)

`src/tui.js` builds view models from the verified trace, causal/swarm graph, autopsy and optional regression result. A pure navigation reducer and bounded renderer are separated from terminal input/output. Evidence jumps use original sequence numbers; the candidate policy view does not resolve baseline events in the candidate timeline. No recorder mutation or command execution is involved.

### Dashboard snapshot

`src/dashboard.js` composes validated protocol traces, existing causal/swarm/autopsy engines and optional regression output into `afr.dashboard/1`. `renderDashboard` embeds the data and fixed presentation logic into a single offline HTML file. It never executes recorded actions or starts a server. `createDashboard` uses exclusive private output creation.
