# AFR event format v1

UTF-8 JSON Lines, final newline required. Each line has exactly `v` (1), `mission` (UUIDv4), `seq` (positive contiguous integer), `ms` (non-negative nondecreasing elapsed integer), `type`, `data`, `prev` and `hash` (lowercase SHA-256 hex).

| Type | Exact data |
|---|---|
| mission.start | scenario: demo/custom |
| tool.start | call: UUIDv4; group: UUIDv4; retryOf: UUIDv4/null; operation: read/write/test/build/search/model/network/other |
| tool.end | call: UUIDv4; outcome: ok/error/cancelled; error: none/timeout/permission/dependency/validation/resource/unknown |
| checkpoint | state: advanced/unchanged/regressed; verification: observed/declared |
| decision | action: retry/change_strategy/stop/continue |
| mission.end | outcome: completed/failed/cancelled |

Hash: SHA-256 of the UTF-8 encoding of the JSON object excluding `hash`, serialized recursively with lexicographically sorted object keys, no whitespace, ECMAScript JSON serialization for scalars. `prev` starts with 64 zeroes and subsequently equals previous `hash`. The hash authenticates neither the producer nor raw line bytes (JSON formatting differences are ignored). Starting with 1.0.0-rc.1, file readers require compact ECMAScript JSONL, with no BOM, duplicate keys, or alternate whitespace/escape encodings. Existing AFR-generated compact captures remain compatible. The hash is over canonical event content, not the raw line bytes.

A trace is complete only if a valid terminal event exists. A valid prefix has unknown outcome. A trusted external expected head is optional and checked separately.
