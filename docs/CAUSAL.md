# Causal evidence engine (afr.causal/1)

`afr graph <input.jsonl> [trusted-head-sha256]` validates the entire input before building a directed graph. `causalGraph(events, {expectedHead})` is exported from the `./causal` package subpath. It does not mutate or execute the capture.

Nodes are original event sequence numbers with metadata. Edges are only `tool_lifecycle` (matching call identifier) and `retry_of` (explicit producer reference from failed end to retry start). All edges point forward. Temporal adjacency, shared group and unscoped checkpoints never create causal links. Retry families preserve parent start IDs, branching and unknown open outcomes. Hypotheses reuse versioned stall rules with alternative explanations marked `not_assessable` and missing evidence described. They are not calibrated probabilities or confirmed root causes.

The event protocol remains v1. Decisions and checkpoints cannot be scoped to a call or agent, and are explicitly reported as gaps. No agent identity or dependency critical path can be inferred. An external trusted head protects integrity relative to that reference, not the producer's truthfulness. The HTML report lists protocol links in batches of 100 and jumps to timeline evidence. The JSON output contains all graph nodes and references. The existing 8 MiB input and output bounds apply to file operations; large HTML exports may be rejected rather than silently truncated.

No agent integration or external service is required. All demos use synthetic events.
