import { verify, autopsy } from './index.js';

// The graph encodes only protocol relationships. It never treats adjacency as causation.
export function causalGraph(events, { expectedHead } = {}) {
  const integrity = verify(events, { expectedHead });
  const calls = new Map(), edges = [], hypotheses = [];
  const nodes = events.map(e => ({ seq: e.seq, ms: e.ms, type: e.type, data: structuredClone(e.data) }));
  const link = (from, to, kind, basis) => edges.push({ from, to, kind, basis });
  for (const e of events) {
    if (e.type === 'tool.start') {
      const c = { start: e, end: null, children: [] };
      calls.set(e.data.call, c);
      if (e.data.retryOf !== null) {
        const parent = calls.get(e.data.retryOf);
        parent.children.push(c);
        link(parent.end.seq, e.seq, 'retry_of', 'producer_reference');
      }
    } else if (e.type === 'tool.end') {
      const c = calls.get(e.data.call); c.end = e;
      link(c.start.seq, e.seq, 'tool_lifecycle', 'protocol_call_id');
    }
  }
  edges.sort((a,b) => a.to-b.to || a.from-b.from);
  const roots = [...calls.values()].filter(c => c.start.data.retryOf === null);
  const families = [];
  for (const root of roots) {
    if (!root.children.length) continue;
    const stack = [root], members = [];
    while (stack.length) {
      const c = stack.pop(); members.push(c);
      for (const child of c.children) stack.push(child);
    }
    members.sort((a,b) => a.start.seq-b.start.seq);
    const evidence = members.flatMap(c => [c.start.seq, ...(c.end ? [c.end.seq] : [])]).sort((a,b) => a-b);
    families.push({ root: root.start.seq, attempts: members.map(c => ({ start: c.start.seq, end: c.end?.seq ?? null, outcome: c.end?.data.outcome ?? 'unknown', parent: c.start.data.retryOf === null ? null : calls.get(c.start.data.retryOf).start.seq })), branching: members.some(c => c.children.length > 1), evidence });
  }
  const a = autopsy(events);
  for (const f of a.findings.filter(f => f.rule === 'possible_stall')) {
    hypotheses.push({ id: `stall-${f.evidence[0]}`, rule: 'stall/1', status: 'plausible_not_proven', evidence: f.evidence, claim: 'A retry chain may be stalled.', alternatives: [
      { claim: 'The producer changed inputs or environmental conditions between retries.', status: 'not_assessable', missing: 'Comparable authorized input or environment fingerprints.' },
      { claim: 'Progress occurred outside the recorded checkpoint scope.', status: 'not_assessable', missing: 'Scoped independently verified progress measurements.' }
    ], nextCheck: 'Measure a scoped checkpoint and verify whether the failing condition changed before another retry.' });
  }
  const gaps = [];
  const unlinked = events.filter(e => e.type === 'decision' || e.type === 'checkpoint').map(e => e.seq);
  if (unlinked.length) gaps.push({ kind: 'unscoped_context', evidence: unlinked, reason: 'Schema v1 decisions and checkpoints do not identify a call or agent; no causal edge is asserted.' });
  if (!integrity.complete) gaps.push({ kind: 'incomplete_capture', evidence: [...new Set([...integrity.openCalls, events.at(-1).seq])].sort((a,b)=>a-b), reason: 'Unknown terminal outcome; open calls cannot be treated as failed.' });
  return { schema: 'afr.causal/1', mission: events[0].mission, integrity, nodes, edges, families, hypotheses, gaps, limitations: ['Edges represent recorded protocol linkage, not independently established causation.', 'Producer references can be inaccurate; a matched trusted head does not validate real-world claims.', 'No cross-agent links or dependency critical path can be derived from schema v1.'] };
}
