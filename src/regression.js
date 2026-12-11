// Offline, deterministic acceptance checks on validated traces. No execution or model calls.
import { readBounded, verify, sha } from './index.js';
import { verifySwarm } from './swarm.js';
const fail = m => { throw new Error(m); };
const plain = x => x !== null && typeof x === 'object' && Object.getPrototypeOf(x) === Object.prototype;
const limit = x => x === null || (Number.isSafeInteger(x) && x >= 0);
const fields = ['schema','protocol','scenario','requireCompleted','maxToolErrors','maxBlockedTasks','maxFailedTasks','maxCancelledTasks','maxElapsedIncreaseMs','maxToolCallsIncrease'];
export function validatePolicy(p) {
  if (!plain(p) || Reflect.ownKeys(p).length !== fields.length || !fields.every(k => { const d=Object.getOwnPropertyDescriptor(p,k); return d?.enumerable && Object.hasOwn(d,'value'); })) fail('Invalid policy fields');
  if (p.schema !== 'afr.regression-policy/1' || ![1,2].includes(p.protocol) || !['demo','custom'].includes(p.scenario) || typeof p.requireCompleted !== 'boolean' || !fields.slice(4).every(k=>limit(p[k]))) fail('Invalid policy values');
  if (p.protocol === 1 && ['maxBlockedTasks','maxFailedTasks','maxCancelledTasks'].some(k=>p[k]!==null)) fail('Task metrics require protocol 2');
  if (!p.requireCompleted && fields.slice(4).every(k=>p[k]===null)) fail('Empty acceptance policy');
  return Object.fromEntries(fields.map(k=>[k,p[k]]));
}
export function loadRegressionPolicy(path) {
  const text=readBounded(path);
  if (Buffer.byteLength(text)>4096) fail('Policy exceeds limit');
  const p=JSON.parse(text);
  // Accept ordinary compact or two-space JSON, reject ambiguous duplicate keys.
  if (![JSON.stringify(p),JSON.stringify(p,null,2)].includes(text.replace(/\n$/,''))) fail('Policy must use compact or two-space JSON without duplicate keys');
  return validatePolicy(p);
}
export function loadRegressionTrace(path) {
  const text=readBounded(path);
  if (!text.endsWith('\n')) fail('Missing final newline');
  const lines=text.slice(0,-1).split('\n');
  if(lines.length>10000) fail('Event limit exceeded');
  const events=lines.map(l=>{ if(!l||Buffer.byteLength(l)>4096) fail('Invalid trace line'); const e=JSON.parse(l); if(JSON.stringify(e)!==l) fail('Trace must use compact AFR JSONL'); return e; });
  const v=events[0]?.v;
  if(v!==1&&v!==2) fail('Unsupported trace protocol');
  (v===1?verify:verifySwarm)(events);
  return events;
}
function summarize(es,head) {
  const v=es[0]?.v;
  if(v!==1&&v!==2) fail('Unsupported trace protocol');
  const integrity=(v===1?verify:verifySwarm)(es,{expectedHead:head});
  const refs={toolCalls:[],toolErrors:[],blockedTasks:[],failedTasks:[],cancelledTasks:[]};
  for(const e of es){if(e.type==='tool.start')refs.toolCalls.push(e.seq);if(e.type==='tool.end'&&e.data.outcome==='error')refs.toolErrors.push(e.seq);if(e.type==='task.blocked')refs.blockedTasks.push(e.seq);if(e.type==='task.end'&&e.data.outcome==='failed')refs.failedTasks.push(e.seq);if(e.type==='task.end'&&e.data.outcome==='cancelled')refs.cancelledTasks.push(e.seq);}
  return {protocol:v,scenario:es[0].data.scenario,mission:es[0].mission,integrity,outcome:integrity.complete?es.at(-1).data.outcome:'unknown',metrics:{toolCalls:refs.toolCalls.length,toolErrors:refs.toolErrors.length,blockedTasks:v===2?refs.blockedTasks.length:null,failedTasks:v===2?refs.failedTasks.length:null,cancelledTasks:v===2?refs.cancelledTasks.length:null,elapsedMs:es.at(-1).ms},refs,terminal:integrity.complete?es.at(-1).seq:null,last:es.at(-1).seq};
}
export function regression(baseline,candidate,policy,{baselineHead,candidateHead}={}) {
  const p=validatePolicy(policy), a=summarize(baseline,baselineHead), b=summarize(candidate,candidateHead);
  if(a.protocol!==p.protocol||b.protocol!==p.protocol||a.scenario!==p.scenario||b.scenario!==p.scenario) fail('Protocol or scenario mismatch with policy');
  const rules=[];
  const add=(rule,status,actual,threshold,evidence,reason)=>rules.push({rule,status,actual,threshold,evidence,reason});
  const terminalEvidence={baseline:[a.last],candidate:[b.last]};
  if(p.requireCompleted) add('candidate_completed',!b.integrity.complete?'unknown':b.outcome==='completed'?'pass':'fail',b.outcome,'completed',{baseline:[],candidate:[b.last]},'Producer-reported terminal outcome only.');
  for(const [key,metric] of [['maxToolErrors','toolErrors'],['maxBlockedTasks','blockedTasks'],['maxFailedTasks','failedTasks'],['maxCancelledTasks','cancelledTasks']]) {
    if(p[key]===null)continue;
    const n=b.metrics[metric];
    // A valid prefix already exceeding a cap cannot be rescued by appending events.
    const status=n>p[key]?'fail':b.integrity.complete?'pass':'unknown';
    add(key,status,n,p[key],{baseline:[],candidate:[...new Set([...b.refs[metric],b.last])]},b.integrity.complete?'Recorded total; not independent proof of task success.':'Recorded lower bound in an incomplete capture.');
  }
  const comparable=a.integrity.complete&&b.integrity.complete&&a.outcome==='completed'&&b.outcome==='completed';
  for(const [key,metric] of [['maxElapsedIncreaseMs','elapsedMs'],['maxToolCallsIncrease','toolCalls']]) {
    if(p[key]===null)continue;
    const delta=comparable?b.metrics[metric]-a.metrics[metric]:null;
    add(key,delta===null?'unknown':delta>p[key]?'fail':'pass',delta,p[key],metric==='elapsedMs'?terminalEvidence:{baseline:[...new Set([...a.refs.toolCalls,a.last])],candidate:[...new Set([...b.refs.toolCalls,b.last])]},comparable?'Delta of recorded completed missions; comparability asserted by operator.':'Relative efficiency requires both missions to report completion.');
  }
  const verdict=rules.some(r=>r.status==='fail')?'fail':rules.some(r=>r.status==='unknown')?'inconclusive':'pass';
  const publicSummary=({refs,terminal,last,...rest})=>rest;
  return {schema:'afr.regression/1',policy:p,policySha256:sha(JSON.stringify(p)),baseline:publicSummary(a),candidate:publicSummary(b),verdict,rules,limitations:['Operator must establish equivalent task, inputs, conditions and instrumentation; matching protocol and scenario do not establish semantic equivalence.','Pass means recorded acceptance rules passed, not proof of real-world success or improvement.','An incomplete baseline or candidate cannot support relative efficiency claims. External trust is checked only when explicit heads are supplied.']};
}
