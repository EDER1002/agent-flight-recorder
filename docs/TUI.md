# Flight Recorder TUI (0.6 development preview)

An offline, read-only evidence explorer for one validated AFR trace. No commands are executed, no trace files are changed, and no agent is contacted. Input is the compact JSONL format accepted by the regression loader. An optional independent trusted head can be supplied for the single-trace view.

```sh
node bin/afr.js tui examples/swarm/incident.jsonl
node bin/afr.js tui-preview examples/demo/incident.jsonl
node bin/afr.js tui-regression examples/swarm/recovery.jsonl examples/swarm/incident.jsonl examples/regression/swarm-policy.json
node bin/afr.js tui-regression-preview examples/swarm/recovery.jsonl examples/swarm/incident.jsonl examples/regression/swarm-policy.json
```

The synthetic incident is intentionally failed. `tui-regression` is an inspector, not a CI gate; use `regression` for exit codes 0, 3 and 4. Preview commands produce plain text, without terminal control sequences.

| Key | Action |
| --- | --- |
| Tab or 1–5 | Switch available views (timeline, findings, links, tasks, policy) |
| Up/Down or k/j | Select previous/next row |
| Home/End, Page Up/Down | Jump or move ten rows |
| Enter | Jump from selected finding, link, task or rule to its first referenced event |
| n | Cycle through referenced events |
| b | Return to evidence source view |
| f | Filter timeline to errors, failures, cancellations and blocked tasks |
| Left/Right | Scroll selected detail text |
| q, Escape, Ctrl-C, Ctrl-D | Close and restore terminal |

Policy view is candidate-focused: baseline sequence references are shown as text, not navigable in this version. The underlying policy's verdict and limitations are unchanged; no live execution or independent success claim. Inspect a baseline separately with `tui`. The TUI displays the same protocol evidence as the JSON engines and uses bounded trace input. No signed-envelope opening, directory catalog, distributed live streaming, mouse support or arbitrary search yet. Only ANSI terminals on Linux have been tested; requires at least 48 columns by 14 rows. Resize redraws the view; a compact layout is used below 92 columns. `NO_COLOR=1` disables color. `TERM=dumb` and redirected interactive input/output are rejected. Normal quit and handled signals restore terminal attributes; SIGKILL and abrupt terminal loss cannot be guaranteed to restore them. If necessary, run `reset` after a forced process termination.

## Verification

`npm test` exercises the model, navigation, evidence references, filtering, rendering, input validation, CLI read-only behavior and simulated terminal cleanup. `python3 test/tui-pty.py` exercises actual Linux pseudoterminal input and terminal restoration, with no third-party Python packages. [Text preview](tui-preview.txt) and [finding view](tui-findings-preview.txt) are generated from actual demo data.
