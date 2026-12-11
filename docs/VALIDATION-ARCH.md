# Maintainer validation: RC.2 (2026-12-11)

Source: maintainer-supplied terminal transcript, summarized here without local absolute paths or raw captured identifiers. This is not an independent third-party audit.

- Original ZIP SHA-256: `0bbba24ffc2ac5a9183a0725e3fa2c6bf8889788225b94e0e02eacc4d8e142bc`; matched. All 87 internal manifest entries matched.
- Linux (Arch), Node 26.13.1, npm 12.2.2, Python 3.14.10.
- Offline npm setup, syntax and version checks passed. Unpacked npm distribution smoke passed; no private material reported in the package.
- 124 passed, 0 failed, 0 skipped, 0 cancelled (1929.676821 ms). Two genuine PTY scenarios passed.
- Real instrumented local calculation: 8 events, 2 tool calls, 1 deliberately induced error, a linked recovered retry, complete capture, integrity valid, external anchor not checked.
- Dashboard: four captures, 50 events. No GitHub operations, global installations or OpenCode modifications reported.

| Synthetic measurement | Count | ms |
| --- | ---: | ---: |
| v1 recording | 10000 events | 241.91 |
| v1 verification | 10000 events | 95.64 |
| v1 causal graph | 9997 edges | 173.08 |
| v2 recording | 9999 events | 214.20 |
| v2 graph | 9996 edges | 78.92 |

Single in-memory run; no fsync or real agents. The final terminal marker was `RELEASE CANDIDATE VALIDADA`. Native browser file navigation was not established by this transcript. RC.3 has different metadata and documentation; its release requires its own verification.
