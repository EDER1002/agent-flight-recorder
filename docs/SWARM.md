# Multi-agent evidence protocol (v2)

AFR 0.3.0-dev.1 adds a separate opt-in SDK and CLI for instrumented multi-agent missions. Existing v1 recordings and commands are unchanged. No live integrations, network services, prompts or raw tool arguments are required.

## Event model

Every event has the same envelope as v1 (`v` is 2), a monotonic elapsed integer in milliseconds supplied by the producer, a UUIDv4 mission, sequential `seq`, SHA-256 `prev` and `hash`, and the allowlisted `data` below. Hashes are calculated over recursively key-sorted JSON of the event excluding `hash`; arrays retain order. UUIDs must be lowercase v4. IDs are opaque and must not encode secrets. The first event is `mission.start` at zero; `mission.end` seals a mission with all registered tasks terminal. A completed task is a producer claim, not independent verification.

| Type | Data fields | Constraints |
| --- | --- | --- |
| mission.start | scenario | demo/custom |
| agent.register | agent, role | coordinator/worker/reviewer/other, unique ID |
| task.assign | task, from, to, dependsOn | registered agents; unique task; max 32 unique previously assigned dependencies |
| task.start | task, agent | assigned recipient; all declared prerequisites completed |
| task.end | task, agent, outcome | running task; no open calls; completed/failed/cancelled |
| task.blocked | task, agent, blocker | assigned but unstarted task; explicit direct failed/cancelled/blocked prerequisite |
| tool.start | task, agent, call, operation | assigned agent on running task; unique call; read/write/test/build/search/model/network/other |
| tool.end | task, agent, call, outcome, error | same agent/task/call; ok/error/cancelled; none/timeout/permission/dependency/validation/resource/unknown; error outcome requires non-none error |
| mission.end | outcome | completed/failed/cancelled; no unfinished tasks |

Dependencies only refer to earlier assignments, so cycles and forward references are rejected. Time adjacency never creates a dependency. Graph edges represent protocol links, not established cause. A task with no terminal record is unknown, even if a tool reported an error. A declared blocker is direct evidence of a *reference*, not of independent causation or blame. A mission outcome can differ from individual task outcomes (e.g. recovered failures); it is always producer-declared. A matched head verifies the chain against that supplied value, not producer truth.

## API and usage

```js
import { SwarmRecorder, swarmGraph } from './src/swarm.js';
import { newId } from './src/index.js';
const r = new SwarmRecorder({enabled:true});
const a = newId(), b = newId(), task = newId();
r.record('agent.register',{agent:a,role:'coordinator'},1);
r.record('agent.register',{agent:b,role:'worker'},2);
r.record('task.assign',{task,from:a,to:b,dependsOn:[]},3);
r.record('task.start',{task,agent:b},4);
r.record('task.end',{task,agent:b,outcome:'completed'},5);
r.record('mission.end',{outcome:'completed'},6);
console.log(swarmGraph(r.events()));
r.save('swarm.jsonl'); // exclusive creation, owner-controlled directory
```

```sh
node bin/afr.js swarm-demo incident.jsonl incident
node bin/afr.js swarm-verify incident.jsonl
node bin/afr.js swarm-graph incident.jsonl
node bin/afr.js swarm-report incident.jsonl incident.html
```

The `recovery` demo is a separate successful execution, not a replay or automated retry. The `incomplete` demo is a valid prefix with no terminal outcome. Graph outputs include agents, tasks, explicit edges, blockage findings, missing terminal evidence and limits. The HTML report links directly to evidence rows. Use an owner-controlled directory; outputs refuse overwrite.

## Limitations

Single-process ordered collector only, snapshot save (no incremental v2 journal yet), 10,000 events, 8 MiB capture and output cap, 4 KiB per line. Large HTML reports may exceed the output cap. No distributed clock synchronization, authenticated agent identities, agent retries, decision/checkpoint scopes, critical path or automatic attribution of root cause. A v1 capture must use the legacy commands; no lossy implicit migration. Signatures, independent checkpoints and distributed ingestion are future work. Recorder errors must be handled by the producer. Privacy is allowlist-based, not a guarantee against covert encoding in opaque IDs.
