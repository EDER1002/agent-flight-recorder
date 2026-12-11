# Mission Regression Lab (0.5.0-dev.1)

Evaluate validated local mission traces against a deterministic, versioned acceptance policy. This is not a semantic evaluator, model benchmark, or claim of independent success. No agent is executed.

```sh
node bin/afr.js regression examples/swarm/incident.jsonl examples/swarm/recovery.jsonl examples/regression/swarm-policy.json
```

CLI exit codes: 0 = all configured rules pass; 3 = at least one rule fails; 4 = inconclusive (unknown rule and no failure); 1 = invalid input / integrity failure / I/O error; 2 = invalid CLI usage. A fail takes precedence over unknown. Both supported protocol versions are accepted, but not mixed within a comparison. Optional final arguments are the independently obtained baseline and candidate head digests (both required when using the CLI anchor option).

## Policy fields

All fields are mandatory. Numeric limits must be nonnegative safe integers or `null` to disable. At least one rule must be active. Policies accept compact JSON or two-space formatted JSON with an optional final newline; duplicate keys and unknown fields are rejected. Policy SHA-256 identifies the normalized policy, not a signature.

| Field | Meaning |
| --- | --- |
| schema | `afr.regression-policy/1` |
| protocol | 1 (single-agent), 2 (multi-agent) |
| scenario | `demo` or `custom`, must match both traces |
| requireCompleted | Candidate must report `completed` |
| maxToolErrors | Maximum recorded candidate tool errors |
| maxBlockedTasks | Maximum recorded blocked tasks (v2 only) |
| maxFailedTasks | Maximum recorded failed tasks (v2 only) |
| maxCancelledTasks | Maximum recorded cancelled tasks (v2 only) |
| maxElapsedIncreaseMs | Maximum candidate-minus-baseline elapsed milliseconds |
| maxToolCallsIncrease | Maximum candidate-minus-baseline recorded tool starts |

Task limits must be null for protocol 1. The completion rule checks only the recorded terminal declaration, so strict v2 policies should also include task caps. Relative efficiency rules require both traces to report completed missions; no efficiency pass is awarded to a faster failed or incomplete run. An incomplete candidate can already exceed an absolute cap (fail), but an unexceeded cap remains unknown until a terminal event. A baseline may be incomplete for absolute-only policies because those rules do not depend on it.

Every rule includes separate baseline/candidate event sequence references and its rationale. References include the last event to delimit the observed prefix; an absent error is not a guarantee outside that prefix. No automatic claim of identical tasks, inputs, hardware, budgets, model or instrumentation is made. Operators must establish comparability separately. A matched trusted head is a byte-integrity anchor, not proof of truthful producer claims. Reports include the normalized policy, its digest, and both trace heads; they are not signed evidence bundles. Use existing bundle commands to verify signed traces before comparing them when provenance is required.

The implementation is read-only, local, bounded by existing trace limits, and deterministic. It introduces no model/API/network calls or additional runtime dependencies. API exports: `regression`, `loadRegressionTrace`, `loadRegressionPolicy`, `validatePolicy` from `@eder1002/agent-flight-recorder/regression`.
